// Copies lm-detector's pure scoring core into src/vendor/lmfpd from a local clone,
// unchanged except for a provenance header and import endings, so an update is one command and a diff.
// usage: bun scripts/sync-lmfpd.ts <path-to-lm-detector-clone>
import { $ } from "bun";

const FILES = [
  "shared/fingerprint-core.js",
  "shared/positional.ts",
  "shared/shared-detector.ts",
  "shared/detector-codec.ts",
  "shared/challenge-browser.js",
  "shared/types.ts",
  "shared/tokenizer-bank.ts",
  "shared/tokenizer-posterior.ts",
];

const clone = process.argv[2];
if (!clone) throw new Error("usage: bun scripts/sync-lmfpd.ts <path-to-lm-detector-clone>");
const commit = (await $`git -C ${clone} rev-parse HEAD`.text()).trim();
const out = new URL("../src/vendor/lmfpd/", import.meta.url).pathname;
await $`mkdir -p ${out}`;

for (const file of FILES) {
  // Node needs the file ending on a relative import, upstream leaves it out.
  const source = (await Bun.file(`${clone}/${file}`).text()).replace(/(from ["'])(\.\/[\w-]+)(["'])/g, "$1$2.js$3");
  const name = file.split("/").pop() ?? file;
  // Upstream builds without noUncheckedIndexedAccess; the typed wrapper is ours, so the copy is not checked.
  const header = `${name.endsWith(".ts") ? "// @ts-nocheck\n" : ""}// Vendored from https://github.com/Ikaleio/lm-detector/blob/${commit}/${file}\n// MIT License, see ./LICENSE. Do not edit: run scripts/sync-lmfpd.ts.\n`;
  await Bun.write(`${out}${name}`, header + source);
}
await Bun.write(`${out}LICENSE`, await Bun.file(`${clone}/LICENSE`).text());
await Bun.write(`${out}UPSTREAM`, `${commit}\n`);
console.log(`vendored ${FILES.length} files at ${commit}`);
