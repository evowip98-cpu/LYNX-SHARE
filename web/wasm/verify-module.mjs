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

console.log(`Validated ${path} (${bytes.byteLength} bytes)`);
console.log("Exports:", exports.map((entry) => `${entry.kind} ${entry.name}`).join(", "));
console.log("Imports:", imports.length === 0 ? "none" : imports.map((entry) => `${entry.module}.${entry.name}`).join(", "));
