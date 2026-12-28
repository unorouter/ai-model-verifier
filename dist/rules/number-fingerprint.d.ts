/**
 * Number fingerprint: the model writes about 300 "first instinct" integers three
 * times and lm-detector's trained ranker names the closest model in its reference
 * bank (https://github.com/Ikaleio/lm-detector, vendored in src/vendor/lmfpd).
 * A persona prompt does not move these preferences, so it names versions where the
 * identity probes cannot. It is a closed set: a model outside the bank still gets a
 * closest match, so the requested model must be in the bank before anything is judged.
 *
 * Authority, measured on 47 official OpenRouter hosts (2026-11-28): GPT and Claude
 * versions were named right at 90 to 100%, Gemini 4 siblings were swapped on 4 of
 * 17 hosts (once at 90%), so Gemini and the rest are judged by family only.
 */
import type { NumberFingerprintSample } from "../engine/number-fingerprint-runner.js";
export declare const DEFAULT_FINGERPRINT_CONFIDENCE = 0.9;
/** Below this the requested model is not in contention at all. */
export declare const DEFAULT_CLAIMED_FLOOR = 0.05;
export declare const DEFAULT_VERSION_FAMILIES: readonly ["gpt", "claude"];
/** The bank id for a sold model id, or null when the bank does not know it. */
export declare function bankModelId(model: string, bank: {
    models: readonly {
        id: string;
    }[];
}): string | null;
type Judged = {
    verdict: "match" | "family-mismatch" | "version-mismatch" | "uncertain" | "unknown-model" | "unscored";
    claimed: string | null;
    top: {
        model: string;
        family: string;
        probability: number | null;
    } | null;
    claimedProbability: number | null;
};
export declare function judgeNumberFingerprint(model: string, sample: NumberFingerprintSample, bank: {
    models: readonly {
        id: string;
    }[];
} | null, opts?: {
    confidence?: number;
    claimedFloor?: number;
    versionFamilies?: readonly string[];
}): Judged;
export declare const numberFingerprintRule: import("./types.js").Rule<"number-fingerprint", "numberFingerprint", "evidence">;
export {};
//# sourceMappingURL=number-fingerprint.d.ts.map