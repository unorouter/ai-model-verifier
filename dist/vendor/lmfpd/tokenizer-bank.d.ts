/** One probe string. The request sends `wrapper.prefix + text + wrapper.suffix` as the only user message. */
export interface TokenizerProbe {
    id: string;
    category: string;
    text: string;
}
/**
 * One tokenizer class: open tokenizers of one lineage whose counts agree on the probes.
 * `counts[j]` is `count(prefix + probes[j].text + suffix) - count(prefix + suffix)`.
 * `alternatives[j]` lists every value members disagree on for probe j.
 */
export interface TokenizerClass {
    id: string;
    lab: string;
    lab_name: string;
    series: string;
    series_zh: string;
    members: string[];
    aliases: string[];
    counts: number[];
    alternatives?: Record<string, number[]>;
    note?: string;
}
/** A first-party API model id pattern. `class` is null when the vendor has not published its tokenizer. */
export interface TokenizerApiModel {
    pattern: string;
    vendor: string;
    class: string | null;
}
export interface TokenizerBank {
    schema: 'tokenizer-bank-v1';
    generated_at: string;
    /** `excluded` lists archived repositories left out because their files do not reflect the model's tokenizer. */
    source: {
        tool: string;
        archive_manifest_sha256: string;
        tokenizers: number;
        candidates: number;
        excluded?: {
            key: string;
            reason: string;
        }[];
    };
    wrapper: {
        prefix: string;
        suffix: string;
    };
    probes: TokenizerProbe[];
    classes: TokenizerClass[];
    api_models: TokenizerApiModel[];
}
/** Throws unless the bank has the expected shape, so a stale or truncated file fails before any request is sent. */
export declare function assertTokenizerBank(value: unknown): asserts value is TokenizerBank;
export declare const wrapProbe: (bank: TokenizerBank, text: string) => string;
//# sourceMappingURL=tokenizer-bank.d.ts.map