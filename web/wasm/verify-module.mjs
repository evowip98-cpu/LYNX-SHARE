import { readFile } from "node:fs/promises";

const path = process.argv[2] ?? "web/wasm/lynx-core-probe.wasm";
const bytes = await readFile(path);
const module = await WebAssembly.compile(bytes);
const exports = WebAssembly.Module.exports(module);
const imports = WebAssembly.Module.imports(module);
const expectedExports = ["lynx_web_default_shape_level", "lynx_web_scheduler_smoke_test", "lynx_web_metronome_tick_frames", "lynx_web_metronome_tick_peak", "lynx_web_metronome_tick_sample"];

for (const name of expectedExports) {
  if (!exports.some((entry) => entry.name === name && entry.kind === "function")) {
    throw new Error(`Missing expected WebAssembly function export: ${name}`);
  }
}

if (imports.length !== 0) {
  throw new Error(`Probe unexpectedly requires host imports: ${imports.map((entry) => `${entry.module}.${entry.name}`).join(", ")}`);
}

const instance = await WebAssembly.instantiate(module);
const shapeLevel = instance.exports.lynx_web_default_shape_level();
if (Math.abs(shapeLevel - 1.0) > 1e-6) {
  throw new Error(`Unexpected default Shape preset endpoint: expected 1.0, got ${shapeLevel}`);
}

const schedulerPassed = instance.exports.lynx_web_scheduler_smoke_test();
if (schedulerPassed !== 1) {
  throw new Error(`LYNX pattern scheduler smoke test failed (returned ${schedulerPassed})`);
}

console.log(`Validated and executed ${path} (${bytes.byteLength} bytes)`);
console.log(`LYNX Shape default preset endpoint: ${shapeLevel}`);
console.log("LYNX Pattern scheduler: note-on and note-off offsets verified");

const tickFrames = instance.exports.lynx_web_metronome_tick_frames();
const tickPeak = instance.exports.lynx_web_metronome_tick_peak();
if (tickFrames !== 657) {
  throw new Error(`Unexpected LYNX metronome tick length: expected 657 frames, got ${tickFrames}`);
}
if (!(tickPeak > 0.99 && tickPeak < 1.01)) {
  throw new Error(`Unexpected LYNX metronome tick peak: expected approximately 1.0, got ${tickPeak}`);
}
console.log(`LYNX metronome tick: ${tickFrames} frames, peak ${tickPeak}`);
const firstTickSample = instance.exports.lynx_web_metronome_tick_sample(1);
if (!Number.isFinite(firstTickSample) || Math.abs(firstTickSample) < 1e-5) {
  throw new Error(`Unexpected first audible LYNX metronome sample: ${firstTickSample}`);
}
if (instance.exports.lynx_web_metronome_tick_sample(-1) !== 0) {
  throw new Error("LYNX metronome sample bounds check failed");
}
console.log(`LYNX metronome sample access: first audible sample ${firstTickSample}`);
console.log("Exports:", exports.map((entry) => `${entry.kind} ${entry.name}`).join(", "));
