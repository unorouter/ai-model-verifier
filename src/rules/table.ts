import type { ProbeSignal } from "../probes/table.js";
import {
  cjkLeakRule,
  codingToolRule,
  foreignRule,
  muxRule,
  quorumRule,
  scamRule,
  servedModelMismatchRule,
  substitutedRule,
  tierSelfReportRule,
} from "./probe-ladder.js";
import { envelopeRule } from "./response-metadata.js";
import { signatureRule } from "./thinking-signature.js";
import { surveyRule } from "./survey.js";
import { answerFingerprintRule } from "./answer-fingerprint.js";
import { numberFingerprintRule } from "./number-fingerprint.js";
import { tokenizerProbeRule } from "./tokenizer-probe.js";
import { systemPromptRule } from "./system-prompt.js";
import { thinkLeakRule } from "./think-leak.js";
import { maskedIdentityRule } from "./masked-identity.js";
import {
  covertPersonaRule,
  foreignSelfReferenceRule,
  reasoningStyleRule,
} from "./reasoning-tells.js";
import { maskContradictionRule } from "./mask-contradiction.js";
import { fake200Rule } from "./fake-200.js";
import { encodingMangledRule } from "./encoding-mangled.js";
import { censoredHistoryRule } from "./censored-history.js";
import { foreignAnswersRule } from "./foreign-answers.js";
import { wrapperLeakRule } from "./wrapper-leak.js";
import { thinkingFloorRule } from "./thinking-floor.js";
import { thinkingHonoredRule } from "./thinking-honored.js";
import { throughputRule } from "./throughput.js";
import { tokenTruthRule } from "./token-truth.js";
import { tokenizerFingerprintRule } from "./tokenizer-fingerprint.js";
import { tokenizerFamilyRule } from "./tokenizer-family.js";
import type { Rule } from "./types.js";

/**
 * Precedence is this order: the first finding that is not a note decides the
 * verdict. Evidence rules sit above the probe ladder because they read facts a
 * coached reply cannot fake; note rules only report.
 */
export const RULES = [
  thinkingFloorRule,
  thinkingHonoredRule,
  tokenizerFingerprintRule,
  tokenizerFamilyRule,
  maskedIdentityRule,
  foreignSelfReferenceRule,
  covertPersonaRule,
  signatureRule,
  foreignAnswersRule,
  fake200Rule,
  encodingMangledRule,
  censoredHistoryRule,
  codingToolRule,
  scamRule,
  cjkLeakRule,
  muxRule,
  foreignRule,
  servedModelMismatchRule,
  substitutedRule,
  quorumRule,
  tierSelfReportRule,
  tokenTruthRule,
  envelopeRule,
  throughputRule,
  thinkLeakRule,
  reasoningStyleRule,
  wrapperLeakRule,
  maskContradictionRule,
  surveyRule,
  answerFingerprintRule,
  numberFingerprintRule,
  tokenizerProbeRule,
  systemPromptRule,
] as const satisfies readonly Rule[];

type RuleEntry = (typeof RULES)[number];
export type RuleId = RuleEntry["id"];
/** Rules that can decide a verdict; a UI naming every rule keys off this. */
export type VerdictRuleId = Extract<
  RuleEntry,
  { layer: "evidence" | "probe" }
>["id"];

export const DETECTION_RULES: readonly VerdictRuleId[] = RULES.filter(
  (r): r is Extract<RuleEntry, { layer: "evidence" | "probe" }> =>
    r.layer !== "note",
).map((r) => r.id);

export const DETECTION_EXCEPTIONS = [
  "version",
  "transient",
  "cloud-host",
  "reshaping",
  "threshold",
] as const;
export type DetectionExceptionId = (typeof DETECTION_EXCEPTIONS)[number];

/** The rule a probe's signal feeds, for linking a probe row to a rule. */
export const RULE_FOR_SIGNAL = {
  "coding-tool": "coding-tool",
  scam: "scam",
  "cjk-leak": "cjk-leak",
  foreign: "foreign",
  "cloud-host": null,
  blank: "quorum",
} as const satisfies Record<NonNullable<ProbeSignal>, VerdictRuleId | null>;
