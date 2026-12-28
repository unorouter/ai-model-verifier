import { generateChallenges } from "../vendor/lmfpd/challenge-browser.js";
import { decodeDetector } from "../vendor/lmfpd/detector-codec.js";
import { parseNumbers } from "../vendor/lmfpd/fingerprint-core.js";
import { analyzeSharedOutputs, supportsSharedDetector, } from "../vendor/lmfpd/shared-detector.js";
import { buildChat, mergeBodyExtras } from "./context.js";
/** The mirror the daily workflow publishes (gzip, so no zstd decoder is needed anywhere). */
export const DEFAULT_FINGERPRINT_DATA_URLS = [
    "https://cdn.jsdelivr.net/gh/unorouter/ai-model-verifier@data/",
    "https://raw.githubusercontent.com/unorouter/ai-model-verifier/data/",
];
/** About 300 integers plus the reasoning a thinker spends choosing them. */
const MAX_TOKENS = 16_384;
const RAW_CAP = 400;
/** A thinker spends about a minute on 300 numbers; the probes' short-reply timeout cuts it off. */
const MIN_TIMEOUT_MS = 240_000;
/** lm-detector's own floor: shorter replies are refusals or truncations, not samples. */
const minimumNumbers = (expected) => Math.max(80, Math.ceil(expected * 0.55));
const isManifest = (v) => typeof v === "object" && v !== null && "bundle" in v && "detector" in v;
async function gunzip(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function sha256Hex(bytes) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function loadFrom(base) {
    const manifest = await (await fetch(`${base}manifest.json`)).json();
    if (!isManifest(manifest))
        throw new Error("bad manifest");
    const [bundleRes, detectorRes] = await Promise.all([
        fetch(base + manifest.bundle.path),
        fetch(base + manifest.detector.path),
    ]);
    if (!bundleRes.ok || !detectorRes.ok)
        throw new Error("missing data file");
    const bank = await bundleRes.json();
    const bytes = await gunzip(await detectorRes.arrayBuffer());
    if ((await sha256Hex(bytes)) !== manifest.detector.sha256)
        throw new Error("detector checksum mismatch");
    const detector = decodeDetector(bytes);
    if (!supportsSharedDetector(bank, detector))
        throw new Error("detector not bound to bank");
    return { builtAt: bank.built_at, bank, detector };
}
let cached;
/** Loads once per process; a failed load is retried on the next run. */
export function loadFingerprintData(urls = DEFAULT_FINGERPRINT_DATA_URLS) {
    cached ??= (async () => {
        const failures = [];
        for (const url of urls) {
            try {
                return await loadFrom(url);
            }
            catch (e) {
                failures.push(`${url} (${e instanceof Error ? e.message : String(e)})`);
            }
        }
        throw new Error(`fingerprint data unavailable: ${failures.join(", ")}`);
    })();
    cached.catch(() => {
        cached = undefined;
    });
    return cached;
}
async function askChallenge(ctx, challenge, index) {
    const built = buildChat(ctx, {
        maxTokens: MAX_TOKENS,
        messages: [{ role: "user", content: challenge.prompt }],
    });
    const res = await ctx.transport({
        mode: ctx.mode,
        url: built.url,
        headers: built.headers,
        reqBody: mergeBodyExtras(built.body, ctx.bodyExtras),
        timeoutMs: Math.max(ctx.timeoutMs, MIN_TIMEOUT_MS),
    });
    const log = (pass, responseText, error) => ctx.onProbe?.({
        label: `number-fingerprint:${index + 1}`,
        attempt: 0,
        pass,
        signal: null,
        request: built,
        responseText,
        ...(error !== undefined ? { error } : {}),
    });
    if (res.error !== null || res.status === null || res.status >= 400) {
        const error = res.error ?? `HTTP ${res.status}`;
        log(false, null, error);
        return { text: "", error, detectedModel: null };
    }
    const text = ctx.wire.read.text(res.data);
    const detectedModel = ctx.wire.read.meta(res.data).detectedModel;
    if (text === null) {
        log(false, null, "upstream error envelope");
        return { text: "", error: "upstream error envelope", detectedModel };
    }
    log(true, text.slice(0, RAW_CAP));
    return { text, detectedModel };
}
export async function collectNumberFingerprint(ctx) {
    const started = performance.now();
    const opts = ctx.checks.numberFingerprint;
    const dataPromise = opts?.data ? Promise.resolve(opts.data()) : loadFingerprintData(opts?.dataUrls);
    // Started together: the data is only needed once the replies are in.
    dataPromise.catch(() => { });
    // The generator is untyped JavaScript; keep only well formed challenges.
    const challenges = generateChallenges(3).flatMap((c) => typeof c.expected_count === "number" ? [{ prompt: c.prompt, expected_count: c.expected_count }] : []);
    const replies = await Promise.all(challenges.map((c, i) => askChallenge(ctx, c, i)));
    // Prepared exactly like the SDK's analyzeOutputs, so scores match lm-detector's own.
    const parsedCounts = [];
    const outputs = challenges.map((c, i) => {
        const text = replies[i]?.text ?? "";
        const numbers = parseNumbers(text);
        parsedCounts[i] = numbers.length;
        if (numbers.length < minimumNumbers(c.expected_count))
            return { text: "", expected_count: c.expected_count };
        if (numbers.length > c.expected_count)
            return { text: numbers.slice(0, c.expected_count).join(", "), expected_count: c.expected_count };
        return { text, expected_count: c.expected_count };
    });
    const sample = {
        outputs: challenges.map((c, i) => {
            const r = replies[i];
            const parsed = parsedCounts[i] ?? 0;
            return {
                expectedCount: c.expected_count,
                parsed,
                text: (r?.text ?? "").slice(0, RAW_CAP),
                ...(r?.error !== undefined ? { error: r.error } : {}),
            };
        }),
        analysis: null,
        dataBuiltAt: null,
        detectedModel: replies.find((r) => r.detectedModel)?.detectedModel ?? null,
        latencyMs: 0,
    };
    try {
        const data = await dataPromise;
        sample.dataBuiltAt = data.builtAt;
        sample.analysis = analyzeSharedOutputs(outputs, data.bank, data.detector, { allowPartial: true });
    }
    catch (e) {
        sample.error = e instanceof Error ? e.message : String(e);
    }
    sample.latencyMs = Math.round(performance.now() - started);
    return sample;
}
//# sourceMappingURL=number-fingerprint-runner.js.map