import { isRecord } from "../internal/utils.js";
import type { ModelFacts } from "../models/facts.js";
import type { TierSignatures } from "../rules/tokenizer-fingerprint.js";
import type { TransportFn, TransportMode, TransportResult } from "../transport.js";
import type { Checks, ProbeAttempt } from "../types.js";
import type { FingerprintData } from "./number-fingerprint-runner.js";
import type { TokenizerBank } from "../vendor/lmfpd/tokenizer-bank.js";
import type { ResolvedMaker } from "../makers/types.js";
import type {
  BuiltRequest,
  ChatRequest,
  VendorAdapter,
  WireCtx,
} from "../vendors/types.js";

export type ResolvedChecks = {
  signature: { strict: boolean } | null;
  tokenTruth: boolean;
  thinkingFloor: { minCompletionTokens: number | null } | null;
  tokenizerFingerprint: { signatures: TierSignatures | undefined } | null;
  tokenizerFamily: boolean;
  survey: boolean;
  answerFingerprint: { repeats: number; concurrency: number } | null;
  numberFingerprint: {
    data?: () => FingerprintData | Promise<FingerprintData>;
    dataUrls?: readonly string[];
    confidence?: number;
    claimedFloor?: number;
    versionFamilies?: readonly string[];
  } | null;
  tokenizerProbe: {
    bank?: () => TokenizerBank | Promise<TokenizerBank>;
    dataUrls?: readonly string[];
  } | null;
  systemPrompt: boolean;
};

export const DEFAULT_FINGERPRINT_REPEATS = 3;
export const DEFAULT_FINGERPRINT_CONCURRENCY = 4;

export function resolveChecks(checks: Checks | undefined): ResolvedChecks {
  const c = checks ?? {};
  return {
    signature: c.signature
      ? {
          strict:
            typeof c.signature === "object" && c.signature.strict === true,
        }
      : null,
    tokenTruth: c.tokenTruth === true,
    thinkingFloor: c.thinkingFloor
      ? {
          minCompletionTokens:
            typeof c.thinkingFloor === "object"
              ? (c.thinkingFloor.minCompletionTokens ?? null)
              : null,
        }
      : null,
    tokenizerFingerprint: c.tokenizerFingerprint
      ? {
          signatures:
            typeof c.tokenizerFingerprint === "object"
              ? c.tokenizerFingerprint.signatures
              : undefined,
        }
      : null,
    tokenizerFamily: c.tokenizerFamily === true,
    survey: c.survey === true,
    answerFingerprint: c.answerFingerprint
      ? {
          repeats:
            typeof c.answerFingerprint === "object"
              ? (c.answerFingerprint.repeats ?? DEFAULT_FINGERPRINT_REPEATS)
              : DEFAULT_FINGERPRINT_REPEATS,
          concurrency:
            typeof c.answerFingerprint === "object"
              ? (c.answerFingerprint.concurrency ??
                DEFAULT_FINGERPRINT_CONCURRENCY)
              : DEFAULT_FINGERPRINT_CONCURRENCY,
        }
      : null,
    numberFingerprint: c.numberFingerprint
      ? typeof c.numberFingerprint === "object"
        ? c.numberFingerprint
        : {}
      : null,
    tokenizerProbe: c.tokenizerProbe
      ? typeof c.tokenizerProbe === "object"
        ? c.tokenizerProbe
        : {}
      : null,
    systemPrompt: c.systemPrompt === true,
  };
}

/** Everything a rule may read about the run. */
export type RunCtx<V extends string = string, M extends string = string> = {
  model: string;
  facts: ModelFacts<M>;
  requestedVendor: V;
  /** Wire the requests go over (after a handshake fallback, not the requested one). */
  wire: VendorAdapter<V>;
  /**
   * The model's own maker, not the wire's: Claude sold over an OpenAI-shaped
   * relay still calls its maker "anthropic". Falls back to the wire's default
   * maker when the model id names no maker the tables know.
   */
  maker: ResolvedMaker<M>;
  mode: TransportMode;
  direct: boolean;
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  transport: TransportFn;
  bodyExtras?: Record<string, unknown>;
  nonce: () => string;
  onProbe?: (attempt: ProbeAttempt) => void;
  checks: ResolvedChecks;
};

export const wireCtx = (ctx: RunCtx): WireCtx => ({
  baseUrl: ctx.baseUrl,
  apiKey: ctx.apiKey,
  direct: ctx.direct,
  facts: ctx.facts,
});

/** Multipart and binary bodies pass through untouched. */
export function mergeBodyExtras(
  body: unknown,
  extras?: Record<string, unknown>,
): unknown {
  if (!extras || !isRecord(body)) return body;
  return { ...body, ...extras };
}

export function callWire(
  ctx: RunCtx,
  built: BuiltRequest,
): Promise<TransportResult> {
  return ctx.transport({
    mode: ctx.mode,
    url: built.url,
    headers: built.headers,
    reqBody: mergeBodyExtras(built.body, ctx.bodyExtras),
    timeoutMs: ctx.timeoutMs,
  });
}

export const buildChat = (
  ctx: RunCtx,
  req: Omit<ChatRequest, "model">,
): BuiltRequest =>
  ctx.wire.ops.chat({ model: ctx.model, ...req }, wireCtx(ctx));

export const chat = (ctx: RunCtx, req: Omit<ChatRequest, "model">) =>
  callWire(ctx, buildChat(ctx, req));
