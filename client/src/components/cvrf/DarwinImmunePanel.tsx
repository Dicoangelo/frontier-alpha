import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  Info,
  KeyRound,
  Lock,
  Radar,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

export interface DarwinHolding {
  ticker: string;
  tier: string;
  theme: string;
  cadence: string;
  resolvable?: number;
  baseWeight?: number;
  regimeAdjustedWeight: number;
  allocatedUsd: number;
  lastPrice: number | null;
  estShares?: number | null;
  annVolPct?: number | null;
}

export interface PaperOrderPreviewItem {
  symbol: string;
  side: 'buy' | 'sell';
  notionalUsd: number;
  estShares: number | null;
  targetWeight: number;
  dryRun: boolean;
}

export interface DarwinRegimePayload {
  engine?: string;
  asOfDate: string;
  dataSource: string;
  capitalUsd: number;
  regime: {
    q90SpyAbsReturn?: number;
    q90VixAbsReturn?: number;
    currentHarVolPct: number;
    currentBurstinessBn: number;
    shockDensity21d: number;
    recentShockCount126d?: number;
    status: 'RISK_ON_VOL_MANAGED' | 'DEFENSIVE_HAIRCUT';
    grossEquityScale: number;
    defensiveReserveScale: number;
    defensiveGoldShare?: number;
    defensiveTbillShare?: number;
    observations?: number;
  };
  crowding: {
    threshold: number;
    r0: number;
    crowdedPairs: Array<{ a: string; b: string; correlation: number }>;
  };
  falsificationSummary: {
    verdict: string;
    alpha: number;
    decoyPassed: boolean;
    passedFactors: string[];
    quarantinedCrowdedFactors?: Array<{
      factor: string;
      cloneOf: string;
      correlation: number;
    }>;
    crowdingR0Before: number;
    crowdingR0After: number;
  };
  holdings: DarwinHolding[];
  paperOrderPreview?: PaperOrderPreviewItem[];
}

export interface FalsificationApiReport {
  alpha: number;
  permutations: number;
  seed: number;
  baselineDriftRemoved: number;
  passedFactors: string[];
  rejectedFactors: string[];
  quarantinedCrowdedFactors: Array<{
    factor: string;
    cloneOf: string;
    correlation: number;
  }>;
  crowdingR0Before: number;
  crowdingR0After: number;
  decoyPassed: boolean;
  verdict: 'VERIFIED' | 'DEAD_SALMON_BLOCKED' | string;
}

export interface Ed25519SealSnippet {
  receiptId: string;
  payloadHash: string;
  signature: string;
  publicKey: string;
  sealedAt: string;
  algorithm?: string;
  keyMode?: 'persistent' | 'ephemeral' | string;
}

export type TomographyPresetId =
  | 'healthy_regime'
  | 'silent_rank_collapse'
  | 'livelock_mast4'
  | 'mission_breach';

export interface TomographyApiReport {
  engine: string;
  version: string;
  dryRun: boolean;
  presetId: TomographyPresetId | string;
  presetLabel: string;
  verdict:
    | 'COMMIT_ALLOWED'
    | 'QUARANTINE_COLLAPSE'
    | 'HALT_LIVELOCK_MAST4'
    | 'VETO_MISSION_BREACH'
    | string;
  triggeredGuards: string[];
  summary: string;
  sensors: {
    svdCollapse: {
      maxRank: number;
      effectiveRank: number;
      normalizedRankRatio: number;
      principalConcentration: number;
      orthogonalSubspaceVariance: number;
      scalarPnlFlat: boolean;
      flatScalarMasking: boolean;
      silentCollapseDetected: boolean;
      status: string;
    };
    constraintRank: {
      totalChecks: number;
      effectiveConstraintRank: number;
      redundancyRatio: number;
      maxDiversitySubset: string[];
      collapsed: boolean;
      status: string;
    };
    anchorDrift: {
      liveAnchorCount: number;
      coveredAnchorCount: number;
      anchorCoverageRetention: number;
      driftScore: number;
      anchorCollapseDetected: boolean;
      status: string;
    };
    compactionLivelock: {
      distinctCycles: number;
      maxRepeatStreak: number;
      crossCompactionLoops: number;
      loopingAction: string | null;
      mastCode: string;
      verdict: string;
      livelockDetected: boolean;
    };
    missionGate: {
      missionId: string;
      venue: string;
      ticker: string;
      notionalUsd: number;
      maxNotionalUsd: number;
      notionalUtilization: number;
      sink: string;
      authorized: boolean;
      verdict: string;
      violations: Array<{ code: string; message: string }>;
    };
  };
  resource_sink_span: {
    spanId: string;
    traceId: string;
    operation: string;
    sink: string;
    venue: string;
    ticker: string;
    notionalUsd: number;
    dryRun: boolean;
    verdict: string;
    triggeredGuards: string[];
    payloadSha256: string;
  };
  sha256Digest: string;
  evaluatedAt: string;
  seal: Ed25519SealSnippet;
}

export interface PolytopeApiReport {
  engine: string;
  dryRun: boolean;
  source: 'live_prediction_markets' | 'verified_fallback_snapshot' | string;
  capitalUsd: number;
  venues: {
    polymarket: { live: boolean; count: number };
    kalshi: { live: boolean; count: number };
  };
  matchedLiveNodeCount: number;
  violationsBefore: number;
  violationsAfter: number;
  coherenceEdgeBps: number;
  crowdingR0Before: number;
  crowdingR0After: number;
  verdict: string;
  seal: Ed25519SealSnippet;
}

export interface PreMortemApiReport {
  engine: string;
  dryRun: boolean;
  actionId: string;
  epitopeKey: string;
  verdict: 'COMMIT_ALLOWED' | 'VETOED_PRE_EXECUTION' | 'QUARANTINE_VERIFIER' | string;
  sImmune: number;
  dKlUnseen: number;
  cepAudit: {
    status: string;
    cepViolation: boolean;
  };
  seal: Ed25519SealSnippet;
}

export type ShadowVenue = 'polymarket' | 'kalshi';
export type ShadowMarketStructure = 'BINARY_COMPLETENESS' | 'MULTI_OUTCOME_SIMPLEX';
export type ShadowStrategy = 'BUY_ALL_ASK' | 'SELL_ALL_BID';
export type ShadowMarketCategory =
  | 'standard'
  | 'crypto'
  | 'crypto_other'
  | 'econ'
  | 'politics'
  | 'elections'
  | 'finance'
  | 'tech'
  | 'weather'
  | 'mentions'
  | 'geopolitics'
  | 'macro'
  | 'sports';
export type ShadowWordingRisk = 'LOW' | 'MEDIUM' | 'HIGH_BASIS_RISK';
export type ShadowVerdict =
  | 'NET_EDGE_EXECUTABLE'
  | 'FEE_EATEN_ILLUSION'
  | 'THIN_DEPTH'
  | 'NO_ARB_COHERENT'
  | 'BASIS_RISK_TRAP';

export type RuleAuditFieldName =
  | 'sourceAgency'
  | 'cutoffTimestampUtc'
  | 'triggerPredicate'
  | 'voidSplitClause'
  | 'outcomeSetHash';

export interface RuleBasisAudit {
  ruleTextSha256: string;
  sourceAgency: string | null;
  cutoffTimestampUtc: string | null;
  triggerPredicate: string | null;
  voidSplitClause: string | null;
  outcomeSetHash: string;
  missingFields: RuleAuditFieldName[];
}

export interface ShadowStatisticalPower {
  alpha: number;
  power: number;
  zSum: number;
  nEffAtIr015: number;
  nEffAtIr020: number;
  nEffAtIr025: number;
  nEffAtIr030: number;
}

export interface ShadowCompliancePerimeter {
  ontarioPolymarketIntlStatus: 'PROHIBITED_CLOSE_ONLY_OSC_TO_2027_07_17';
  directKalshiCanadaStatus: 'RESTRICTED_DEALER_RAILS_ONLY';
  kalshiDevAgreementNotice: string;
  heartbeatWarning: string;
}

export interface ShadowLegExecution {
  outcomeLabel: string;
  tokenId: string;
  side: 'BUY' | 'SELL';
  topOfBookPrice: number;
  midPrice: number;
  spreadBps: number;
  avgFillPrice: number;
  worstLevelPrice: number;
  sharesFilled: number;
  notionalUsd: number;
  depthAvailableUsd: number;
  vwapSlippageBps: number;
  levelsConsumed: number;
  fullyFilled: boolean;
  takerFeeUsd: number;
  docFormulaFeeUsd?: number;
  onChainConservativeBuyFeeUsd?: number;
  onChainFeePenaltyUsd?: number;
  onChainFeeShares?: number;
  feeRateApplied: number;
  baseFeeEnabled: boolean;
}

export interface ShadowOpportunity {
  id: string;
  venue: ShadowVenue;
  structure: ShadowMarketStructure;
  strategy: ShadowStrategy;
  marketId: string;
  question: string;
  category: ShadowMarketCategory;
  outcomeCount: number;
  verdict: ShadowVerdict;
  clipUsd: number;
  fullyFilled: boolean;
  grossMidSum: number;
  grossMidEdgeBps: number;
  executableVwapSum: number;
  executableGrossEdgeBps: number;
  takerFeesUsd: number;
  docFormulaFeesUsd?: number;
  onChainConservativeBuyFeesUsd?: number;
  onChainFeePenaltyUsd?: number;
  takerFeeBps: number;
  netEdgeBpsAfterFees: number;
  leg2DelayBps: number;
  netEdgeBpsAfterLegHaircut: number;
  executableNetEdgeBps?: number;
  expectedNetPnlUsd: number;
  nakedLegWorstCaseLossUsd: number;
  estimatedFillProb: number;
  kellyScaleFactor: number;
  exactBinaryKellyFraction?: number;
  breakEvenLeg2FillProb?: number;
  operationalCapPct?: number;
  modifiedKellyFraction: number;
  endDateUtc?: string | null;
  expectedHoldDays?: number;
  cyclesPerMonth?: number;
  modeledMonthlyReturnPct?: number;
  negRiskPlaceholderSkipped?: boolean;
  negRiskPlaceholderSkippedCount?: number;
  negRiskNoToYesEdgeBps?: number | null;
  negRiskProtocolNote?: string | null;
  ruleAudit?: RuleBasisAudit;
  crossVenueSkewMs?: number;
  staleSkewFlag?: boolean;
  wordingRisk: ShadowWordingRisk;
  wordingTriggers: string[];
  crossVenueBufferRequiredBps: number;
  bregmanKlDivergence: number;
  minLegDepthUsd: number;
  vwapSlippageBps: number;
  volume24hUsd: number;
  bidCompletenessEdgeBps: number | null;
  legs: ShadowLegExecution[];
  rationale: string;
}

export interface ShadowVenueStatus {
  live: boolean;
  marketsFetched: number;
  booksFetched: number;
  simplexEventsScanned: number;
  latencyMs: number;
  feeModel: string;
  error?: string;
}

export interface ShadowLedgerSummary {
  scannedMarkets: number;
  binaryMarketsScanned: number;
  simplexEventsScanned: number;
  bestGrossMidEdgeBps: number;
  avgGrossMidEdgeBps: number;
  bestExecutableNetEdgeBps: number;
  executableCount: number;
  feeEatenCount: number;
  thinDepthCount: number;
  basisTrapsFlagged: number;
  highWordingRiskCount: number;
  coherentCount: number;
  totalDepthScannedUsd: number;
  totalDocFormulaFeesUsd?: number;
  totalOnChainFeePenaltyUsd?: number;
  onChainFeePenaltyUsd?: number;
  negRiskPlaceholdersSkipped?: number;
  staleSkewCount?: number;
  maxCrossVenueSkewMs?: number;
}

export interface ShadowLedgerReport {
  engine: 'frontier-alpha-polytope-shadow-l2-v2' | 'frontier-alpha-polytope-shadow-l2-v1';
  schemaVersion?: '2.0';
  dryRun: true;
  ordersPlaced: 0;
  capitalRiskedUsd: 0;
  paperTradingOnly: true;
  provesByteCommitmentOnly: true;
  source:
    | 'live_clob_l2'
    | 'partial_live_fallback'
    | 'deterministic_offline_fallback'
    | 'custom_override';
  asOfUtc: string;
  clipUsd: number;
  crossVenueSkewMs?: number;
  staleSkewFlag?: boolean;
  statisticalPower?: ShadowStatisticalPower;
  compliancePerimeter?: ShadowCompliancePerimeter;
  venues: {
    polymarket: ShadowVenueStatus;
    kalshi: ShadowVenueStatus;
  };
  summary: ShadowLedgerSummary;
  opportunities: ShadowOpportunity[];
  methodologyNotes: {
    polymarketSortRule: string;
    polymarketFeeRule: string;
    polymarketOnChainBuyFeeRule?: string;
    negRiskAsymmetryNote?: string;
    binaryLotteryKellyNote?: string;
    ruleBasisParserCitation?: string;
    kalshiDualityRule: string;
    kalshiFeeRule: string;
    basisRiskCitation: string;
    bregmanProjectionNote: string;
  };
  seal: {
    sealId: string;
    receiptId: string;
    subjectType: 'shadow_ledger_snapshot';
    issuedAt: string;
    sealedAt: string;
    subjectHash: string;
    payloadHash: string;
    algorithm: 'Ed25519';
    publicKey: string;
    signature: string;
    keyMode: 'persistent' | 'ephemeral';
    pqcReservedAlg?: 'ML-DSA-65' | string;
  };
}

export type OntarioAllowedCategory =
  | 'economic'
  | 'financial'
  | 'climate'
  | 'equity'
  | 'etf'
  | 'option';
export type OntarioAllowedVenue =
  | 'wealthsimple_predict'
  | 'ibkr_canada_forecastex'
  | 'ibkr_canada_equities'
  | 'ibkr_canada_options'
  | 'questrade_equities';
export type OntarioBlockedVenue = 'polymarket_intl' | 'kalshi_direct';
export type OntarioTicketSide = 'BUY' | 'SELL' | 'YES' | 'NO';
export type OntarioValidationVerdict =
  | 'APPROVED_PAPER_TICKET'
  | 'BLOCKED_BY_CSA_CIRO_91_307'
  | 'BLOCKED_BY_MISSION_GATE';

export interface OntarioComplianceViolation {
  code: string;
  message: string;
  citation: string;
}

export interface OntarioComplianceResult {
  allowed: boolean;
  verdict: 'COMPLIANT_ONTARIO_RAIL' | 'BLOCKED_BY_CSA_CIRO_91_307';
  jurisdiction: 'CA-ON';
  normalizedVenue: string;
  normalizedCategory: string;
  matchedProhibitedKeywords: string[];
  ruleCitations: string[];
  violations: OntarioComplianceViolation[];
  wordingRisk: ShadowWordingRisk;
  wordingTriggers: string[];
  crowdingR0: number;
}

export interface IbkrPaperOrderPayload {
  acctId: 'PAPER_DU_ONTARIO_DRYRUN';
  conidPlaceholder: string;
  secType: 'OPT_EVENT_FORECASTEX' | 'STK' | 'OPT';
  exchange: 'FORECASTX' | 'SMART';
  currency: 'USD' | 'CAD';
  symbol: string;
  side: OntarioTicketSide;
  orderType: 'LMT';
  limitPrice: number;
  quantity: number;
  notionalUsd: number;
  tif: 'DAY';
  outsideRth: false;
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
}

export interface WealthsimpleManualTicket {
  executionMode: 'MANUAL_CHECKLIST_NO_PUBLIC_API';
  apiNotice: string;
  venue: 'wealthsimple_predict';
  category: 'economic' | 'financial' | 'climate';
  contractTitle: string;
  side: OntarioTicketSide;
  targetNotionalUsd: number;
  limitPrice: number;
  estimatedContracts: number;
  manualChecklist: string[];
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
}

export interface DualLockEvaluation {
  certificateVersion: string;
  pqcReservedAlg: 'ML-DSA-65' | string;
  dualLockPassed: boolean;
  paperOnly: true;
  dryRun: true;
  provesByteCommitmentOnly: true;
  lockA: {
    gate: 'MissionFileGate';
    passed: boolean;
    verdict: string;
    missionId: string;
    venue: string;
    notionalUsd: number;
    maxNotionalUsd: number;
    violations: Array<{ code: string; message: string }>;
  };
  lockB: {
    gate: 'CSA_CIRO_91_307_AND_WORDING_CROWDING';
    passed: boolean;
    verdict: string;
    ruleCitations: string[];
    wordingRisk: ShadowWordingRisk;
    missingRuleFields: RuleAuditFieldName[];
    crowdingR0: number;
    violations: OntarioComplianceViolation[];
  };
}

export interface OntarioTicketSeal {
  sealId?: string;
  receiptId: string;
  subjectType?: string;
  issuedAt?: string;
  sealedAt: string;
  subjectHash?: string;
  payloadHash: string;
  algorithm: string;
  publicKey: string;
  signature: string;
  keyMode: 'persistent' | 'ephemeral' | string;
  pqcReservedAlg?: 'ML-DSA-65' | string;
}

export interface OntarioValidatedTicketReport {
  ticketId: string;
  venue: string;
  category: string;
  symbolOrEvent: string;
  side: OntarioTicketSide;
  notionalUsd: number;
  maxNotionalUsd: number;
  limitPrice: number | null;
  priceSource: 'live_market_data' | 'reference_fallback' | 'user_input' | 'not_applicable' | string;
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
  capitalRiskedUsd: 0;
  verdict: OntarioValidationVerdict;
  allowed: boolean;
  executionMode:
    | 'MANUAL_CHECKLIST_NO_PUBLIC_API'
    | 'IBKR_CP_PAPER_ORDER_PAYLOAD'
    | 'QUESTRADE_PAPER_ORDER_PAYLOAD'
    | 'BLOCKED'
    | string;
  rationale: string;
  compliance: OntarioComplianceResult;
  ruleAudit: RuleBasisAudit;
  wealthsimpleTicket: WealthsimpleManualTicket | null;
  ibkrOrderPayload: IbkrPaperOrderPayload | null;
  dualLock: DualLockEvaluation;
  evaluatedAtUtc: string;
  seal: OntarioTicketSeal;
}

export interface IbkrGatewayProbeStatus {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  mode: 'read_only_probe' | 'offline_paper_formatter' | string;
  gatewayHost: string | null;
  latencyMs: number;
  note: string;
}

export interface OntarioRailsSnapshotReport {
  engine: 'frontier-alpha-ontario-rails-v1';
  jurisdiction: 'CA-ON';
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
  capitalRiskedUsd: 0;
  paperTradingOnly: true;
  provesByteCommitmentOnly: true;
  asOfUtc: string;
  capitalUsd: number;
  ibkrGateway: IbkrGatewayProbeStatus;
  complianceMetadata: {
    regulatoryFramework: string[];
    allowedCategories: OntarioAllowedCategory[];
    allowedVenues: OntarioAllowedVenue[];
    blockedVenues: OntarioBlockedVenue[];
    blockedCategories: string[];
    perimeter: ShadowCompliancePerimeter;
  };
  summary: {
    approvedTicketsCount: number;
    wealthsimplePredictCount: number;
    ibkrForecastExCount: number;
    ibkrBarbellCount: number;
    blockedExamplesCount: number;
    totalPaperNotionalUsd: number;
    capitalRiskedUsd: 0;
    ordersPlaced: 0;
  };
  wealthsimplePredictTickets: OntarioValidatedTicketReport[];
  ibkrForecastExTickets: OntarioValidatedTicketReport[];
  ibkrBarbellTickets: OntarioValidatedTicketReport[];
  blockedExamples: OntarioValidatedTicketReport[];
  dualLock: DualLockEvaluation;
  seal: OntarioTicketSeal;
}

export interface ShadowLedgerApiMeta {
  timestamp?: string;
  requestId?: string;
  latencyMs?: number;
  cached?: boolean;
  paperTradingOnly?: true;
  provesByteCommitmentOnly?: true;
  pqcReservedAlg?: string;
}

export type SpectralRadarPresetId =
  | 'ai_stack_contagion'
  | 'orthogonal_balanced'
  | 'rank1_collapse';

export type SpectralRadarVerdict =
  | 'HEALTHY'
  | 'WATCH'
  | 'CONTAGION_WARNING'
  | 'RANK1_COLLAPSE';

export interface SpectralRadarApiReport {
  engine: string;
  specVersion: string;
  presetId: SpectralRadarPresetId | 'custom' | string;
  presetLabel: string;
  dryRun: true;
  paperTradingOnly: true;
  provesByteCommitmentOnly: true;
  verdict: SpectralRadarVerdict | string;
  summary: string;
  dimensions: {
    observations: number;
    factors: number;
    aspectRatioQ: number;
    matrixMode: 'correlation' | 'covariance' | string;
  };
  spectralMetrics: {
    eRank: number;
    normalizedEffectiveDim: number;
    principalShare: number;
    spectralConcentration: number;
    cSpec: number;
    cSpecMax: number;
    meanAbsCorrelation: number;
    bulkNoiseSigma2: number;
    mpLambdaMinus: number;
    mpLambdaPlus: number;
    lambda1: number;
    mpExcursionRatio: number;
    spikesAboveBulk: number;
    eigenvalues: number[];
    spectrum: Array<{
      index: number;
      eigenvalue: number;
      explainedVariancePct: number;
      aboveMarchenkoPastur: boolean;
      loadingTopFactor: string;
      loadingTopAbsWeight: number;
    }>;
  };
  rmsSpreadIllusion: {
    currentRmsVolPct: number;
    baselineRmsVolPct: number;
    scalarVolRatio: number;
    scalarVolNearBaseline: boolean;
    spectralStressHigh: boolean;
    rmsSpreadIllusionDetected: boolean;
    volSpikeObserved: boolean;
    leadTimeBarsBeforeVolSpike: number;
    rollingWindow: number;
  };
  rankPerDollar: Array<{
    factor: string;
    family: string;
    allocationUsd: number;
    weightPct: number;
    eRankWithout: number;
    marginalEffectiveRank: number;
    rankPerDollar: number;
    rankPer100kUsd: number;
    pruneCandidate: boolean;
  }>;
  pruneCandidates: Array<{
    factor: string;
    family: string;
    marginalEffectiveRank: number;
    rankPer100kUsd: number;
  }>;
  sha256Digest: string;
  evaluatedAt: string;
  seal: {
    sealId: string;
    receiptId: string;
    subjectType: string;
    issuedAt: string;
    sealedAt: string;
    subjectHash: string;
    payloadHash: string;
    algorithm: string;
    publicKey: string;
    signature: string;
    keyMode?: 'persistent' | 'ephemeral' | string;
  };
}

type SpectralSealVerifyState = 'pending' | 'verified' | 'failed' | 'unverified';
type RnSealVerifyState = 'idle' | 'pending' | 'verified' | 'failed' | 'unverified';

export type RnKernelScenarioId =
  | 'single_sensor_nullspace'
  | 'joint_nullspace_collapse'
  | 'prior_healing_anomaly'
  | 'l2_orderbook_nullspace';

export type RnKernelActionVerdict = 'ESCALATE_ANOMALY' | 'QUARANTINE_NULLSPACE' | 'ALLOW';

export interface RnKernelHideabilityEntry {
  id: string;
  label: string;
  vector: number[];
  rho: number;
  nullspaceEnergy: number;
  classification: 'HIDEABLE_IN_NULLSPACE' | 'WEAKLY_OBSERVABLE' | 'EVIDENCED' | string;
}

export interface RnKernelOrthogonalSensorRank {
  id: string;
  label: string;
  costUsd: number;
  deltaLogdet: number;
  gainPerUsd: number;
  gainPer1kUsd: number;
  nullspaceOverlap: number;
  projectedRankGain: number;
  rationale: string;
}

export interface RnKernelScenarioOverview {
  id: RnKernelScenarioId;
  label: string;
  shortLabel: string;
  description: string;
  actionVerdict: RnKernelActionVerdict;
  eer: number;
  pfr: number;
  rank: number;
  nullity: number;
  stateDim: number;
  conditionNumber: number | null;
  dfs: number;
  bayesianPrecisionShare: number;
  chi2Red: number;
  psdW2: number;
  anomalyTriggered: boolean;
  antiPriorHealingLocked: boolean;
  hideableCount: number;
  nextOrthogonalSensorId: string | null;
  nextOrthogonalSensorLabel: string | null;
}

export interface RnKernelApiReport {
  schemaVersion: string;
  engine: string;
  scenarioId: RnKernelScenarioId | 'custom' | string;
  scenarioLabel: string;
  description: string;
  dryRun: true;
  paperTradingOnly: true;
  ordersPlaced: 0;
  provesByteCommitmentOnly: true;
  pqcReservedAlg: string;
  actionVerdict: RnKernelActionVerdict;
  verdictReasons: string[];
  summary: string;
  dimensions: {
    stateDim: number;
    sensorCount: number;
    totalObsDim: number;
    candidateCount: number;
  };
  featureNames: string[];
  eer: number;
  pfr: number;
  eerMode: 'probe_direction' | 'isotropic_subspace' | string;
  rank: number;
  nullity: number;
  conditionNumber: number | null;
  hessianConditionNumber: number | null;
  dfs: number;
  bayesianPrecisionShare: number;
  chi2Red: number;
  psdW2: number;
  psdMeanShiftNorm: number;
  psdBuresCovTerm: number;
  sensorRanks: Array<{
    id: string;
    label: string;
    obsDim: number;
    rank: number;
    nullity: number;
  }>;
  hideabilityScores: RnKernelHideabilityEntry[];
  hideableCount: number;
  weaklyObservableCount: number;
  evidencedCount: number;
  anomalyAnchor: {
    triggered: boolean;
    chi2Stat: number;
    dof: number;
    chi2Red: number;
    maxAbsZ: number;
    chi2Threshold: number;
    zThreshold: number;
    antiPriorHealingLocked: boolean;
    flaggedIndices: number[];
    flaggedLabels: string[];
    hasObservations: boolean;
  };
  nextOrthogonalSensor: RnKernelOrthogonalSensorRank | null;
  candidateRankings: RnKernelOrthogonalSensorRank[];
  sha256Digest: string;
  evaluatedAt: string;
  scenarios?: RnKernelScenarioOverview[];
  scenarioReports?: Record<string, Omit<RnKernelApiReport, 'seal' | 'scenarios' | 'scenarioReports'>>;
  seal: {
    sealId: string;
    receiptId: string;
    subjectType: string;
    issuedAt: string;
    sealedAt: string;
    subjectHash: string;
    payloadHash: string;
    algorithm: string;
    publicKey: string;
    signature: string;
    keyMode?: 'persistent' | 'ephemeral' | string;
    pqcReservedAlg?: string;
  };
}

const RN_KERNEL_SCENARIO_OPTIONS: ReadonlyArray<{ id: RnKernelScenarioId; shortLabel: string }> = [
  { id: 'single_sensor_nullspace', shortLabel: 'Single Sensor Nullspace' },
  { id: 'joint_nullspace_collapse', shortLabel: 'Joint Nullspace Collapse' },
  { id: 'prior_healing_anomaly', shortLabel: 'Prior Healing Anomaly' },
  { id: 'l2_orderbook_nullspace', shortLabel: 'L2->L3 Orderbook Nullspace' },
];

function rnVerdictBadgeClass(verdict: string): string {
  if (verdict === 'ESCALATE_ANOMALY') {
    return 'border-rose-400/55 bg-rose-500/20 text-rose-100';
  }
  if (verdict === 'QUARANTINE_NULLSPACE') {
    return 'border-amber-400/55 bg-amber-500/20 text-amber-100';
  }
  return 'border-emerald-400/55 bg-emerald-500/20 text-emerald-100';
}

function rnHideabilityBadgeClass(classification: string): string {
  if (classification === 'HIDEABLE_IN_NULLSPACE') {
    return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
  }
  if (classification === 'WEAKLY_OBSERVABLE') {
    return 'border-amber-400/45 bg-amber-500/15 text-amber-200';
  }
  return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200';
}

type PanelViewTab = 'overview' | 'shadow-ledger' | 'ontario-rails' | 'rn-kernel';
type FalsificationPresetId = 'dead-salmon' | 'crowded-clone' | 'orthogonal-alpha';
type GlossaryTermId = 'har-rv' | 'kim-jo-bn' | 'bh-fdr' | 'crowding-r0';
type SleeveFilter = 'all' | 'core-equity' | 'defensive-reserve';
type BlotterSortKey = 'weight' | 'allocatedUsd' | 'ticker';
type SortDirection = 'asc' | 'desc';

interface GlossaryEntry {
  id: GlossaryTermId;
  label: string;
  definition: string;
}

interface FalsificationPreset {
  id: FalsificationPresetId;
  label: string;
  summary: string;
  payload: {
    adjustments: Record<string, number>;
    factorSeries: Record<string, number[]>;
    alpha: number;
    permutations: number;
    seed: number;
    centerScores: boolean;
    enableCrowdingQuarantine: boolean;
    crowdingCorrCap: number;
  };
}

interface ToastNotification {
  id: number;
  tone: 'success' | 'info' | 'warning';
  message: string;
}

const CAPITAL_PRESETS: ReadonlyArray<{ label: string; value: number }> = [
  { label: '$25K', value: 25000 },
  { label: '$50K', value: 50000 },
  { label: '$100K', value: 100000 },
  { label: '$250K', value: 250000 },
];

const SHADOW_CLIP_PRESETS: ReadonlyArray<{ label: string; value: number }> = [
  { label: '$100', value: 100 },
  { label: '$500', value: 500 },
  { label: '$1,000', value: 1000 },
  { label: '$2,500', value: 2500 },
];

function shadowVerdictBadgeClass(verdict: ShadowVerdict): string {
  switch (verdict) {
    case 'NET_EDGE_EXECUTABLE':
      return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200';
    case 'FEE_EATEN_ILLUSION':
      return 'border-amber-400/45 bg-amber-500/15 text-amber-200';
    case 'THIN_DEPTH':
      return 'border-sky-400/45 bg-sky-500/15 text-sky-200';
    case 'BASIS_RISK_TRAP':
      return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
    case 'NO_ARB_COHERENT':
    default:
      return 'border-white/15 bg-white/10 text-gray-200';
  }
}

function shadowWordingBadgeClass(risk: ShadowWordingRisk): string {
  switch (risk) {
    case 'HIGH_BASIS_RISK':
      return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
    case 'MEDIUM':
      return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
    case 'LOW':
    default:
      return 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200';
  }
}

function formatSignedBps(val: number): string {
  const rounded = Number.isFinite(val) ? val : 0;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(0)}`;
}

function formatExactUsd(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatProbPct(val: number | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 'n/a';
  return `${(val * 100).toFixed(1)}%`;
}

function ontarioVerdictBadgeClass(verdict: OntarioValidationVerdict): string {
  switch (verdict) {
    case 'APPROVED_PAPER_TICKET':
      return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200';
    case 'BLOCKED_BY_CSA_CIRO_91_307':
      return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
    case 'BLOCKED_BY_MISSION_GATE':
    default:
      return 'border-amber-400/45 bg-amber-500/15 text-amber-200';
  }
}

function ontarioVenueLabel(venue: string): string {
  switch (venue) {
    case 'wealthsimple_predict':
      return 'Wealthsimple Predict';
    case 'ibkr_canada_forecastex':
      return 'IBKR CA / ForecastEx';
    case 'ibkr_canada_equities':
      return 'IBKR CA Equities';
    case 'ibkr_canada_options':
      return 'IBKR CA Options';
    case 'questrade_equities':
      return 'Questrade Equities';
    case 'polymarket_intl':
      return 'Polymarket Intl';
    case 'kalshi_direct':
      return 'Kalshi Direct';
    default:
      return venue;
  }
}

const ONTARIO_VENUE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'ibkr_canada_forecastex', label: 'IBKR Canada / ForecastEx (event)' },
  { value: 'wealthsimple_predict', label: 'Wealthsimple Predict (manual checklist)' },
  { value: 'ibkr_canada_equities', label: 'IBKR Canada Equities' },
  { value: 'ibkr_canada_options', label: 'IBKR Canada Options' },
  { value: 'questrade_equities', label: 'Questrade Equities' },
  { value: 'polymarket_intl', label: 'Polymarket Intl (blocked OSC)' },
  { value: 'kalshi_direct', label: 'Kalshi Direct (restricted CA)' },
];

const ONTARIO_CATEGORY_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'economic', label: 'economic' },
  { value: 'financial', label: 'financial' },
  { value: 'climate', label: 'climate' },
  { value: 'equity', label: 'equity' },
  { value: 'etf', label: 'etf' },
  { value: 'option', label: 'option' },
  { value: 'sports', label: 'sports (blocked 91-307)' },
  { value: 'entertainment', label: 'entertainment (blocked 91-307)' },
];

const ONTARIO_SIDE_OPTIONS: ReadonlyArray<OntarioTicketSide> = ['YES', 'NO', 'BUY', 'SELL'];

const DEFAULT_RULE_AUDIT_FIELDS: ReadonlyArray<{
  key: RuleAuditFieldName;
  label: string;
}> = [
  { key: 'sourceAgency', label: 'sourceAgency' },
  { key: 'cutoffTimestampUtc', label: 'cutoffTimestampUtc' },
  { key: 'triggerPredicate', label: 'triggerPredicate' },
  { key: 'voidSplitClause', label: 'voidSplitClause' },
  { key: 'outcomeSetHash', label: 'outcomeSetHash' },
];

function RuleAuditPillStrip({
  audit,
  testId,
}: {
  audit: RuleBasisAudit;
  testId?: string;
}) {
  return (
    <div data-testid={testId} className="flex flex-wrap items-center gap-1.5 min-w-0">
      {DEFAULT_RULE_AUDIT_FIELDS.map(({ key, label }) => {
        const raw = audit[key];
        const isMissing = !raw || audit.missingFields.includes(key);
        const displayVal =
          key === 'outcomeSetHash' && typeof raw === 'string' && raw.length > 12
            ? raw.slice(0, 12)
            : raw ?? 'MISSING';
        return (
          <span
            key={key}
            className={`mono text-[9px] px-2 py-0.5 rounded border max-w-full break-all ${
              isMissing
                ? 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                : 'border-sky-400/30 bg-sky-500/10 text-sky-100'
            }`}
          >
            <span className="text-gray-400">{label}:</span>{' '}
            <span className={isMissing ? 'font-semibold text-amber-200' : 'text-gray-100'}>
              {displayVal}
            </span>
          </span>
        );
      })}
    </div>
  );
}

const GLOSSARY_ENTRIES: ReadonlyArray<GlossaryEntry> = [
  {
    id: 'har-rv',
    label: 'HAR-RV',
    definition:
      'Heterogeneous Autoregressive Realized Volatility blends 1d, 4d, 16d, and 64d trailing shocks to scale equity exposure smoothly with zero look-ahead.',
  },
  {
    id: 'kim-jo-bn',
    label: 'Kim-Jo B_n',
    definition:
      'Finite-sample point-process burstiness index (-1 periodic, 0 Poisson, +1 clustered bursts). Values above +0.16 alongside high 21d shock density trigger a defensive haircut.',
  },
  {
    id: 'bh-fdr',
    label: 'BH-FDR',
    definition:
      'Benjamini-Hochberg False Discovery Rate step-up correction combined with sign-flip permutations and a zero-signal Dead-Salmon decoy control at alpha = 0.05.',
  },
  {
    id: 'crowding-r0',
    label: 'Crowding R0=0',
    definition:
      'Epidemiological crowding index counting correlated clone pairs above correlation cap r. Greedy quarantine isolates weaker clones until residual R0 drops to 0.00.',
  },
];

const SLEEVE_FILTERS: ReadonlyArray<{ id: SleeveFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'core-equity', label: 'Core Equity' },
  { id: 'defensive-reserve', label: 'Defensive Reserve' },
];

const DARWIN_DECK_URL = 'https://darwin.metaventionsai.com';
const DARWIN_FRONTIER_V2_URL = 'https://darwin.metaventionsai.com/#frontier-v2';
const EFFECTIVE_BETS_DARWIN = 2.82;
const EFFECTIVE_BETS_BASELINE = 1.74;
const BN_DEFENSIVE_THRESHOLD = 0.16;

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/85 focus-visible:ring-offset-1 focus-visible:ring-offset-black';

const TOMOGRAPHY_PRESETS: ReadonlyArray<{
  id: TomographyPresetId;
  shortLabel: string;
  label: string;
  hint: string;
}> = [
  {
    id: 'healthy_regime',
    shortLabel: 'Healthy Regime',
    label: 'Healthy Multi-Factor Regime',
    hint: 'Orthogonal factor spectrum, full constraint rank, anchored rollout, clear MAST-4, and authorized mission.',
  },
  {
    id: 'silent_rank_collapse',
    shortLabel: 'Silent Rank Collapse',
    label: 'Silent Factor Rank Collapse',
    hint: 'Flat scalar PnL masking rank-1 crowding, redundant check clones, and off-manifold rollout drift.',
  },
  {
    id: 'livelock_mast4',
    shortLabel: 'MAST-4 Livelock',
    label: 'Execution Livelock (MAST-4)',
    hint: 'Repeated identical order retry persisting across 4 compaction cycles with stagnant state hash.',
  },
  {
    id: 'mission_breach',
    shortLabel: 'Mission Breach',
    label: 'Notional Mission Breach',
    hint: 'Oversized $185K order on disallowed ticker targeting forbidden live broker sink.',
  },
];

function tomographyVerdictBadgeClass(verdict: string): string {
  switch (verdict) {
    case 'COMMIT_ALLOWED':
      return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200';
    case 'QUARANTINE_COLLAPSE':
      return 'border-amber-400/45 bg-amber-500/15 text-amber-200';
    case 'HALT_LIVELOCK_MAST4':
    case 'VETO_MISSION_BREACH':
      return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
    default:
      return 'border-white/15 bg-white/10 text-gray-200';
  }
}

const SPECTRAL_RADAR_PRESETS: ReadonlyArray<{
  id: SpectralRadarPresetId;
  shortLabel: string;
  hint: string;
}> = [
  {
    id: 'ai_stack_contagion',
    shortLabel: 'AI Stack Contagion',
    hint: '3 synchronizing AI power factors plus moderate macro factor and orthogonal gold hedge at steady RMS vol.',
  },
  {
    id: 'orthogonal_balanced',
    shortLabel: 'Orthogonal Balanced',
    hint: '5 independent factor streams staying inside the Marchenko-Pastur bulk edge with near-zero C_spec.',
  },
  {
    id: 'rank1_collapse',
    shortLabel: 'Rank-1 Collapse',
    hint: 'Hidden rank-1 crowding across all factor families while scalar volatility remains near baseline.',
  },
];

function spectralVerdictBadgeClass(verdict: string): string {
  switch (verdict) {
    case 'HEALTHY':
      return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200';
    case 'WATCH':
      return 'border-sky-400/45 bg-sky-500/15 text-sky-200';
    case 'CONTAGION_WARNING':
      return 'border-amber-400/45 bg-amber-500/15 text-amber-200';
    case 'RANK1_COLLAPSE':
      return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
    default:
      return 'border-white/15 bg-white/10 text-gray-200';
  }
}

interface SpectralEigenvalueChartProps {
  eigenvalues: number[];
  mpLambdaPlus: number;
  factorCount: number;
}

function SpectralEigenvalueChart({
  eigenvalues,
  mpLambdaPlus,
  factorCount,
}: SpectralEigenvalueChartProps) {
  const safeEigs = eigenvalues.length > 0 ? eigenvalues : [0];
  const maxVal = Math.max(mpLambdaPlus * 1.25, ...safeEigs, 1.5);
  const svgW = 640;
  const svgH = 186;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const baseY = padT + plotH;

  const mpY = clamp(baseY - (mpLambdaPlus / maxVal) * plotH, padT, baseY);
  const slotW = plotW / safeEigs.length;
  const barW = Math.min(72, Math.max(18, slotW * 0.56));

  return (
    <div
      className="rounded-lg p-3 border"
      style={{
        background: 'rgba(5, 5, 8, 0.72)',
        borderColor: 'rgba(255, 255, 255, 0.08)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
          Eigenvalue Spectrum vs Marchenko-Pastur Edge
        </p>
        <p className="mono text-[10px] text-gray-400 tabular-nums">
          lambda_+ = <strong className="text-amber-200">{mpLambdaPlus.toFixed(2)}</strong> · p ={' '}
          <strong className="text-gray-200">{factorCount}</strong>
        </p>
      </div>
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Eigenvalue spectrum bar chart with Marchenko-Pastur edge at ${mpLambdaPlus.toFixed(2)}`}
        data-testid="spectral-radar-svg-chart"
      >
        <title>Eigenvalue Spectrum and Marchenko-Pastur Upper Bulk Edge</title>
        <defs>
          <linearGradient id="spectral-bulk-bar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--brand-cyan)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--brand-amethyst)" stopOpacity="0.65" />
          </linearGradient>
          <linearGradient id="spectral-spike-bar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--brand-magenta)" stopOpacity="0.96" />
            <stop offset="100%" stopColor="var(--brand-gold)" stopOpacity="0.72" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0, 0.5, 1].map((frac) => {
          const y = baseY - frac * plotH;
          const labelVal = (frac * maxVal).toFixed(1);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={svgW - padR}
                y2={y}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                fill="rgba(156,163,175,0.85)"
                fontSize="10"
                fontFamily="monospace"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {/* Eigenvalue bars */}
        {safeEigs.map((val, idx) => {
          const h = Math.max(3, (Math.max(0, val) / maxVal) * plotH);
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const y = baseY - h;
          const isSpike = val > mpLambdaPlus + 1e-9;
          return (
            <g key={idx}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx="4"
                fill={isSpike ? 'url(#spectral-spike-bar)' : 'url(#spectral-bulk-bar)'}
              />
              <text
                x={x + barW / 2}
                y={Math.max(12, y - 5)}
                textAnchor="middle"
                fill={isSpike ? 'var(--brand-magenta)' : 'var(--brand-cyan)'}
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
              >
                {val.toFixed(2)}
              </text>
              <text
                x={x + barW / 2}
                y={baseY + 18}
                textAnchor="middle"
                fill="rgba(209,213,219,0.9)"
                fontSize="10"
                fontFamily="monospace"
              >
                {`L${idx + 1}`}
              </text>
            </g>
          );
        })}

        {/* Marchenko-Pastur upper bulk edge line */}
        <line
          x1={padL}
          y1={mpY}
          x2={svgW - padR}
          y2={mpY}
          stroke="var(--brand-gold)"
          strokeWidth="1.5"
          strokeDasharray="6 4"
        />
        <text
          x={svgW - padR}
          y={Math.max(12, mpY - 5)}
          textAnchor="end"
          fill="var(--brand-gold)"
          fontSize="10"
          fontWeight="600"
          fontFamily="monospace"
        >
          {`MP lambda_+ ${mpLambdaPlus.toFixed(2)}`}
        </text>
      </svg>
    </div>
  );
}

const FALSIFICATION_PRESETS: ReadonlyArray<FalsificationPreset> = [
  {
    id: 'dead-salmon',
    label: 'Dead-Salmon Noise',
    summary: '4 zero-mean alternating noise streams checked against BH-FDR and synthetic decoy null.',
    payload: {
      adjustments: {
        noise_alpha_1: 0.002,
        noise_alpha_2: -0.003,
        noise_alpha_3: 0.001,
        noise_alpha_4: -0.002,
      },
      factorSeries: {
        noise_alpha_1: [0.012, -0.011, 0.009, -0.01, 0.013, -0.012, 0.008, -0.009, 0.011, -0.01, 0.01, -0.011],
        noise_alpha_2: [-0.014, 0.015, -0.012, 0.011, -0.013, 0.014, -0.01, 0.012, -0.011, 0.01, -0.012, 0.011],
        noise_alpha_3: [0.008, -0.009, 0.011, -0.012, 0.007, -0.008, 0.01, -0.009, 0.009, -0.01, 0.008, -0.007],
        noise_alpha_4: [-0.01, 0.009, -0.008, 0.011, -0.012, 0.01, -0.009, 0.008, -0.011, 0.012, -0.009, 0.01],
      },
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      centerScores: true,
      enableCrowdingQuarantine: true,
      crowdingCorrCap: 0.75,
    },
  },
  {
    id: 'crowded-clone',
    label: 'Crowded Clone R0=1.25 -> 0',
    summary: 'Correlated clone pair triggers Crowding Quarantine (r > 0.75) to drive R0 from 1.25 down to 0.',
    payload: {
      adjustments: {
        power_grid_lead: 0.14,
        power_grid_clone: 0.13,
        gold_tail_hedge: 0.11,
      },
      factorSeries: {
        power_grid_lead: [0.032, 0.028, 0.041, 0.035, 0.029, 0.044, 0.031, 0.038, 0.027, 0.042, 0.033, 0.039],
        power_grid_clone: [0.031, 0.026, 0.04, 0.035, 0.027, 0.043, 0.03, 0.037, 0.028, 0.041, 0.032, 0.037],
        gold_tail_hedge: [0.036, 0.021, 0.018, 0.042, 0.039, 0.016, 0.037, 0.02, 0.043, 0.019, 0.038, 0.022],
      },
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      centerScores: true,
      enableCrowdingQuarantine: true,
      crowdingCorrCap: 0.75,
    },
  },
  {
    id: 'orthogonal-alpha',
    label: 'Orthogonal Alpha',
    summary: '3 uncorrelated chokepoint factors pass BH-FDR with zero crowding clones and decoy blocked.',
    payload: {
      adjustments: {
        gld_monetary_hedge: 0.14,
        dc_thermal_chokepoint: 0.12,
        optical_switch_ems: 0.11,
      },
      factorSeries: {
        gld_monetary_hedge: [0.042, 0.018, 0.041, 0.019, 0.043, 0.017, 0.04, 0.02, 0.044, 0.018, 0.041, 0.019],
        dc_thermal_chokepoint: [0.022, 0.024, 0.046, 0.045, 0.021, 0.023, 0.047, 0.044, 0.02, 0.025, 0.048, 0.043],
        optical_switch_ems: [0.045, 0.044, 0.043, 0.02, 0.019, 0.021, 0.046, 0.045, 0.044, 0.018, 0.02, 0.022],
      },
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      centerScores: true,
      enableCrowdingQuarantine: true,
      crowdingCorrCap: 0.75,
    },
  },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatUsd(val: number): string {
  return `$${Math.round(val).toLocaleString('en-US')}`;
}

function formatShares(holding: DarwinHolding): string {
  if (typeof holding.estShares === 'number' && Number.isFinite(holding.estShares)) {
    return holding.estShares.toFixed(2);
  }
  if (holding.lastPrice !== null && holding.lastPrice > 0) {
    return (holding.allocatedUsd / holding.lastPrice).toFixed(2);
  }
  return '-';
}

function isDefensiveSleeveHolding(holding: DarwinHolding): boolean {
  return holding.tier === 'MACRO_HEDGE' || holding.ticker === 'SHY';
}

function sleeveChipClass(tier: string): string {
  switch (tier) {
    case 'MACRO_HEDGE':
      return 'border-amber-400/35 bg-amber-500/15 text-amber-200';
    case 'CORE_STACK':
      return 'border-purple-400/40 bg-purple-500/15 text-purple-200';
    case 'TIER_1':
      return 'border-sky-400/40 bg-sky-500/15 text-sky-200';
    case 'TIER_4':
      return 'border-teal-400/40 bg-teal-500/15 text-teal-200';
    default:
      return 'border-white/15 bg-white/10 text-gray-200';
  }
}

function formatSleeveLabel(tier: string): string {
  return tier.replace(/_/g, ' ');
}

function buildPlainEnglishRegimeVerdict(
  status: 'RISK_ON_VOL_MANAGED' | 'DEFENSIVE_HAIRCUT',
  harVolPct: number,
  burstinessBn: number,
  grossPct: number,
  reservePct: number
): string {
  const bnLabel = `${burstinessBn >= 0 ? '+' : ''}${burstinessBn.toFixed(2)}`;
  if (status === 'DEFENSIVE_HAIRCUT') {
    return `HAR-RV vol (${harVolPct.toFixed(1)}%) and clustered shock burstiness (B_n ${bnLabel}) trigger a defensive haircut: cap equity at ${grossPct}% and park ${reservePct}% in GLD/SHY reserve (dryRun: true).`;
  }
  if (reservePct > 0) {
    return `Shock burstiness remains contained (B_n ${bnLabel}) while HAR-RV (${harVolPct.toFixed(1)}%) guides continuous vol scaling: hold ${grossPct}% equity and ${reservePct}% GLD/SHY cushion (dryRun: true).`;
  }
  return `Volatility (${harVolPct.toFixed(1)}%) and shock burstiness (B_n ${bnLabel}) remain calm: maintain full 100% Chokepoint Barbell equity sizing (dryRun: true).`;
}

function buildPlainEnglishFalsificationSummary(params: {
  verdict: string;
  passedCount: number;
  rejectedCount: number;
  decoyPassed: boolean;
  r0Before: number;
  r0After: number;
  quarantinedCount: number;
}): string {
  const totalTested = params.passedCount + params.rejectedCount;
  const decoyPhrase = params.decoyPassed
    ? 'Synthetic Dead-Salmon decoy leaked (gate halted).'
    : '1 synthetic Dead-Salmon decoy blocked (0 false discoveries).';

  let crowdingPhrase: string;
  if (params.r0Before > 0 && params.r0After === 0) {
    crowdingPhrase = `Crowding Quarantine isolated ${params.quarantinedCount} correlated clone${params.quarantinedCount === 1 ? '' : 's'}, driving residual R0 from ${params.r0Before.toFixed(2)} to 0.00.`;
  } else if (params.r0After === 0) {
    crowdingPhrase = 'Zero correlated clone pairs exceeded cap (crowding R0 held at 0.00).';
  } else {
    crowdingPhrase = `Residual crowding R0 stands at ${params.r0After.toFixed(2)} (from ${params.r0Before.toFixed(2)}).`;
  }

  if (params.verdict === 'VERIFIED' && params.passedCount > 0) {
    return `${params.passedCount} of ${totalTested} orthogonal signal${params.passedCount === 1 ? '' : 's'} survived BH-FDR gating. ${decoyPhrase} ${crowdingPhrase}`;
  }
  return `0 of ${totalTested} candidate signals survived BH-FDR gating (blocked as noise). ${decoyPhrase} ${crowdingPhrase}`;
}

interface Phase2BGaugeProps {
  harVolPct: number;
  q90SpyAbsReturn?: number;
  burstinessBn: number;
  shockDensity21d: number;
  recentShockCount126d?: number;
  isDefensive: boolean;
}

function Phase2BDualMetricGauge({
  harVolPct,
  q90SpyAbsReturn,
  burstinessBn,
  shockDensity21d,
  recentShockCount126d,
  isDefensive,
}: Phase2BGaugeProps) {
  const q90Daily = q90SpyAbsReturn ?? 0.012;
  const q90AnnualizedVolPct = Number((q90Daily * Math.sqrt(252) * 100).toFixed(1));
  const maxVol = Math.max(40, Math.ceil(Math.max(harVolPct, q90AnnualizedVolPct) / 5) * 5 + 5);

  const trackX = 16;
  const trackW = 492;

  const volRatio = clamp(harVolPct / maxVol, 0, 1);
  const q90Ratio = clamp(q90AnnualizedVolPct / maxVol, 0, 1);
  const volBarW = Math.max(4, volRatio * trackW);
  const q90X = trackX + q90Ratio * trackW;
  const volAboveQ90 = harVolPct >= q90AnnualizedVolPct;

  const bnClamped = clamp(burstinessBn, -1, 1);
  const bnZeroX = trackX + trackW * 0.5;
  const bnThresholdX = trackX + ((BN_DEFENSIVE_THRESHOLD + 1) / 2) * trackW;
  const bnValueX = trackX + ((bnClamped + 1) / 2) * trackW;
  const bnBarX = Math.min(bnZeroX, bnValueX);
  const bnBarW = Math.max(3, Math.abs(bnValueX - bnZeroX));
  const bnTriggered = burstinessBn > BN_DEFENSIVE_THRESHOLD;

  return (
    <div
      className="rounded-xl p-4 border"
      style={{
        background: 'rgba(5, 5, 8, 0.72)',
        borderColor: 'rgba(255, 255, 255, 0.09)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="mono text-[10px] tracking-[0.22em] uppercase text-gray-400">
          Phase 2B Dual-Metric Telemetry Gauge
        </p>
        <div className="flex flex-wrap items-center gap-3 mono text-[10px] text-gray-400 tabular-nums">
          <span>
            21d Shock Density:{' '}
            <strong className="text-gray-200">{(shockDensity21d * 100).toFixed(1)}%</strong>
          </span>
          {typeof recentShockCount126d === 'number' && (
            <span>
              126d Shocks: <strong className="text-gray-200">{recentShockCount126d}</strong>
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 640 162"
        className="w-full h-auto block"
        role="img"
        aria-label={`Phase 2B Dual-Metric Gauge: HAR-RV annualized volatility ${harVolPct.toFixed(2)}% versus q90 shock threshold ${q90AnnualizedVolPct.toFixed(1)}%, and Kim-Jo burstiness index ${burstinessBn.toFixed(4)}`}
        data-testid="phase2b-svg-gauge"
      >
        <title>Phase 2B HAR-RV Annualized Volatility and Kim-Jo Burstiness Gauge</title>
        <defs>
          <linearGradient id="darwin-har-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-amethyst)" />
            <stop offset="65%" stopColor="var(--brand-cyan)" />
            <stop offset="100%" stopColor="var(--brand-teal)" />
          </linearGradient>
          <linearGradient id="darwin-har-alert" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-amethyst)" />
            <stop offset="70%" stopColor="var(--brand-magenta)" />
            <stop offset="100%" stopColor="var(--chart-accent)" />
          </linearGradient>
          <linearGradient id="darwin-bn-burst" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-amethyst)" />
            <stop offset="100%" stopColor="var(--chart-accent)" />
          </linearGradient>
          <linearGradient id="darwin-bn-calm" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-cyan)" />
            <stop offset="100%" stopColor="var(--brand-teal)" />
          </linearGradient>
        </defs>

        {/* Track 1: HAR-RV Annualized Vol vs q90 Shock Threshold */}
        <text
          x={trackX}
          y="16"
          fill="rgb(209, 213, 219)"
          fontSize="11"
          fontFamily="var(--font-mono)"
          letterSpacing="0.08em"
        >
          HAR-RV ANNUALIZED VOL vs q90 SHOCK ({q90AnnualizedVolPct.toFixed(1)}% / |r| {(q90Daily * 100).toFixed(2)}%)
        </text>
        <text
          x="624"
          y="16"
          textAnchor="end"
          fill={volAboveQ90 ? 'var(--chart-accent)' : 'var(--brand-cyan)'}
          fontSize="13"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {harVolPct.toFixed(2)}%
        </text>

        <rect
          x={trackX}
          y="26"
          width={trackW}
          height="18"
          rx="9"
          fill="rgba(255, 255, 255, 0.06)"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="1"
        />
        <rect
          x={q90X}
          y="27"
          width={Math.max(0, trackX + trackW - q90X)}
          height="16"
          rx="6"
          fill="rgba(251, 191, 36, 0.12)"
        />
        <rect
          x={trackX}
          y="27"
          width={volBarW}
          height="16"
          rx="8"
          fill={volAboveQ90 ? 'url(#darwin-har-alert)' : 'url(#darwin-har-grad)'}
        />
        <line
          x1={q90X}
          y1="21"
          x2={q90X}
          y2="49"
          stroke="var(--brand-gold)"
          strokeWidth="2"
          strokeDasharray="3 2"
        />
        <circle
          cx={trackX + volBarW}
          cy="35"
          r="5"
          fill="rgb(243, 244, 246)"
          stroke={volAboveQ90 ? 'var(--chart-accent)' : 'var(--brand-cyan)'}
          strokeWidth="2"
        />
        <text x={trackX} y="62" fill="rgb(156, 163, 175)" fontSize="10" fontFamily="var(--font-mono)">
          0%
        </text>
        <text
          x={q90X}
          y="62"
          textAnchor="middle"
          fill="var(--brand-gold)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          q90 {q90AnnualizedVolPct.toFixed(1)}%
        </text>
        <text
          x={trackX + trackW}
          y="62"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          {maxVol}%
        </text>
        <text
          x="624"
          y="40"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          {volAboveQ90 ? 'ABOVE q90' : 'BELOW q90'}
        </text>

        <line
          x1={trackX}
          y1="78"
          x2="624"
          y2="78"
          stroke="rgba(255, 255, 255, 0.07)"
          strokeWidth="1"
        />

        {/* Track 2: Kim-Jo B_n Burstiness Index (-1 to +1) */}
        <text
          x={trackX}
          y="98"
          fill="rgb(209, 213, 219)"
          fontSize="11"
          fontFamily="var(--font-mono)"
          letterSpacing="0.08em"
        >
          KIM-JO BURSTINESS INDEX B_n (-1 PERIODIC TO +1 CLUSTERED)
        </text>
        <text
          x="624"
          y="98"
          textAnchor="end"
          fill={bnTriggered ? 'var(--chart-accent)' : 'var(--brand-cyan)'}
          fontSize="13"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {burstinessBn >= 0 ? '+' : ''}
          {burstinessBn.toFixed(4)}
        </text>

        <rect
          x={trackX}
          y="108"
          width={trackW}
          height="18"
          rx="9"
          fill="rgba(255, 255, 255, 0.06)"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="1"
        />
        <rect
          x={bnThresholdX}
          y="109"
          width={Math.max(0, trackX + trackW - bnThresholdX)}
          height="16"
          rx="6"
          fill="rgba(168, 85, 247, 0.18)"
        />
        <rect
          x={bnBarX}
          y="109"
          width={bnBarW}
          height="16"
          rx="5"
          fill={burstinessBn >= 0 ? 'url(#darwin-bn-burst)' : 'url(#darwin-bn-calm)'}
        />
        <line
          x1={bnZeroX}
          y1="104"
          x2={bnZeroX}
          y2="130"
          stroke="rgba(255, 255, 255, 0.35)"
          strokeWidth="1.5"
        />
        <line
          x1={bnThresholdX}
          y1="103"
          x2={bnThresholdX}
          y2="131"
          stroke="var(--brand-magenta)"
          strokeWidth="2"
          strokeDasharray="3 2"
        />
        <circle
          cx={bnValueX}
          cy="117"
          r="5.5"
          fill="rgb(243, 244, 246)"
          stroke={isDefensive || bnTriggered ? 'var(--brand-magenta)' : 'var(--brand-cyan)'}
          strokeWidth="2"
        />

        <text x={trackX} y="146" fill="rgb(156, 163, 175)" fontSize="10" fontFamily="var(--font-mono)">
          -1.0 Periodic
        </text>
        <text
          x={bnZeroX}
          y="146"
          textAnchor="middle"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          0.0 Poisson
        </text>
        <text
          x={bnThresholdX + 4}
          y="146"
          fill="var(--brand-magenta)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          +0.16 Gate
        </text>
        <text
          x={trackX + trackW}
          y="146"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          +1.0 Burst
        </text>
        <text
          x="624"
          y="122"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          {bnTriggered ? 'CLUSTERED' : 'DISPERSED'}
        </text>
      </svg>
    </div>
  );
}

export function DarwinImmunePanel() {
  const [capital, setCapital] = useState<number>(50000);
  const [data, setData] = useState<DarwinRegimePayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isUpdatingCapital, setIsUpdatingCapital] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedPreset, setSelectedPreset] = useState<FalsificationPresetId>('crowded-clone');
  const [falsifyRunning, setFalsifyRunning] = useState<boolean>(false);
  const [falsifyResult, setFalsifyResult] = useState<FalsificationApiReport | null>(null);
  const [falsifyError, setFalsifyError] = useState<string | null>(null);
  const [lastPresetRan, setLastPresetRan] = useState<string | null>(null);

  const [openGlossary, setOpenGlossary] = useState<GlossaryTermId | null>(null);

  const [blotterOpen, setBlotterOpen] = useState<boolean>(false);
  const [sleeveFilter, setSleeveFilter] = useState<SleeveFilter>('all');
  const [sortKey, setSortKey] = useState<BlotterSortKey>('weight');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const [polytopeRunning, setPolytopeRunning] = useState<boolean>(false);
  const [polytopeResult, setPolytopeResult] = useState<PolytopeApiReport | null>(null);
  const [polytopeError, setPolytopeError] = useState<string | null>(null);

  const [premortemRunning, setPremortemRunning] = useState<boolean>(false);
  const [premortemResult, setPremortemResult] = useState<PreMortemApiReport | null>(null);
  const [premortemError, setPremortemError] = useState<string | null>(null);

  const [selectedTomographyPreset, setSelectedTomographyPreset] =
    useState<TomographyPresetId>('healthy_regime');
  const [tomographyRunning, setTomographyRunning] = useState<boolean>(false);
  const [tomographyResult, setTomographyResult] = useState<TomographyApiReport | null>(null);
  const [tomographyError, setTomographyError] = useState<string | null>(null);

  const [selectedSpectralPreset, setSelectedSpectralPreset] =
    useState<SpectralRadarPresetId>('ai_stack_contagion');
  const [spectralRunning, setSpectralRunning] = useState<boolean>(false);
  const [spectralResult, setSpectralResult] = useState<SpectralRadarApiReport | null>(null);
  const [spectralError, setSpectralError] = useState<string | null>(null);
  const [spectralSealState, setSpectralSealState] = useState<SpectralSealVerifyState>('pending');

  const [activeTab, setActiveTab] = useState<PanelViewTab>('overview');
  const [shadowClipUsd, setShadowClipUsd] = useState<number>(500);
  const [shadowReport, setShadowReport] = useState<ShadowLedgerReport | null>(null);
  const [shadowMeta, setShadowMeta] = useState<ShadowLedgerApiMeta | null>(null);
  const [shadowLoading, setShadowLoading] = useState<boolean>(false);
  const [shadowRefreshing, setShadowRefreshing] = useState<boolean>(false);
  const [shadowError, setShadowError] = useState<string | null>(null);
  const [expandedShadowOppId, setExpandedShadowOppId] = useState<string | null>(null);

  const [ontarioReport, setOntarioReport] = useState<OntarioRailsSnapshotReport | null>(null);
  const [ontarioLoading, setOntarioLoading] = useState<boolean>(false);
  const [ontarioRefreshing, setOntarioRefreshing] = useState<boolean>(false);
  const [ontarioError, setOntarioError] = useState<string | null>(null);
  const [ontarioVenue, setOntarioVenue] = useState<string>('ibkr_canada_forecastex');
  const [ontarioCategory, setOntarioCategory] = useState<string>('economic');
  const [ontarioSymbol, setOntarioSymbol] = useState<string>('US CPI YoY below 2.7%');
  const [ontarioSide, setOntarioSide] = useState<OntarioTicketSide>('YES');
  const [ontarioNotional, setOntarioNotional] = useState<string>('250');
  const [ontarioRuleText, setOntarioRuleText] = useState<string>(
    'Resolved per BLS official release at 2027-01-13T13:30:00Z if CPI YoY prints below 2.7%; void if release cancelled.'
  );
  const [ontarioValidating, setOntarioValidating] = useState<boolean>(false);
  const [ontarioValidateError, setOntarioValidateError] = useState<string | null>(null);
  const [ontarioValidationResult, setOntarioValidationResult] =
    useState<OntarioValidatedTicketReport | null>(null);

  const [rnScenarioId, setRnScenarioId] = useState<RnKernelScenarioId>('single_sensor_nullspace');
  const [rnReport, setRnReport] = useState<RnKernelApiReport | null>(null);
  const [rnLoading, setRnLoading] = useState<boolean>(false);
  const [rnRefreshing, setRnRefreshing] = useState<boolean>(false);
  const [rnError, setRnError] = useState<string | null>(null);
  const [rnSealState, setRnSealState] = useState<RnSealVerifyState>('idle');

  const falsifyAbortRef = useRef<AbortController | null>(null);
  const polytopeAbortRef = useRef<AbortController | null>(null);
  const premortemAbortRef = useRef<AbortController | null>(null);
  const tomographyAbortRef = useRef<AbortController | null>(null);
  const spectralAbortRef = useRef<AbortController | null>(null);
  const shadowAbortRef = useRef<AbortController | null>(null);
  const ontarioAbortRef = useRef<AbortController | null>(null);
  const ontarioValidateAbortRef = useRef<AbortController | null>(null);
  const rnAbortRef = useRef<AbortController | null>(null);
  const rnSealAbortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastCounterRef = useRef<number>(0);
  const glossaryContainerRef = useRef<HTMLDivElement | null>(null);

  const pushToast = (message: string, tone: ToastNotification['tone'] = 'success') => {
    toastCounterRef.current += 1;
    setToast({ id: toastCounterRef.current, tone, message });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3600);
  };

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/v1/darwin/regime?capital=${capital}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: { success?: boolean; data?: DarwinRegimePayload }) => {
        if (controller.signal.aborted) return;
        if (json.success && json.data) {
          setData(json.data);
          setError(null);
        } else {
          setError('Live Darwin regime unavailable');
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setError('Live Darwin regime unavailable');
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setIsUpdatingCapital(false);
      });

    return () => controller.abort();
  }, [capital]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/darwin/tomography?preset=healthy_regime', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: { success?: boolean; data?: TomographyApiReport }) => {
        if (controller.signal.aborted) return;
        if (json.success && json.data) {
          setTomographyResult(json.data);
          setTomographyError(null);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
      });

    return () => controller.abort();
  }, []);

  const verifySpectralSeal = (report: SpectralRadarApiReport, signal: AbortSignal) => {
    if (!report.seal || !report.seal.signature) {
      setSpectralSealState('unverified');
      return;
    }
    setSpectralSealState('pending');
    const { seal, ...subject } = report;
    fetch('/api/v1/seal/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receipt: seal, subject }),
      signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: { success?: boolean; data?: { valid?: boolean; signedByThisServer?: boolean } }) => {
        if (signal.aborted) return;
        if (json.success && json.data?.valid === true && json.data?.signedByThisServer === true) {
          setSpectralSealState('verified');
        } else if (json.success && json.data?.valid === false) {
          setSpectralSealState('failed');
        } else {
          setSpectralSealState('unverified');
        }
      })
      .catch((err: unknown) => {
        if (signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setSpectralSealState('unverified');
      });
  };

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/boundary/spectral-radar?preset=ai_stack_contagion', {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: { success?: boolean; data?: SpectralRadarApiReport }) => {
        if (controller.signal.aborted) return;
        if (json.success && json.data) {
          setSpectralResult(json.data);
          setSpectralError(null);
          verifySpectralSeal(json.data, controller.signal);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!openGlossary) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenGlossary(null);
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (
        glossaryContainerRef.current &&
        event.target instanceof Node &&
        !glossaryContainerRef.current.contains(event.target)
      ) {
        setOpenGlossary(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [openGlossary]);

  useEffect(() => {
    if (activeTab !== 'shadow-ledger') return;
    shadowAbortRef.current?.abort();
    const controller = new AbortController();
    shadowAbortRef.current = controller;

    setShadowLoading(true);
    setShadowRefreshing(false);
    setShadowError(null);

    fetch(`/api/v1/darwin/shadow-ledger?clipUsd=${shadowClipUsd}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(
        (json: {
          success?: boolean;
          data?: ShadowLedgerReport;
          meta?: ShadowLedgerApiMeta;
          error?: { message?: string };
        }) => {
          if (controller.signal.aborted) return;
          if (json.success && json.data) {
            setShadowReport(json.data);
            setShadowMeta(json.meta ?? null);
            setShadowError(null);
          } else {
            setShadowError(json.error?.message ?? 'Shadow L2 ledger returned invalid payload');
          }
        }
      )
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setShadowError('Live Shadow L2 ledger unavailable');
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setShadowLoading(false);
      });

    return () => controller.abort();
  }, [activeTab, shadowClipUsd]);

  useEffect(() => {
    if (activeTab !== 'ontario-rails') return;
    ontarioAbortRef.current?.abort();
    const controller = new AbortController();
    ontarioAbortRef.current = controller;

    setOntarioLoading(true);
    setOntarioRefreshing(false);
    setOntarioError(null);

    fetch(`/api/v1/darwin/ontario-rails?capital=${capital}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(
        (json: {
          success?: boolean;
          data?: OntarioRailsSnapshotReport;
          error?: { message?: string };
        }) => {
          if (controller.signal.aborted) return;
          if (json.success && json.data) {
            setOntarioReport(json.data);
            setOntarioError(null);
          } else {
            setOntarioError(json.error?.message ?? 'Ontario Rails returned invalid payload');
          }
        }
      )
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setOntarioError('Live Ontario Rails endpoint unavailable');
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setOntarioLoading(false);
      });

    return () => controller.abort();
  }, [activeTab, capital]);

  const fetchRnKernelSnapshot = (scenario: RnKernelScenarioId, isRefresh = false) => {
    rnAbortRef.current?.abort();
    const controller = new AbortController();
    rnAbortRef.current = controller;

    if (isRefresh) {
      setRnRefreshing(true);
    } else {
      setRnLoading(true);
    }
    setRnError(null);
    setRnSealState('idle');

    fetch(`/api/v1/darwin/rn-kernel?scenario=${encodeURIComponent(scenario)}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(
        (json: {
          success?: boolean;
          data?: RnKernelApiReport;
          error?: { message?: string };
        }) => {
          if (controller.signal.aborted) return;
          if (json.success && json.data) {
            setRnReport(json.data);
            setRnError(null);
          } else {
            setRnError(json.error?.message ?? 'RN-Kernel returned invalid payload');
          }
        }
      )
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setRnError('Live RN-Kernel endpoint unavailable');
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setRnLoading(false);
        setRnRefreshing(false);
      });
  };

  useEffect(() => {
    if (activeTab !== 'rn-kernel') return;
    fetchRnKernelSnapshot(rnScenarioId, false);
    return () => {
      rnAbortRef.current?.abort();
      rnSealAbortRef.current?.abort();
    };
  }, [activeTab, rnScenarioId]);

  const handleVerifyRnSeal = () => {
    if (!rnReport?.seal?.signature) {
      setRnSealState('unverified');
      return;
    }
    rnSealAbortRef.current?.abort();
    const controller = new AbortController();
    rnSealAbortRef.current = controller;

    setRnSealState('pending');
    const { seal, ...subject } = rnReport;
    fetch('/api/v1/seal/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receipt: seal, subject }),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(
        (json: {
          success?: boolean;
          data?: { valid?: boolean; signedByThisServer?: boolean };
        }) => {
          if (controller.signal.aborted) return;
          if (json.success && json.data?.valid === true) {
            setRnSealState('verified');
            pushToast(`RN-Kernel seal verified (${seal.receiptId.slice(0, 8)})`);
          } else if (json.success && json.data?.valid === false) {
            setRnSealState('failed');
            pushToast('RN-Kernel seal verification failed', 'warning');
          } else {
            setRnSealState('unverified');
          }
        }
      )
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setRnSealState('unverified');
      });
  };

  useEffect(() => {
    return () => {
      falsifyAbortRef.current?.abort();
      polytopeAbortRef.current?.abort();
      premortemAbortRef.current?.abort();
      tomographyAbortRef.current?.abort();
      spectralAbortRef.current?.abort();
      shadowAbortRef.current?.abort();
      ontarioAbortRef.current?.abort();
      ontarioValidateAbortRef.current?.abort();
      rnAbortRef.current?.abort();
      rnSealAbortRef.current?.abort();
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const holdings = data?.holdings;
  const filteredAndSortedHoldings = useMemo(() => {
    if (!holdings) return [];
    const filtered = holdings.filter((h) => {
      if (sleeveFilter === 'core-equity') return !isDefensiveSleeveHolding(h);
      if (sleeveFilter === 'defensive-reserve') return isDefensiveSleeveHolding(h);
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'ticker') {
        cmp = a.ticker.localeCompare(b.ticker);
      } else if (sortKey === 'allocatedUsd') {
        cmp = a.allocatedUsd - b.allocatedUsd;
      } else {
        cmp = a.regimeAdjustedWeight - b.regimeAdjustedWeight;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [holdings, sleeveFilter, sortKey, sortDir]);

  const handleSelectCapital = (nextCapital: number) => {
    if (nextCapital === capital) return;
    setIsUpdatingCapital(true);
    setCapital(nextCapital);
  };

  const handleToggleSort = (nextKey: BlotterSortKey) => {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
      return;
    }
    setSortKey(nextKey);
    setSortDir(nextKey === 'ticker' ? 'asc' : 'desc');
  };

  const activePreset =
    FALSIFICATION_PRESETS.find((preset) => preset.id === selectedPreset) ?? FALSIFICATION_PRESETS[0];

  const handleRunFalsification = async () => {
    falsifyAbortRef.current?.abort();
    const controller = new AbortController();
    falsifyAbortRef.current = controller;

    setFalsifyRunning(true);
    setFalsifyError(null);

    try {
      const response = await fetch('/api/v1/darwin/falsify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activePreset.payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const json = (await response.json()) as {
        success?: boolean;
        data?: FalsificationApiReport;
        error?: { message?: string };
      };

      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setFalsifyResult(json.data);
        setLastPresetRan(activePreset.label);
        pushToast(
          `Falsification complete (${activePreset.label}): ${json.data.verdict} (${json.data.passedFactors.length} passed, ${json.data.rejectedFactors.length} rejected, R0 ${json.data.crowdingR0Before.toFixed(2)} -> ${json.data.crowdingR0After.toFixed(2)}).`,
          json.data.verdict === 'VERIFIED' ? 'success' : 'warning'
        );
      } else {
        setFalsifyError(json.error?.message ?? 'Falsification gate returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setFalsifyError('Failed to execute live BH-FDR falsification gate');
    } finally {
      if (!controller.signal.aborted) {
        setFalsifyRunning(false);
      }
    }
  };

  const handleScanPolytope = async () => {
    polytopeAbortRef.current?.abort();
    const controller = new AbortController();
    polytopeAbortRef.current = controller;

    setPolytopeRunning(true);
    setPolytopeError(null);

    try {
      const response = await fetch(`/api/v1/darwin/polytope?capital=${capital}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: PolytopeApiReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setPolytopeResult(json.data);
        pushToast(
          `POLYTOPE-ORACLE sealed (${json.data.violationsBefore} -> ${json.data.violationsAfter} breaches, ${json.data.coherenceEdgeBps.toFixed(0)} bps, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          'success'
        );
      } else {
        setPolytopeError(json.error?.message ?? 'Polytope scan returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setPolytopeError('Failed to run live POLYTOPE-ORACLE scan');
    } finally {
      if (!controller.signal.aborted) {
        setPolytopeRunning(false);
      }
    }
  };

  const handleRunPreMortem = async () => {
    premortemAbortRef.current?.abort();
    const controller = new AbortController();
    premortemAbortRef.current = controller;

    setPremortemRunning(true);
    setPremortemError(null);

    try {
      const response = await fetch('/api/v1/darwin/premortem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: PreMortemApiReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setPremortemResult(json.data);
        pushToast(
          `DARWIN-THYMUS PreMortem sealed: ${json.data.verdict} (S_immune ${json.data.sImmune >= 0 ? '+' : ''}${json.data.sImmune.toFixed(3)}, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          json.data.verdict === 'COMMIT_ALLOWED' ? 'success' : 'warning'
        );
      } else {
        setPremortemError(json.error?.message ?? 'PreMortem gate returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setPremortemError('Failed to execute live DARWIN-THYMUS PreMortem gate');
    } finally {
      if (!controller.signal.aborted) {
        setPremortemRunning(false);
      }
    }
  };

  const handleRunTomography = async (presetId: TomographyPresetId) => {
    tomographyAbortRef.current?.abort();
    const controller = new AbortController();
    tomographyAbortRef.current = controller;

    setSelectedTomographyPreset(presetId);
    setTomographyRunning(true);
    setTomographyError(null);

    try {
      const response = await fetch('/api/v1/darwin/tomography', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset: presetId }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: TomographyApiReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setTomographyResult(json.data);
        pushToast(
          `Tomography sealed (${json.data.presetLabel}): ${json.data.verdict} (EffRank ${json.data.sensors.svdCollapse.effectiveRank.toFixed(2)}/${json.data.sensors.svdCollapse.maxRank}, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          json.data.verdict === 'COMMIT_ALLOWED' ? 'success' : 'warning'
        );
      } else {
        setTomographyError(json.error?.message ?? 'Tomography returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setTomographyError('Failed to execute live Silent Collapse Tomography');
    } finally {
      if (!controller.signal.aborted) {
        setTomographyRunning(false);
      }
    }
  };

  const handleRunSpectralRadar = async (presetId: SpectralRadarPresetId) => {
    spectralAbortRef.current?.abort();
    const controller = new AbortController();
    spectralAbortRef.current = controller;

    setSelectedSpectralPreset(presetId);
    setSpectralRunning(true);
    setSpectralError(null);

    try {
      const response = await fetch(`/api/v1/boundary/spectral-radar?preset=${presetId}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: SpectralRadarApiReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;
      if (json.success && json.data) {
        setSpectralResult(json.data);
        verifySpectralSeal(json.data, controller.signal);
        pushToast(
          `Spectral Radar (${json.data.verdict}): eRank ${json.data.spectralMetrics.eRank.toFixed(2)}/${json.data.dimensions.factors}, C_spec ${json.data.spectralMetrics.cSpec.toFixed(2)}.`,
          json.data.verdict === 'HEALTHY' ? 'success' : 'warning'
        );
      } else {
        setSpectralError(json.error?.message ?? 'Spectral radar returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setSpectralError('Failed to execute Spectral Contagion & Factor Crowding Radar');
    } finally {
      if (!controller.signal.aborted) {
        setSpectralRunning(false);
      }
    }
  };

  const handleRefreshShadowLedger = async () => {
    shadowAbortRef.current?.abort();
    const controller = new AbortController();
    shadowAbortRef.current = controller;

    setShadowRefreshing(true);
    setShadowError(null);

    try {
      const response = await fetch('/api/v1/darwin/shadow-ledger/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clipUsd: shadowClipUsd, forceRefresh: true }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: ShadowLedgerReport;
        meta?: ShadowLedgerApiMeta;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setShadowReport(json.data);
        setShadowMeta(json.meta ?? null);
        pushToast(
          `Shadow L2 scan sealed at ${formatUsd(json.data.clipUsd)} (${json.data.summary.scannedMarkets} markets, ${json.data.summary.executableCount} executable, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          'success'
        );
      } else {
        setShadowError(json.error?.message ?? 'Shadow L2 scan returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setShadowError('Failed to refresh live Shadow L2 ledger');
    } finally {
      if (!controller.signal.aborted) {
        setShadowRefreshing(false);
      }
    }
  };

  const handleExportShadowJsonl = () => {
    if (!shadowReport) return;
    const jsonlLine = `${JSON.stringify(shadowReport)}\n`;
    const stamp = shadowReport.asOfUtc.replace(/[:.]/g, '-');
    const filename = `shadow-ledger-${shadowReport.clipUsd}usd-${stamp}.jsonl`;
    try {
      const blob = new Blob([jsonlLine], { type: 'application/x-ndjson;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      pushToast(
        `Exported sealed JSONL record (${filename}, Ed25519 ${shadowReport.seal.receiptId.slice(0, 8)}).`,
        'success'
      );
    } catch {
      pushToast('JSONL export unavailable in this browser context.', 'warning');
    }
  };

  const handleRefreshOntarioRails = async () => {
    ontarioAbortRef.current?.abort();
    const controller = new AbortController();
    ontarioAbortRef.current = controller;

    setOntarioRefreshing(true);
    setOntarioError(null);

    try {
      const response = await fetch(`/api/v1/darwin/ontario-rails?capital=${capital}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: OntarioRailsSnapshotReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setOntarioReport(json.data);
        pushToast(
          `Ontario Rails refreshed (${json.data.summary.approvedTicketsCount} approved paper, ${json.data.summary.blockedExamplesCount} blocked, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          'success'
        );
      } else {
        setOntarioError(json.error?.message ?? 'Ontario Rails returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setOntarioError('Failed to refresh Ontario Rails snapshot');
    } finally {
      if (!controller.signal.aborted) {
        setOntarioRefreshing(false);
      }
    }
  };

  const handleValidateOntarioTicket = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ontarioValidateAbortRef.current?.abort();
    const controller = new AbortController();
    ontarioValidateAbortRef.current = controller;

    const trimmedSymbol = ontarioSymbol.trim();
    if (!trimmedSymbol) {
      setOntarioValidateError('Symbol or event contract title is required.');
      return;
    }

    const parsedNotional = Number(ontarioNotional);
    const safeNotional =
      Number.isFinite(parsedNotional) && parsedNotional > 0 ? parsedNotional : 250;

    setOntarioValidating(true);
    setOntarioValidateError(null);

    try {
      const response = await fetch('/api/v1/darwin/ontario-rails/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venue: ontarioVenue,
          category: ontarioCategory,
          symbolOrEvent: trimmedSymbol,
          side: ontarioSide,
          notionalUsd: safeNotional,
          maxNotionalUsd: 10000,
          ruleText: ontarioRuleText.trim() || undefined,
          dryRun: true,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: OntarioValidatedTicketReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setOntarioValidationResult(json.data);
        pushToast(
          `Ticket validated: ${json.data.verdict} (${ontarioVenueLabel(json.data.venue)}, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          json.data.allowed ? 'success' : 'warning'
        );
      } else {
        setOntarioValidateError(
          json.error?.message ?? 'Ticket validation returned invalid payload'
        );
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setOntarioValidateError('Failed to validate ticket against Ontario Rails gate');
    } finally {
      if (!controller.signal.aborted) {
        setOntarioValidating(false);
      }
    }
  };

  const handleExportOntarioJson = () => {
    if (!ontarioReport) return;
    const jsonPayload = `${JSON.stringify(ontarioReport, null, 2)}\n`;
    const stamp = ontarioReport.asOfUtc.replace(/[:.]/g, '-');
    const filename = `ontario-rails-${ontarioReport.capitalUsd}usd-${stamp}.json`;
    try {
      const blob = new Blob([jsonPayload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      pushToast(
        `Exported Dual-Lock Ontario Rails JSON (${filename}, Ed25519 ${ontarioReport.seal.receiptId.slice(0, 8)}).`,
        'success'
      );
    } catch {
      pushToast('JSON export unavailable in this browser context.', 'warning');
    }
  };

  const applyOntarioPreset = (preset: 'forecastex' | 'nfl' | 'polymarket') => {
    setOntarioValidateError(null);
    if (preset === 'forecastex') {
      setOntarioVenue('ibkr_canada_forecastex');
      setOntarioCategory('economic');
      setOntarioSymbol('US CPI YoY below 2.7%');
      setOntarioSide('YES');
      setOntarioNotional('250');
      setOntarioRuleText(
        'Resolved per BLS official release at 2027-01-13T13:30:00Z if CPI YoY prints below 2.7%; void if release cancelled.'
      );
      return;
    }
    if (preset === 'nfl') {
      setOntarioVenue('wealthsimple_predict');
      setOntarioCategory('sports');
      setOntarioSymbol('NFL Super Bowl winner');
      setOntarioSide('YES');
      setOntarioNotional('250');
      setOntarioRuleText('Resolved by official NFL final score.');
      return;
    }
    setOntarioVenue('polymarket_intl');
    setOntarioCategory('economic');
    setOntarioSymbol('Fed holds target rate in Jan');
    setOntarioSide('YES');
    setOntarioNotional('250');
    setOntarioRuleText('Offshore Polymarket Intl order book contract.');
  };

  const buildRebalanceJson = (payload: DarwinRegimePayload): string => {
    const orders: PaperOrderPreviewItem[] =
      payload.paperOrderPreview && payload.paperOrderPreview.length > 0
        ? payload.paperOrderPreview.map((item) => ({
            ...item,
            dryRun: true,
          }))
        : payload.holdings.map((h) => ({
            symbol: h.ticker,
            side: 'buy',
            notionalUsd: h.allocatedUsd,
            estShares:
              typeof h.estShares === 'number'
                ? h.estShares
                : h.lastPrice !== null && h.lastPrice > 0
                  ? Number((h.allocatedUsd / h.lastPrice).toFixed(2))
                  : null,
            targetWeight: h.regimeAdjustedWeight,
            dryRun: true,
          }));

    return JSON.stringify(
      {
        engine: payload.engine ?? 'frontier-alpha-darwin-v1',
        asOfDate: payload.asOfDate,
        capitalUsd: payload.capitalUsd,
        regimeStatus: payload.regime.status,
        grossEquityScale: payload.regime.grossEquityScale,
        defensiveReserveScale: payload.regime.defensiveReserveScale,
        dryRun: true,
        notice: 'Read-only dry-run paper rebalance blotter. No live brokerage orders executed.',
        orders,
      },
      null,
      2
    );
  };

  const handleCopyRebalanceJson = async () => {
    if (!data) return;
    const text = buildRebalanceJson(data);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedJson(true);
      pushToast(
        `Copied dryRun:true Rebalance JSON (${data.holdings.length} positions, ${formatUsd(data.capitalUsd)}) to clipboard.`,
        'success'
      );
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedJson(false);
      }, 2000);
    } catch {
      setCopiedJson(false);
      pushToast('Clipboard unavailable. Expand blotter to inspect dryRun:true sizing.', 'warning');
    }
  };

  if (loading && !data) {
    return (
      <div
        className="relative overflow-hidden rounded-xl border p-5"
        style={{
          background: 'linear-gradient(180deg, rgba(16, 17, 27, 0.92) 0%, rgba(5, 5, 8, 0.96) 100%)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="sovereign-bar absolute inset-x-0 top-0" aria-hidden="true" />
        <p className="mono text-xs uppercase tracking-[0.22em] text-gray-400">
          Loading BoundaryCore Crowding Gate...
        </p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div
        className="relative overflow-hidden rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          background: 'linear-gradient(180deg, rgba(16, 17, 27, 0.92) 0%, rgba(5, 5, 8, 0.96) 100%)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="sovereign-bar absolute inset-x-0 top-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-gray-100">
            BoundaryCore Crowding Gate &amp; Burstiness Check
          </p>
          <p className="text-xs text-gray-400 mt-1">{error}</p>
        </div>
        <a
          href={DARWIN_DECK_URL}
          target="_blank"
          rel="noreferrer"
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-gray-100 hover:border-purple-400/50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 self-start sm:self-auto ${FOCUS_RING_CLASS}`}
          style={{
            borderColor: 'rgba(255, 255, 255, 0.14)',
            background: 'rgba(16, 17, 27, 0.82)',
          }}
        >
          <span>Open Darwin Deck</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    );
  }

  if (!data) return null;

  const isDefensive = data.regime.status === 'DEFENSIVE_HAIRCUT';
  const grossPct = Math.round(data.regime.grossEquityScale * 100);
  const reservePct = Math.max(0, 100 - grossPct);
  const grossDollars = Math.round(data.capitalUsd * data.regime.grossEquityScale);
  const protectionDeltaUsd = Math.max(0, Math.round(data.capitalUsd * data.regime.defensiveReserveScale));
  const goldRatio = data.regime.defensiveGoldShare ?? 0.716;
  const goldSharePct = Math.round(goldRatio * 100);
  const tbillSharePct = Math.max(0, 100 - goldSharePct);
  const protectionGoldUsd = Math.round(protectionDeltaUsd * goldRatio);
  const protectionShyUsd = Math.max(0, protectionDeltaUsd - protectionGoldUsd);

  const plainEnglishVerdict = buildPlainEnglishRegimeVerdict(
    data.regime.status,
    data.regime.currentHarVolPct,
    data.regime.currentBurstinessBn,
    grossPct,
    reservePct
  );

  const coreHoldingsCount = data.holdings.filter((h) => h.ticker !== 'SHY').length;
  const hasShyReserve = data.holdings.some((h) => h.ticker === 'SHY');
  const coreEquityFilterCount = data.holdings.filter((h) => !isDefensiveSleeveHolding(h)).length;
  const defensiveFilterCount = data.holdings.filter((h) => isDefensiveSleeveHolding(h)).length;

  const visibleWeightPct = filteredAndSortedHoldings.reduce(
    (sum, h) => sum + h.regimeAdjustedWeight * 100,
    0
  );
  const visibleDollars = filteredAndSortedHoldings.reduce((sum, h) => sum + h.allocatedUsd, 0);

  const displayedVerdict = falsifyResult ? falsifyResult.verdict : data.falsificationSummary.verdict;
  const displayedDecoyPassed = falsifyResult
    ? falsifyResult.decoyPassed
    : data.falsificationSummary.decoyPassed;
  const displayedPassedCount = falsifyResult
    ? falsifyResult.passedFactors.length
    : data.falsificationSummary.passedFactors.length;
  const displayedRejectedCount = falsifyResult
    ? falsifyResult.rejectedFactors.length
    : Math.max(0, data.holdings.length - data.falsificationSummary.passedFactors.length);
  const displayedR0Before = falsifyResult
    ? falsifyResult.crowdingR0Before
    : data.falsificationSummary.crowdingR0Before;
  const displayedR0After = falsifyResult
    ? falsifyResult.crowdingR0After
    : data.falsificationSummary.crowdingR0After;
  const displayedQuarantined = falsifyResult
    ? falsifyResult.quarantinedCrowdedFactors
    : (data.falsificationSummary.quarantinedCrowdedFactors ?? []);
  const displayedPassedFactors = falsifyResult
    ? falsifyResult.passedFactors
    : data.falsificationSummary.passedFactors;

  const plainFalsificationSummary = buildPlainEnglishFalsificationSummary({
    verdict: displayedVerdict,
    passedCount: displayedPassedCount,
    rejectedCount: displayedRejectedCount,
    decoyPassed: displayedDecoyPassed,
    r0Before: displayedR0Before,
    r0After: displayedR0After,
    quarantinedCount: displayedQuarantined.length,
  });

  const renderSortIcon = (key: BlotterSortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3 h-3 text-gray-500" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-sky-300" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-sky-300" aria-hidden="true" />
    );
  };

  const getAriaSort = (key: BlotterSortKey): 'ascending' | 'descending' | 'none' => {
    if (sortKey !== key) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <section
      id="darwin-immune-control"
      aria-label="BoundaryCore Crowding Gate Command Panel"
      className="relative overflow-hidden rounded-xl border p-4 sm:p-5 space-y-5 text-gray-100 scroll-mt-24 min-w-0 max-w-full"
      style={{
        background:
          'radial-gradient(ellipse 70% 50% at 15% 0%, rgba(168, 85, 247, 0.14) 0%, transparent 65%), radial-gradient(ellipse 60% 45% at 90% 10%, rgba(56, 189, 248, 0.1) 0%, transparent 60%), linear-gradient(180deg, rgba(16, 17, 27, 0.94) 0%, rgba(5, 5, 8, 0.98) 100%)',
        borderColor: 'rgba(255, 255, 255, 0.09)',
        boxShadow: '0 18px 48px -24px rgba(123, 44, 255, 0.45)',
      }}
    >
      <div className="sovereign-bar absolute inset-x-0 top-0" aria-hidden="true" />

      {/* Top Command Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl bg-[image:var(--gradient-sovereign)] flex items-center justify-center shrink-0"
            style={{ boxShadow: '0 8px 24px -8px rgba(168, 85, 247, 0.7)' }}
          >
            <ShieldCheck className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="mono text-[10px] tracking-[0.26em] uppercase text-gray-400">
              Black Amethyst Gate · As of {data.asOfDate} · {data.dataSource}
            </p>
            <h3 className="text-base sm:text-lg font-semibold text-gray-100">
              BoundaryCore Crowding Gate &amp; Burstiness Quarantine (R0)
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="darwin-regime-badge"
            className={`mono text-[10px] font-semibold uppercase tracking-[0.18em] px-3 py-1 rounded-full border inline-flex items-center gap-1.5 ${
              isDefensive
                ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isDefensive ? 'bg-amber-300' : 'bg-emerald-300'
              }`}
              aria-hidden="true"
            />
            {data.regime.status}
          </span>

          <a
            href={DARWIN_DECK_URL}
            target="_blank"
            rel="noreferrer"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-gray-100 hover:border-sky-400/50 hover:text-sky-200 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
            style={{
              borderColor: 'rgba(255, 255, 255, 0.12)',
              background: 'rgba(16, 17, 27, 0.82)',
            }}
          >
            <Activity className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>235-Agent Deck</span>
            <ExternalLink className="w-3 h-3 text-gray-400" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Plain-English Regime Verdict + Haircut Protection Delta Strip + Accessible Glossary */}
      <div
        className="rounded-xl p-4 border space-y-3"
        style={{
          background:
            'linear-gradient(135deg, rgba(168, 85, 247, 0.1) 0%, rgba(16, 17, 27, 0.86) 55%, rgba(56, 189, 248, 0.08) 100%)',
          borderColor: 'rgba(168, 85, 247, 0.28)',
        }}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="mono text-[10px] uppercase tracking-[0.22em] text-purple-200">
              Live Posture Verdict
            </p>
            <p
              data-testid="darwin-plain-verdict"
              className="text-xs sm:text-sm text-gray-100 leading-relaxed"
            >
              {plainEnglishVerdict}
            </p>
          </div>

          <div
            data-testid="haircut-protection-delta"
            className="rounded-lg px-3.5 py-2.5 border border-amber-400/35 bg-amber-500/12 min-w-0 max-w-full xl:shrink-0"
          >
            <p className="mono text-[10px] uppercase tracking-[0.18em] text-amber-200">
              Haircut Protection Delta vs 100% Equity
            </p>
            <p className="mono text-xs sm:text-sm font-bold text-gray-100 mt-0.5 sm:whitespace-nowrap tabular-nums">
              {formatUsd(protectionDeltaUsd)} shifted to GLD/SHY
            </p>
            <p className="mono text-[10px] text-amber-100/90 mt-0.5 sm:whitespace-nowrap tabular-nums">
              +{formatUsd(protectionGoldUsd)} GLD / +{formatUsd(protectionShyUsd)} SHY at{' '}
              {formatUsd(data.capitalUsd)}
            </p>
          </div>
        </div>

        {/* Accessible Inline Metric Glossary Tooltips */}
        <div
          ref={glossaryContainerRef}
          className="pt-2 border-t flex flex-wrap items-center gap-2"
          style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}
        >
          <span className="mono text-[10px] uppercase tracking-[0.18em] text-gray-400 mr-1">
            Metric Glossary:
          </span>
          {GLOSSARY_ENTRIES.map((entry) => {
            const isOpen = openGlossary === entry.id;
            const popoverId = `darwin-glossary-${entry.id}`;
            return (
              <div key={entry.id} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={popoverId}
                  aria-describedby={isOpen ? popoverId : undefined}
                  onClick={() => setOpenGlossary((prev) => (prev === entry.id ? null : entry.id))}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && isOpen) {
                      event.stopPropagation();
                      setOpenGlossary(null);
                    }
                  }}
                  className={`mono text-[10px] px-2.5 py-1 rounded-full border inline-flex items-center gap-1 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                    isOpen
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                      : 'border-white/15 bg-black/35 text-gray-300 hover:border-purple-400/50 hover:text-white'
                  }`}
                >
                  <Info className="w-3 h-3 text-sky-300" aria-hidden="true" />
                  <span>{entry.label}</span>
                </button>

                {isOpen && (
                  <div
                    id={popoverId}
                    role="tooltip"
                    className="absolute left-0 top-full mt-2 z-20 w-72 max-w-[calc(100vw-3rem)] rounded-lg p-3 border text-xs text-gray-200 shadow-xl"
                    style={{
                      background: 'rgba(10, 11, 20, 0.97)',
                      borderColor: 'rgba(56, 189, 248, 0.45)',
                      boxShadow: '0 14px 36px -12px rgba(0, 0, 0, 0.85)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="mono text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200">
                        {entry.label}
                      </span>
                      <button
                        type="button"
                        aria-label={`Close ${entry.label} glossary`}
                        onClick={() => setOpenGlossary(null)}
                        className={`p-0.5 rounded text-gray-400 hover:text-white ${FOCUS_RING_CLASS}`}
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="leading-relaxed text-gray-300">{entry.definition}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Primary View Switcher */}
      <div
        role="tablist"
        aria-label="Darwin command panel views"
        className="flex flex-wrap items-center gap-2 border-b pb-3"
        style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}
      >
        <button
          id="darwin-tab-overview"
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          aria-controls="darwin-tabpanel-overview"
          onClick={() => setActiveTab('overview')}
          className={`mono text-xs font-semibold px-3.5 py-2 rounded-lg border transition-all motion-reduce:transition-none inline-flex flex-wrap items-center gap-2 max-w-full ${FOCUS_RING_CLASS} ${
            activeTab === 'overview'
              ? 'border-purple-400/75 bg-purple-500/25 text-white shadow-[0_0_18px_-6px_rgba(168,85,247,0.85)]'
              : 'border-white/10 bg-black/35 text-gray-300 hover:border-purple-400/45 hover:text-white'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-purple-300 shrink-0" aria-hidden="true" />
          <span className="break-words text-left">Darwin Gate &amp; Tomography</span>
        </button>

        <button
          id="darwin-tab-shadow-ledger"
          type="button"
          role="tab"
          aria-selected={activeTab === 'shadow-ledger'}
          aria-controls="darwin-tabpanel-shadow-ledger"
          data-testid="tab-shadow-l2-ledger"
          onClick={() => setActiveTab('shadow-ledger')}
          className={`mono text-xs font-semibold px-3.5 py-2 rounded-lg border transition-all motion-reduce:transition-none inline-flex flex-wrap items-center gap-2 max-w-full ${FOCUS_RING_CLASS} ${
            activeTab === 'shadow-ledger'
              ? 'border-sky-400/75 bg-sky-500/20 text-white shadow-[0_0_18px_-6px_rgba(56,189,248,0.75)]'
              : 'border-white/10 bg-black/35 text-gray-300 hover:border-sky-400/45 hover:text-white'
          }`}
        >
          <Radar className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
          <span className="break-words text-left">Shadow L2 Ledger</span>
          <span className="text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 shrink-0">
            $0 Risked
          </span>
        </button>

        <button
          id="darwin-tab-ontario-rails"
          type="button"
          role="tab"
          aria-selected={activeTab === 'ontario-rails'}
          aria-controls="darwin-tabpanel-ontario-rails"
          data-testid="tab-ontario-rails"
          onClick={() => setActiveTab('ontario-rails')}
          className={`mono text-[11px] sm:text-xs font-semibold px-3.5 py-2 rounded-lg border transition-all motion-reduce:transition-none inline-flex flex-wrap items-center gap-2 max-w-full ${FOCUS_RING_CLASS} ${
            activeTab === 'ontario-rails'
              ? 'border-emerald-400/75 bg-emerald-500/20 text-white shadow-[0_0_18px_-6px_rgba(16,185,129,0.7)]'
              : 'border-white/10 bg-black/35 text-gray-300 hover:border-emerald-400/45 hover:text-white'
          }`}
        >
          <Scale className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
          <span className="break-words text-left">Ontario Rails (Wealthsimple + IBKR)</span>
          <span className="text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded border border-purple-400/40 bg-purple-500/15 text-purple-200 shrink-0">
            CA-ON
          </span>
        </button>

        <button
          id="darwin-tab-rn-kernel"
          type="button"
          role="tab"
          aria-selected={activeTab === 'rn-kernel'}
          aria-controls="darwin-tabpanel-rn-kernel"
          data-testid="tab-rn-kernel"
          onClick={() => setActiveTab('rn-kernel')}
          className={`mono text-xs font-semibold px-3.5 py-2 rounded-lg border transition-all motion-reduce:transition-none inline-flex flex-wrap items-center gap-2 max-w-full ${FOCUS_RING_CLASS} ${
            activeTab === 'rn-kernel'
              ? 'border-fuchsia-400/75 bg-fuchsia-500/20 text-white shadow-[0_0_18px_-6px_rgba(217,70,239,0.75)]'
              : 'border-white/10 bg-black/35 text-gray-300 hover:border-fuchsia-400/45 hover:text-white'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" aria-hidden="true" />
          <span>RN-Kernel</span>
          <span className="text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded border border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200 shrink-0">
            v0.1
          </span>
        </button>
      </div>

      {/* Accessible Inline Toast Feedback Banner */}
      <div aria-live="polite" aria-atomic="true">
        {toast && (
          <div
            key={toast.id}
            role="status"
            data-testid="darwin-inline-toast"
            className={`rounded-lg px-3.5 py-2.5 border text-xs flex items-center justify-between gap-3 ${
              toast.tone === 'warning'
                ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
                : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="mono text-[11px] break-words">{toast.message}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className={`p-1 rounded hover:bg-white/10 shrink-0 ${FOCUS_RING_CLASS}`}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {activeTab === 'shadow-ledger' ? (
        <div
          id="darwin-tabpanel-shadow-ledger"
          role="tabpanel"
          aria-labelledby="darwin-tab-shadow-ledger"
          data-testid="shadow-ledger-panel"
          className="space-y-4 min-w-0"
        >
          {/* Shadow Ledger Header & Actions */}
          <div
            className="rounded-xl p-4 border space-y-3.5 min-w-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(56, 189, 248, 0.09) 0%, rgba(16, 17, 27, 0.9) 55%, rgba(168, 85, 247, 0.12) 100%)',
              borderColor: 'rgba(56, 189, 248, 0.28)',
            }}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="mono text-[10px] uppercase tracking-[0.22em] text-sky-200 break-words">
                  POLYTOPE-ORACLE L2 Audit · Read-Only Public CLOBs
                </p>
                <h4 className="text-base font-semibold text-gray-100 mt-0.5">
                  Executable-Depth Shadow L2 Ledger
                </h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="shadow-export-jsonl"
                  onClick={handleExportShadowJsonl}
                  disabled={!shadowReport}
                  className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-purple-400/50 bg-purple-500/20 text-purple-100 hover:bg-purple-500/30 disabled:opacity-50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
                >
                  <Download className="w-3.5 h-3.5 text-purple-200" aria-hidden="true" />
                  <span>Export JSONL</span>
                </button>

                <button
                  type="button"
                  data-testid="shadow-refresh-scan"
                  onClick={handleRefreshShadowLedger}
                  disabled={shadowLoading || shadowRefreshing}
                  className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-sky-400/55 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 disabled:opacity-50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${shadowLoading || shadowRefreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{shadowRefreshing ? 'Scanning...' : 'Refresh Scan'}</span>
                </button>
              </div>
            </div>

            {/* Clip-Size Selector Pills */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
                  Target Clip Size
                </span>
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Shadow ledger clip size"
                >
                  {SHADOW_CLIP_PRESETS.map((preset) => {
                    const selected = shadowClipUsd === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        aria-pressed={selected}
                        data-testid={`shadow-clip-${preset.value}`}
                        onClick={() => setShadowClipUsd(preset.value)}
                        className={`mono text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all motion-reduce:transition-none animate-press ${FOCUS_RING_CLASS} ${
                          selected
                            ? 'border-sky-400/75 bg-sky-500/25 text-white shadow-[0_0_16px_-6px_rgba(56,189,248,0.8)]'
                            : 'border-white/10 bg-black/35 text-gray-300 hover:border-purple-400/45 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <span className="mono text-[10px] text-gray-300 uppercase tracking-[0.14em] px-2.5 py-1 rounded-md border border-amber-400/35 bg-amber-500/12 self-start sm:self-auto">
                DRY RUN // $0 RISKED // 0 ORDERS
              </span>
            </div>

            {/* Venue Status Bar */}
            {shadowReport && (
              <div
                data-testid="shadow-venue-status-bar"
                className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums"
              >
                <span
                  className={`px-2.5 py-1 rounded-full border ${
                    shadowReport.venues.polymarket.live
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  Polymarket CLOB{' '}
                  {shadowReport.venues.polymarket.live
                    ? `LIVE (${shadowReport.venues.polymarket.booksFetched} books)`
                    : 'FALLBACK'}{' '}
                  · {shadowReport.venues.polymarket.latencyMs}ms
                </span>

                <span
                  className={`px-2.5 py-1 rounded-full border ${
                    shadowReport.venues.kalshi.live
                      ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  Kalshi v2{' '}
                  {shadowReport.venues.kalshi.live
                    ? `LIVE (${shadowReport.venues.kalshi.booksFetched} books)`
                    : 'FALLBACK'}{' '}
                  · {shadowReport.venues.kalshi.latencyMs}ms
                </span>

                <span className="px-2.5 py-1 rounded-full border border-white/15 bg-black/40 text-gray-200">
                  {shadowReport.source}
                  {shadowMeta?.cached ? ' (cached)' : ''}
                </span>

                <span className="px-2.5 py-1 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                  Clip {formatUsd(shadowReport.clipUsd)}
                </span>
              </div>
            )}
          </div>

          {shadowError && (
            <div
              role="alert"
              className="rounded-lg px-3.5 py-2.5 border border-rose-400/40 bg-rose-500/15 text-xs text-rose-200 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{shadowError}</span>
            </div>
          )}

          {shadowLoading && !shadowReport && (
            <div
              className="rounded-xl border p-5 mono text-xs uppercase tracking-[0.2em] text-gray-400"
              style={{
                background: 'rgba(16, 17, 27, 0.8)',
                borderColor: 'rgba(255, 255, 255, 0.09)',
              }}
            >
              Fetching live Polymarket CLOB + Kalshi v2 executable depth...
            </div>
          )}

          {shadowReport && (
            <>
              {/* Ontario / CSA-CIRO 91-307 Compliance Banner */}
              <div
                data-testid="shadow-compliance-banner"
                className="rounded-xl p-3.5 border space-y-2 min-w-0"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(244, 63, 94, 0.08) 0%, rgba(16, 17, 27, 0.9) 55%, rgba(251, 191, 36, 0.08) 100%)',
                  borderColor: 'rgba(251, 191, 36, 0.35)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                    <p className="mono text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200 break-words">
                      Ontario / CSA-CIRO 91-307 Compliance Perimeter
                    </p>
                  </div>
                  <span className="mono text-[9px] uppercase tracking-[0.14em] px-2 py-0.5 rounded-full border border-rose-400/45 bg-rose-500/15 text-rose-200">
                    {shadowReport.compliancePerimeter?.ontarioPolymarketIntlStatus ??
                      'PROHIBITED_CLOSE_ONLY_OSC_TO_2027_07_17'}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mono text-[10px] leading-relaxed min-w-0">
                  <div className="rounded-lg px-2.5 py-2 border border-rose-400/25 bg-black/35 text-rose-100 break-words min-w-0">
                    <strong className="text-rose-200">OSC Polymarket Intl:</strong>{' '}
                    Close-only through 2027-07-17. Read-only L2 monitoring only.
                  </div>
                  <div className="rounded-lg px-2.5 py-2 border border-amber-400/25 bg-black/35 text-amber-100 break-words min-w-0">
                    <strong className="text-amber-200">Direct kalshi.com CA:</strong>{' '}
                    {shadowReport.compliancePerimeter?.directKalshiCanadaStatus ??
                      'RESTRICTED_DEALER_RAILS_ONLY'}{' '}
                    (dealer rails required).
                  </div>
                  <div className="rounded-lg px-2.5 py-2 border border-purple-400/30 bg-black/35 text-purple-100 break-words min-w-0">
                    <strong className="text-purple-200">Heartbeat Warning:</strong>{' '}
                    {shadowReport.compliancePerimeter?.heartbeatWarning ??
                      'Never invoke Polymarket order heartbeat on prod keys (no disable endpoint).'}
                  </div>
                  <div className="rounded-lg px-2.5 py-2 border border-sky-400/25 bg-black/35 text-sky-100 break-words min-w-0">
                    <strong className="text-sky-200">Kalshi v1.1 Reuse:</strong>{' '}
                    {shadowReport.compliancePerimeter?.kalshiDevAgreementNotice ??
                      'API v1.1 limits raw market data reuse; derived read-only analytics only.'}
                  </div>
                </div>
              </div>

              {/* Summary KPI Strip */}
              <div
                data-testid="shadow-kpi-strip"
                className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5"
              >
                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Scanned Markets</p>
                  <p className="mono text-lg font-bold text-gray-100 mt-1 tabular-nums">
                    {shadowReport.summary.scannedMarkets}
                  </p>
                  <p className="mono text-[10px] text-gray-400 mt-0.5 tabular-nums">
                    {shadowReport.summary.binaryMarketsScanned} bin /{' '}
                    {shadowReport.summary.simplexEventsScanned} simplex
                  </p>
                </div>

                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Gross Mid Illusion</p>
                  <p className="mono text-lg font-bold text-amber-300 mt-1 tabular-nums">
                    {formatSignedBps(shadowReport.summary.bestGrossMidEdgeBps)} bps
                  </p>
                  <p className="mono text-[10px] text-gray-400 mt-0.5 tabular-nums">
                    avg {formatSignedBps(shadowReport.summary.avgGrossMidEdgeBps)} bps
                  </p>
                </div>

                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Executable Net Edge</p>
                  <p
                    className={`mono text-lg font-bold mt-1 tabular-nums ${
                      shadowReport.summary.bestExecutableNetEdgeBps > 0
                        ? 'text-emerald-300'
                        : 'text-gray-200'
                    }`}
                  >
                    {formatSignedBps(shadowReport.summary.bestExecutableNetEdgeBps)} bps
                  </p>
                  <p className="mono text-[10px] text-gray-400 mt-0.5 tabular-nums">
                    {shadowReport.summary.executableCount} executable
                  </p>
                </div>

                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Basis Traps Flagged</p>
                  <p
                    className={`mono text-lg font-bold mt-1 tabular-nums ${
                      shadowReport.summary.basisTrapsFlagged > 0
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {shadowReport.summary.basisTrapsFlagged}
                  </p>
                  <p className="mono text-[10px] text-gray-400 mt-0.5 tabular-nums">
                    {shadowReport.summary.highWordingRiskCount} high wording
                  </p>
                </div>

                <div
                  className="rounded-lg p-3 border min-w-0 col-span-2 sm:col-span-1"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Fee-Eaten Illusions</p>
                  <p
                    className={`mono text-lg font-bold mt-1 tabular-nums ${
                      shadowReport.summary.feeEatenCount > 0 ? 'text-amber-300' : 'text-gray-200'
                    }`}
                  >
                    {shadowReport.summary.feeEatenCount}
                  </p>
                  <p className="mono text-[10px] text-gray-400 mt-0.5 tabular-nums">
                    {shadowReport.summary.thinDepthCount} thin depth
                  </p>
                </div>
              </div>

              {/* v2 Deep Research Telemetry Strip + Statistical Power (N_eff) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 min-w-0">
                <div
                  data-testid="shadow-v2-telemetry-strip"
                  className="lg:col-span-7 rounded-xl p-3 border flex flex-wrap items-center gap-2 mono text-[10px] tabular-nums min-w-0"
                  style={{
                    background: 'rgba(16, 17, 27, 0.82)',
                    borderColor: 'rgba(168, 85, 247, 0.25)',
                  }}
                >
                  <span className="uppercase tracking-[0.16em] text-purple-200 font-semibold">
                    v2 Microstructure:
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-rose-400/40 bg-rose-500/12 text-rose-200">
                    On-Chain BUY Delta{' '}
                    {formatExactUsd(
                      shadowReport.summary.onChainFeePenaltyUsd ??
                        shadowReport.summary.totalOnChainFeePenaltyUsd ??
                        0
                    )}{' '}
                    (doc {formatExactUsd(shadowReport.summary.totalDocFormulaFeesUsd ?? 0)} |
                    py-clob-client#326)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border ${
                      shadowReport.staleSkewFlag || (shadowReport.summary.staleSkewCount ?? 0) > 0
                        ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                        : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                    }`}
                  >
                    Skew {shadowReport.crossVenueSkewMs ?? shadowReport.summary.maxCrossVenueSkewMs ?? 0}ms
                    {shadowReport.staleSkewFlag ? ' (STALE >250ms)' : ' (FRESH)'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/12 text-sky-200">
                    NegRisk Placeholders Skipped: {shadowReport.summary.negRiskPlaceholdersSkipped ?? 0}
                  </span>
                </div>

                <div
                  data-testid="shadow-neff-strip"
                  className="lg:col-span-5 rounded-xl p-3 border flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(56, 189, 248, 0.25)',
                  }}
                >
                  <span className="uppercase tracking-[0.14em] text-sky-200 font-semibold mr-1">
                    N_eff Power (alpha={shadowReport.statisticalPower?.alpha ?? 0.05},{' '}
                    {Math.round((shadowReport.statisticalPower?.power ?? 0.8) * 100)}%):
                  </span>
                  <span className="px-2 py-0.5 rounded border border-white/12 bg-black/40 text-gray-200">
                    {shadowReport.statisticalPower?.nEffAtIr015 ?? 275} @ IR=0.15
                  </span>
                  <span className="px-2 py-0.5 rounded border border-white/12 bg-black/40 text-gray-200">
                    {shadowReport.statisticalPower?.nEffAtIr020 ?? 155} @ 0.20
                  </span>
                  <span className="px-2 py-0.5 rounded border border-white/12 bg-black/40 text-gray-200">
                    {shadowReport.statisticalPower?.nEffAtIr025 ?? 99} @ 0.25
                  </span>
                  <span className="px-2 py-0.5 rounded border border-white/12 bg-black/40 text-gray-200">
                    {shadowReport.statisticalPower?.nEffAtIr030 ?? 69} @ 0.30
                  </span>
                </div>
              </div>

              {/* Opportunities Desktop Table */}
              <div
                className="hidden md:block rounded-xl border overflow-hidden"
                style={{
                  background: 'rgba(16, 17, 27, 0.84)',
                  borderColor: 'rgba(255, 255, 255, 0.09)',
                }}
              >
                <div className="overflow-x-auto">
                  <table
                    data-testid="shadow-opportunities-table"
                    className="w-full text-left text-xs border-collapse"
                  >
                    <thead>
                      <tr className="border-b border-white/10 mono text-[10px] uppercase text-gray-400 bg-black/30">
                        <th className="py-2.5 pl-3.5 pr-2 whitespace-nowrap">Venue</th>
                        <th className="py-2.5 px-2">Market / Event</th>
                        <th className="py-2.5 px-2 whitespace-nowrap">Verdict</th>
                        <th className="py-2.5 px-2 text-right whitespace-nowrap">
                          Gross -&gt; Net (bps)
                        </th>
                        <th className="py-2.5 px-2 text-right whitespace-nowrap">Taker Fees</th>
                        <th className="py-2.5 px-2 text-right whitespace-nowrap">Leg-2 Haircut</th>
                        <th className="py-2.5 px-2 whitespace-nowrap">Wording Risk</th>
                        <th className="py-2.5 pl-2 pr-3.5 text-right whitespace-nowrap">
                          Naked-Leg Loss
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shadowReport.opportunities.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-6 px-4 text-center mono text-xs text-gray-400"
                          >
                            No opportunities returned for this scan.
                          </td>
                        </tr>
                      ) : (
                        shadowReport.opportunities.map((opp) => {
                          const currentExpandedId =
                            expandedShadowOppId === '__none__'
                              ? null
                              : (expandedShadowOppId ?? shadowReport.opportunities[0]?.id ?? null);
                          const isExpanded = currentExpandedId === opp.id;
                          const feePenalty = opp.onChainFeePenaltyUsd ?? 0;
                          const toggleRow = () =>
                            setExpandedShadowOppId((prev) => {
                              const current =
                                prev === '__none__'
                                  ? null
                                  : (prev ?? shadowReport.opportunities[0]?.id ?? null);
                              return current === opp.id ? '__none__' : opp.id;
                            });
                          return (
                            <Fragment key={opp.id}>
                              <tr
                                data-testid={`shadow-opp-row-${opp.id}`}
                                onClick={toggleRow}
                                className="border-b border-white/5 hover:bg-white/[0.03] transition-colors motion-reduce:transition-none cursor-pointer align-top"
                              >
                                <td className="py-2.5 pl-3.5 pr-2 whitespace-nowrap">
                                  <span
                                    className={`mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                                      opp.venue === 'polymarket'
                                        ? 'border-purple-400/40 bg-purple-500/15 text-purple-200'
                                        : 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                                    }`}
                                  >
                                    {opp.venue === 'polymarket' ? 'PM' : 'KALSHI'}
                                  </span>
                                  <p className="mono text-[9px] text-gray-400 mt-1">
                                    {opp.structure === 'MULTI_OUTCOME_SIMPLEX'
                                      ? `SIMPLEX (${opp.outcomeCount})`
                                      : 'BINARY'}
                                  </p>
                                  {opp.staleSkewFlag && (
                                    <span className="mt-1 inline-block mono text-[9px] px-1.5 py-0.5 rounded border border-amber-400/45 bg-amber-500/15 text-amber-200">
                                      STALE {opp.crossVenueSkewMs ?? 0}ms
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2 min-w-[210px] max-w-[330px]">
                                  <p className="text-gray-100 font-medium leading-snug break-words">
                                    {opp.question}
                                  </p>
                                  <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                                    {opp.strategy} · {opp.category} · D_KL{' '}
                                    {opp.bregmanKlDivergence.toFixed(4)}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1 mt-1 mono text-[9px] tabular-nums">
                                    {typeof opp.breakEvenLeg2FillProb === 'number' && (
                                      <span className="px-1.5 py-0.5 rounded border border-white/10 bg-black/40 text-gray-200">
                                        q_BE {formatProbPct(opp.breakEvenLeg2FillProb)}
                                      </span>
                                    )}
                                    {typeof opp.operationalCapPct === 'number' && (
                                      <span className="px-1.5 py-0.5 rounded border border-purple-400/30 bg-purple-500/10 text-purple-200">
                                        Cap {opp.operationalCapPct}%
                                      </span>
                                    )}
                                    {typeof opp.modeledMonthlyReturnPct === 'number' && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded border ${
                                          opp.modeledMonthlyReturnPct > 0
                                            ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                                            : 'border-white/10 bg-black/40 text-gray-300'
                                        }`}
                                      >
                                        {opp.modeledMonthlyReturnPct >= 0 ? '+' : ''}
                                        {opp.modeledMonthlyReturnPct.toFixed(2)}%/mo
                                      </span>
                                    )}
                                    {typeof opp.negRiskNoToYesEdgeBps === 'number' && (
                                      <span className="px-1.5 py-0.5 rounded border border-sky-400/35 bg-sky-500/12 text-sky-200">
                                        NO-&gt;YES {formatSignedBps(opp.negRiskNoToYesEdgeBps)} bps
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-2 whitespace-nowrap">
                                  <span
                                    className={`mono text-[10px] font-semibold px-2 py-0.5 rounded-full border ${shadowVerdictBadgeClass(
                                      opp.verdict
                                    )}`}
                                  >
                                    {opp.verdict}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 text-right mono whitespace-nowrap tabular-nums">
                                  <span className="text-gray-300">
                                    {formatSignedBps(opp.grossMidEdgeBps)}
                                  </span>
                                  <span className="text-gray-500 mx-1">-&gt;</span>
                                  <span
                                    className={
                                      opp.netEdgeBpsAfterLegHaircut > 0
                                        ? 'font-bold text-emerald-300'
                                        : 'font-semibold text-amber-200'
                                    }
                                  >
                                    {formatSignedBps(opp.netEdgeBpsAfterLegHaircut)}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 text-right mono text-gray-200 whitespace-nowrap tabular-nums">
                                  {formatExactUsd(opp.takerFeesUsd)}
                                  <span className="block text-[9px] text-gray-400">
                                    {opp.takerFeeBps.toFixed(0)} bps
                                  </span>
                                  {feePenalty > 0 && (
                                    <span className="block text-[9px] text-rose-300">
                                      +{formatExactUsd(feePenalty)} on-chain
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2 text-right mono text-purple-200 whitespace-nowrap tabular-nums">
                                  -{opp.leg2DelayBps.toFixed(0)} bps
                                </td>
                                <td className="py-2.5 px-2 whitespace-nowrap">
                                  <span
                                    className={`mono text-[10px] px-2 py-0.5 rounded-full border ${shadowWordingBadgeClass(
                                      opp.wordingRisk
                                    )}`}
                                  >
                                    {opp.wordingRisk}
                                  </span>
                                  {opp.wordingTriggers.length > 0 && (
                                    <p className="mono text-[9px] text-gray-400 mt-1 max-w-[140px] truncate">
                                      {opp.wordingTriggers.slice(0, 3).join(', ')}
                                    </p>
                                  )}
                                </td>
                                <td className="py-2.5 pl-2 pr-3.5 text-right mono text-rose-200 whitespace-nowrap tabular-nums">
                                  {formatExactUsd(opp.nakedLegWorstCaseLossUsd)}
                                  <button
                                    type="button"
                                    aria-expanded={isExpanded}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleRow();
                                    }}
                                    className={`mt-1 ml-auto flex items-center gap-0.5 mono text-[9px] text-sky-300 hover:text-sky-200 rounded ${FOCUS_RING_CLASS}`}
                                  >
                                    <span>{isExpanded ? 'Hide audit' : 'Rule audit'}</span>
                                    {isExpanded ? (
                                      <ChevronUp className="w-3 h-3" aria-hidden="true" />
                                    ) : (
                                      <ChevronDown className="w-3 h-3" aria-hidden="true" />
                                    )}
                                  </button>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr
                                  data-testid={`shadow-opp-detail-${opp.id}`}
                                  className="border-b border-white/10 bg-black/35"
                                >
                                  <td colSpan={8} className="px-3.5 py-2.5 space-y-2">
                                    <div className="flex flex-wrap items-center gap-2 mono text-[10px] text-gray-300 tabular-nums">
                                      <span className="text-gray-400">{opp.rationale}</span>
                                      <span className="px-2 py-0.5 rounded border border-white/10 bg-black/40">
                                        Doc {formatExactUsd(opp.docFormulaFeesUsd ?? opp.takerFeesUsd)} vs
                                        On-Chain{' '}
                                        {formatExactUsd(
                                          opp.onChainConservativeBuyFeesUsd ?? opp.takerFeesUsd
                                        )}{' '}
                                        (delta +{formatExactUsd(feePenalty)})
                                      </span>
                                      <span className="px-2 py-0.5 rounded border border-white/10 bg-black/40">
                                        Hold {opp.expectedHoldDays ?? 14}d ·{' '}
                                        {(opp.cyclesPerMonth ?? 2.14).toFixed(2)} cycles/mo · Skew{' '}
                                        {opp.crossVenueSkewMs ?? shadowReport.crossVenueSkewMs ?? 0}ms
                                      </span>
                                      {opp.negRiskPlaceholderSkipped && (
                                        <span className="px-2 py-0.5 rounded border border-amber-400/35 bg-amber-500/12 text-amber-200">
                                          Placeholder skipped ({opp.negRiskPlaceholderSkippedCount ?? 1})
                                        </span>
                                      )}
                                      {opp.negRiskProtocolNote && (
                                        <span className="text-sky-200">{opp.negRiskProtocolNote}</span>
                                      )}
                                    </div>
                                    {opp.ruleAudit && (
                                      <div className="space-y-1">
                                        <p className="mono text-[9px] uppercase tracking-[0.16em] text-gray-400">
                                          5-Field Rule Audit (arXiv:2601.01706)
                                        </p>
                                        <RuleAuditPillStrip
                                          audit={opp.ruleAudit}
                                          testId={`shadow-opp-rule-audit-${opp.id}`}
                                        />
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Opportunities Mobile Cards (0px overflow at 390px) */}
              <div
                data-testid="shadow-opportunities-cards"
                className="md:hidden space-y-2.5 min-w-0"
              >
                {shadowReport.opportunities.length === 0 ? (
                  <div
                    className="rounded-xl p-4 border text-center mono text-xs text-gray-400"
                    style={{
                      background: 'rgba(16, 17, 27, 0.84)',
                      borderColor: 'rgba(255, 255, 255, 0.09)',
                    }}
                  >
                    No opportunities returned for this scan.
                  </div>
                ) : (
                  shadowReport.opportunities.map((opp) => {
                    const feePenalty = opp.onChainFeePenaltyUsd ?? 0;
                    return (
                      <div
                        key={`card-${opp.id}`}
                        data-testid={`shadow-opp-card-${opp.id}`}
                        className="rounded-xl p-3.5 border space-y-2.5 min-w-0"
                        style={{
                          background: 'rgba(16, 17, 27, 0.86)',
                          borderColor: 'rgba(255, 255, 255, 0.09)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                                opp.venue === 'polymarket'
                                  ? 'border-purple-400/40 bg-purple-500/15 text-purple-200'
                                  : 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                              }`}
                            >
                              {opp.venue === 'polymarket' ? 'PM' : 'KALSHI'}
                            </span>
                            <span className="mono text-[9px] text-gray-400">
                              {opp.structure === 'MULTI_OUTCOME_SIMPLEX'
                                ? `SIMPLEX (${opp.outcomeCount})`
                                : 'BINARY'}
                            </span>
                            {opp.staleSkewFlag && (
                              <span className="mono text-[9px] px-1.5 py-0.5 rounded border border-amber-400/45 bg-amber-500/15 text-amber-200">
                                STALE {opp.crossVenueSkewMs ?? 0}ms
                              </span>
                            )}
                          </div>

                          <span
                            className={`mono text-[10px] font-semibold px-2 py-0.5 rounded-full border ${shadowVerdictBadgeClass(
                              opp.verdict
                            )}`}
                          >
                            {opp.verdict}
                          </span>
                        </div>

                        <p className="text-xs font-medium text-gray-100 leading-snug break-words">
                          {opp.question}
                        </p>

                        <div className="grid grid-cols-2 gap-2 mono text-[10px] tabular-nums pt-1 border-t border-white/10">
                          <div className="min-w-0">
                            <span className="text-gray-400 block">Gross -&gt; Net (bps)</span>
                            <span className="text-gray-100 font-semibold">
                              {formatSignedBps(opp.grossMidEdgeBps)} -&gt;{' '}
                              <span
                                className={
                                  opp.netEdgeBpsAfterLegHaircut > 0
                                    ? 'text-emerald-300'
                                    : 'text-amber-200'
                                }
                              >
                                {formatSignedBps(opp.netEdgeBpsAfterLegHaircut)}
                              </span>
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-gray-400 block">Taker Fees</span>
                            <span className="text-gray-100 font-semibold break-words">
                              {formatExactUsd(opp.takerFeesUsd)} ({opp.takerFeeBps.toFixed(0)} bps)
                            </span>
                            {feePenalty > 0 && (
                              <span className="block text-[9px] text-rose-300">
                                +{formatExactUsd(feePenalty)} on-chain delta
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-gray-400 block">q_BE / Op Cap</span>
                            <span className="text-purple-200 font-semibold">
                              {formatProbPct(opp.breakEvenLeg2FillProb)} /{' '}
                              {opp.operationalCapPct ?? 5}%
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-gray-400 block">ROI/mo (60% util)</span>
                            <span
                              className={`font-semibold ${
                                (opp.modeledMonthlyReturnPct ?? 0) > 0
                                  ? 'text-emerald-300'
                                  : 'text-gray-200'
                              }`}
                            >
                              {typeof opp.modeledMonthlyReturnPct === 'number'
                                ? `${opp.modeledMonthlyReturnPct >= 0 ? '+' : ''}${opp.modeledMonthlyReturnPct.toFixed(2)}%`
                                : 'n/a'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-gray-400 block">Leg-2 Haircut</span>
                            <span className="text-purple-200 font-semibold">
                              -{opp.leg2DelayBps.toFixed(0)} bps
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-gray-400 block">Naked-Leg Loss</span>
                            <span className="text-rose-200 font-semibold">
                              {formatExactUsd(opp.nakedLegWorstCaseLossUsd)}
                            </span>
                          </div>
                        </div>

                        {typeof opp.negRiskNoToYesEdgeBps === 'number' && (
                          <div className="mono text-[9px] px-2 py-1 rounded border border-sky-400/35 bg-sky-500/10 text-sky-200 break-words">
                            NegRisk NO-&gt;YES: {formatSignedBps(opp.negRiskNoToYesEdgeBps)} bps
                            {opp.negRiskPlaceholderSkipped ? ' (placeholder skipped)' : ''}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-white/5">
                          <span
                            className={`mono text-[10px] px-2 py-0.5 rounded-full border ${shadowWordingBadgeClass(
                              opp.wordingRisk
                            )}`}
                          >
                            Wording: {opp.wordingRisk}
                          </span>
                          <span className="mono text-[9px] text-gray-400 tabular-nums">
                            Depth {formatExactUsd(opp.minLegDepthUsd)} · D_KL{' '}
                            {opp.bregmanKlDivergence.toFixed(4)}
                          </span>
                        </div>

                        {opp.ruleAudit && (
                          <div
                            data-testid={`shadow-opp-card-detail-${opp.id}`}
                            className="pt-1.5 border-t border-white/10 space-y-1 min-w-0"
                          >
                            <p className="mono text-[9px] uppercase tracking-[0.14em] text-gray-400">
                              5-Field Rule Audit
                            </p>
                            <RuleAuditPillStrip audit={opp.ruleAudit} />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Persistent Ed25519 Pre-Commit Seal Badge */}
              <div
                data-testid="shadow-seal-badge"
                className="rounded-xl p-3.5 border space-y-2 min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(168, 85, 247, 0.3)',
                }}
              >
                <div className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums">
                  <span className="px-2.5 py-0.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 inline-flex items-center gap-1">
                    <KeyRound className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      Ed25519 ({shadowReport.seal.keyMode}){' '}
                      {shadowReport.seal.receiptId.slice(0, 12)}
                    </span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-purple-400/40 bg-purple-500/15 text-purple-200">
                    pqcReservedAlg: {shadowReport.seal.pqcReservedAlg ?? 'ML-DSA-65'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-sky-400/40 bg-sky-500/15 text-sky-200">
                    Hash {shadowReport.seal.payloadHash.slice(0, 12)}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/10 text-amber-200">
                    DRY RUN // $0 RISKED // 0 ORDERS
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-white/15 bg-white/5 text-gray-300 break-all">
                    {shadowReport.seal.sealedAt}
                  </span>
                </div>
                <p className="mono text-[10px] text-gray-400 leading-relaxed break-words">
                  schemaVersion: {shadowReport.schemaVersion ?? '2.0'} · provesByteCommitmentOnly:
                  true · paperTradingOnly: true · {shadowReport.methodologyNotes.basisRiskCitation}
                </p>
              </div>
            </>
          )}
        </div>
      ) : activeTab === 'ontario-rails' ? (
        <div
          id="darwin-tabpanel-ontario-rails"
          role="tabpanel"
          aria-labelledby="darwin-tab-ontario-rails"
          data-testid="ontario-rails-panel"
          className="space-y-4 min-w-0"
        >
          {/* Ontario Rails Header */}
          <div
            className="rounded-xl p-4 border space-y-3 min-w-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(16, 185, 129, 0.09) 0%, rgba(16, 17, 27, 0.92) 52%, rgba(168, 85, 247, 0.13) 100%)',
              borderColor: 'rgba(16, 185, 129, 0.3)',
            }}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="mono text-[10px] uppercase tracking-[0.2em] text-emerald-200 break-words">
                  CA-ON Regulated Paper Rails · CSA/CIRO Staff Notice 91-307 &amp; Bulletin 26-0215
                </p>
                <h4 className="text-base font-semibold text-gray-100 mt-0.5 break-words">
                  Ontario Rails (Wealthsimple Predict + IBKR Canada / ForecastEx)
                </h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="ontario-export-json"
                  onClick={handleExportOntarioJson}
                  disabled={!ontarioReport}
                  className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-purple-400/50 bg-purple-500/20 text-purple-100 hover:bg-purple-500/30 disabled:opacity-50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
                >
                  <Download className="w-3.5 h-3.5 text-purple-200" aria-hidden="true" />
                  <span>Export JSON</span>
                </button>

                <button
                  type="button"
                  data-testid="ontario-refresh-rails"
                  onClick={handleRefreshOntarioRails}
                  disabled={ontarioLoading || ontarioRefreshing}
                  className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${ontarioLoading || ontarioRefreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{ontarioRefreshing ? 'Refreshing...' : 'Refresh Rails'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mono text-[10px]">
              <span className="px-2.5 py-1 rounded-md border border-amber-400/40 bg-amber-500/12 text-amber-200 uppercase tracking-[0.14em]">
                DRY RUN // PAPER ONLY // 0 ORDERS
              </span>
              {ontarioReport && (
                <span
                  data-testid="ontario-gateway-status"
                  className="px-2.5 py-1 rounded-full border border-sky-400/35 bg-sky-500/12 text-sky-200 break-words"
                >
                  IBKR Gateway: {ontarioReport.ibkrGateway.mode}
                  {ontarioReport.ibkrGateway.configured
                    ? ontarioReport.ibkrGateway.reachable
                      ? ' (reachable)'
                      : ' (offline)'
                    : ' (no URL configured)'}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 text-emerald-200">
                Capital {formatUsd(ontarioReport?.capitalUsd ?? capital)}
              </span>
            </div>
          </div>

          {ontarioError && (
            <div
              role="alert"
              className="rounded-lg px-3.5 py-2.5 border border-rose-400/40 bg-rose-500/15 text-xs text-rose-200 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{ontarioError}</span>
            </div>
          )}

          {ontarioLoading && !ontarioReport && (
            <div
              className="rounded-xl border p-5 mono text-xs uppercase tracking-[0.2em] text-gray-400"
              style={{
                background: 'rgba(16, 17, 27, 0.8)',
                borderColor: 'rgba(255, 255, 255, 0.09)',
              }}
            >
              Loading Ontario-compliant Wealthsimple + IBKR paper tickets...
            </div>
          )}

          {ontarioReport && (
            <>
              {/* Ontario Summary KPI Strip */}
              <div
                data-testid="ontario-kpi-strip"
                className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 min-w-0"
              >
                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Approved Paper</p>
                  <p className="mono text-lg font-bold text-emerald-300 mt-1 tabular-nums">
                    {ontarioReport.summary.approvedTicketsCount}
                  </p>
                </div>
                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Wealthsimple</p>
                  <p className="mono text-lg font-bold text-purple-300 mt-1 tabular-nums">
                    {ontarioReport.summary.wealthsimplePredictCount}
                  </p>
                </div>
                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">IBKR ForecastEx</p>
                  <p className="mono text-lg font-bold text-sky-300 mt-1 tabular-nums">
                    {ontarioReport.summary.ibkrForecastExCount}
                  </p>
                </div>
                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">IBKR Barbell</p>
                  <p className="mono text-lg font-bold text-gray-100 mt-1 tabular-nums">
                    {ontarioReport.summary.ibkrBarbellCount}
                  </p>
                </div>
                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Blocked 91-307</p>
                  <p className="mono text-lg font-bold text-rose-300 mt-1 tabular-nums">
                    {ontarioReport.summary.blockedExamplesCount}
                  </p>
                </div>
                <div
                  className="rounded-lg p-3 border min-w-0"
                  style={{
                    background: 'rgba(5, 5, 8, 0.72)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <p className="mono text-[10px] uppercase text-gray-400">Paper Notional</p>
                  <p className="mono text-base font-bold text-amber-200 mt-1 tabular-nums">
                    {formatUsd(ontarioReport.summary.totalPaperNotionalUsd)}
                  </p>
                </div>
              </div>

              {/* Interactive Validate Ticket Mini-Form */}
              <div
                className="rounded-xl p-4 border space-y-3 min-w-0"
                style={{
                  background: 'rgba(16, 17, 27, 0.86)',
                  borderColor: 'rgba(168, 85, 247, 0.32)',
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCheck2 className="w-4 h-4 text-purple-300 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="mono text-[10px] uppercase tracking-[0.2em] text-purple-200 break-words">
                        POST /api/v1/darwin/ontario-rails/validate
                      </p>
                      <h5 className="text-sm font-semibold text-gray-100">
                        Interactive Validate Ticket Gate
                      </h5>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="ontario-preset-forecastex"
                      onClick={() => applyOntarioPreset('forecastex')}
                      className={`mono text-[10px] px-2.5 py-1 rounded-md border border-sky-400/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/20 ${FOCUS_RING_CLASS}`}
                    >
                      ForecastEx CPI
                    </button>
                    <button
                      type="button"
                      data-testid="ontario-preset-nfl"
                      onClick={() => applyOntarioPreset('nfl')}
                      className={`mono text-[10px] px-2.5 py-1 rounded-md border border-rose-400/35 bg-rose-500/12 text-rose-200 hover:bg-rose-500/20 ${FOCUS_RING_CLASS}`}
                    >
                      Blocked NFL
                    </button>
                    <button
                      type="button"
                      data-testid="ontario-preset-polymarket"
                      onClick={() => applyOntarioPreset('polymarket')}
                      className={`mono text-[10px] px-2.5 py-1 rounded-md border border-amber-400/35 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20 ${FOCUS_RING_CLASS}`}
                    >
                      Blocked Polymarket
                    </button>
                  </div>
                </div>

                <form
                  data-testid="ontario-validate-form"
                  onSubmit={handleValidateOntarioTicket}
                  className="space-y-3 min-w-0"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0">
                    <label className="block space-y-1 min-w-0">
                      <span className="mono text-[10px] uppercase text-gray-400">Venue</span>
                      <select
                        name="venue"
                        value={ontarioVenue}
                        onChange={(e) => setOntarioVenue(e.target.value)}
                        className={`w-full rounded-lg border border-white/15 bg-black/55 px-2.5 py-2 mono text-xs text-gray-100 ${FOCUS_RING_CLASS}`}
                      >
                        {ONTARIO_VENUE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1 min-w-0">
                      <span className="mono text-[10px] uppercase text-gray-400">Category</span>
                      <select
                        name="category"
                        value={ontarioCategory}
                        onChange={(e) => setOntarioCategory(e.target.value)}
                        className={`w-full rounded-lg border border-white/15 bg-black/55 px-2.5 py-2 mono text-xs text-gray-100 ${FOCUS_RING_CLASS}`}
                      >
                        {ONTARIO_CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1 min-w-0">
                      <span className="mono text-[10px] uppercase text-gray-400">Side</span>
                      <select
                        name="side"
                        value={ontarioSide}
                        onChange={(e) => setOntarioSide(e.target.value as OntarioTicketSide)}
                        className={`w-full rounded-lg border border-white/15 bg-black/55 px-2.5 py-2 mono text-xs text-gray-100 ${FOCUS_RING_CLASS}`}
                      >
                        {ONTARIO_SIDE_OPTIONS.map((sideOpt) => (
                          <option key={sideOpt} value={sideOpt}>
                            {sideOpt}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1 min-w-0">
                      <span className="mono text-[10px] uppercase text-gray-400">
                        Notional (USD)
                      </span>
                      <input
                        name="notionalUsd"
                        type="number"
                        min={1}
                        step={1}
                        value={ontarioNotional}
                        onChange={(e) => setOntarioNotional(e.target.value)}
                        className={`w-full rounded-lg border border-white/15 bg-black/55 px-2.5 py-2 mono text-xs text-gray-100 tabular-nums ${FOCUS_RING_CLASS}`}
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 min-w-0">
                    <label className="block space-y-1 min-w-0">
                      <span className="mono text-[10px] uppercase text-gray-400">
                        Symbol / Event Contract
                      </span>
                      <input
                        name="symbolOrEvent"
                        type="text"
                        value={ontarioSymbol}
                        onChange={(e) => setOntarioSymbol(e.target.value)}
                        placeholder="e.g. US CPI YoY below 2.7% or VRT"
                        className={`w-full rounded-lg border border-white/15 bg-black/55 px-2.5 py-2 text-xs text-gray-100 ${FOCUS_RING_CLASS}`}
                      />
                    </label>

                    <label className="block space-y-1 min-w-0">
                      <span className="mono text-[10px] uppercase text-gray-400">
                        Rule Text (Optional 5-Field Audit)
                      </span>
                      <input
                        name="ruleText"
                        type="text"
                        value={ontarioRuleText}
                        onChange={(e) => setOntarioRuleText(e.target.value)}
                        placeholder="Source agency, cutoff UTC, trigger, void clause"
                        className={`w-full rounded-lg border border-white/15 bg-black/55 px-2.5 py-2 text-xs text-gray-100 ${FOCUS_RING_CLASS}`}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="mono text-[10px] text-gray-400">
                      Fail-closed Dual-Lock validation (Lock A MissionFileGate + Lock B CSA/CIRO
                      91-307)
                    </span>
                    <button
                      type="submit"
                      data-testid="ontario-validate-submit"
                      disabled={ontarioValidating}
                      className={`mono text-xs font-semibold px-4 py-2 rounded-lg text-white border border-purple-400/55 disabled:opacity-60 inline-flex items-center gap-2 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS}`}
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(168, 85, 247, 0.85), rgba(56, 189, 248, 0.72))',
                      }}
                    >
                      {ontarioValidating ? (
                        <RefreshCw
                          className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                      ) : (
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{ontarioValidating ? 'Validating...' : 'Validate Ticket'}</span>
                    </button>
                  </div>
                </form>

                {ontarioValidateError && (
                  <div
                    role="alert"
                    className="rounded-lg px-3 py-2 border border-rose-400/40 bg-rose-500/15 text-xs text-rose-200"
                  >
                    {ontarioValidateError}
                  </div>
                )}

                {ontarioValidationResult && (
                  <div
                    data-testid="ontario-validation-result"
                    className="rounded-xl p-3.5 border space-y-2.5 min-w-0"
                    style={{
                      background: 'rgba(5, 5, 8, 0.78)',
                      borderColor: ontarioValidationResult.allowed
                        ? 'rgba(16, 185, 129, 0.45)'
                        : 'rgba(244, 63, 94, 0.45)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`mono text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${ontarioVerdictBadgeClass(
                            ontarioValidationResult.verdict
                          )}`}
                        >
                          {ontarioValidationResult.verdict}
                        </span>
                        <span className="mono text-[10px] px-2 py-0.5 rounded border border-white/15 bg-black/40 text-gray-200">
                          {ontarioVenueLabel(ontarioValidationResult.venue)} ·{' '}
                          {ontarioValidationResult.category} · {ontarioValidationResult.side}
                        </span>
                      </div>
                      <span className="mono text-[10px] text-amber-200">
                        DRY RUN // PAPER ONLY // 0 ORDERS
                      </span>
                    </div>

                    <p className="text-xs text-gray-200 break-words">
                      {ontarioValidationResult.rationale}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 mono text-[10px]">
                      <span
                        className={`px-2 py-0.5 rounded-full border ${
                          ontarioValidationResult.dualLock.lockA.passed
                            ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                            : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                        }`}
                      >
                        Lock A MissionFileGate:{' '}
                        {ontarioValidationResult.dualLock.lockA.passed ? 'PASS' : 'FAIL'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border ${
                          ontarioValidationResult.dualLock.lockB.passed
                            ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                            : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
                        }`}
                      >
                        Lock B CSA/CIRO 91-307:{' '}
                        {ontarioValidationResult.dualLock.lockB.passed ? 'PASS' : 'FAIL'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/12 text-purple-200">
                        Ed25519 ({ontarioValidationResult.seal.keyMode}){' '}
                        {ontarioValidationResult.seal.receiptId.slice(0, 10)} ·{' '}
                        {ontarioValidationResult.dualLock.pqcReservedAlg}
                      </span>
                    </div>

                    {ontarioValidationResult.compliance.violations.length > 0 && (
                      <div className="space-y-1">
                        {ontarioValidationResult.compliance.violations.map((v, idx) => (
                          <p
                            key={`${v.code}-${idx}`}
                            className="mono text-[10px] text-rose-200 break-words"
                          >
                            [{v.code}] {v.message} ({v.citation})
                          </p>
                        ))}
                      </div>
                    )}

                    <RuleAuditPillStrip audit={ontarioValidationResult.ruleAudit} />
                  </div>
                )}
              </div>

              {/* Wealthsimple Predict Manual Checklist Tickets */}
              <div
                data-testid="ontario-wealthsimple-section"
                className="rounded-xl p-4 border space-y-3 min-w-0"
                style={{
                  background: 'rgba(16, 17, 27, 0.84)',
                  borderColor: 'rgba(168, 85, 247, 0.25)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Building2 className="w-4 h-4 text-purple-300 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <h5 className="text-sm font-semibold text-gray-100">
                        Wealthsimple Predict Manual Checklist Tickets
                      </h5>
                      <p className="mono text-[10px] text-gray-400 break-words">
                        Economic / financial / climate only · No public retail order API
                      </p>
                    </div>
                  </div>
                  <span className="mono text-[10px] px-2.5 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                    {ontarioReport.wealthsimplePredictTickets.length} tickets
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 min-w-0">
                  {ontarioReport.wealthsimplePredictTickets.map((ticket) => (
                    <div
                      key={ticket.ticketId}
                      data-testid={`ontario-ws-ticket-${ticket.ticketId}`}
                      className="rounded-lg p-3 border space-y-2 min-w-0"
                      style={{
                        background: 'rgba(5, 5, 8, 0.72)',
                        borderColor: 'rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="mono text-[10px] uppercase px-2 py-0.5 rounded border border-purple-400/40 bg-purple-500/15 text-purple-200">
                          {ticket.category} · {ticket.side}
                        </span>
                        <span className="mono text-[10px] font-semibold text-emerald-200 tabular-nums">
                          {formatExactUsd(ticket.notionalUsd)} @{' '}
                          {ticket.limitPrice !== null ? `$${ticket.limitPrice.toFixed(2)}` : 'n/a'}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-gray-100 break-words">
                        {ticket.symbolOrEvent}
                      </p>
                      {ticket.wealthsimpleTicket && (
                        <ul className="space-y-1 text-[11px] text-gray-300 list-disc pl-4">
                          {ticket.wealthsimpleTicket.manualChecklist.slice(0, 4).map((step, i) => (
                            <li key={i} className="break-words">
                              {step}
                            </li>
                          ))}
                        </ul>
                      )}
                      <RuleAuditPillStrip audit={ticket.ruleAudit} />
                    </div>
                  ))}
                </div>
              </div>

              {/* IBKR Canada / ForecastEx Paper Order Tickets */}
              <div
                data-testid="ontario-ibkr-forecastex-section"
                className="rounded-xl p-4 border space-y-3 min-w-0"
                style={{
                  background: 'rgba(16, 17, 27, 0.84)',
                  borderColor: 'rgba(56, 189, 248, 0.25)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Scale className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <h5 className="text-sm font-semibold text-gray-100">
                        IBKR Canada / ForecastEx Paper Order Tickets
                      </h5>
                      <p className="mono text-[10px] text-gray-400 break-words">
                        acctId: PAPER_DU_ONTARIO_DRYRUN · DRY RUN // PAPER ONLY // 0 ORDERS
                      </p>
                    </div>
                  </div>
                  <span className="mono text-[10px] px-2.5 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                    {ontarioReport.ibkrForecastExTickets.length} event +{' '}
                    {ontarioReport.ibkrBarbellTickets.length} barbell
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 min-w-0">
                  {ontarioReport.ibkrForecastExTickets.map((ticket) => (
                    <div
                      key={ticket.ticketId}
                      data-testid={`ontario-fx-ticket-${ticket.ticketId}`}
                      className="rounded-lg p-3 border space-y-2 min-w-0"
                      style={{
                        background: 'rgba(5, 5, 8, 0.72)',
                        borderColor: 'rgba(56, 189, 248, 0.2)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="mono text-[10px] uppercase px-2 py-0.5 rounded border border-sky-400/40 bg-sky-500/15 text-sky-200">
                          FORECASTX · {ticket.category} · {ticket.side}
                        </span>
                        <span className="mono text-[10px] text-amber-200">
                          DRY RUN // 0 ORDERS
                        </span>
                      </div>
                      <p className="text-xs font-medium text-gray-100 break-words">
                        {ticket.symbolOrEvent}
                      </p>
                      {ticket.ibkrOrderPayload && (
                        <div className="flex flex-wrap items-center gap-1.5 mono text-[10px] text-gray-300 tabular-nums">
                          <span>
                            {ticket.ibkrOrderPayload.orderType} $
                            {ticket.ibkrOrderPayload.limitPrice.toFixed(2)}
                          </span>
                          <span>· qty {ticket.ibkrOrderPayload.quantity}</span>
                          <span>· {formatExactUsd(ticket.ibkrOrderPayload.notionalUsd)}</span>
                          <span>· {ticket.ibkrOrderPayload.tif}</span>
                        </div>
                      )}
                      <RuleAuditPillStrip audit={ticket.ruleAudit} />
                    </div>
                  ))}
                </div>

                {/* Chokepoint Barbell IBKR Paper Tickets */}
                <div
                  data-testid="ontario-ibkr-barbell-section"
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-white/10 min-w-0"
                >
                  {ontarioReport.ibkrBarbellTickets.map((ticket) => (
                    <div
                      key={ticket.ticketId}
                      className="rounded-lg p-2.5 border min-w-0"
                      style={{
                        background: 'rgba(5, 5, 8, 0.72)',
                        borderColor: 'rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="mono text-xs font-bold text-gray-100">
                          {ticket.symbolOrEvent}
                        </span>
                        <span className="mono text-[9px] text-emerald-300">{ticket.side}</span>
                      </div>
                      <p className="mono text-[10px] text-sky-200 mt-0.5 tabular-nums">
                        {ticket.ibkrOrderPayload
                          ? `qty ${ticket.ibkrOrderPayload.quantity} @ $${ticket.ibkrOrderPayload.limitPrice.toFixed(2)}`
                          : 'n/a'}
                      </p>
                      <p className="mono text-[9px] text-gray-400 mt-0.5 tabular-nums truncate">
                        {formatUsd(ticket.notionalUsd)} · {ticket.priceSource}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fail-Closed CSA/CIRO 91-307 Blocked Table (Desktop) + Stacked Cards (Mobile) */}
              <div
                className="rounded-xl p-4 border space-y-3 min-w-0"
                style={{
                  background: 'rgba(16, 17, 27, 0.86)',
                  borderColor: 'rgba(244, 63, 94, 0.35)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Ban className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <h5 className="text-sm font-semibold text-gray-100">
                        Fail-Closed CSA/CIRO 91-307 Blocked Contracts
                      </h5>
                      <p className="mono text-[10px] text-rose-200 break-words">
                        Sports, entertainment, and offshore Polymarket Intl rejected cleanly
                      </p>
                    </div>
                  </div>
                  <span className="mono text-[10px] px-2.5 py-0.5 rounded-full border border-rose-400/45 bg-rose-500/15 text-rose-200">
                    {ontarioReport.blockedExamples.length} blocked
                  </span>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto rounded-lg border border-white/10">
                  <table
                    data-testid="ontario-blocked-table"
                    className="w-full text-left text-xs border-collapse"
                  >
                    <thead>
                      <tr className="border-b border-white/10 mono text-[10px] uppercase text-gray-400 bg-black/35">
                        <th className="py-2 pl-3 pr-2 whitespace-nowrap">Venue</th>
                        <th className="py-2 px-2 whitespace-nowrap">Category</th>
                        <th className="py-2 px-2">Contract / Attempt</th>
                        <th className="py-2 px-2 whitespace-nowrap">Verdict</th>
                        <th className="py-2 pl-2 pr-3">Rule Citation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ontarioReport.blockedExamples.map((blk) => (
                        <tr
                          key={blk.ticketId}
                          data-testid={`ontario-blocked-row-${blk.ticketId}`}
                          className="border-b border-white/5 align-top"
                        >
                          <td className="py-2.5 pl-3 pr-2 mono text-[10px] text-rose-200 whitespace-nowrap">
                            {ontarioVenueLabel(blk.venue)}
                          </td>
                          <td className="py-2.5 px-2 mono text-[10px] uppercase text-gray-300 whitespace-nowrap">
                            {blk.category}
                          </td>
                          <td className="py-2.5 px-2 min-w-[180px]">
                            <p className="text-gray-100 font-medium break-words">
                              {blk.symbolOrEvent}
                            </p>
                            {blk.compliance.matchedProhibitedKeywords.length > 0 && (
                              <p className="mono text-[9px] text-amber-200 mt-0.5">
                                Keywords: {blk.compliance.matchedProhibitedKeywords.join(', ')}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`mono text-[10px] font-semibold px-2 py-0.5 rounded-full border ${ontarioVerdictBadgeClass(
                                blk.verdict
                              )}`}
                            >
                              {blk.verdict}
                            </span>
                          </td>
                          <td className="py-2.5 pl-2 pr-3 mono text-[10px] text-gray-300 break-words">
                            {blk.compliance.ruleCitations.join(' | ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (0px overflow at 390px) */}
                <div
                  data-testid="ontario-blocked-cards"
                  className="md:hidden space-y-2 min-w-0"
                >
                  {ontarioReport.blockedExamples.map((blk) => (
                    <div
                      key={`m-${blk.ticketId}`}
                      className="rounded-lg p-3 border border-rose-400/30 bg-black/40 space-y-1.5 min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="mono text-[10px] text-rose-200">
                          {ontarioVenueLabel(blk.venue)} · {blk.category}
                        </span>
                        <span
                          className={`mono text-[9px] font-semibold px-2 py-0.5 rounded-full border ${ontarioVerdictBadgeClass(
                            blk.verdict
                          )}`}
                        >
                          {blk.verdict}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-gray-100 break-words">
                        {blk.symbolOrEvent}
                      </p>
                      <p className="mono text-[10px] text-gray-300 break-words">
                        {blk.compliance.ruleCitations.join(' | ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Persistent Ed25519 Dual-Lock Certificate Badge */}
              <div
                data-testid="ontario-dual-lock-seal-badge"
                className="rounded-xl p-3.5 border space-y-2 min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(168, 85, 247, 0.35)',
                }}
              >
                <div className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums">
                  <span className="px-2.5 py-0.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 inline-flex items-center gap-1">
                    <KeyRound className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      Ed25519 ({ontarioReport.seal.keyMode}){' '}
                      {ontarioReport.seal.receiptId.slice(0, 12)}
                    </span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-purple-400/40 bg-purple-500/15 text-purple-200">
                    pqcReservedAlg: {ontarioReport.dualLock.pqcReservedAlg ?? ontarioReport.seal.pqcReservedAlg ?? 'ML-DSA-65'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-sky-400/40 bg-sky-500/15 text-sky-200">
                    Hash {ontarioReport.seal.payloadHash.slice(0, 12)}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/10 text-amber-200">
                    DRY RUN // PAPER ONLY // 0 ORDERS
                  </span>
                </div>
                <p className="mono text-[10px] text-gray-400 leading-relaxed break-words">
                  {ontarioReport.dualLock.certificateVersion} · Lock A ({ontarioReport.dualLock.lockA.gate}:{' '}
                  {ontarioReport.dualLock.lockA.passed ? 'PASS' : 'FAIL'}) · Lock B (
                  {ontarioReport.dualLock.lockB.gate}:{' '}
                  {ontarioReport.dualLock.lockB.passed ? 'PASS' : 'FAIL'}) · provesByteCommitmentOnly:
                  true · {ontarioReport.complianceMetadata.regulatoryFramework.join(' | ')}
                </p>
              </div>
            </>
          )}
        </div>
      ) : activeTab === 'rn-kernel' ? (
        <div
          id="darwin-tabpanel-rn-kernel"
          role="tabpanel"
          aria-labelledby="darwin-tab-rn-kernel"
          data-testid="rn-kernel-panel"
          className="space-y-4 min-w-0"
        >
          {/* RN-Kernel Header */}
          <div
            className="rounded-xl p-4 border space-y-3 min-w-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(192, 132, 252, 0.12) 0%, rgba(16, 17, 27, 0.94) 55%, rgba(217, 70, 239, 0.12) 100%)',
              borderColor: 'rgba(217, 70, 239, 0.3)',
            }}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="mono text-[10px] uppercase tracking-[0.2em] text-fuchsia-200 break-words">
                  Range-Nullspace Proof-Carrying Kernel · rn_kernel.report.v0.1 · GET /api/v1/darwin/rn-kernel
                </p>
                <h4 className="text-base font-semibold text-gray-100 mt-0.5 break-words">
                  RN-Kernel Identifiability &amp; Nullspace Gate
                </h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {rnReport && (
                  <span
                    data-testid="rn-kernel-verdict-badge"
                    className={`mono text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border ${rnVerdictBadgeClass(
                      rnReport.actionVerdict
                    )}`}
                  >
                    {rnReport.actionVerdict}
                  </span>
                )}
                <button
                  type="button"
                  data-testid="rn-kernel-verify-seal-btn"
                  onClick={handleVerifyRnSeal}
                  disabled={!rnReport || rnSealState === 'pending'}
                  className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
                >
                  <KeyRound className="w-3.5 h-3.5 text-emerald-200" aria-hidden="true" />
                  <span>{rnSealState === 'pending' ? 'Verifying...' : 'Verify Seal'}</span>
                </button>
                <button
                  type="button"
                  data-testid="rn-kernel-refresh-btn"
                  onClick={() => fetchRnKernelSnapshot(rnScenarioId, true)}
                  disabled={rnLoading || rnRefreshing}
                  className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-100 hover:bg-fuchsia-500/30 disabled:opacity-50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${rnLoading || rnRefreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{rnRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Scenario Selector */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="RN-Kernel scenarios">
              {RN_KERNEL_SCENARIO_OPTIONS.map((opt) => {
                const selected = rnScenarioId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`rn-scenario-${opt.id}`}
                    aria-pressed={selected}
                    onClick={() => setRnScenarioId(opt.id)}
                    className={`mono text-[11px] px-2.5 py-1.5 rounded-lg border transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                      selected
                        ? 'border-fuchsia-400/80 bg-fuchsia-500/25 text-white shadow-[0_0_14px_-5px_rgba(217,70,239,0.8)]'
                        : 'border-white/10 bg-black/35 text-gray-300 hover:border-fuchsia-400/45 hover:text-white'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 mono text-[10px]">
              <span className="px-2.5 py-1 rounded-md border border-amber-400/40 bg-amber-500/12 text-amber-200 uppercase tracking-[0.14em]">
                DRY RUN // PAPER ONLY // 0 ORDERS
              </span>
              <span
                data-testid="rn-kernel-seal-badge"
                className={`px-2.5 py-1 rounded-full border inline-flex items-center gap-1 ${
                  rnSealState === 'verified'
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                    : rnSealState === 'failed'
                      ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                      : 'border-purple-400/35 bg-purple-500/12 text-purple-200'
                }`}
              >
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>
                  {rnSealState === 'verified'
                    ? `Ed25519 Verified (${rnReport?.seal.receiptId.slice(0, 8) ?? ''})`
                    : rnSealState === 'failed'
                      ? 'Ed25519 Verify Failed'
                      : rnSealState === 'pending'
                        ? 'Ed25519 Verifying...'
                        : rnSealState === 'unverified'
                          ? 'Seal Unverified'
                          : 'Ed25519 + ML-DSA-65 Reserved'}
                </span>
              </span>
            </div>
          </div>

          {rnError && (
            <div
              role="alert"
              className="rounded-lg px-3.5 py-2.5 border border-rose-400/45 bg-rose-500/15 text-xs text-rose-200"
            >
              {rnError}
            </div>
          )}

          {rnLoading && !rnReport ? (
            <div className="rounded-xl p-6 border border-white/10 bg-black/40 mono text-xs text-gray-400 text-center">
              Computing range-nullspace decomposition and Ed25519 receipt...
            </div>
          ) : null}

          {rnReport && (
            <>
              {/* Horizontal EER vs PFR Split Bar */}
              <div
                data-testid="rn-kernel-eer-pfr-bar"
                className="rounded-xl p-4 border space-y-2.5"
                style={{
                  background: 'rgba(10, 11, 18, 0.88)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mono text-[11px]">
                  <span className="uppercase tracking-[0.16em] text-gray-300">
                    EER vs PFR Subspace Energy Split ({rnReport.rank}/{rnReport.dimensions.stateDim} measured)
                  </span>
                  <span className="tabular-nums text-gray-400">
                    EER <strong className="text-emerald-300">{(rnReport.eer * 100).toFixed(1)}%</strong> · PFR{' '}
                    <strong className="text-amber-300">{(rnReport.pfr * 100).toFixed(1)}%</strong> · Sum{' '}
                    {(rnReport.eer + rnReport.pfr).toFixed(6)}
                  </span>
                </div>
                <div className="h-6 w-full rounded-lg overflow-hidden border border-white/10 flex bg-black/50">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500/80 to-emerald-400/70 flex items-center justify-center mono text-[10px] font-bold text-black transition-all motion-reduce:transition-none overflow-hidden whitespace-nowrap"
                    style={{ width: `${Math.max(0, Math.min(100, rnReport.eer * 100))}%` }}
                  >
                    {rnReport.eer >= 0.16 ? `EVIDENCED ${(rnReport.eer * 100).toFixed(0)}%` : ''}
                  </div>
                  <div
                    className="h-full bg-gradient-to-r from-amber-500/75 to-rose-500/75 flex items-center justify-center mono text-[10px] font-bold text-black transition-all motion-reduce:transition-none overflow-hidden whitespace-nowrap"
                    style={{ width: `${Math.max(0, Math.min(100, rnReport.pfr * 100))}%` }}
                  >
                    {rnReport.pfr >= 0.16 ? `PRIOR-INFERRED ${(rnReport.pfr * 100).toFixed(0)}%` : ''}
                  </div>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">{rnReport.description}</p>
              </div>

              {/* KPI Strip: DFS / nullity / cond / PSD W2 / chi2_red */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                <div className="rounded-lg p-3 border border-white/10 bg-black/45">
                  <p className="mono text-[10px] uppercase text-gray-400">DFS</p>
                  <p className="mono text-sm font-bold text-emerald-300 mt-1 tabular-nums">
                    {rnReport.dfs.toFixed(2)}
                  </p>
                  <p className="mono text-[9px] text-gray-400 tabular-nums mt-0.5">
                    Bayes share {(rnReport.bayesianPrecisionShare * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg p-3 border border-white/10 bg-black/45">
                  <p className="mono text-[10px] uppercase text-gray-400">Nullity</p>
                  <p
                    className={`mono text-sm font-bold mt-1 tabular-nums ${
                      rnReport.nullity > 0 ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {rnReport.nullity} / {rnReport.dimensions.stateDim}
                  </p>
                  <p className="mono text-[9px] text-gray-400 tabular-nums mt-0.5">
                    rank {rnReport.rank} (ker J)
                  </p>
                </div>
                <div className="rounded-lg p-3 border border-white/10 bg-black/45">
                  <p className="mono text-[10px] uppercase text-gray-400">Cond</p>
                  <p className="mono text-sm font-bold text-sky-300 mt-1 tabular-nums">
                    {rnReport.conditionNumber !== null ? rnReport.conditionNumber.toFixed(2) : 'INF'}
                  </p>
                  <p className="mono text-[9px] text-gray-400 tabular-nums mt-0.5">
                    range singular ratio
                  </p>
                </div>
                <div className="rounded-lg p-3 border border-white/10 bg-black/45">
                  <p className="mono text-[10px] uppercase text-gray-400">PSD W2</p>
                  <p
                    className={`mono text-sm font-bold mt-1 tabular-nums ${
                      rnReport.psdW2 > 0.5 ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {rnReport.psdW2.toFixed(3)}
                  </p>
                  <p className="mono text-[9px] text-gray-400 tabular-nums mt-0.5">
                    2-prior posterior shift
                  </p>
                </div>
                <div className="rounded-lg p-3 border border-white/10 bg-black/45">
                  <p className="mono text-[10px] uppercase text-gray-400">chi2_red</p>
                  <p
                    className={`mono text-sm font-bold mt-1 tabular-nums ${
                      rnReport.anomalyAnchor.triggered ? 'text-rose-300' : 'text-emerald-300'
                    }`}
                  >
                    {rnReport.chi2Red.toFixed(2)}
                  </p>
                  <p className="mono text-[9px] text-gray-400 tabular-nums mt-0.5">
                    max |z| {rnReport.anomalyAnchor.maxAbsZ.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Anomaly Anchor Banner */}
              <div
                data-testid="rn-kernel-anomaly-banner"
                className={`rounded-lg px-3.5 py-2.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                  rnReport.anomalyAnchor.triggered
                    ? 'border-rose-400/55 bg-rose-500/15 text-rose-100'
                    : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                }`}
              >
                <div className="flex items-start sm:items-center gap-2 min-w-0">
                  {rnReport.anomalyAnchor.triggered ? (
                    <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                  )}
                  <span className="mono text-[11px] break-words">
                    {rnReport.anomalyAnchor.triggered
                      ? `ANOMALY ANCHOR TRIGGERED · ANTI-PRIOR-HEALING LOCKED · Flagged: ${rnReport.anomalyAnchor.flaggedLabels.join(', ') || 'residual chi2 breach'}`
                      : `Anomaly Anchor Clear · anti-prior-healing armed (chi2_red ${rnReport.chi2Red.toFixed(2)} < ${rnReport.anomalyAnchor.chi2Threshold.toFixed(2)}, max |z| ${rnReport.anomalyAnchor.maxAbsZ.toFixed(2)} < ${rnReport.anomalyAnchor.zThreshold.toFixed(2)})`}
                  </span>
                </div>
                <span className="mono text-[10px] uppercase tracking-[0.12em] shrink-0">
                  {rnReport.anomalyAnchor.antiPriorHealingLocked ? 'LOCK: ON' : 'LOCK: ARMED'}
                </span>
              </div>

              {/* Hideability rho(v) Table + Active Nullspace Collapse Planner */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Hideability Table */}
                <div
                  data-testid="rn-kernel-hideability-table"
                  className="rounded-xl p-4 border space-y-2.5 min-w-0"
                  style={{
                    background: 'rgba(10, 11, 18, 0.85)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="mono text-[10px] uppercase tracking-[0.18em] text-gray-300">
                      Hideability rho(v) Table
                    </p>
                    <span className="mono text-[10px] text-gray-400 tabular-nums">
                      {rnReport.hideableCount} hideable · {rnReport.evidencedCount} evidenced
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse mono text-[11px]">
                      <thead>
                        <tr className="border-b border-white/10 text-[10px] uppercase text-gray-400">
                          <th className="py-1.5 pr-2">Direction</th>
                          <th className="py-1.5 px-2 text-right">rho(v)</th>
                          <th className="py-1.5 px-2 text-right">Null</th>
                          <th className="py-1.5 pl-2 text-right">Class</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rnReport.hideabilityScores.map((entry) => (
                          <tr key={entry.id} className="border-b border-white/5 last:border-b-0">
                            <td className="py-2 pr-2 text-gray-200">{entry.label}</td>
                            <td className="py-2 px-2 text-right tabular-nums text-gray-100">
                              {entry.rho.toFixed(3)}
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums text-gray-400">
                              {entry.nullspaceEnergy.toFixed(3)}
                            </td>
                            <td className="py-2 pl-2 text-right">
                              <span
                                className={`inline-block text-[9px] px-1.5 py-0.5 rounded border whitespace-nowrap ${rnHideabilityBadgeClass(
                                  entry.classification
                                )}`}
                              >
                                {entry.classification}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Active Nullspace Collapse Planner */}
                <div
                  data-testid="rn-kernel-planner-card"
                  className="rounded-xl p-4 border space-y-2.5 min-w-0"
                  style={{
                    background: 'rgba(10, 11, 18, 0.85)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="mono text-[10px] uppercase tracking-[0.18em] text-fuchsia-200">
                      Active Nullspace Collapse Planner (next_orthogonal_sensor)
                    </p>
                  </div>

                  {rnReport.nextOrthogonalSensor ? (
                    <>
                      <div className="rounded-lg p-3 border border-fuchsia-400/40 bg-fuchsia-500/12 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="mono text-xs font-semibold text-white">
                            {rnReport.nextOrthogonalSensor.label}
                          </span>
                          <span className="mono text-[10px] px-2 py-0.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 text-emerald-200 shrink-0 tabular-nums">
                            +{rnReport.nextOrthogonalSensor.deltaLogdet.toFixed(2)} nats
                          </span>
                        </div>
                        <p className="mono text-[10px] text-fuchsia-100 tabular-nums">
                          {rnReport.nextOrthogonalSensor.gainPer1kUsd.toFixed(2)} nats/$1K · Cost{' '}
                          {formatUsd(rnReport.nextOrthogonalSensor.costUsd)} · Overlap ker(J){' '}
                          {(rnReport.nextOrthogonalSensor.nullspaceOverlap * 100).toFixed(0)}% · Rank +
                          {rnReport.nextOrthogonalSensor.projectedRankGain}
                        </p>
                        <p className="text-xs text-gray-300 leading-relaxed">
                          {rnReport.nextOrthogonalSensor.rationale}
                        </p>
                      </div>

                      {rnReport.candidateRankings.length > 1 && (
                        <div className="space-y-1.5 pt-1">
                          {rnReport.candidateRankings.slice(1).map((cand) => (
                            <div
                              key={cand.id}
                              className="rounded-md px-2.5 py-2 border border-white/10 bg-black/35 flex flex-wrap items-center justify-between gap-2 mono text-[10px]"
                            >
                              <span className="text-gray-300">{cand.label}</span>
                              <span className="text-gray-400 tabular-nums">
                                +{cand.deltaLogdet.toFixed(2)} nats · {cand.gainPer1kUsd.toFixed(2)}/$1K ·{' '}
                                {formatUsd(cand.costUsd)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="mono text-xs text-gray-400">No candidate sensors supplied.</p>
                  )}
                </div>
              </div>

              {/* Footer Scope & Summary */}
              <div
                className="rounded-lg px-3.5 py-2.5 border space-y-1.5 text-xs text-gray-300"
                style={{
                  background: 'rgba(5, 5, 8, 0.65)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p>{rnReport.summary}</p>
                <p className="mono text-[10px] text-gray-400 break-all">
                  schema: {rnReport.schemaVersion} · dryRun: true · paperTradingOnly: true · ordersPlaced: 0 ·
                  provesByteCommitmentOnly: true · pqcReservedAlg: {rnReport.pqcReservedAlg} · sha256:{' '}
                  {rnReport.sha256Digest.slice(0, 16)}...
                </p>
              </div>
            </>
          )}
        </div>
      ) : (
        <div
          id="darwin-tabpanel-overview"
          role="tabpanel"
          aria-labelledby="darwin-tab-overview"
          className="space-y-5"
        >

      {/* Interactive Capital Allocator Bar */}
      <div
        className="rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          background: 'rgba(16, 17, 27, 0.78)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <span className="mono text-[10px] uppercase tracking-[0.22em] text-gray-400">
            Capital Allocator
          </span>
          <span
            data-testid="darwin-active-capital"
            className="mono text-sm font-bold text-purple-300 whitespace-nowrap tabular-nums"
          >
            {formatUsd(data.capitalUsd)}
          </span>
          {isUpdatingCapital && (
            <span className="mono text-[10px] text-sky-300 inline-flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Updating...
            </span>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Capital allocation presets"
        >
          {CAPITAL_PRESETS.map((preset) => {
            const selected = capital === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                aria-pressed={selected}
                onClick={() => handleSelectCapital(preset.value)}
                className={`mono text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all motion-reduce:transition-none animate-press ${FOCUS_RING_CLASS} ${
                  selected
                    ? 'border-purple-400/70 bg-purple-500/25 text-white shadow-[0_0_18px_-6px_rgba(168,85,247,0.85)]'
                    : 'border-white/10 bg-black/30 text-gray-300 hover:border-purple-400/40 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg px-3.5 py-2.5 border border-amber-400/40 bg-amber-500/10 text-xs text-amber-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}. Showing last loaded snapshot.</span>
        </div>
      )}

      {/* Visual Phase 2B Dual-Metric SVG Gauge + Effective Bets + Gross Exposure Bar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8">
          <Phase2BDualMetricGauge
            harVolPct={data.regime.currentHarVolPct}
            q90SpyAbsReturn={data.regime.q90SpyAbsReturn}
            burstinessBn={data.regime.currentBurstinessBn}
            shockDensity21d={data.regime.shockDensity21d}
            recentShockCount126d={data.regime.recentShockCount126d}
            isDefensive={isDefensive}
          />
        </div>

        <div className="xl:col-span-4 flex flex-col justify-between gap-3">
          {/* Effective Independent Bets Card */}
          <div
            className="rounded-xl p-4 border flex-1 flex flex-col justify-between"
            style={{
              background: 'rgba(16, 17, 27, 0.82)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
                Effective Independent Bets
              </p>
              <span className="mono text-[10px] px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200 whitespace-nowrap tabular-nums">
                R0 {data.crowding.r0.toFixed(2)}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="mono text-2xl font-bold text-gray-100 tabular-nums">
                {EFFECTIVE_BETS_DARWIN.toFixed(2)}
              </span>
              <span className="mono text-xs text-gray-400 tabular-nums">
                vs {EFFECTIVE_BETS_BASELINE.toFixed(2)} baseline
              </span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              Chokepoint Barbell orthogonality vs crowded Mag-7 basket (r cap {data.crowding.threshold.toFixed(2)}).
            </p>
          </div>

          {/* Target Gross Equity Exposure Bar */}
          <div
            className="rounded-xl p-4 border"
            style={{
              background: 'rgba(16, 17, 27, 0.82)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
                Target Gross Equity Exposure
              </p>
              <span className="mono text-xs font-bold text-sky-300 whitespace-nowrap tabular-nums">
                {grossPct}% Eq / {reservePct}% Res
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Target gross equity exposure"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={grossPct}
              className="h-3 w-full rounded-full overflow-hidden flex border border-white/10 bg-black/50"
            >
              <div
                className="h-full transition-all duration-300 motion-reduce:transition-none"
                style={{
                  width: `${grossPct}%`,
                  background: 'linear-gradient(90deg, var(--brand-amethyst), var(--brand-cyan))',
                }}
              />
              {reservePct > 0 && (
                <div
                  className="h-full transition-all duration-300 motion-reduce:transition-none"
                  style={{
                    width: `${reservePct}%`,
                    background: 'linear-gradient(90deg, var(--brand-gold), rgba(215, 178, 109, 0.45))',
                  }}
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 mt-2 mono text-[10px] text-gray-400 tabular-nums">
              <span className="whitespace-nowrap">Equity: {formatUsd(grossDollars)}</span>
              <span className="whitespace-nowrap">
                Reserve: {formatUsd(protectionDeltaUsd)} ({goldSharePct}% GLD / {tbillSharePct}% SHY)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Live BH-FDR + Crowding R0 Falsification Runner */}
      <div
        className="rounded-xl p-4 border space-y-3.5"
        style={{
          background: 'rgba(16, 17, 27, 0.82)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-purple-300 shrink-0" aria-hidden="true" />
            <div>
              <p className="mono text-[10px] uppercase tracking-[0.22em] text-gray-400">
                Interactive Statistical Gate · POST /api/v1/darwin/falsify
              </p>
              <h4 className="text-sm font-semibold text-gray-100">
                Live BH-FDR + Crowding R0 Falsification Runner
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunFalsification}
            disabled={falsifyRunning}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold text-white border border-purple-400/50 transition-all motion-reduce:transition-none animate-press disabled:opacity-60 inline-flex items-center justify-center gap-2 self-start md:self-auto ${FOCUS_RING_CLASS}`}
            style={{
              background: 'linear-gradient(90deg, rgba(123, 44, 255, 0.85), rgba(56, 189, 248, 0.72))',
            }}
          >
            {falsifyRunning ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{falsifyRunning ? 'Running BH-FDR Gate...' : 'Run Falsification Gate'}</span>
          </button>
        </div>

        {/* Preset Switcher */}
        <div className="space-y-2">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Falsification test presets"
          >
            {FALSIFICATION_PRESETS.map((preset) => {
              const active = preset.id === selectedPreset;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedPreset(preset.id)}
                  className={`mono text-[11px] px-3 py-1.5 rounded-lg border transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                    active
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                      : 'border-white/10 bg-black/30 text-gray-300 hover:border-purple-400/40 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-gray-400">{activePreset.summary}</p>
        </div>

        {falsifyError && (
          <div
            role="alert"
            className="rounded-lg px-3 py-2 border border-rose-400/40 bg-rose-500/15 text-xs text-rose-200"
          >
            {falsifyError}
          </div>
        )}

        {/* Live Telemetry Readout */}
        <div
          data-testid="falsification-telemetry"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
        >
          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">
              {falsifyResult ? `Live Verdict (${lastPresetRan})` : 'Snapshot Verdict'}
            </p>
            <p
              className={`mono text-xs sm:text-sm font-bold mt-1 ${
                displayedVerdict === 'VERIFIED' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {displayedVerdict}
            </p>
          </div>

          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">Passed / Rejected</p>
            <p className="mono text-xs sm:text-sm font-bold text-gray-100 mt-1 whitespace-nowrap tabular-nums">
              {displayedPassedCount} passed / {displayedRejectedCount} rejected
            </p>
          </div>

          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">Decoy Control</p>
            <p
              className={`mono text-xs sm:text-sm font-bold mt-1 ${
                displayedDecoyPassed ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              decoyPassed: {String(displayedDecoyPassed)}
            </p>
          </div>

          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">Crowding R0 Quarantine</p>
            <p className="mono text-xs sm:text-sm font-bold text-purple-300 mt-1 whitespace-nowrap tabular-nums">
              R0 {displayedR0Before.toFixed(2)} -&gt; {displayedR0After.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Plain-English Falsification Gate Summary */}
        <div
          data-testid="falsification-plain-summary"
          className="rounded-lg px-3.5 py-2.5 border text-xs text-gray-200 leading-relaxed"
          style={{
            background: 'rgba(5, 5, 8, 0.55)',
            borderColor: 'rgba(255, 255, 255, 0.08)',
          }}
        >
          <span className="mono text-[10px] uppercase tracking-[0.18em] text-sky-300 mr-2">
            Gate Summary:
          </span>
          <span>{plainFalsificationSummary}</span>
        </div>

        {(displayedPassedFactors.length > 0 || displayedQuarantined.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {displayedPassedFactors.map((factor) => (
              <span
                key={`pass-${factor}`}
                className="mono text-[10px] px-2.5 py-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
              >
                PASS: {factor}
              </span>
            ))}
            {displayedQuarantined.map((q) => (
              <span
                key={`quarantine-${q.factor}`}
                className="mono text-[10px] px-2.5 py-1 rounded-full border border-purple-400/45 bg-purple-500/20 text-purple-200"
              >
                QUARANTINED: {q.factor} (clone of {q.cloneOf}, r={q.correlation.toFixed(2)})
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Compact Live PreMortem & Polytope Seal Status Strip */}
      <div
        id="polytope-oracle"
        data-testid="premortem-polytope-seal-strip"
        className="rounded-xl p-4 border space-y-3 scroll-mt-24"
        style={{
          background:
            'linear-gradient(135deg, rgba(56, 189, 248, 0.08) 0%, rgba(16, 17, 27, 0.88) 55%, rgba(168, 85, 247, 0.1) 100%)',
          borderColor: 'rgba(56, 189, 248, 0.28)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            <div>
              <p className="mono text-[10px] uppercase tracking-[0.22em] text-sky-200">
                DARWIN-THYMUS v2 · Ed25519 Pre-Commit Seal
              </p>
              <h4 className="text-sm font-semibold text-gray-100">
                PreMortem &amp; Polytope Seal
              </h4>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('shadow-ledger')}
              className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-purple-400/45 bg-purple-500/15 text-purple-100 hover:bg-purple-500/25 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
            >
              <Radar className="w-3 h-3 text-purple-300" aria-hidden="true" />
              <span>Open Shadow L2 Ledger</span>
            </button>
            <a
              href={DARWIN_FRONTIER_V2_URL}
              target="_blank"
              rel="noreferrer"
              className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
            >
              <span>Open Frontier v2 Lab</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* POLYTOPE-ORACLE Live Strip Cell */}
          <div
            data-testid="polytope-seal-card"
            className="rounded-lg p-3 border space-y-2"
            style={{
              background: 'rgba(5, 5, 8, 0.68)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Radar className="w-3.5 h-3.5 text-purple-300 shrink-0" aria-hidden="true" />
                <span className="mono text-[11px] font-semibold text-gray-100">
                  POLYTOPE-ORACLE
                </span>
                <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-amber-400/35 bg-amber-500/10 text-amber-200">
                  dryRun: true
                </span>
              </div>
              <button
                type="button"
                onClick={handleScanPolytope}
                disabled={polytopeRunning}
                className={`mono text-[10px] font-semibold px-2.5 py-1 rounded-md border border-purple-400/50 bg-purple-500/20 text-purple-100 hover:bg-purple-500/30 disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS}`}
              >
                {polytopeRunning ? (
                  <RefreshCw className="w-3 h-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Radar className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{polytopeRunning ? 'Scanning...' : 'Scan Live Polytope'}</span>
              </button>
            </div>

            {polytopeError && (
              <p role="alert" className="text-[11px] text-rose-300 mono">
                {polytopeError}
              </p>
            )}

            {polytopeResult ? (
              <div className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums">
                <span className="px-2 py-0.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-200">
                  PM {polytopeResult.venues.polymarket.live ? `live ${polytopeResult.venues.polymarket.count}` : 'fallback'}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                  Kalshi {polytopeResult.venues.kalshi.live ? `live ${polytopeResult.venues.kalshi.count}` : 'fallback'}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                  Breaches {polytopeResult.violationsBefore} -&gt; {polytopeResult.violationsAfter} ({polytopeResult.coherenceEdgeBps.toFixed(0)} bps)
                </span>
                <span className="px-2 py-0.5 rounded-full border border-white/15 bg-white/5 text-gray-200">
                  R0 {polytopeResult.crowdingR0After.toFixed(2)} | Ed25519 {polytopeResult.seal.receiptId.slice(0, 8)}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-gray-400">
                Live Polymarket + Kalshi 6-node Frechet-Boole coherence scan with 0.25x Kelly caps and Ed25519 pre-commit seal.
              </p>
            )}
          </div>

          {/* DARWIN-THYMUS PreMortem Live Strip Cell */}
          <div
            data-testid="premortem-seal-card"
            className="rounded-lg p-3 border space-y-2"
            style={{
              background: 'rgba(5, 5, 8, 0.68)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                <span className="mono text-[11px] font-semibold text-gray-100">
                  DARWIN-THYMUS PreMortem
                </span>
                <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-200">
                  D_KL=0 unseen
                </span>
              </div>
              <button
                type="button"
                onClick={handleRunPreMortem}
                disabled={premortemRunning}
                className={`mono text-[10px] font-semibold px-2.5 py-1 rounded-md border border-sky-400/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS}`}
              >
                {premortemRunning ? (
                  <RefreshCw className="w-3 h-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{premortemRunning ? 'Sealing...' : 'Run PreMortem Seal'}</span>
              </button>
            </div>

            {premortemError && (
              <p role="alert" className="text-[11px] text-rose-300 mono">
                {premortemError}
              </p>
            )}

            {premortemResult ? (
              <div className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums">
                <span
                  className={`px-2 py-0.5 rounded-full border ${
                    premortemResult.verdict === 'COMMIT_ALLOWED'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {premortemResult.verdict}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                  S_immune {premortemResult.sImmune >= 0 ? '+' : ''}
                  {premortemResult.sImmune.toFixed(3)}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                  CEP {premortemResult.cepAudit.status}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-white/15 bg-white/5 text-gray-200">
                  Ed25519 {premortemResult.seal.receiptId.slice(0, 8)}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-gray-400">
                Action-level FLEx x PreMortem log-odds gate with Metamorphic CEP audit and Ed25519 signed commit receipt.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Darwin-Immune v3.0 Silent Collapse Tomography Panel */}
      <div
        id="silent-collapse-tomography"
        data-testid="silent-collapse-tomography-panel"
        className="rounded-xl p-4 border space-y-3.5 scroll-mt-24"
        style={{
          background:
            'linear-gradient(135deg, rgba(168, 85, 247, 0.12) 0%, rgba(16, 17, 27, 0.9) 55%, rgba(56, 189, 248, 0.09) 100%)',
          borderColor: 'rgba(168, 85, 247, 0.32)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-purple-300 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="mono text-[10px] uppercase tracking-[0.2em] text-purple-200 break-words">
                BoundaryCore Tomography Spec v3.0 · POST /api/v1/boundary/tomography
              </p>
              <h4 className="text-sm font-semibold text-gray-100">
                Silent Collapse Tomography
              </h4>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tomographyResult && (
              <span
                data-testid="tomography-verdict-badge"
                className={`mono text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border ${tomographyVerdictBadgeClass(
                  tomographyResult.verdict
                )}`}
              >
                {tomographyResult.verdict}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleRunTomography(selectedTomographyPreset)}
              disabled={tomographyRunning}
              className={`mono text-[10px] font-semibold px-2.5 py-1 rounded-md border border-purple-400/50 bg-purple-500/20 text-purple-100 hover:bg-purple-500/30 disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS}`}
            >
              <RefreshCw
                className={`w-3 h-3 ${tomographyRunning ? 'animate-spin motion-reduce:animate-none' : ''}`}
                aria-hidden="true"
              />
              <span>{tomographyRunning ? 'Scanning...' : 'Run Tomography'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Preset Pills */}
        <div className="space-y-1.5">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Silent Collapse Tomography presets"
          >
            {TOMOGRAPHY_PRESETS.map((preset) => {
              const active = selectedTomographyPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`tomography-preset-${preset.id}`}
                  aria-pressed={active}
                  disabled={tomographyRunning}
                  onClick={() => handleRunTomography(preset.id)}
                  className={`mono text-[11px] px-2.5 py-1.5 rounded-lg border transition-colors motion-reduce:transition-none disabled:opacity-60 ${FOCUS_RING_CLASS} ${
                    active
                      ? 'border-purple-400/75 bg-purple-500/25 text-white shadow-[0_0_16px_-6px_rgba(168,85,247,0.85)]'
                      : 'border-white/10 bg-black/35 text-gray-300 hover:border-sky-400/45 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-gray-400">
            {TOMOGRAPHY_PRESETS.find((p) => p.id === selectedTomographyPreset)?.hint}
          </p>
        </div>

        {tomographyError && (
          <div
            role="alert"
            className="rounded-lg px-3 py-2 border border-rose-400/40 bg-rose-500/15 text-xs text-rose-200"
          >
            {tomographyError}
          </div>
        )}

        {tomographyResult ? (
          <div className="space-y-2.5">
            <div
              data-testid="tomography-metrics-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
            >
              {/* 1. Effective Rank (SVDCollapseSensor) */}
              <div
                data-testid="tomography-effective-rank"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Effective Rank (SVD)</p>
                <p
                  className={`mono text-sm font-bold mt-1 tabular-nums ${
                    tomographyResult.sensors.svdCollapse.silentCollapseDetected
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {tomographyResult.sensors.svdCollapse.effectiveRank.toFixed(2)} /{' '}
                  {tomographyResult.sensors.svdCollapse.maxRank} (
                  {(tomographyResult.sensors.svdCollapse.normalizedRankRatio * 100).toFixed(0)}%)
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  PC1 {(tomographyResult.sensors.svdCollapse.principalConcentration * 100).toFixed(1)}% ·
                  Orth {(tomographyResult.sensors.svdCollapse.orthogonalSubspaceVariance * 100).toFixed(1)}%
                  {tomographyResult.sensors.svdCollapse.flatScalarMasking ? ' · Flat PnL Mask' : ''}
                </p>
              </div>

              {/* 2. Constraint Rank */}
              <div
                data-testid="tomography-constraint-rank"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Constraint Rank</p>
                <p
                  className={`mono text-sm font-bold mt-1 tabular-nums ${
                    tomographyResult.sensors.constraintRank.collapsed
                      ? 'text-amber-300'
                      : 'text-sky-200'
                  }`}
                >
                  {tomographyResult.sensors.constraintRank.effectiveConstraintRank} /{' '}
                  {tomographyResult.sensors.constraintRank.totalChecks}
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  Redundancy {(tomographyResult.sensors.constraintRank.redundancyRatio * 100).toFixed(0)}% ·{' '}
                  {tomographyResult.sensors.constraintRank.status}
                </p>
              </div>

              {/* 3. Anchor Retention */}
              <div
                data-testid="tomography-anchor-retention"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Anchor Retention</p>
                <p
                  className={`mono text-sm font-bold mt-1 tabular-nums ${
                    tomographyResult.sensors.anchorDrift.anchorCollapseDetected
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {(tomographyResult.sensors.anchorDrift.anchorCoverageRetention * 100).toFixed(0)}% (
                  {tomographyResult.sensors.anchorDrift.coveredAnchorCount}/
                  {tomographyResult.sensors.anchorDrift.liveAnchorCount})
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  Drift {tomographyResult.sensors.anchorDrift.driftScore.toFixed(2)} ·{' '}
                  {tomographyResult.sensors.anchorDrift.status}
                </p>
              </div>

              {/* 4. Livelock Verdict (MAST-4) */}
              <div
                data-testid="tomography-livelock-verdict"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Livelock Verdict (MAST-4)</p>
                <p
                  className={`mono text-sm font-bold mt-1 ${
                    tomographyResult.sensors.compactionLivelock.livelockDetected
                      ? 'text-rose-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {tomographyResult.sensors.compactionLivelock.verdict}
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  Code {tomographyResult.sensors.compactionLivelock.mastCode} · Streak{' '}
                  {tomographyResult.sensors.compactionLivelock.maxRepeatStreak} across{' '}
                  {tomographyResult.sensors.compactionLivelock.distinctCycles} cycles
                </p>
              </div>

              {/* 5. Mission Gate */}
              <div
                data-testid="tomography-mission-gate"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Mission Gate</p>
                <p
                  className={`mono text-sm font-bold mt-1 ${
                    tomographyResult.sensors.missionGate.authorized
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                  }`}
                >
                  {tomographyResult.sensors.missionGate.verdict}
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums break-words">
                  {tomographyResult.sensors.missionGate.ticker}{' '}
                  {formatUsd(tomographyResult.sensors.missionGate.notionalUsd)} /{' '}
                  {formatUsd(tomographyResult.sensors.missionGate.maxNotionalUsd)} ·{' '}
                  {tomographyResult.sensors.missionGate.sink}
                </p>
              </div>

              {/* 6. Decision-Plane Verdict */}
              <div
                data-testid="tomography-decision-verdict"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Decision-Plane Verdict</p>
                <p
                  className={`mono text-sm font-bold mt-1 break-words ${
                    tomographyResult.verdict === 'COMMIT_ALLOWED'
                      ? 'text-emerald-300'
                      : tomographyResult.verdict === 'QUARANTINE_COLLAPSE'
                        ? 'text-amber-300'
                        : 'text-rose-300'
                  }`}
                >
                  {tomographyResult.verdict}
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 break-words">
                  {tomographyResult.triggeredGuards.length > 0
                    ? tomographyResult.triggeredGuards.join(', ')
                    : 'All 5 guards verified clear'}
                </p>
              </div>
            </div>

            {/* Summary & Ed25519 Cryptographic Seal Strip */}
            <div
              data-testid="tomography-summary"
              className="rounded-lg px-3 py-2.5 border text-xs text-gray-200 leading-relaxed space-y-2"
              style={{
                background: 'rgba(5, 5, 8, 0.6)',
                borderColor: 'rgba(255, 255, 255, 0.08)',
              }}
            >
              <p>{tomographyResult.summary}</p>
              <div
                data-testid="tomography-seal-badge"
                className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums pt-1 border-t border-white/10"
              >
                <span className="px-2 py-0.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-200 inline-flex items-center gap-1">
                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                  <span>
                    Ed25519 ({tomographyResult.seal.keyMode ?? 'persistent'}){' '}
                    {tomographyResult.seal.receiptId.slice(0, 8)}
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                  SHA-256 {tomographyResult.sha256Digest.slice(0, 12)}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                  Span {tomographyResult.resource_sink_span.spanId.slice(0, 10)}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/10 text-amber-200">
                  dryRun: true
                </span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-gray-400">
            Select a preset above to run live Silent Collapse Tomography with persistent Ed25519 decision-plane sealing.
          </p>
        )}
      </div>

      {/* BoundaryCore Spectral Contagion & Factor Crowding Radar Card */}
      <div
        id="spectral-radar"
        data-testid="spectral-radar-panel"
        className="rounded-xl p-4 border space-y-3.5 scroll-mt-24"
        style={{
          background:
            'linear-gradient(135deg, rgba(56, 189, 248, 0.09) 0%, rgba(16, 17, 27, 0.92) 52%, rgba(168, 85, 247, 0.14) 100%)',
          borderColor: 'rgba(56, 189, 248, 0.28)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <Radar className="w-4 h-4 text-sky-300 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="mono text-[10px] uppercase tracking-[0.2em] text-sky-200 break-words">
                BoundaryCore Spectral Radar v0.5.0 · GET /api/v1/boundary/spectral-radar
              </p>
              <h4 className="text-sm font-semibold text-gray-100">
                Spectral Contagion &amp; Factor Crowding Radar
              </h4>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {spectralResult && (
              <span
                data-testid="spectral-radar-verdict-badge"
                className={`mono text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border ${spectralVerdictBadgeClass(
                  spectralResult.verdict
                )}`}
              >
                {spectralResult.verdict}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleRunSpectralRadar(selectedSpectralPreset)}
              disabled={spectralRunning}
              className={`mono text-[10px] font-semibold px-2.5 py-1 rounded-md border border-sky-400/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS}`}
            >
              <RefreshCw
                className={`w-3 h-3 ${spectralRunning ? 'animate-spin motion-reduce:animate-none' : ''}`}
                aria-hidden="true"
              />
              <span>{spectralRunning ? 'Scanning...' : 'Scan Spectrum'}</span>
            </button>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="space-y-1.5">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Spectral Radar presets"
          >
            {SPECTRAL_RADAR_PRESETS.map((preset) => {
              const active = selectedSpectralPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`spectral-preset-${preset.id}`}
                  aria-pressed={active}
                  disabled={spectralRunning}
                  onClick={() => handleRunSpectralRadar(preset.id)}
                  className={`mono text-[11px] px-2.5 py-1.5 rounded-lg border transition-colors motion-reduce:transition-none disabled:opacity-60 ${FOCUS_RING_CLASS} ${
                    active
                      ? 'border-sky-400/75 bg-sky-500/25 text-white shadow-[0_0_16px_-6px_rgba(56,189,248,0.85)]'
                      : 'border-white/10 bg-black/35 text-gray-300 hover:border-purple-400/45 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-gray-400">
            {SPECTRAL_RADAR_PRESETS.find((p) => p.id === selectedSpectralPreset)?.hint}
          </p>
        </div>

        {spectralError && (
          <div
            role="alert"
            className="rounded-lg px-3 py-2 border border-rose-400/40 bg-rose-500/15 text-xs text-rose-200"
          >
            {spectralError}
          </div>
        )}

        {spectralResult ? (
          <div className="space-y-3">
            {/* 4 Key Spectral Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div
                data-testid="spectral-erank-tile"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Roy-Vetterli eRank</p>
                <p
                  className={`mono text-sm font-bold mt-1 tabular-nums ${
                    spectralResult.spectralMetrics.normalizedEffectiveDim <= 0.55
                      ? 'text-rose-300'
                      : spectralResult.spectralMetrics.normalizedEffectiveDim <= 0.78
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {spectralResult.spectralMetrics.eRank.toFixed(2)} /{' '}
                  {spectralResult.dimensions.factors}
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  Eff. Dim {(spectralResult.spectralMetrics.normalizedEffectiveDim * 100).toFixed(0)}% · PC1{' '}
                  {(spectralResult.spectralMetrics.principalShare * 100).toFixed(0)}%
                </p>
              </div>

              <div
                data-testid="spectral-cspec-tile"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Subspace Alignment (C_spec)</p>
                <p
                  className={`mono text-sm font-bold mt-1 tabular-nums ${
                    spectralResult.spectralMetrics.cSpec >= 0.85
                      ? 'text-rose-300'
                      : spectralResult.spectralMetrics.cSpec >= 0.6
                        ? 'text-amber-300'
                        : 'text-sky-200'
                  }`}
                >
                  {spectralResult.spectralMetrics.cSpec.toFixed(3)}
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  Max Pair {spectralResult.spectralMetrics.cSpecMax.toFixed(2)} · Mean |r|{' '}
                  {spectralResult.spectralMetrics.meanAbsCorrelation.toFixed(2)}
                </p>
              </div>

              <div
                data-testid="spectral-mp-tile"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">MP Excursion (lambda_1 / lambda_+)</p>
                <p
                  className={`mono text-sm font-bold mt-1 tabular-nums ${
                    spectralResult.spectralMetrics.mpExcursionRatio >= 1.65
                      ? 'text-rose-300'
                      : spectralResult.spectralMetrics.mpExcursionRatio >= 1.25
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {spectralResult.spectralMetrics.mpExcursionRatio.toFixed(2)}x
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  L1 {spectralResult.spectralMetrics.lambda1.toFixed(2)} vs MP{' '}
                  {spectralResult.spectralMetrics.mpLambdaPlus.toFixed(2)} ({spectralResult.spectralMetrics.spikesAboveBulk}{' '}
                  spike{spectralResult.spectralMetrics.spikesAboveBulk === 1 ? '' : 's'})
                </p>
              </div>

              <div
                data-testid="spectral-rms-illusion-tile"
                className="rounded-lg p-3 border min-w-0"
                style={{
                  background: 'rgba(5, 5, 8, 0.72)',
                  borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">RMS Spread Illusion</p>
                <p
                  className={`mono text-sm font-bold mt-1 ${
                    spectralResult.rmsSpreadIllusion.rmsSpreadIllusionDetected
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {spectralResult.rmsSpreadIllusion.rmsSpreadIllusionDetected ? 'DETECTED' : 'CLEAR'}
                </p>
                <p className="mono text-[10px] text-gray-400 mt-1 tabular-nums">
                  Vol {spectralResult.rmsSpreadIllusion.scalarVolRatio.toFixed(2)}x base · Lead{' '}
                  {spectralResult.rmsSpreadIllusion.leadTimeBarsBeforeVolSpike} bars
                </p>
              </div>
            </div>

            {/* Inline SVG Eigenvalue Spectrum Bar Chart */}
            <SpectralEigenvalueChart
              eigenvalues={spectralResult.spectralMetrics.eigenvalues}
              mpLambdaPlus={spectralResult.spectralMetrics.mpLambdaPlus}
              factorCount={spectralResult.dimensions.factors}
            />

            {/* Unified Rank-per-Dollar Strip */}
            <div
              className="rounded-lg p-3 border space-y-2"
              style={{
                background: 'rgba(5, 5, 8, 0.62)',
                borderColor: 'rgba(255, 255, 255, 0.08)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
                  Unified Rank-per-Dollar (LOO Marginal eRank)
                </p>
                <p className="mono text-[10px] text-gray-400 tabular-nums">
                  Prune candidates:{' '}
                  <strong
                    className={
                      spectralResult.pruneCandidates.length > 0 ? 'text-amber-300' : 'text-emerald-300'
                    }
                  >
                    {spectralResult.pruneCandidates.length}
                  </strong>
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {spectralResult.rankPerDollar.map((item) => (
                  <div
                    key={item.factor}
                    className={`rounded-md p-2 border min-w-0 ${
                      item.pruneCandidate
                        ? 'border-amber-400/35 bg-amber-500/10'
                        : 'border-white/10 bg-black/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="mono text-[10px] font-semibold text-gray-100 truncate">
                        {item.factor}
                      </span>
                      {item.pruneCandidate && (
                        <span className="mono text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 shrink-0">
                          PRUNE
                        </span>
                      )}
                    </div>
                    <p
                      className={`mono text-[11px] font-bold mt-1 tabular-nums ${
                        item.marginalEffectiveRank <= 0.15 ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {item.marginalEffectiveRank >= 0 ? '+' : ''}
                      {item.marginalEffectiveRank.toFixed(2)} eRank
                    </p>
                    <p className="mono text-[9px] text-gray-400 tabular-nums">
                      {formatUsd(item.allocationUsd)} ({item.weightPct.toFixed(0)}%) ·{' '}
                      {item.rankPer100kUsd.toFixed(2)}/$100K
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Summary & Live Ed25519 Seal Verification Badge */}
            <div
              className="rounded-lg px-3 py-2.5 border text-xs text-gray-200 leading-relaxed space-y-2"
              style={{
                background: 'rgba(5, 5, 8, 0.6)',
                borderColor: 'rgba(255, 255, 255, 0.08)',
              }}
            >
              <p>{spectralResult.summary}</p>
              <div
                data-testid="spectral-seal-badge"
                className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums pt-1 border-t border-white/10"
              >
                <span
                  className={`px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                    spectralSealState === 'verified'
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : spectralSealState === 'failed'
                        ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                        : 'border-sky-400/35 bg-sky-500/15 text-sky-200'
                  }`}
                >
                  {spectralSealState === 'verified' ? (
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <KeyRound className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>
                    {spectralSealState === 'verified'
                      ? `Ed25519 Verified ${spectralResult.seal.receiptId.slice(0, 8)}`
                      : spectralSealState === 'failed'
                        ? `Ed25519 Verify Failed ${spectralResult.seal.receiptId.slice(0, 8)}`
                        : spectralSealState === 'pending'
                          ? `Ed25519 Verifying ${spectralResult.seal.receiptId.slice(0, 8)}`
                          : `Ed25519 Signed ${spectralResult.seal.receiptId.slice(0, 8)}`}
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                  ML-DSA-65 Reserved
                </span>
                <span className="px-2 py-0.5 rounded-full border border-white/15 bg-white/5 text-gray-300">
                  SHA-256 {spectralResult.sha256Digest.slice(0, 12)}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/10 text-amber-200">
                  paperTradingOnly: true
                </span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-gray-400">
            Loading live spectral contagion and factor crowding telemetry...
          </p>
        )}
      </div>

      {/* Collapsible Dry-Run Paper Rebalance Blotter + Copy JSON */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{
          background: 'rgba(16, 17, 27, 0.82)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            aria-expanded={blotterOpen}
            aria-controls="darwin-rebalance-blotter"
            onClick={() => setBlotterOpen((prev) => !prev)}
            className={`flex items-center gap-2.5 text-left group rounded-lg ${FOCUS_RING_CLASS}`}
          >
            <span className="w-7 h-7 rounded-lg border border-white/10 bg-black/40 flex items-center justify-center text-gray-300 group-hover:border-purple-400/50 group-hover:text-white transition-colors motion-reduce:transition-none">
              {blotterOpen ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-gray-100">
                  Dry-Run Paper Rebalance Blotter
                </span>
                <span className="mono text-[10px] px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                  {coreHoldingsCount} Chokepoint{hasShyReserve ? ' + SHY Reserve' : ''}
                </span>
                <span className="mono text-[10px] px-2 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/15 text-amber-200">
                  dryRun: true
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {blotterOpen
                  ? 'Hide 9-position Chokepoint Barbell sizing table'
                  : 'Expand 9-position Chokepoint Barbell live spot, target dollars, and share estimates'}
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyRebalanceJson}
              className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-purple-400/40 bg-purple-500/15 text-purple-100 hover:bg-purple-500/25 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 animate-press ${FOCUS_RING_CLASS}`}
            >
              {copiedJson ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-purple-300" aria-hidden="true" />
              )}
              <span>{copiedJson ? 'Copied Rebalance JSON' : 'Copy Rebalance JSON'}</span>
            </button>

            <a
              href={DARWIN_DECK_URL}
              target="_blank"
              rel="noreferrer"
              className={`mono text-[11px] px-3 py-1.5 rounded-lg border border-white/10 bg-black/30 text-gray-300 hover:border-sky-400/40 hover:text-sky-200 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
            >
              <span>darwin.metaventionsai.com</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {blotterOpen && (
          <div
            id="darwin-rebalance-blotter"
            className="border-t px-4 pb-4 pt-3 space-y-3"
            style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}
          >
            <div className="rounded-lg px-3 py-2 border border-amber-400/30 bg-amber-500/10 text-[11px] text-amber-200 mono flex flex-wrap items-center justify-between gap-2">
              <span>
                dryRun: true | Paper rebalance preview only. Zero live brokerage orders are transmitted.
              </span>
              <span className="whitespace-nowrap tabular-nums">
                Capital: {formatUsd(data.capitalUsd)}
              </span>
            </div>

            {/* Sleeve Filters & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter blotter by sleeve"
              >
                {SLEEVE_FILTERS.map((filterOption) => {
                  const active = sleeveFilter === filterOption.id;
                  const count =
                    filterOption.id === 'all'
                      ? data.holdings.length
                      : filterOption.id === 'core-equity'
                        ? coreEquityFilterCount
                        : defensiveFilterCount;
                  return (
                    <button
                      key={filterOption.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSleeveFilter(filterOption.id)}
                      className={`mono text-[11px] px-2.5 py-1 rounded-lg border transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                        active
                          ? 'border-purple-400/65 bg-purple-500/25 text-white'
                          : 'border-white/10 bg-black/30 text-gray-300 hover:border-purple-400/40 hover:text-white'
                      }`}
                    >
                      {filterOption.label} ({count})
                    </button>
                  );
                })}
              </div>

              <span className="mono text-[10px] text-gray-400 whitespace-nowrap tabular-nums">
                Showing {filteredAndSortedHoldings.length} of {data.holdings.length} positions
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 mono text-[10px] uppercase text-gray-400">
                    <th className="py-2 pr-3 whitespace-nowrap" aria-sort={getAriaSort('ticker')}>
                      <button
                        type="button"
                        onClick={() => handleToggleSort('ticker')}
                        className={`inline-flex items-center gap-1 uppercase hover:text-white transition-colors motion-reduce:transition-none rounded px-1 -ml-1 ${FOCUS_RING_CLASS}`}
                      >
                        <span>Ticker</span>
                        {renderSortIcon('ticker')}
                      </button>
                    </th>
                    <th className="py-2 pr-3 whitespace-nowrap">Sleeve</th>
                    <th className="py-2 pr-3 text-right whitespace-nowrap">Spot Price</th>
                    <th
                      className="py-2 pr-3 text-right whitespace-nowrap"
                      aria-sort={getAriaSort('weight')}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('weight')}
                        className={`inline-flex items-center justify-end gap-1 uppercase hover:text-white transition-colors motion-reduce:transition-none rounded px-1 -mr-1 ${FOCUS_RING_CLASS}`}
                      >
                        <span>Weight %</span>
                        {renderSortIcon('weight')}
                      </button>
                    </th>
                    <th
                      className="py-2 pr-3 text-right whitespace-nowrap"
                      aria-sort={getAriaSort('allocatedUsd')}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('allocatedUsd')}
                        className={`inline-flex items-center justify-end gap-1 uppercase hover:text-white transition-colors motion-reduce:transition-none rounded px-1 -mr-1 ${FOCUS_RING_CLASS}`}
                      >
                        <span>Target USD</span>
                        {renderSortIcon('allocatedUsd')}
                      </button>
                    </th>
                    <th className="py-2 pr-3 text-right whitespace-nowrap">Est. Shares</th>
                    <th className="py-2 pr-3">Bottleneck Theme</th>
                    <th className="py-2 whitespace-nowrap">Cadence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedHoldings.map((h) => (
                    <tr
                      key={h.ticker}
                      data-testid={`blotter-row-${h.ticker}`}
                      className="border-b border-white/5 hover:bg-white/[0.03] transition-colors motion-reduce:transition-none"
                    >
                      <td className="py-2 pr-3 mono font-bold text-gray-100 whitespace-nowrap tabular-nums">
                        {h.ticker}
                        {h.ticker === 'SHY' && (
                          <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-normal">
                            RESERVE
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <span
                          className={`mono text-[10px] px-2 py-0.5 rounded-full border ${sleeveChipClass(h.tier)}`}
                        >
                          {formatSleeveLabel(h.tier)}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right mono text-gray-200 whitespace-nowrap tabular-nums">
                        {h.lastPrice !== null ? `$${h.lastPrice.toFixed(2)}` : '-'}
                      </td>
                      <td className="py-2 pr-3 text-right mono font-semibold text-sky-200 whitespace-nowrap tabular-nums">
                        {(h.regimeAdjustedWeight * 100).toFixed(1)}%
                      </td>
                      <td className="py-2 pr-3 text-right mono font-semibold text-purple-200 whitespace-nowrap tabular-nums">
                        {formatUsd(h.allocatedUsd)}
                      </td>
                      <td className="py-2 pr-3 text-right mono text-gray-200 whitespace-nowrap tabular-nums">
                        {formatShares(h)}
                      </td>
                      <td className="py-2 pr-3 text-gray-300">{h.theme}</td>
                      <td className="py-2 mono text-[10px] uppercase text-gray-400 whitespace-nowrap">
                        {h.cadence}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/10 mono text-[11px] font-semibold text-gray-200">
                    <td className="pt-2.5 pr-3 whitespace-nowrap" colSpan={3}>
                      Subtotal ({filteredAndSortedHoldings.length} rows | dryRun: true)
                    </td>
                    <td className="pt-2.5 pr-3 text-right whitespace-nowrap tabular-nums text-sky-200">
                      {visibleWeightPct.toFixed(1)}%
                    </td>
                    <td className="pt-2.5 pr-3 text-right whitespace-nowrap tabular-nums text-purple-200">
                      {formatUsd(visibleDollars)}
                    </td>
                    <td className="pt-2.5 pr-3 text-right text-gray-400 whitespace-nowrap" colSpan={3}>
                      Read-only paper rebalance preview
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>
        </div>
      )}
    </section>
  );
}
