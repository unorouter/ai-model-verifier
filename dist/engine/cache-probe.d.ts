import type { RunCtx } from "./context.js";
/** Cache reads a cold prompt may carry: a template prefix, never most of the input. */
export declare const COLD_CACHE_FLOOR: (prompt: number) => number;
export type CacheProbeAttempt = {
    prompt: number | null;
    /** Cache reads the reply reports; null when the wire reports none at all. */
    cached: number | null;
    /** Cache writes the reply reports (Anthropic wire only). */
    cacheWrite?: number;
};
export type CacheProbeState = 
/** The normal case: nothing read from cache on a cold prompt. */
"no-cache-read"
/** The reply carries no cache count at all. */
 | "unreported"
/** Two cold prompts both billed as mostly cached. */
 | "cache-read-on-cold" | "unscored";
export type CacheProbeSample = {
    state: CacheProbeState;
    /** The cold prompt, then a second one behind a new nonce only when the first read as cached. */
    attempts: CacheProbeAttempt[];
    error?: string;
};
export declare function cacheProbeState(attempts: readonly CacheProbeAttempt[]): CacheProbeState;
export declare function collectCacheProbe(ctx: RunCtx): Promise<CacheProbeSample>;
//# sourceMappingURL=cache-probe.d.ts.map