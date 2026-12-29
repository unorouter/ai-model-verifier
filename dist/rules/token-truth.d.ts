/**
 * Are the billed token counts true.
 *
 * A relay can pass on the real model and still pad every bill, and no identity
 * probe notices. Three independent readings catch it: a known text has to cost
 * what the maker's tokenizer makes of it, the endpoint's own counter has to
 * agree with its bill, and no reply can bill more output than it was allowed.
 *
 * Measured 2026-12-29 on 15 Claude models served by Anthropic, two of them also
 * on Bedrock, Vertex and Azure: the inventory text cost the same to the token on
 * every host and repeat.
 */
import type { ModelFacts, TokenizerGeneration } from "../models/facts.js";
/** What the inventory text costs. Up to 4.6 one tokenizer, from 4.7 on another. */
export declare const INVENTORY_TOKENS: Readonly<Record<TokenizerGeneration, number>>;
export type TokenTruthProblem = 
/** The known text cost more or less than the tokenizer makes of it. */
"text-cost"
/** The endpoint's own counter and its bill disagree. */
 | "counter-disagrees"
/** A reply billed no output, or more than the request allowed. */
 | "output-cap";
export type TokenTruthResult = {
    /** null when the endpoint gave nothing to measure. */
    ok: boolean | null;
    problems: TokenTruthProblem[];
    /** Billed cost of the known text, and what the model's tokenizer makes of it. */
    textCost: {
        billed: number;
        expected: number | null;
    } | null;
    /** The long request as billed and as the endpoint's counter prices it. */
    counter: {
        billed: number;
        counted: number;
    } | null;
    outputs: number[];
    reason?: string;
};
export declare const expectedInventoryTokens: (facts: ModelFacts<string>) => number | null;
export declare const tokenTruthRule: import("./types.js").Rule<"token-truth", "countTokens" | "fixedText", "note">;
//# sourceMappingURL=token-truth.d.ts.map