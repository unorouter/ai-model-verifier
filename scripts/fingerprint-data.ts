// Mirrors lm-detector's published reference data, so the fingerprint rules load it in a
// browser or Bun with no zstd decoder and no dependency on its host. The number detector
// is stored as gzip, the tokenizer bank as plain JSON. Writes content-hashed files plus
// manifest.json into <outDir>; prints "unchanged" when both are the ones already mirrored.
// usage: bun scripts/fingerprint-data.ts <outDir>
import { decodeDetector } from "../src/vendor/lmfpd/detector-codec";
import { supportsSharedDetector } from "../src/vendor/lmfpd/shared-detector";
import { assertTokenizerBank } from "../src/vendor/lmfpd/tokenizer-bank";

const SOURCE = "https://lm.ikale.io/data/";
// The tokenizer bank is not in the site's bundle; the repository is its published home.
const TOKENIZER_SOURCE = "https://raw.githubusercontent.com/Ikaleio/lm-detector/main/data/tokenizer_bank.json";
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

const tokenizerBytes = await download(TOKENIZER_SOURCE);
const tokenizerBank: unknown = JSON.parse(new TextDecoder().decode(tokenizerBytes));
assertTokenizerBank(tokenizerBank);
const tokenizerSha = sha256(tokenizerBytes);

const previous = await Bun.file(`${outDir}/manifest.json`).json().catch(() => null);
const detectorSame = previous?.detector?.sha256 === file.sha256 && (await Bun.file(`${outDir}/${previous.detector.path}`).exists());
if (detectorSame && previous?.tokenizer?.sha256 === tokenizerSha) {
  console.log("unchanged");
  process.exit(0);
}

let detector = previous?.detector;
let bundleName = previous?.bundle?.path;
if (!detectorSame) {
  const parts: Uint8Array[] = [];
  for (const part of file.parts) parts.push(await download(`${SOURCE}chunks/${part}`));
  const detectorBytes = Bun.zstdDecompressSync(Buffer.concat(parts));
  // Nothing is published unless the bytes are the detector the bundle names and that
  // detector was trained on exactly this bank (build time, model list, sample counts).
  if (sha256(detectorBytes) !== file.sha256) throw new Error("detector sha256 does not match bundle.json");
  if (!Array.isArray(bundle.models) || !supportsSharedDetector(bundle, decodeDetector(detectorBytes)))
    throw new Error("detector is not bound to this bank");
  const detectorName = `detector.${file.sha256.slice(0, 16)}.bin.gz`;
  bundleName = `bundle.${sha256(bundleBytes).slice(0, 16)}.json`;
  const gz = Bun.gzipSync(detectorBytes, { level: 9 });
  await Bun.write(`${outDir}/${detectorName}`, gz);
  await Bun.write(`${outDir}/${bundleName}`, bundleBytes);
  detector = { path: detectorName, sha256: file.sha256, bytes: detectorBytes.length, gz_bytes: gz.length };
}

const tokenizerName = `tokenizer.${tokenizerSha.slice(0, 16)}.json`;
await Bun.write(`${outDir}/${tokenizerName}`, tokenizerBytes);

const manifest = {
  schema: "ai-model-verifier-fingerprint-v1",
  upstream: { source: SOURCE, tokenizer_source: TOKENIZER_SOURCE, data_schema: DATA_SCHEMA, detector_schema: DETECTOR_SCHEMA },
  built_at: detectorSame ? previous.built_at : bundle.built_at,
  models: detectorSame ? previous.models : bundle.models.length,
  bundle: detectorSame ? previous.bundle : { path: bundleName, sha256: sha256(bundleBytes) },
  detector,
  tokenizer: { path: tokenizerName, sha256: tokenizerSha, generated_at: tokenizerBank.generated_at, classes: tokenizerBank.classes.length },
};
await Bun.write(`${outDir}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n");

// The branch is force-pushed as one commit, so only the current files and the previous
// manifest's (still cached by clients mid-switch) are kept.
const keep = new Set([
  manifest.detector.path,
  manifest.bundle.path,
  tokenizerName,
  previous?.detector?.path,
  previous?.bundle?.path,
  previous?.tokenizer?.path,
  "manifest.json",
]);
for (const name of await Array.fromAsync(new Bun.Glob("{detector,bundle,tokenizer}.*").scan(outDir)))
  if (!keep.has(name)) await Bun.file(`${outDir}/${name}`).delete();
console.log(`mirrored ${manifest.built_at}: ${manifest.detector.path}, ${tokenizerName} (${tokenizerBank.classes.length} tokenizer classes)`);
