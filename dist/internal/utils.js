export function isRecord(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
}
export function rec(v) {
    return isRecord(v) ? v : undefined;
}
export function errMessage(err) {
    return err instanceof Error ? err.message : String(err);
}
export function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}
/** Rejects booleans and floats: usage counts are whole tokens or nothing. */
export function intOf(v) {
    return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null;
}
/** A usage cache count as a field to spread, absent when the reply reports none. */
export function cachedOf(v) {
    const n = intOf(v);
    return n === null ? {} : { cached: n };
}
export function cacheWriteOf(v) {
    const n = intOf(v);
    return n === null ? {} : { cacheWrite: n };
}
export function strOf(v) {
    return typeof v === "string" && v !== "" ? v : null;
}
export function hostOf(url) {
    try {
        return new URL(url).host;
    }
    catch {
        return url;
    }
}
//# sourceMappingURL=utils.js.map