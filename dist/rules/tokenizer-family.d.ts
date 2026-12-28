/**
 * Tokenizer family: which vocabulary billed the four script runs.
 *
 * A system prompt can make any model call itself Claude, but it cannot change
 * how the backend splits text. Radox sold "claude-fable-5.1" that passed the
 * identity probes on most keys under a hidden persona prompt, yet billed
 * 101/80/101/120, the Llama 4 vocabulary Meta's Muse Spark uses, where every
 * Claude path measured bills 135 or more on the Chinese run.
 *
 * Fails only when all of these hold, so a quirky relay cannot trip it:
 * the claimed maker has known vectors, the measured vector matches none of
 * them, it does match another family, and that family is not one relays
 * estimate usage with (OpenAI's).
 *
 * Also fails when every run bills about one token per four characters: that
 * is a provider making up usage so the vocabulary behind it cannot be seen.
 * Same for any run billed below what any tokenizer needs for its text alone,
 * except the digits run on its own, which relays strip as a phone number.
 *
 * The Chinese run is sent twice more, each behind its own leading nonce so no
 * cache can serve it. A copy billed below the leanest family's count for that
 * text alone is made up: wusrouter billed it 28 and 29. The two copies are not
 * compared with each other: a router may send them to lanes that inject
 * different wrappers (ours billed 221 and 9830, both honest).
 *
 * Runs that never answered are inconclusive rather than silent: the probes
 * alone call any good persona prompt genuine.
 */
import type { ScriptVariant } from "../probes/prompts.js";
import { type ScriptVector } from "../models/tokenizers.js";
import { type RuleCtx } from "./types.js";
export type TokenizerFamilyState = "own"
/** Matches another maker's family and none of the claimed maker's. */
 | "foreign"
/** Matches only an estimator family: the relay may be counting. */
 | "estimated"
/** Billed as characters / 4: the provider makes up usage, hiding the backend. */
 | "char-estimated"
/** Runs billed below what any tokenizer needs for their text: made up usage. */
 | "impossible"
/** A known family's vector times one constant: usage multiplied or shrunk. */
 | "scaled"
/** Measured but matches no known family. */
 | "unknown" | "unmeasured"
/** A nonce copy of the Chinese run billed below every tokenizer: made up usage. */
 | "unstable"
/** A run timed out or the endpoint was busy, so nothing could be read. */
 | "unanswered";
export type TokenizerFamilyResult = {
    state: TokenizerFamilyState;
    vector: ScriptVector | null;
    families: string[];
    makers: string[];
    reason?: string;
    /** The family and factor of a scaled vector. */
    scaled?: {
        family: string;
        factor: number;
    };
    /** Runs billed below every tokenizer, with their full prompt counts. */
    impossible?: {
        run: ScriptVariant;
        prompt: number;
    }[];
    /** The lowest prompt count of the nonce copies of the Chinese run. */
    repeat?: number;
};
/** Judge one measured vector against the claimed maker. Pure. */
export declare function judgeTokenizerFamily(maker: string, vector: ScriptVector): TokenizerFamilyResult;
export declare function familyResult(ctx: RuleCtx<"scriptTokens">): Promise<TokenizerFamilyResult>;
export declare const tokenizerFamilyRule: import("./types.js").Rule<"tokenizer-family", "scriptTokens", "evidence">;
//# sourceMappingURL=tokenizer-family.d.ts.map