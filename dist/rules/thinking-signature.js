/**
 * Is a Claude thinking block signed.
 *
 * Anthropic signs the thinking it returns. Another model behind the name has
 * nothing to sign with, so a signature is evidence that does not depend on what
 * the model says about itself. It never says which Claude answered: every tier
 * signs.
 *
 * Measured 2026-12-29 on 16 Claude models, on Anthropic, Bedrock, Vertex and
 * Azure: base64 of 400 to 2700 characters. OpenRouter adds its own routing tag
 * behind a dot, so only the part before it is judged.
 *
 * With `strict` the block is handed back. A relay re-issues that turn to its own
 * backend instead of forwarding it: a real block and one with 308 random bytes
 * for a signature both came back 200 from two live upstreams. So only a refusal
 * means something.
 */
import { defineRule } from "./types.js";
/** Well under the shortest real one, well over a placeholder word. */
const SHORTEST_CREDIBLE = 200;
function looksSigned(signature) {
    const own = signature.split(".", 1)[0] ?? "";
    return own.length >= SHORTEST_CREDIBLE && /^[\w+/-]+={0,2}$/.test(own);
}
async function readSignature(ctx) {
    const without = (state, reason) => ({
        state,
        signatureLength: 0,
        signaturePrefix: null,
        thinkingChars: 0,
        reason,
    });
    const reply = await ctx.evidence("thinkingReply");
    if (!reply)
        return without("skipped", "model-has-no-thinking-mode");
    const status = reply.res.status;
    if (status === null || status >= 400)
        return without("skipped", `probe-failed:${status ?? "network"}`);
    const thought = ctx.wire.read.thinkingBlock?.(reply.res.data);
    if (!thought)
        return without("no-thinking", "no-thinking-block");
    const facts = {
        signatureLength: thought.signature.length,
        signaturePrefix: thought.signature.slice(0, 32) || null,
        thinkingChars: thought.chars,
    };
    if (!thought.signature)
        return { state: "unsigned", ...facts, reason: "no-signature-field" };
    if (!looksSigned(thought.signature))
        return { state: "forged", ...facts, reason: "signature-not-a-signature" };
    if (reply.replayAccepted === undefined)
        return { state: "signed", ...facts };
    return reply.replayAccepted
        ? { state: "signed", ...facts, replayVerified: true }
        : {
            state: "unsigned",
            ...facts,
            replayVerified: false,
            reason: "signature-rejected-on-replay",
        };
}
export const signatureRule = defineRule({
    id: "signature",
    layer: "evidence",
    needs: ["thinkingReply"],
    check: "signature",
    applies: (ctx) => ctx.wire.read.thinkingBlock !== undefined,
    judge: async (ctx) => {
        const r = await readSignature(ctx);
        if (r.state === "forged")
            return {
                severity: "suspect",
                reason: `signature: the thinking block is signed "${r.signaturePrefix}", which no Anthropic backend issues`,
            };
        if (r.state === "no-thinking")
            return { severity: "note", reason: `signature: ${r.reason}` };
        return null;
    },
    report: async (ctx) => ({ signature: await readSignature(ctx) }),
});
//# sourceMappingURL=thinking-signature.js.map