export function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function rec(v: unknown): Record<string, unknown> | undefined {
  return isRecord(v) ? v : undefined;
}

export function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Rejects booleans and floats: usage counts are whole tokens or nothing. */
export function intOf(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null;
}

/** A usage cache count as a field to spread, absent when the reply reports none. */
export function cachedOf(v: unknown): { cached?: number } {
  const n = intOf(v);
  return n === null ? {} : { cached: n };
}

export function cacheWriteOf(v: unknown): { cacheWrite?: number } {
  const n = intOf(v);
  return n === null ? {} : { cacheWrite: n };
}

export function strOf(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
