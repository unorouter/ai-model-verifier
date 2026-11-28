/** Shared by training and inference; block order is part of the detector format. */
export declare const POSITIONAL_WEIGHTS: number[];
export type PositionalHead = {
    params: {
        mean: number[];
        scale: number[];
    }[];
    weights: number[][];
    bias: number[];
};
export declare function positionalFeatures(numbers: number[]): number[][];
/** Per-answer decision values over identities. */
export declare function positionalDecision(numbers: number[], head: PositionalHead): number[];
//# sourceMappingURL=positional.d.ts.map