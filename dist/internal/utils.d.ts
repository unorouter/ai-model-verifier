export declare function isRecord(v: unknown): v is Record<string, unknown>;
export declare function rec(v: unknown): Record<string, unknown> | undefined;
export declare function errMessage(err: unknown): string;
export declare function sleep(ms: number): Promise<void>;
/** Rejects booleans and floats: usage counts are whole tokens or nothing. */
export declare function intOf(v: unknown): number | null;
/** A usage cache count as a field to spread, absent when the reply reports none. */
export declare function cachedOf(v: unknown): {
    cached?: number;
};
export declare function cacheWriteOf(v: unknown): {
    cacheWrite?: number;
};
export declare function strOf(v: unknown): string | null;
export declare function hostOf(url: string): string;
//# sourceMappingURL=utils.d.ts.map