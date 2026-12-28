import type { SharedDetector } from './shared-detector.js';
/**
 * Reads `data/shared_detector.bin`, the one detector file shared by the CLI, the website and the evaluation scripts.
 * `encodeDetector` writes it. Layout: u32 header length (little-endian), UTF-8 JSON header,
 * zero padding to 4 bytes, then float32 values. In the header every array of numbers is `{"$f32":offset,"n":length}`;
 * scalars keep full precision. The float bytes are grouped by position (all first bytes, then all second bytes, ...),
 * which zstd compresses much better than interleaved floats; each float is little-endian.
 */
export declare function encodeDetector(artifact: SharedDetector): Uint8Array;
export declare function decodeDetector(data: Uint8Array): SharedDetector;
//# sourceMappingURL=detector-codec.d.ts.map