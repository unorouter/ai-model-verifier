import { type SharedDetector } from "../vendor/lmfpd/shared-detector.js";
import type { Analysis, Bank } from "../vendor/lmfpd/types.js";
import { type RunCtx } from "./context.js";
/** The mirror the daily workflow publishes (gzip, so no zstd decoder is needed anywhere). */
export declare const DEFAULT_FINGERPRINT_DATA_URLS: readonly ["https://cdn.jsdelivr.net/gh/unorouter/ai-model-verifier@data/", "https://raw.githubusercontent.com/unorouter/ai-model-verifier/data/"];
export type FingerprintData = {
    builtAt: string;
    bank: Bank;
    detector: SharedDetector;
};
export type NumberFingerprintSample = {
    outputs: {
        expectedCount: number;
        parsed: number;
        text: string;
        error?: string;
    }[];
    analysis: Analysis | null;
    dataBuiltAt: string | null;
    detectedModel: string | null;
    latencyMs: number;
    error?: string;
};
/** Loads once per process; a failed load is retried on the next run. */
export declare function loadFingerprintData(urls?: readonly string[]): Promise<FingerprintData>;
export declare function collectNumberFingerprint(ctx: RunCtx): Promise<NumberFingerprintSample>;
//# sourceMappingURL=number-fingerprint-runner.d.ts.map