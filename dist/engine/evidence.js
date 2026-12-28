import { COUNT_PROBE_MAX_TOKENS, DIVERSE_PROMPT, ASKED_THINKING_PROMPT, FLOOR_PROMPT, LONG_PROMPT, SHORT_PROMPT, SIGNATURE_PROMPT, SCRIPT_BASE_PROMPT, SCRIPT_VARIANTS, } from "../probes/prompts.js";
import { isTransientError } from "../identity/signals.js";
import { callWire, chat, wireCtx } from "./context.js";
import { collectProbes } from "./probe-runner.js";
import { collectSurvey } from "./survey-runner.js";
import { collectAnswerFingerprint, } from "./answer-fingerprint-runner.js";
import { collectNumberFingerprint, } from "./number-fingerprint-runner.js";
import { ENCODING_PROMPT } from "../rules/encoding-mangled.js";
import { collectTokenizerProbe } from "./tokenizer-probe-runner.js";
import { collectSystemPrompt } from "./system-prompt-runner.js";
const THINKING_BUDGET_TOKENS = 2000;
/** Thinking plus answer; too small and an adaptive model skips thinking to fit. */
const SIGNATURE_MAX_TOKENS = 16000;
/** Room for the thoughts plus the word; too small truncates thinking and reads as a fake. */
const FLOOR_MAX_TOKENS = 2048;
/** Collection order when several keys are needed: probes first, then the extras. */
export const EVIDENCE_ORDER = [
    "probes",
    "survey",
    "answerFingerprint",
    "numberFingerprint",
    "tokenizerProbe",
    "systemPrompt",
    "thinkingReply",
    "fixedText",
    "scriptTokens",
    "countTokens",
    "floorReply",
    "askedThinkingReply",
    "encodingReply",
];
const ok = (r) => r.status !== null && r.status < 400;
async function collectFixedText(ctx) {
    const ask = (prompt) => chat(ctx, {
        maxTokens: COUNT_PROBE_MAX_TOKENS,
        messages: [{ role: "user", content: prompt }],
    });
    const [short, long, diverse] = await Promise.all([
        ask(SHORT_PROMPT),
        ask(LONG_PROMPT),
        ask(DIVERSE_PROMPT),
    ]);
    return { short, long, diverse };
}
// Long enough together to outlast a per minute window: wusrouter allows 15
// requests a minute per key and a full run sends about 17.
const SCRIPT_RETRY_MS = [5000, 20000, 40000];
const transient = (r) => r.status === null
    ? isTransientError(r.error ?? "")
    : isTransientError(`HTTP ${r.status}`);
async function collectScriptTokens(ctx) {
    const ask = async (prompt) => {
        const send = () => chat(ctx, {
            maxTokens: COUNT_PROBE_MAX_TOKENS,
            messages: [{ role: "user", content: prompt }],
        });
        let res = await send();
        for (const wait of SCRIPT_RETRY_MS) {
            if (!transient(res))
                break;
            await new Promise((resolve) => setTimeout(resolve, wait));
            res = await send();
        }
        return res;
    };
    // The anchor first: a relay that caches prefixes then bills every run the same way.
    const base = await ask(SCRIPT_BASE_PROMPT);
    const run = (k) => ask(SCRIPT_BASE_PROMPT + SCRIPT_VARIANTS[k]);
    // One at a time: four at once tripped per key rate limits on small relays.
    const digits = await run("digits");
    const cjk = await run("cjk");
    const spaces = await run("spaces");
    const code = await run("code");
    const repeat = () => ask(`[${ctx.nonce()}] ${SCRIPT_BASE_PROMPT}${SCRIPT_VARIANTS.cjk}`);
    const first = await repeat();
    const second = await repeat();
    return {
        base,
        variants: { digits, cjk, spaces, code },
        repeats: [first, second],
    };
}
async function collectCountTokens(ctx, store) {
    const count = ctx.wire.ops.countTokens;
    if (!count)
        return null;
    const { short } = await store.get("fixedText");
    if (!ok(short) || ctx.wire.read.meta(short.data).usage?.prompt == null)
        return null;
    return callWire(ctx, count({
        model: ctx.model,
        messages: [{ role: "user", content: SHORT_PROMPT }],
    }, wireCtx(ctx)));
}
async function collectThinkingReply(ctx) {
    const kind = ctx.facts.thinking;
    if (kind === "none")
        return null;
    const messages = [{ role: "user", content: SIGNATURE_PROMPT }];
    // Non-streaming on purpose: streaming an adaptive model silently drops the
    // thinking block, so a real Claude would look unsigned.
    const res = await chat(ctx, {
        maxTokens: SIGNATURE_MAX_TOKENS,
        messages,
        thinking: { kind, budgetTokens: THINKING_BUDGET_TOKENS },
    });
    if (!ctx.checks.signature?.strict || !ok(res))
        return { res };
    const found = ctx.wire.read.thinkingBlock?.(res.data);
    if (!found)
        return { res };
    // Hand the block back. Against the vendor this re-validates the signature;
    // through a relay it does not (a forged 308-byte signature returned 200 on
    // both upstreams measured), so it is reported as evidence, never a verdict.
    const replay = await chat(ctx, {
        maxTokens: 1,
        messages: [...messages, { role: "assistant", content: [found.block] }],
    });
    // A network failure proves nothing; only an explicit rejection counts.
    return { res, replayAccepted: replay.status === null || replay.status < 400 };
}
async function collectFloorReply(ctx) {
    if (!ctx.facts.alwaysThinks)
        return null;
    return chat(ctx, {
        maxTokens: FLOOR_MAX_TOKENS,
        messages: [{ role: "user", content: FLOOR_PROMPT }],
    });
}
async function collectAskedThinkingReply(ctx) {
    if (!ctx.facts.thinksWhenAsked)
        return null;
    return chat(ctx, {
        maxTokens: FLOOR_MAX_TOKENS,
        reasoningEffort: "high",
        messages: [{ role: "user", content: ASKED_THINKING_PROMPT }],
    });
}
const memo = (fn) => {
    let p;
    return () => (p ??= fn());
};
export class EvidenceStore {
    probes;
    survey;
    answerFingerprint;
    numberFingerprint;
    tokenizerProbe;
    systemPrompt;
    fixedText;
    scriptTokens;
    countTokens;
    thinkingReply;
    floorReply;
    askedThinkingReply;
    encodingReply;
    constructor(ctx) {
        this.probes = memo(() => collectProbes(ctx));
        this.survey = memo(() => collectSurvey(ctx));
        this.answerFingerprint = memo(() => collectAnswerFingerprint(ctx));
        this.numberFingerprint = memo(() => collectNumberFingerprint(ctx));
        this.tokenizerProbe = memo(() => collectTokenizerProbe(ctx));
        this.systemPrompt = memo(() => collectSystemPrompt(ctx));
        this.fixedText = memo(() => collectFixedText(ctx));
        this.scriptTokens = memo(() => collectScriptTokens(ctx));
        this.countTokens = memo(() => collectCountTokens(ctx, this));
        this.thinkingReply = memo(() => collectThinkingReply(ctx));
        this.floorReply = memo(() => collectFloorReply(ctx));
        this.askedThinkingReply = memo(() => collectAskedThinkingReply(ctx));
        this.encodingReply = memo(() => chat(ctx, {
            maxTokens: FLOOR_MAX_TOKENS,
            messages: [{ role: "user", content: ENCODING_PROMPT }],
        }));
    }
    get(key) {
        switch (key) {
            case "probes":
                return this.probes();
            case "survey":
                return this.survey();
            case "answerFingerprint":
                return this.answerFingerprint();
            case "numberFingerprint":
                return this.numberFingerprint();
            case "tokenizerProbe":
                return this.tokenizerProbe();
            case "systemPrompt":
                return this.systemPrompt();
            case "fixedText":
                return this.fixedText();
            case "scriptTokens":
                return this.scriptTokens();
            case "countTokens":
                return this.countTokens();
            case "thinkingReply":
                return this.thinkingReply();
            case "floorReply":
                return this.floorReply();
            case "askedThinkingReply":
                return this.askedThinkingReply();
            case "encodingReply":
                return this.encodingReply();
        }
    }
}
//# sourceMappingURL=evidence.js.map