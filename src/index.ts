// Root export: the engine, the tables and every type. Vendors, rules, models,
// transport and highlight have their own entry points for consumers that only
// want a piece.
export * from "./types";
export { verify, runRules, probeCache, probeKnowledge, probeToolShape, verifyWith, runRulesWith, callWire } from "./verify";
export type { Registry } from "./verify";
export { createVerifier } from "./registry";
export { defineVendor } from "./vendors/types";
export type {
  VendorAdapter,
  WireCtx,
  ChatRequest,
  ChatMessage,
  CountRequest,
  BuiltRequest,
  ProbeMeta,
  EnvelopeShape,
} from "./vendors/types";
export { VENDORS, vendorFor } from "./vendors/table";
export { MAKERS, makerFor } from "./makers/table";
export type { MakerId } from "./makers/table";
export { defineMaker } from "./makers/types";
export type { Maker, ResolvedMaker } from "./makers/types";
export { makerForModel, resolveMaker } from "./makers/resolve";
export { defineRule } from "./rules/types";
export type {
  Rule,
  RuleCtx,
  RuleLayer,
  RuleVerdict,
  Finding,
  Severity,
  Reports,
} from "./rules/types";
export {
  RULES,
  DETECTION_RULES,
  DETECTION_EXCEPTIONS,
  RULE_FOR_SIGNAL,
} from "./rules/table";
export type { VerdictRuleId, DetectionExceptionId } from "./rules/table";
export type { EvidenceBag, EvidenceKey } from "./engine/evidence";
export { defineModelFacts, resolveModelFacts } from "./models/facts";
export type { ModelFacts, FactsEntry } from "./models/facts";
export { PROBES, PROBE_SIGNALS } from "./probes/table";
export { SURVEY } from "./probes/survey";
export type { SurveyDef } from "./probes/survey";
export type { SurveyOutcome } from "./engine/survey-runner";
export {
  FINGERPRINT_CELLS,
  classifyAnswer,
  stripThink,
} from "./probes/answer-fingerprint";
export type {
  FingerprintCell,
  FingerprintLabel,
  AnswerClass,
} from "./probes/answer-fingerprint";
export type {
  FingerprintSample,
  FingerprintCellSample,
} from "./engine/answer-fingerprint-runner";
export {
  compareFingerprints,
  compareToProfiles,
  fingerprintClusters,
  jensenShannon,
  mergeFingerprints,
} from "./rules/answer-fingerprint";
export type {
  CompareOptions,
  CompareResult,
  CompareVerdict,
  ProfileVerdict,
} from "./rules/answer-fingerprint";
export {
  DEFAULT_FINGERPRINT_DATA_URLS,
  loadFingerprintData,
} from "./engine/number-fingerprint-runner";
export type {
  FingerprintData,
  NumberFingerprintSample,
} from "./engine/number-fingerprint-runner";
export {
  bankModelId,
  judgeNumberFingerprint,
  DEFAULT_FINGERPRINT_CONFIDENCE,
  DEFAULT_CLAIMED_FLOOR,
  DEFAULT_VERSION_FAMILIES,
} from "./rules/number-fingerprint";
export { loadTokenizerBank } from "./engine/tokenizer-probe-runner";
export type { TokenizerProbeSample } from "./engine/tokenizer-probe-runner";
export { judgeTokenizerProbe, ESTIMATOR_CLASSES } from "./rules/tokenizer-probe";
export { findMojibake, ENCODING_PROMPT } from "./rules/encoding-mangled";
export type { TokenizerProbeState } from "./rules/tokenizer-probe";
export type { SystemPromptSample } from "./engine/system-prompt-runner";
export { judgeSystemPrompt, STRIPPED_TOKENS, INJECTED_PREAMBLE_TOKENS } from "./rules/system-prompt";
export type { SystemPromptState } from "./rules/system-prompt";
export { cacheProbeState, COLD_CACHE_FLOOR } from "./engine/cache-probe";
export type { CacheProbeSample, CacheProbeAttempt, CacheProbeState } from "./engine/cache-probe";
export type { KnowledgeSample, KnowledgeAnswer, KnowledgeState } from "./engine/knowledge-probe";
export { KNOWLEDGE_ITEMS } from "./engine/knowledge-probe";
export type { ToolShapeSample, ToolCallShape } from "./engine/tool-shape-probe";
export type { TokenizerBank } from "./vendor/lmfpd/tokenizer-bank";
export type { TransportFn, TransportArgs, TransportResult } from "./transport";
export { directTransport, browserTransport } from "./transport";
