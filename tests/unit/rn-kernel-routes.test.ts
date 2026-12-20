import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { darwinRoutes } from '../../src/routes/darwin.js';
import { sealRoutes } from '../../src/routes/seal.js';
import { RN_KERNEL_SCHEMA_VERSION } from '../../src/cvrf/RangeNullspaceKernel.js';

function makeTestApp() {
  const app = Fastify({ logger: false });
  const mockServer = {
    dataProvider: {
      getHistoricalPrices: async () => [],
    },
  };
  return { app, mockServer };
}

describe('RN-Kernel Darwin Routes', () => {
  it('GET /api/v1/darwin/rn-kernel returns 4 scenarios with verifiable Ed25519 seal', async () => {
    const { app, mockServer } = makeTestApp();
    await app.register(darwinRoutes, { server: mockServer });
    await app.register(sealRoutes);

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/rn-kernel?scenario=single_sensor_nullspace',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.meta.paperTradingOnly).toBe(true);
    expect(body.meta.ordersPlaced).toBe(0);
    expect(body.meta.provesByteCommitmentOnly).toBe(true);
    expect(body.meta.pqcReservedAlg).toBe('ML-DSA-65');
    expect(body.meta.schemaVersion).toBe(RN_KERNEL_SCHEMA_VERSION);

    expect(body.data.schemaVersion).toBe(RN_KERNEL_SCHEMA_VERSION);
    expect(body.data.dryRun).toBe(true);
    expect(body.data.paperTradingOnly).toBe(true);
    expect(body.data.ordersPlaced).toBe(0);
    expect(body.data.provesByteCommitmentOnly).toBe(true);
    expect(body.data.actionVerdict).toBe('QUARANTINE_NULLSPACE');
    expect(body.data.eer + body.data.pfr).toBe(1);
    expect(body.data.scenarios).toHaveLength(4);

    const { seal, ...subject } = body.data;
    const verifyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: { receipt: seal, subject },
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().data.valid).toBe(true);
    expect(verifyRes.json().data.signedByThisServer).toBe(true);

    const l2Res = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/rn-kernel?scenario=l2_orderbook_nullspace',
    });
    expect(l2Res.statusCode).toBe(200);
    expect(l2Res.json().data.nextOrthogonalSensor.id).toBe('l3_mbo_trade_tape');

    const jointRes = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/rn-kernel?scenario=joint_nullspace_collapse',
    });
    expect(jointRes.statusCode).toBe(200);
    expect(jointRes.json().data.actionVerdict).toBe('ALLOW');

    const anomRes = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/rn-kernel?scenario=prior_healing_anomaly',
    });
    expect(anomRes.statusCode).toBe(200);
    expect(anomRes.json().data.actionVerdict).toBe('ESCALATE_ANOMALY');
    expect(anomRes.json().data.anomalyAnchor.antiPriorHealingLocked).toBe(true);

    await app.close();
  });

  it('POST /api/v1/darwin/rn-kernel/audit evaluates valid payloads and rejects invalid payloads with 400', async () => {
    const { app, mockServer } = makeTestApp();
    await app.register(darwinRoutes, { server: mockServer });
    await app.register(sealRoutes);

    const okRes = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/rn-kernel/audit',
      payload: {
        stateDim: 4,
        sensors: [
          {
            id: 's1',
            jacobian: [
              [1, 0, 0, 0],
              [0, 1, 0, 0],
            ],
            noiseStd: 0.25,
            yObs: [0.3, -0.2],
          },
        ],
        candidates: [
          {
            id: 's2_orth',
            jacobian: [
              [0, 0, 1, 0],
              [0, 0, 0, 1],
            ],
            noiseStd: 0.25,
            costUsd: 100,
          },
        ],
      },
    });
    expect(okRes.statusCode).toBe(200);
    const okBody = okRes.json();
    expect(okBody.data.actionVerdict).toBe('QUARANTINE_NULLSPACE');
    expect(okBody.data.nextOrthogonalSensor.id).toBe('s2_orth');
    expect(okBody.data.ordersPlaced).toBe(0);

    const { seal, ...subject } = okBody.data;
    const verifyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: { receipt: seal, subject },
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().data.valid).toBe(true);

    const emptyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/rn-kernel/audit',
      payload: {},
    });
    expect(emptyRes.statusCode).toBe(400);
    expect(emptyRes.json().error.code).toBe('VALIDATION_ERROR');

    const badDimRes = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/rn-kernel/audit',
      payload: {
        stateDim: 20,
        sensors: [{ id: 's', jacobian: [new Array(20).fill(0)] }],
      },
    });
    expect(badDimRes.statusCode).toBe(400);

    const badScenarioRes = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/rn-kernel/audit',
      payload: { scenarioId: 'does_not_exist' },
    });
    expect(badScenarioRes.statusCode).toBe(400);

    await app.close();
  });
});
