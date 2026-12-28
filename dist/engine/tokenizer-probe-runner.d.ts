import { type TokenizerBank } from "../vendor/lmfpd/tokenizer-bank.js";
import { type TokenizerObservation, type TokenizerPosterior, type TokenizerVerdict } from "../vendor/lmfpd/tokenizer-posterior.js";
import { type RunCtx } from "./context.js";
export type TokenizerProbeSample = {
    observations: TokenizerObservation[];
    verdict: TokenizerVerdict | null;
    /** The five leading classes and three leading labs, for the record. */
    classes: TokenizerPosterior["classes"];
    labs: TokenizerPosterior["labs"];
    unknown: number | null;
    /** The two baselines billed differently: the relay adds a varying amount of hidden input. */
    baselineDrift: boolean;
    bankGeneratedAt: string | null;
    requests: number;
    latencyMs: number;
    error?: string;
};
/** Loads once per process; a failed load is retried on the next run. */
export declare function loadTokenizerBank(urls?: readonly string[]): Promise<TokenizerBank>;
/**
 * lm-detector's adaptive tokenizer probe over our transport: a baseline of the bare
 * wrapper, then batches of probe texts its planner picks until one class or "unlisted"
 * is settled, then the baseline again to see whether the hidden input is stable.
 */
export declare function collectTokenizerProbe(ctx: RunCtx): Promise<TokenizerProbeSample>;
//# sourceMappingURL=tokenizer-probe-runner.d.ts.map