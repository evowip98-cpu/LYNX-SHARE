import { readFile } from "node:fs/promises";

const path = process.argv[2] ?? "web/wasm/lynx-core-probe.wasm";
const bytes = await readFile(path);
const module = await WebAssembly.compile(bytes);
const exports = WebAssembly.Module.exports(module);
const imports = WebAssembly.Module.imports(module);
const expected = "lynx_web_default_shape_level";

if (!exports.some((entry) => entry.name === expected && entry.kind === "function")) {
  throw new Error(`Missing expected WebAssembly function export: ${expected}`);
}

if (imports.length !== 0) {
  throw new Error(`Probe unexpectedly requires host imports: ${imports.map((entry) => `${entry.module}.${entry.name}`).join(", ")}`);
}

const instance = await WebAssembly.instantiate(module);
const actual = instance.exports[expected]();
if (Math.abs(actual - 1.0) > 1e-6) {
  throw new Error(`Unexpected default Shape preset endpoint: expected 1.0, got ${actual}`);
}

console.log(`Validated and executed ${path} (${bytes.byteLength} bytes)`);
console.log(`LYNX Shape default preset endpoint: ${actual}`);
console.log("Exports:", exports.map((entry) => `${entry.kind} ${entry.name}`).join(", "));
