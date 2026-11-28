// Mirrors lm-detector's published reference data as gzip, so the number-fingerprint
// rule loads it in a browser or Bun with no zstd decoder and no dependency on its host.
// Writes content-hashed files plus manifest.json into <outDir>; prints "unchanged" when
// the upstream detector is the one already mirrored.
// usage: bun scripts/fingerprint-data.ts <outDir>
import { decodeDetector } from "../src/vendor/lmfpd/detector-codec";
import { supportsSharedDetector } from "../src/vendor/lmfpd/shared-detector";

const SOURCE = "https://lm.ikale.io/data/";
const DATA_SCHEMA = "lmfpd-data-v1";
const DETECTOR_SCHEMA = "shared-detector-v2";
const DETECTOR = "shared_detector.bin";

const outDir = process.argv[2];
if (!outDir) throw new Error("usage: bun scripts/fingerprint-data.ts <outDir>");

const sha256 = (bytes: Uint8Array) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex");

async function download(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

const bundleBytes = await download(`${SOURCE}bundle.json`);
const bundle = JSON.parse(new TextDecoder().decode(bundleBytes));
if (bundle.schema !== DATA_SCHEMA || bundle.detector_schema !== DETECTOR_SCHEMA)
  throw new Error(`unsupported upstream schema ${bundle.schema}/${bundle.detector_schema}`);
const file: { parts: string[]; sha256: string } = bundle.files[DETECTOR];

const previous = await Bun.file(`${outDir}/manifest.json`).json().catch(() => null);
if (previous?.detector?.sha256 === file.sha256) {
  console.log("unchanged");
  process.exit(0);
}

const parts: Uint8Array[] = [];
for (const part of file.parts) parts.push(await download(`${SOURCE}chunks/${part}`));
const detectorBytes = Bun.zstdDecompressSync(Buffer.concat(parts));

// Nothing is published unless the bytes are the detector the bundle names and that
// detector was trained on exactly this bank (build time, model list, sample counts).
if (sha256(detectorBytes) !== file.sha256) throw new Error("detector sha256 does not match bundle.json");
if (!Array.isArray(bundle.models) || !supportsSharedDetector(bundle, decodeDetector(detectorBytes)))
  throw new Error("detector is not bound to this bank");

const detectorName = `detector.${file.sha256.slice(0, 16)}.bin.gz`;
const bundleName = `bundle.${sha256(bundleBytes).slice(0, 16)}.json`;
const gz = Bun.gzipSync(detectorBytes, { level: 9 });
await Bun.write(`${outDir}/${detectorName}`, gz);
await Bun.write(`${outDir}/${bundleName}`, bundleBytes);

const manifest = {
  schema: "ai-model-verifier-fingerprint-v1",
  upstream: { source: SOURCE, data_schema: DATA_SCHEMA, detector_schema: DETECTOR_SCHEMA },
  built_at: bundle.built_at,
  models: bundle.models.length,
  bundle: { path: bundleName, sha256: sha256(bundleBytes) },
  detector: { path: detectorName, sha256: file.sha256, bytes: detectorBytes.length, gz_bytes: gz.length },
};
await Bun.write(`${outDir}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n");

// The branch is force-pushed as one commit, so only the current files and the previous
// manifest's (still cached by clients mid-switch) are kept.
const keep = new Set([detectorName, bundleName, previous?.detector?.path, previous?.bundle?.path, "manifest.json"]);
for (const name of await Array.fromAsync(new Bun.Glob("{detector,bundle}.*").scan(outDir)))
  if (!keep.has(name)) await Bun.file(`${outDir}/${name}`).delete();
console.log(`mirrored ${bundle.built_at}: ${detectorName} (${gz.length} bytes gz), ${bundle.models.length} models`);
