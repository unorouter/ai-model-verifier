import type { TokenizerBank } from './tokenizer-bank.js';
/** One answered request. `probe` is null for the baseline, which sends only the wrapper. */
export interface TokenizerObservation {
    probe: string | null;
    tokens: number;
    responseModel?: string;
}
/**
 * Bayesian open-set identification over three kinds of hypotheses:
 * - known class c: the upstream uses c's tokenizer, and a probe deviates only through measurement noise;
 * - relative of c: an unlisted tokenizer close to c that deviates on a sizable share of probes;
 * - alien: an unlisted tokenizer unrelated to every class; each delta follows the smoothed spread of all classes.
 * Per-probe residuals follow a two-component discrete Laplace mixture with a small floor, so one bad probe
 * costs a bounded amount of evidence. The contamination rate is marginalized over a session-level grid,
 * and the hidden request overhead over a window around the baseline, which observes it directly.
 */
export declare const TOKENIZER_MODEL: {
    readonly prior: {
        readonly known: 0.8;
        readonly relative: 0.1;
        readonly alien: 0.1;
    };
    /** Contamination rate grid as [rate, weight]. */
    readonly knownRates: readonly [readonly [0.02, 0.4], readonly [0.06, 0.4], readonly [0.15, 0.2]];
    readonly relativeRates: readonly [readonly [0.2, 0.3], readonly [0.4, 0.4], readonly [0.7, 0.3]];
    /** Two-sided geometric parameters of the narrow and wide residual components. */
    readonly narrow: 0.02;
    readonly wide: 0.85;
    readonly floor: 0.000001;
    /** The overhead may differ from the first baseline by this many tokens. */
    readonly offsetWindow: 3;
    /** Alien spread as a share of the probe's median count. */
    readonly alienSpread: 0.15;
    readonly minimumProbes: 4;
    readonly maximumProbes: 20;
    readonly stopAt: 0.99;
    /** Stop when the best batch would reduce the pairwise error bound by less than this. */
    readonly minimumGain: 0.0001;
    /** Candidate classes kept when planning the next batch. */
    readonly planned: 24;
};
export interface ClassScore {
    id: string;
    /** Posterior that the upstream uses exactly this class's tokenizer. */
    exact: number;
    /** Posterior that it uses an unlisted relative of this class. */
    related: number;
    /** Probes whose count equals the class's count after removing the fitted overhead. */
    matched: number;
    compared: number;
    overhead: number;
}
export interface LabScore {
    lab: string;
    lab_name: string;
    total: number;
}
export interface TokenizerPosterior {
    classes: ClassScore[];
    labs: LabScore[];
    /** Sum of every relative and the alien hypothesis. */
    unknown: number;
    alien: number;
    answered: number;
}
/** Returns null until the first baseline is answered, since it anchors the overhead. */
export declare function tokenizerPosterior(bank: TokenizerBank, observations: TokenizerObservation[]): TokenizerPosterior | null;
/**
 * Plans the next batch with the pairwise Bhattacharyya surrogate
 *   F(S) = sum over pairs a<b in different groups of sqrt(w_a w_b) * (1 - prod_{j in S} BC_j(a, b)),
 * with w normalized over the atoms of the `planned` leading classes,
 * which bounds the MAP error from above and is monotone submodular, so the greedy batch is within 1 - 1/e of the
 * best batch. With exact counts BC is 0 or 1 and F reduces to equivalence-class edge cutting (EC2). Each class
 * contributes its known atom and its relative atom (grouped with the alien as "unknown"), so batches also test the
 * leader against an unlisted tokenizer. Returns no probes when no candidate reduces the bound noticeably.
 */
export declare function nextProbes(bank: TokenizerBank, posterior: TokenizerPosterior | null, asked: Set<string>, count: number): string[];
export type TokenizerVerdictKind = 'exact' | 'related' | 'unknown';
export interface ClaimCheck {
    /** Classes the claimed model id is served with; empty when the vendor has not published its tokenizer. */
    expected: string[];
    vendor: string;
    /**
     * The claim comes from a first-party API model id, whose vendor publishes the exact tokenizer, so an unlisted relative
     * does not support it. Alias claims of open-weight lineages also accept a relative, such as a retrained variant.
     */
    firstParty: boolean;
    /** Posterior probability that the observed tokenizer is compatible with the claim. */
    probability: number;
    status: 'consistent' | 'inconsistent' | 'uncertain';
}
export interface TokenizerVerdict {
    kind: TokenizerVerdictKind;
    /** exact: the matching class; related: the class the unlisted tokenizer is closest to; unknown: the closest class. */
    top: ClassScore;
    /** exact: P(exactly that class); related: P(an unlisted relative of that class); unknown: P(any unlisted tokenizer). */
    confidence: number;
    claim: ClaimCheck | null;
}
/** Maps a model id to the classes it is served with. Provider prefixes and `:tag` suffixes are ignored. */
export declare function expectedClasses(bank: TokenizerBank, model: string): Omit<ClaimCheck, 'probability' | 'status'> | null;
/** Posterior that the upstream uses one of `classes`, counting their unlisted relatives only when `relatives` is set. */
export declare const classPosterior: (posterior: TokenizerPosterior, classes: string[], relatives: boolean) => number;
export declare function tokenizerVerdict(bank: TokenizerBank, posterior: TokenizerPosterior, model?: string): TokenizerVerdict;
/** Stops once one class or the unknown hypothesis is settled, or when the probe budget runs out. */
export declare function probingDone(posterior: TokenizerPosterior, maximum?: number): boolean;
//# sourceMappingURL=tokenizer-posterior.d.ts.map