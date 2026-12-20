import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { darwinRoutes } from '../../src/routes/darwin.js';
import { sealRoutes } from '../../src/routes/seal.js';
import {
  SPECTRAL_RADAR_SPEC_VERSION,
  computeMarchenkoPasturBounds,
  computeRoyVetterliERank,
  jacobiEigenSymmetric,
  runSpectralRadar,
} from '../../src/services/spectralRadar.js';
import type { Price } from '../../src/types/index.js';

function makeDeterministicGaussian(seed: number): () => number {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    const u1 = Math.max(1e-12, next());
    const u2 = next();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
}

function makeOrthogonalMatrix(rows: number, cols: number): number[][] {
  // Construct exact zero-correlation balanced orthogonal columns via Rademacher/Walsh basis
  const out: number[][] = [];
  for (let t = 0; t < rows; t++) {
    const row: number[] = [];
    for (let j = 0; j < cols; j++) {
      const bit = ((t >> j) & 1) === 0 ? 1 : -1;
      row.push(0.01 * bit);
    }
    out.push(row);
  }
  return out;
}

function makeDummyPrices(symbol: string): Price[] {
  return Array.from({ length: 40 }, (_, i) => ({
    symbol,
    timestamp: new Date(Date.UTC(2026, 0, 1 + i)),
    open: 100,
    high: 101,
    low: 99,
    close: 100,
    volume: 100000,
  }));
}

async function buildTestApp() {
  const app = Fastify({ logger: false });
  await app.register(sealRoutes);
  await app.register(darwinRoutes, {
    server: {
      dataProvider: {
        async getHistoricalPrices(symbol: string) {
          return makeDummyPrices(symbol);
        },
      },
    },
  });
  await app.ready();
  return app;
}

describe('spectralRadar engine', () => {
  it('jacobiEigenSymmetric produces exact eigenpairs and orthonormal eigenvectors', () => {
    const sym = [
      [4, 1, -2, 2],
      [1, 2, 0, 1],
      [-2, 0, 3, -2],
      [2, 1, -2, -1],
    ];
    const res = jacobiEigenSymmetric(sym);
    expect(res.converged).toBe(true);
    expect(res.eigenvalues).toHaveLength(4);
    expect(res.maxOffDiagonal).toBeLessThan(1e-10);

    // Check A v_k = lambda_k v_k and v_i^T v_j = delta_ij
    for (let k = 0; k < 4; k++) {
      const lam = res.eigenvalues[k];
      for (let i = 0; i < 4; i++) {
        let av = 0;
        for (let j = 0; j < 4; j++) {
          av += sym[i][j] * res.eigenvectors[j][k];
        }
        expect(av).toBeCloseTo(lam * res.eigenvectors[i][k], 9);
      }
      for (let m = 0; m < 4; m++) {
        let dot = 0;
        for (let i = 0; i < 4; i++) {
          dot += res.eigenvectors[i][k] * res.eigenvectors[i][m];
        }
        expect(dot).toBeCloseTo(k === m ? 1 : 0, 9);
      }
    }
  });

  it('computeRoyVetterliERank and Marchenko-Pastur edge match closed-form formulas', () => {
    expect(computeRoyVetterliERank([1, 1, 1, 1, 1])).toBeCloseTo(5, 8);
    expect(computeRoyVetterliERank([5, 0, 0, 0, 0])).toBeCloseTo(1, 8);
    expect(computeRoyVetterliERank([0, 0, 0])).toBe(0);

    const mp = computeMarchenkoPasturBounds(5, 125, 1);
    expect(mp.aspectRatioQ).toBeCloseTo(0.04, 10);
    expect(mp.lambdaPlus).toBeCloseTo(1.44, 10);
    expect(mp.lambdaMinus).toBeCloseTo(0.64, 10);
  });

  it('orthogonal factors yield C_spec ~ 0, full eRank, HEALTHY, and zero RMS illusion', () => {
    const returns = makeOrthogonalMatrix(64, 5);
    const report = runSpectralRadar({
      returns,
      factorNames: ['F1', 'F2', 'F3', 'F4', 'F5'],
      families: ['A', 'B', 'C', 'D', 'E'],
      allocationsUsd: [20000, 20000, 20000, 20000, 20000],
    });

    expect(report.verdict).toBe('HEALTHY');
    expect(report.spectralMetrics.cSpec).toBeLessThan(0.05);
    expect(report.spectralMetrics.eRank).toBeCloseTo(5, 3);
    expect(report.spectralMetrics.normalizedEffectiveDim).toBeCloseTo(1, 3);
    expect(report.spectralMetrics.mpExcursionRatio).toBeLessThan(1.0);
    expect(report.rmsSpreadIllusion.rmsSpreadIllusionDetected).toBe(false);
    expect(report.pruneCandidates).toHaveLength(0);
    expect(report.rankPerDollar.every((entry) => entry.marginalEffectiveRank > 0.9)).toBe(true);
  });

  it('rank-1 crowded factors with steady volatility trigger C_spec > 0.85, RANK1_COLLAPSE, and RMS Spread Illusion', () => {
    const gauss = makeDeterministicGaussian(777);
    const returns: number[][] = [];
    for (let t = 0; t < 80; t++) {
      const common = gauss();
      returns.push(
        Array.from({ length: 5 }, () => 0.012 * (0.98 * common + Math.sqrt(1 - 0.98 * 0.98) * gauss()))
      );
    }

    const report = runSpectralRadar({
      returns,
      factorNames: ['MOM_1', 'MOM_2', 'QUAL_CLONE', 'BETA_CLONE', 'GROWTH_CLONE'],
      families: ['FAM_A', 'FAM_A', 'FAM_B', 'FAM_B', 'FAM_C'],
      allocationsUsd: [30000, 25000, 20000, 15000, 10000],
    });

    expect(report.spectralMetrics.cSpec).toBeGreaterThan(0.85);
    expect(report.spectralMetrics.mpExcursionRatio).toBeGreaterThan(2.5);
    expect(report.spectralMetrics.normalizedEffectiveDim).toBeLessThan(0.35);
    expect(report.verdict).toBe('RANK1_COLLAPSE');
    expect(report.rmsSpreadIllusion.rmsSpreadIllusionDetected).toBe(true);
    expect(report.pruneCandidates.length).toBeGreaterThan(0);
  });

  it('computes negative marginal Rank-per-Dollar for an exact duplicate clone factor', () => {
    const returns = makeOrthogonalMatrix(64, 4);
    const withClone = returns.map((row) => [...row, row[0]]);
    const report = runSpectralRadar({
      returns: withClone,
      factorNames: ['A', 'B', 'C', 'D', 'A_CLONE'],
      families: ['FA', 'FB', 'FC', 'FD', 'FA'],
      allocationsUsd: [20000, 20000, 20000, 20000, 20000],
    });

    const cloneEntry = report.rankPerDollar.find((e) => e.factor === 'A_CLONE');
    const orthoEntry = report.rankPerDollar.find((e) => e.factor === 'B');
    expect(cloneEntry).toBeDefined();
    expect(orthoEntry).toBeDefined();
    expect(cloneEntry!.marginalEffectiveRank).toBeLessThan(0);
    expect(cloneEntry!.pruneCandidate).toBe(true);
    expect(orthoEntry!.marginalEffectiveRank).toBeGreaterThan(0.8);
    expect(orthoEntry!.pruneCandidate).toBe(false);
  });
});

describe('BoundaryCore Spectral Radar API routes', () => {
  it('GET /api/v1/boundary/spectral-radar returns signed default 5-factor snapshot verifiable by POST /api/v1/seal/verify', async () => {
    const app = await buildTestApp();

    const resp = await app.inject({
      method: 'GET',
      url: '/api/v1/boundary/spectral-radar',
      headers: { origin: 'https://darwin.metaventionsai.com' },
    });

    expect(resp.statusCode).toBe(200);
    expect(resp.headers['access-control-allow-origin']).toBe('https://darwin.metaventionsai.com');
    const body = resp.json();
    expect(body.success).toBe(true);
    expect(body.meta.paperTradingOnly).toBe(true);
    expect(body.meta.provesByteCommitmentOnly).toBe(true);
    expect(body.meta.pqcReservedAlg).toBe('ML-DSA-65');
    expect(body.meta.specVersion).toBe(SPECTRAL_RADAR_SPEC_VERSION);

    expect(body.data.dimensions.factors).toBe(5);
    expect(body.data.dryRun).toBe(true);
    expect(body.data.paperTradingOnly).toBe(true);
    expect(body.data.provesByteCommitmentOnly).toBe(true);
    expect(body.data.spectralMetrics.eigenvalues).toHaveLength(5);
    expect(body.data.spectralMetrics.spectrum).toHaveLength(5);
    expect(body.data.rankPerDollar).toHaveLength(5);
    expect(typeof body.data.rmsSpreadIllusion.leadTimeBarsBeforeVolSpike).toBe('number');
    expect(body.data.seal.algorithm).toBe('Ed25519');
    expect(body.data.seal.subjectType).toBe('spectral_radar_snapshot');

    const { seal, ...subject } = body.data;
    const verifyResp = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: { receipt: seal, subject },
    });
    expect(verifyResp.statusCode).toBe(200);
    const verifyBody = verifyResp.json();
    expect(verifyBody.data.valid).toBe(true);
    expect(verifyBody.data.signedByThisServer).toBe(true);
    expect(verifyBody.data.reasons).toEqual([]);

    // Tampered subject fails verification
    const tamperedResp = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: {
        receipt: seal,
        subject: { ...subject, verdict: 'TAMPERED' },
      },
    });
    expect(tamperedResp.json().data.valid).toBe(false);
    expect(tamperedResp.json().data.reasons).toContain('subject_hash_mismatch');

    await app.close();
  });

  it('POST /api/v1/boundary/spectral-radar accepts custom return matrices, covariance matrices, factorSeries, and rejects invalid shapes', async () => {
    const app = await buildTestApp();

    // 1. Custom rank-1 return matrix
    const gauss = makeDeterministicGaussian(12345);
    const crowdedReturns = Array.from({ length: 64 }, () => {
      const f = gauss();
      return Array.from({ length: 4 }, () => 0.01 * (0.985 * f + 0.1726 * gauss()));
    });
    const postResp = await app.inject({
      method: 'POST',
      url: '/api/v1/boundary/spectral-radar',
      payload: {
        returns: crowdedReturns,
        factorNames: ['AI_A', 'AI_B', 'GRID_A', 'GRID_B'],
        families: ['STACK_1', 'STACK_1', 'STACK_2', 'STACK_2'],
        allocationsUsd: [25000, 25000, 25000, 25000],
      },
    });
    expect(postResp.statusCode).toBe(200);
    const postBody = postResp.json();
    expect(postBody.meta.paperTradingOnly).toBe(true);
    expect(postBody.meta.provesByteCommitmentOnly).toBe(true);
    expect(postBody.meta.pqcReservedAlg).toBe('ML-DSA-65');
    expect(postBody.data.verdict).toBe('RANK1_COLLAPSE');
    expect(postBody.data.spectralMetrics.cSpec).toBeGreaterThan(0.85);
    expect(postBody.data.rmsSpreadIllusion.rmsSpreadIllusionDetected).toBe(true);

    const { seal, ...subject } = postBody.data;
    const verifyResp = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: { receipt: seal, subject },
    });
    expect(verifyResp.json().data.valid).toBe(true);
    expect(verifyResp.json().data.signedByThisServer).toBe(true);

    // 2. factorSeries orthogonal format
    const orthoMat = makeOrthogonalMatrix(32, 4);
    const seriesResp = await app.inject({
      method: 'POST',
      url: '/api/v1/boundary/spectral-radar',
      payload: {
        factorSeries: {
          F1: orthoMat.map((r) => r[0]),
          F2: orthoMat.map((r) => r[1]),
          F3: orthoMat.map((r) => r[2]),
          F4: orthoMat.map((r) => r[3]),
        },
      },
    });
    expect(seriesResp.statusCode).toBe(200);
    expect(seriesResp.json().data.verdict).toBe('HEALTHY');

    // 3. Invalid non-rectangular matrix -> 400
    const badRagged = await app.inject({
      method: 'POST',
      url: '/api/v1/boundary/spectral-radar',
      payload: {
        returns: [
          [0.01, 0.02],
          [0.01],
        ],
      },
    });
    expect(badRagged.statusCode).toBe(400);
    expect(badRagged.json().error.code).toBe('VALIDATION_ERROR');

    // 4. Invalid non-square covariance matrix -> 400
    const badCov = await app.inject({
      method: 'POST',
      url: '/api/v1/boundary/spectral-radar',
      payload: {
        matrix: [
          [1, 0.2, 0.1],
          [0.2, 1, 0.3],
        ],
        isCovariance: true,
      },
    });
    expect(badCov.statusCode).toBe(400);

    // 5. Invalid factor count < 2 -> 400
    const badCols = await app.inject({
      method: 'POST',
      url: '/api/v1/boundary/spectral-radar',
      payload: {
        returns: [[0.01], [0.02], [0.03]],
      },
    });
    expect(badCols.statusCode).toBe(400);

    await app.close();
  });
});
