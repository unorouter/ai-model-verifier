import { callWire } from "./engine/context.js";
import { type CacheProbeSample } from "./engine/cache-probe.js";
import { type KnowledgeSample } from "./engine/knowledge-probe.js";
import { type ToolShapeSample } from "./engine/tool-shape-probe.js";
import { type FactsEntry } from "./models/facts.js";
import { type MakerId } from "./makers/table.js";
import type { Maker } from "./makers/types.js";
import { type RuleId } from "./rules/table.js";
import type { Rule } from "./rules/types.js";
import type { RuleRun, VerifyOptions, VerifyResult } from "./types.js";
import { type VendorId } from "./vendors/table.js";
import type { VendorAdapter } from "./vendors/types.js";
export type Registry<V extends string = VendorId, R extends string = RuleId, M extends string = MakerId> = {
    vendors: readonly VendorAdapter<V>[];
    rules: readonly Rule<R>[];
    facts: readonly FactsEntry<M>[];
    makers: readonly Maker<M>[];
};
export declare const DEFAULT_REGISTRY: Registry;
/** Handshake, probes, every enabled rule, verdict. */
export declare function verifyWith<V extends string, R extends string, M extends string = MakerId>(registry: Registry<V, R, M>, opts: VerifyOptions<V>): Promise<VerifyResult<V, R, M>>;
/**
 * Judge chosen rules on a wire the caller already knows works: no handshake,
 * no verdict, only the evidence those rules ask for. A rule named here runs
 * whether or not its `checks` switch is on; `checks` still carries options.
 */
export declare function runRulesWith<V extends string, R extends string, M extends string = MakerId>(registry: Registry<V, R, M>, opts: VerifyOptions<V> & {
    only: readonly R[];
}): Promise<RuleRun<R>>;
export declare const verify: (opts: VerifyOptions) => Promise<VerifyResult<"anthropic" | "gemini" | "openai", "answer-fingerprint" | "censored-history" | "cjk-leak" | "coding-tool" | "covert-persona" | "encoding-mangled" | "envelope" | "fake-200" | "foreign" | "foreign-answers" | "foreign-self-reference" | "mask-contradiction" | "masked-identity" | "mux" | "number-fingerprint" | "quorum" | "reasoning-style" | "scam" | "served-model-mismatch" | "signature" | "substituted" | "survey" | "system-prompt" | "think-leak" | "thinking-floor" | "thinking-honored" | "throughput" | "tier-self-report" | "token-truth" | "tokenizer-family" | "tokenizer-fingerprint" | "tokenizer-probe" | "wrapper-leak", "agnes" | "ai21" | "aion" | "alibaba" | "amazon" | "anthropic" | "arcee" | "baidu" | "bytedance" | "cohere" | "deepseek" | "google" | "ibm" | "inception" | "inclusionai" | "internlm" | "jetbrains" | "kwaipilot" | "liquid" | "meituan" | "meta" | "microsoft" | "minimax" | "mistral" | "moondream" | "moonshot" | "nexagi" | "nous" | "nvidia" | "openai" | "openbmb" | "perplexity" | "poolside" | "prime-intellect" | "rednote" | "reflection" | "sarvam" | "sensetime" | "stepfun" | "swissai" | "tencent" | "typhoon" | "venice" | "writer" | "xai" | "xiaomi" | "zhipu">>;
export declare const runRules: (opts: VerifyOptions & {
    only: readonly RuleId[];
}) => Promise<RuleRun<"answer-fingerprint" | "censored-history" | "cjk-leak" | "coding-tool" | "covert-persona" | "encoding-mangled" | "envelope" | "fake-200" | "foreign" | "foreign-answers" | "foreign-self-reference" | "mask-contradiction" | "masked-identity" | "mux" | "number-fingerprint" | "quorum" | "reasoning-style" | "scam" | "served-model-mismatch" | "signature" | "substituted" | "survey" | "system-prompt" | "think-leak" | "thinking-floor" | "thinking-honored" | "throughput" | "tier-self-report" | "token-truth" | "tokenizer-family" | "tokenizer-fingerprint" | "tokenizer-probe" | "wrapper-leak">>;
/**
 * The cache probe on a wire the caller already knows works. A billing observation,
 * kept out of the rule table: a cache result never says which model answered.
 */
export declare const probeCache: (opts: VerifyOptions) => Promise<CacheProbeSample>;
/** Real and invented events, for comparison with reference lanes of the model. Never a verdict. */
export declare const probeKnowledge: (opts: VerifyOptions) => Promise<KnowledgeSample>;
/** Tool call shape, for comparison with reference lanes of the model. Never a verdict. */
export declare const probeToolShape: (opts: VerifyOptions) => Promise<ToolShapeSample>;
/** One raw request through the run's transport and body extras, for callers with their own probes. */
export { callWire };
//# sourceMappingURL=verify.d.ts.map