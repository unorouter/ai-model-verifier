/**
 * Tokenizer families by the input-token deltas they bill for the four
 * SCRIPT_VARIANTS runs (digits, cjk, spaces, code), in that order.
 *
 * Open families were computed from each maker's published tokenizer and agree
 * with the counts their own lanes bill (glm-5.3 and gpt-5.5 to the token).
 * Closed families were measured on lanes that pass every other rule: Gemini on
 * three relays, Claude on five relay paths, which bill five different vectors
 * between them and so get one entry each.
 *
 * Families share a vector where the tokenizers agree on these runs: Llama 4,
 * Muse Spark and Grok 4.3 all bill 101/80/101/120, and DeepSeek, Step and Kimi
 * all bill 101/61/101/120, so those entries name every maker and only rule out
 * the others.
 */
import type { MakerId } from "../makers/table.js";
import { type ScriptVariant } from "../probes/prompts.js";
export type ScriptVector = Readonly<Record<ScriptVariant, number>>;
export type TokenizerFamily = {
    id: string;
    makers: readonly MakerId[];
    vector: ScriptVector;
    /**
     * Relays estimate usage with OpenAI's tokenizers when the upstream reports
     * none, so a match here may be the relay counting, not the model.
     */
    estimator?: boolean;
};
export declare const TOKENIZER_FAMILIES: readonly TokenizerFamily[];
/** One token either way: Vertex bills Gemini one less on every run. */
export declare const SCRIPT_TOLERANCE = 1;
export declare function matchTokenizerFamilies(measured: ScriptVector, families?: readonly TokenizerFamily[]): TokenizerFamily[];
export declare const knowsMaker: (maker: string, families?: readonly TokenizerFamily[]) => boolean;
/**
 * Billed as characters divided by about four on every run: no tokenizer does
 * that on the Chinese run (the leanest known bills 0.47 a character), so the
 * provider is computing usage itself and hiding the backend's real counts.
 * UTIM's "gemini-4-argon" billed 80/32/50/92.
 */
export declare function isCharacterEstimate(measured: ScriptVector): boolean;
/**
 * The fewest tokens any run could bill: a third of the leanest known family on
 * that run, and a run's full prompt count includes the anchor on top of it.
 * wusrouter's "claude-fable-5.1-free" billed 4 for the 300 digit run where the
 * leanest family bills 34, and its "claude-opus-5.5" billed less for that run
 * than for the anchor alone.
 */
export declare function scriptFloor(k: ScriptVariant, families?: readonly TokenizerFamily[]): number;
/** Every run whose full prompt count is below what any tokenizer bills for its text alone. */
export declare function impossibleRuns(counts: Readonly<Record<ScriptVariant, number | null>>): ScriptVariant[];
/**
 * A known family's vector multiplied by one constant on every run: usage
 * scaled up to overbill or down to hide the vocabulary. a7:6314 "claude-sonnet-5-5"
 * billed Claude's vector times 7.55, kdy1's codex-pro "gpt-6-astra" o200k times
 * 1.33, ts1's claude-max a Claude relay vector times exactly 2.
 */
export declare function matchScaledFamily(measured: ScriptVector, families?: readonly TokenizerFamily[]): {
    family: TokenizerFamily;
    factor: number;
} | null;
//# sourceMappingURL=tokenizers.d.ts.map