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
import { WORD_REPLY_MAX_TOKENS } from "../probes/prompts.js";
import { defineRule } from "./types.js";
/** What the inventory text costs. Up to 4.6 one tokenizer, from 4.7 on another. */
export const INVENTORY_TOKENS = {
    "claude-v1": 541,
    "claude-v2": 692,
};
/** Genuine hosts were exact; this only forgives rounding and leaves the generations far apart. */
const TOLERANCE = 0.05;
const near = (value, target) => Math.abs(value - target) <= Math.ceil(target * TOLERANCE);
export const expectedInventoryTokens = (facts) => facts.tokenizer === null ? null : INVENTORY_TOKENS[facts.tokenizer];
async function readTokenTruth(ctx) {
    const replies = await ctx.evidence("fixedText");
    const unknown = (reason) => ({
        ok: null,
        problems: [],
        textCost: null,
        counter: null,
        outputs: [],
        reason,
    });
    const refused = [replies.short, replies.long].find((r) => r.status === null || r.status >= 400);
    if (refused)
        return unknown(`probe-failed:${refused.status ?? "network"}`);
    const bare = ctx.wire.read.meta(replies.short.data).usage;
    const full = ctx.wire.read.meta(replies.long.data).usage;
    if (bare?.prompt == null || full?.prompt == null)
        return unknown("no-usage-reported");
    const problems = [];
    const textCost = {
        billed: full.prompt - bare.prompt,
        expected: expectedInventoryTokens(ctx.facts),
    };
    if (textCost.expected !== null && !near(textCost.billed, textCost.expected))
        problems.push("text-cost");
    // Many relays have no counter, which says nothing about their bills.
    const count = await ctx.evidence("countTokens");
    const counted = count && count.status !== null && count.status < 400
        ? (ctx.wire.read.countedTokens?.(count.data) ?? null)
        : null;
    const counter = counted === null ? null : { billed: full.prompt, counted };
    if (counter && !near(counter.billed, counter.counted))
        problems.push("counter-disagrees");
    const outputs = [bare.completion, full.completion].filter((n) => n != null);
    if (outputs.some((n) => n < 1 || n > WORD_REPLY_MAX_TOKENS))
        problems.push("output-cap");
    return { ok: problems.length === 0, problems, textCost, counter, outputs };
}
function describe(r) {
    return r.problems
        .map((p) => {
        if (p === "text-cost")
            return `a known text billed ${r.textCost?.billed} tokens instead of ${r.textCost?.expected}`;
        if (p === "counter-disagrees")
            return `billed ${r.counter?.billed} input tokens, its own counter says ${r.counter?.counted}`;
        return `billed ${r.outputs.join(" and ")} output tokens with ${WORD_REPLY_MAX_TOKENS} allowed`;
    })
        .join(", ");
}
export const tokenTruthRule = defineRule({
    id: "token-truth",
    layer: "note",
    needs: ["fixedText", "countTokens"],
    check: "tokenTruth",
    applies: (ctx) => ctx.wire.read.countedTokens !== undefined,
    judge: async (ctx) => {
        const r = await readTokenTruth(ctx);
        return r.ok === false
            ? { severity: "note", reason: `token-truth: ${describe(r)}` }
            : null;
    },
    report: async (ctx) => ({ tokenTruth: await readTokenTruth(ctx) }),
});
//# sourceMappingURL=token-truth.js.map