import { errMessage, rec } from "./internal/utils.js";

export type TransportMode = "direct" | "server";

export type TransportResult = {
  status: number | null;
  data: unknown;
  error: string | null;
  corsBlocked: boolean;
};

export type TransportArgs = {
  mode: TransportMode;
  url: string;
  headers: Record<string, string>;
  reqBody: unknown;
  timeoutMs: number;
};

export type TransportFn = (args: TransportArgs) => Promise<TransportResult>;

// CORS block and dead host both surface as an opaque TypeError
// (whatwg/fetch#1123). no-cors strips Authorization, so this proves reachability
// ONLY and its opaque response must never be inspected.
async function corsBlockedNotUnreachable(
  url: string,
  timeoutMs: number,
): Promise<boolean> {
  try {
    await fetch(url, {
      method: "POST",
      mode: "no-cors",
      body: "{}",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return true;
  } catch {
    return false;
  }
}

/** Plain fetch from wherever the code runs. */
export const directTransport: TransportFn = async (args) => {
  try {
    const res = await fetch(args.url, {
      method: "POST",
      headers: args.headers,
      body: JSON.stringify(args.reqBody),
      signal: AbortSignal.timeout(args.timeoutMs),
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data, error: null, corsBlocked: false };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    const msg = errMessage(err);
    return {
      status: null,
      data: null,
      error: isAbort ? "timeout" : msg,
      corsBlocked:
        !isAbort &&
        err instanceof TypeError &&
        (await corsBlockedNotUnreachable(args.url, args.timeoutMs)),
    };
  }
};

/**
 * From a browser through the caller's own backend, which forwards
 * `{ url, headers, reqBody }` and answers `{ data: { status, data } }`.
 */
export function browserTransport(opts: {
  serverProxyUrl: string;
}): TransportFn {
  return async (args) => {
    try {
      const res = await fetch(opts.serverProxyUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          url: args.url,
          headers: args.headers,
          reqBody: args.reqBody,
        }),
        signal: AbortSignal.timeout(args.timeoutMs + 5000),
      });
      const wrapped = rec(await res.json().catch(() => null));
      const inner = rec(wrapped?.data);
      if (!inner || typeof inner.status !== "number")
        return {
          status: null,
          data: null,
          error: `proxy HTTP ${res.status}`,
          corsBlocked: false,
        };
      return {
        status: inner.status,
        data: inner.data,
        error: null,
        corsBlocked: false,
      };
    } catch (err) {
      return {
        status: null,
        data: null,
        error: errMessage(err),
        corsBlocked: false,
      };
    }
  };
}
