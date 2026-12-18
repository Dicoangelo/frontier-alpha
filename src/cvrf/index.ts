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
