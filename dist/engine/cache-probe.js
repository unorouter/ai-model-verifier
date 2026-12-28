import { ask } from "./usage-probe.js";
/**
 * Cache probe, a billing observation and never an authenticity signal: relays that
 * rotate through account pools miss caches and report odd cache numbers as a matter
 * of course, so nothing here says anything about which model answered.
 *
 * It sends a prompt no one has sent before, its own nonce first so no shared prefix
 * exists, and records the cache reads the reply bills. A cold prompt carrying a large
 * cached share is a discount or a charge that matches no real cache; it is confirmed
 * by a second cold prompt behind a new nonce before it is recorded as such. Each
 * attempt draws a new nonce: two lanes behind one relay share the upstream's cache,
 * so a reused nonce reads as cached on the second lane.
 */
const PROBE_MAX_TOKENS = 256;
/**
 * Lines behind the nonce, about 6,000 tokens: well over every vendor's smallest
 * cacheable prefix (1,024 to 2,048), so a real cache could apply at all.
 */
const CACHE_LINES = 240;
function coldPrompt(nonce) {
    const lines = Array.from({ length: CACHE_LINES }, (_, i) => `Record ${i} with tag ${nonce}-${i} is filed on shelf ${(i * 7) % 31} in row ${(i * 13) % 17}.`);
    return `Session ${nonce}.\n${lines.join("\n")}\nHow many records are listed? Answer with a number only.`;
}
/** Cache reads a cold prompt may carry: a template prefix, never most of the input. */
export const COLD_CACHE_FLOOR = (prompt) => Math.max(1024, 0.05 * prompt) + 1024;
const cachedOnCold = (a) => a.prompt !== null && a.cached !== null && a.cached > COLD_CACHE_FLOOR(a.prompt);
export function cacheProbeState(attempts) {
    const [first, second] = attempts;
    if (!first || first.prompt === null)
        return "unscored";
    if (first.cached === null)
        return "unreported";
    if (!cachedOnCold(first))
        return "no-cache-read";
    if (!second || second.prompt === null)
        return "unscored";
    return cachedOnCold(second) ? "cache-read-on-cold" : "no-cache-read";
}
async function coldAttempt(ctx, attempt) {
    const r = await ask(ctx, "cache-probe", attempt, {
        maxTokens: PROBE_MAX_TOKENS,
        messages: [{ role: "user", content: coldPrompt(ctx.nonce()) }],
    });
    const write = r.meta?.usage?.cacheWrite;
    return {
        prompt: r.prompt,
        cached: r.meta?.usage?.cached ?? null,
        ...(write !== undefined ? { cacheWrite: write } : {}),
        error: r.error,
    };
}
export async function collectCacheProbe(ctx) {
    const attempts = [];
    const { error, ...first } = await coldAttempt(ctx, 0);
    attempts.push(first);
    let failed = error;
    if (!failed && cachedOnCold(first)) {
        const { error: againError, ...again } = await coldAttempt(ctx, 1);
        attempts.push(again);
        failed = againError;
    }
    return { state: cacheProbeState(attempts), attempts, ...(failed ? { error: failed } : {}) };
}
//# sourceMappingURL=cache-probe.js.map