/**
 * FRONTIER ALPHA - CVRF (Conceptual Verbal Reinforcement Framework)
 *
 * A complete implementation of episodic verbal reinforcement for
 * investment belief optimization, based on:
 *
 * - FinCon (arXiv:2407.06567): Manager-analyst hierarchy + CVRF
 * - TextGrad (Nature 2025): Textual gradient descent
 * - FLAG-Trader (arXiv:2502.11433): LLM + RL fusion
 *
 * Core Components:
 * - EpisodeManager: Track trading episodes and decision sequences
 * - ConceptExtractor: Extract conceptual insights from episode comparison
 * - BeliefUpdater: Apply textual gradient descent to beliefs
 * - CVRFManager: Orchestrate the full CVRF optimization cycle
 *
 * Dual-Level Risk Control:
 * - Within-episode: CVaR-based real-time adjustments
 * - Over-episode: CVRF belief updates
 */

// Types
export * from './types.js';

// Core Components
export { EpisodeManager, episodeManager } from './EpisodeManager.js';
export { ConceptExtractor, conceptExtractor } from './ConceptExtractor.js';
export { BeliefUpdater, beliefUpdater } from './BeliefUpdater.js';
export { CVRFManager, cvrfManager } from './CVRFManager.js';
export {
  centerFactorAdjustments,
  benjaminiHochbergFDR,
  computeCrowdingR0,
  pearsonCorrelation,
  quarantineCrowdedFactors,
  runDeadSalmonFalsificationGate,
  twoSidedNormalPValue,
} from './FalsificationGate.js';
export {
  computeInterleavedSubstreamEValue,
  computeNonstationaryTauGate,
  evaluateMartingaleAdmission,
} from './MartingaleAdmission.js';
export type {
  AdmissionStatus,
  MartingaleAdmissionConfig,
  MartingaleAdmissionReport,
  MartingaleRuleCandidate,
  MartingaleRuleResult,
  NonstationaryShiftType,
  NonstationaryTauInput,
  NonstationaryTauReport,
} from './MartingaleAdmission.js';
export {
  evaluateKyleMicrostructure,
  formatKyleResponseRulePrompt,
} from './KyleImpactGate.js';
export type {
  KyleImpactVerdict,
  KyleMicrostructureReport,
} from './KyleImpactGate.js';
export {
  DEFAULT_CHOKEPOINT_BARBELL,
  closesToReturns,
  computePhase2BRegime,
  kimJoBurstiness,
} from './BurstinessRegime.js';
export type {
  ChokepointHoldingSpec,
  Phase2BRegimeOptions,
  Phase2BRegimeReport,
} from './BurstinessRegime.js';
export {
  DEFAULT_POLYTOPE_CONSTRAINTS,
  DEFAULT_POLYTOPE_NODES,
  KALSHI_MARKETS_URL,
  POLYMARKET_GAMMA_URL,
  detectPolytopeViolations,
  issuePreCommitSeal,
  jaccardOverlap,
  parseKalshiMarkets,
  parsePolymarketMarkets,
  projectCoherentProbabilities,
  runPolytopeOracleScan,
} from './PolytopeOracle.js';
export type {
  LivePredictionMarketQuote,
  PolytopeConstraint,
  PolytopeHedgeLeg,
  PolytopeNode,
  PolytopeNodeSpec,
  PolytopeOracleOptions,
  PolytopeOraclePayload,
  PolytopeOracleReport,
  PolytopeRelation,
  PolytopeVenueName,
  PolytopeViolation,
  PolytopeViolationType,
  PreCommitSealReceipt,
  VenueFetchStatus,
} from './PolytopeOracle.js';
export {
  CROSS_VENUE_STALE_SKEW_MS,
  CROSS_VENUE_WORDING_BUFFER_BPS,
  DEFAULT_EXPECTED_HOLD_DAYS,
  DEFAULT_SHADOW_CLIP_USD,
  KALSHI_SHADOW_EVENTS_URL,
  KALSHI_SHADOW_MARKETS_URL,
  KALSHI_SHADOW_ORDERBOOK_BASE,
  LOCKUP_UTILIZATION_ASSUMED,
  MAX_SHADOW_CLIP_USD,
  MIN_SHADOW_CLIP_USD,
  POLYMARKET_CLOB_BOOK_URL,
  POLYMARKET_CLOB_FEE_RATE_URL,
  POLYMARKET_SHADOW_EVENTS_URL,
  POLYMARKET_SHADOW_MARKETS_URL,
  SHADOW_COMPLIANCE_PERIMETER,
  SHADOW_STATISTICAL_POWER,
  SHADOW_VENUE_TIMEOUT_MS,
  auditShadowMarket,
  ceilCenticent,
  clampShadowClipUsd,
  classifyShadowCategory,
  classifyShadowOpportunityVerdict,
  computeBinaryLotteryKelly,
  computeBregmanSimplexDivergence,
  computeKalshiTakerFee,
  computeLockupTurnoverRoi,
  computeNegRiskNoToYesEdgeBps,
  computePolymarketOnChainBuyFee,
  computePolymarketTakerFee,
  computeRequiredEffectiveSampleSize,
  detectResolutionWordingRisk,
  isNegRiskPlaceholderOutcome,
  parseKalshiOrderBook,
  parsePolymarketBaseFeeFlag,
  parsePolymarketOrderBook,
  parseRuleAudit,
  resolvePolymarketFeeRate,
  runPolytopeShadowScan,
  walkBookForClip,
} from './PolytopeShadowLogger.js';
export type {
  BinaryLotteryKellyResult,
  BookWalkFillLevel,
  BookWalkResult,
  LockupTurnoverRoiResult,
  NegRiskNoToYesEdgeResult,
  NormalizedOrderBook,
  OrderBookLevel,
  PolymarketOnChainFeeBreakdown,
  RuleAuditFieldName,
  RuleBasisAudit,
  ShadowCompliancePerimeter,
  ShadowLedgerPayload,
  ShadowLedgerReport,
  ShadowLedgerScanOptions,
  ShadowLedgerSummary,
  ShadowLegExecution,
  ShadowMarketCategory,
  ShadowMarketOverride,
  ShadowMarketOverrideLeg,
  ShadowMarketStructure,
  ShadowOpportunity,
  ShadowStatisticalPower,
  ShadowStrategy,
  ShadowVenue,
  ShadowVenueStatus,
  ShadowVerdict,
  ShadowWordingRisk,
} from './PolytopeShadowLogger.js';
export {
  IBKR_PROBE_TIMEOUT_MS,
  ONTARIO_ADAPTER_ENGINE,
  ONTARIO_ALLOWED_CATEGORIES,
  ONTARIO_ALLOWED_VENUES,
  ONTARIO_BLOCKED_VENUES,
  ONTARIO_DEFAULT_CAPITAL_USD,
  ONTARIO_DEFAULT_MAX_NOTIONAL_USD,
  ONTARIO_DUAL_LOCK_VERSION,
  ONTARIO_MAX_CROWDING_R0,
  buildOntarioRailsSnapshot,
  probeIbkrClientPortalGateway,
  validateOntarioCompliance,
  validateOntarioPaperTicket,
} from './OntarioMarketAdapter.js';
export type {
  DualLockEvaluation,
  IbkrGatewayProbeStatus,
  IbkrPaperOrderPayload,
  OntarioAllowedCategory,
  OntarioAllowedVenue,
  OntarioBlockedVenue,
  OntarioComplianceCheckInput,
  OntarioComplianceResult,
  OntarioComplianceViolation,
  OntarioRailsSnapshotOptions,
  OntarioRailsSnapshotPayload,
  OntarioRailsSnapshotReport,
  OntarioTicketSide,
  OntarioTicketValidationRequest,
  OntarioValidatedTicketPayload,
  OntarioValidatedTicketReport,
  OntarioValidationVerdict,
  WealthsimpleManualTicket,
} from './OntarioMarketAdapter.js';
export {
  DEFAULT_EPITOPE_KEY,
  DEFAULT_THYMUS_ANTIBODIES,
  PREMORTEM_FORMULA,
  canonicalizeEpitopeKey,
  evaluateThymusPreMortem,
  klBernoulli,
  logit,
  sigmoid,
} from './ThymusPreMortem.js';
export type {
  CepAuditReport,
  CepAuditStatus,
  MatchedAntibodyScore,
  PreMortemPayload,
  PreMortemReport,
  PreMortemRequest,
  PreMortemVerdict,
  StructuralAntibody,
} from './ThymusPreMortem.js';
export {
  AnchorDriftGuard,
  CompactionLivelockGuard,
  ConstraintRankAuditor,
  MissionFileGate,
  SVDCollapseSensor,
  TOMOGRAPHY_PRESET_DEFINITIONS,
  getTomographyDemoSnapshot,
  jacobiSymmetricEigenvalues,
  resolveTomographyPresetId,
  runSilentCollapseTomography,
} from './SilentCollapseTomography.js';
export type {
  AnchorDriftInput,
  AnchorDriftReport,
  CompactionLivelockInput,
  CompactionLivelockReport,
  CompactionTraceEvent,
  ConstraintCheckRow,
  ConstraintRankInput,
  ConstraintRankReport,
  DecisionPlaneVerdict,
  MissionContract,
  MissionGateInput,
  MissionGateReport,
  MissionViolation,
  MissionViolationCode,
  ProposedTradeAction,
  ResourceSinkSpan,
  SVDCollapseInput,
  SVDCollapseReport,
  TomographyDemoSnapshot,
  TomographyDemoSnapshotPayload,
  TomographyPayload,
  TomographyPresetId,
  TomographyPresetSummary,
  TomographyReport,
  TomographyRequest,
} from './SilentCollapseTomography.js';
export {
  DEFAULT_CHI2_THRESHOLD,
  DEFAULT_PFR_QUARANTINE_THRESHOLD,
  DEFAULT_PSD_W2_QUARANTINE_THRESHOLD,
  DEFAULT_Z_THRESHOLD,
  MAX_RN_CANDIDATES,
  MAX_RN_HYPOTHESES,
  MAX_RN_SENSOR_ROWS,
  MAX_RN_SENSORS,
  MAX_RN_STATE_DIM,
  RN_KERNEL_ENGINE,
  RN_KERNEL_SCENARIO_DEFINITIONS,
  RN_KERNEL_SCHEMA_VERSION,
  RnKernelValidationError,
  getRnKernelDemoSnapshot,
  resolveRnKernelScenarioId,
  runRnKernelAudit,
} from './RangeNullspaceKernel.js';
export type {
  RnAnomalyAnchorReport,
  RnCandidateSensorInput,
  RnHideabilityClass,
  RnHideabilityEntry,
  RnHypothesisInput,
  RnKernelActionVerdict,
  RnKernelAuditRequest,
  RnKernelDemoSnapshot,
  RnKernelDemoSnapshotPayload,
  RnKernelReport,
  RnKernelReportPayload,
  RnKernelScenarioId,
  RnKernelScenarioOverview,
  RnOrthogonalSensorRank,
  RnSensorInput,
  RnSensorRankSummary,
} from './RangeNullspaceKernel.js';

// Persistent Manager (Supabase-backed for serverless)
export {
  PersistentCVRFManager,
  getPersistentCVRFManager,
  createPersistentCVRFManager,
} from './PersistentCVRFManager.js';

// Persistence Layer
export * as persistence from './persistence.js';

// Re-export default config
export { DEFAULT_CVRF_CONFIG } from './types.js';
