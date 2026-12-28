import { type ScriptVariant } from "../probes/prompts.js";
import type { TransportResult } from "../transport.js";
import { type RunCtx } from "./context.js";
import { type ProbeEval } from "./probe-runner.js";
import { type SurveyOutcome } from "./survey-runner.js";
import { type FingerprintSample } from "./answer-fingerprint-runner.js";
import { type NumberFingerprintSample } from "./number-fingerprint-runner.js";
import { type TokenizerProbeSample } from "./tokenizer-probe-runner.js";
import { type SystemPromptSample } from "./system-prompt-runner.js";
export type FixedTextEvidence = {
    short: TransportResult;
    long: TransportResult;
    /** The script-mixed text every vocabulary splits differently. */
    diverse: TransportResult;
};
export type ScriptTokensEvidence = {
    base: TransportResult;
    variants: Record<ScriptVariant, TransportResult>;
    /** The Chinese run twice more, each behind its own nonce so no cache can tell them apart. */
    repeats: [TransportResult, TransportResult];
};
export type ThinkingReplyEvidence = {
    res: TransportResult;
    /** Only when the strict replay ran: the endpoint accepted the block back. */
    replayAccepted?: boolean;
} | null;
/**
 * What the rules can ask for. Each key is collected at most once per run, so
 * two rules reading the same replies (token truth and the fingerprint both use
 * the fixed text) cost one set of requests.
 */
export type EvidenceBag = {
    probes: ProbeEval[];
    /** The survey answers, recorded as they came. */
    survey: SurveyOutcome[];
    /** One-word answer counts at temperature 1, for a caller to accumulate. */
    answerFingerprint: FingerprintSample;
    /** Three number lists scored against lm-detector's reference bank. */
    numberFingerprint: NumberFingerprintSample;
    /** lm-detector's adaptive probe: the tokenizer class the billed input points to. */
    tokenizerProbe: TokenizerProbeSample;
    /** A system prompt with a code word, rechecked once when ignored. */
    systemPrompt: SystemPromptSample;
    fixedText: FixedTextEvidence;
    /** The anchor and the four script runs the tokenizer family is read from. */
    scriptTokens: ScriptTokensEvidence;
    /** null when the wire has no count endpoint or the short reply had no usage. */
    countTokens: TransportResult | null;
    /** null when the model has no thinking mode to ask for. */
    thinkingReply: ThinkingReplyEvidence;
    /** null when the model may legitimately answer without thinking. */
    floorReply: TransportResult | null;
    /** null unless the model thinks only when asked: the reply to a high-effort request. */
    askedThinkingReply: TransportResult | null;
    /** A line of emoji, math letters and accents asked back verbatim. */
    encodingReply: TransportResult;
};
export type EvidenceKey = keyof EvidenceBag;
/** Collection order when several keys are needed: probes first, then the extras. */
export declare const EVIDENCE_ORDER: readonly ["probes", "survey", "answerFingerprint", "numberFingerprint", "tokenizerProbe", "systemPrompt", "thinkingReply", "fixedText", "scriptTokens", "countTokens", "floorReply", "askedThinkingReply", "encodingReply"];
export declare class EvidenceStore {
    private readonly probes;
    private readonly survey;
    private readonly answerFingerprint;
    private readonly numberFingerprint;
    private readonly tokenizerProbe;
    private readonly systemPrompt;
    private readonly fixedText;
    private readonly scriptTokens;
    private readonly countTokens;
    private readonly thinkingReply;
    private readonly floorReply;
    private readonly askedThinkingReply;
    private readonly encodingReply;
    constructor(ctx: RunCtx);
    get<K extends EvidenceKey>(key: K): Promise<EvidenceBag[K]>;
}
//# sourceMappingURL=evidence.d.ts.map