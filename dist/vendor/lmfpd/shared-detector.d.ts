import { type PositionalHead } from './positional.js';
import type { Analysis, Bank, Output } from './types.js';
type Vector = number[];
type Matrix = Vector[];
type Preprocessing = {
    mean: Vector;
    scale: Vector;
}[];
type FeatureBank = {
    feature_mean: Vector;
    feature_scale: Vector;
    nuisance_basis: Matrix;
    centroids: Matrix;
};
export interface SharedDetector {
    schema: 'shared-detector-v2';
    source_run: string;
    base_sha256: string;
    source_reference_sha256: string;
    bank_built_at: string;
    model_ids: string[];
    response_counts: number[];
    calibration_sha256?: string | null;
    calibration?: null | {
        schema: 'shared-confidence-v2';
        method: 'ranking-temperature';
        tau: number;
        binding: {
            base_sha256: string;
            reference_sha256: string;
            model_ids: string[];
        };
        calibration_run: string;
    };
    ranker: {
        head_params: Preprocessing;
        full_params: Preprocessing;
        lda_weights: Matrix;
        lda_bias: Vector;
        references: Matrix[];
        bank: {
            hellinger: FeatureBank;
            ordered_blocks: FeatureBank & {
                environment_centroids: Matrix[];
            };
        };
        blend: {
            frequency: number;
            positional: number;
        };
        positional: PositionalHead;
    };
}
export declare function supportsSharedDetector(bank: Bank, artifact: SharedDetector): boolean;
/**
 * Closest models by the ranker's k-nearest-reference distance. Distances are relative to the
 * model's own leave-one-out spread, so 1 means as close as the model's own references.
 */
export declare function nearestModels(artifact: SharedDetector, count?: number): {
    model: string | undefined;
    distance: number;
}[][];
/** Closed-set probabilities from the calibration bound to this ranker; null when none matches. */
export declare function calibrateRanking(ranking: Vector, artifact: SharedDetector): Vector | null;
export declare function rankSharedNumbers(numbers: Matrix, artifact: SharedDetector): Vector;
export declare function analyzeSharedOutputs(outputs: Output[], bank: Bank, artifact: SharedDetector, options?: {
    allowPartial?: boolean;
}): Analysis;
export {};
//# sourceMappingURL=shared-detector.d.ts.map