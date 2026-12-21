import { readFile } from "node:fs/promises";

const path = process.argv[2] ?? "web/wasm/lynx-core-probe.wasm";
const bytes = await readFile(path);
const module = await WebAssembly.compile(bytes);
const exports = WebAssembly.Module.exports(module);
const imports = WebAssembly.Module.imports(module);
const expectedExports = ["lynx_web_default_shape_level", "lynx_web_scheduler_smoke_test", "lynx_web_metronome_tick_frames", "lynx_web_metronome_tick_peak", "lynx_web_metronome_tick_sample", "lynx_web_three_osc_frames", "lynx_web_three_osc_peak", "lynx_web_three_osc_sample", "lynx_web_three_osc_live_frames", "lynx_web_three_osc_live_peak", "lynx_web_three_osc_live_sample", "lynx_web_workspace_layout_smoke_test", "lynx_web_three_osc_realtime_prepare", "lynx_web_three_osc_realtime_note_on", "lynx_web_three_osc_realtime_note_off", "lynx_web_three_osc_realtime_render", "lynx_web_three_osc_realtime_buffer_ptr"];

for (const name of expectedExports) {
  if (!exports.some((entry) => entry.name === name && entry.kind === "function")) {
    throw new Error(`Missing expected WebAssembly function export: ${name}`);
  }
}

const allowedImports = new Set(["wasi_snapshot_preview1.fd_close"]);
for (const entry of imports) {
  const name = `${entry.module}.${entry.name}`;
  if (!allowedImports.has(name)) {
    throw new Error(`Probe unexpectedly requires host import: ${name}`);
  }
}

const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: { fd_close: () => 0 } });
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

const oscFrames = instance.exports.lynx_web_three_osc_frames();
const oscPeak = instance.exports.lynx_web_three_osc_peak();
if (oscFrames !== 2048) {
  throw new Error(`Unexpected 3x Osc render length: expected 2048 frames, got ${oscFrames}`);
}
if (!Number.isFinite(oscPeak) || oscPeak < 1e-5 || oscPeak > 2.0) {
  throw new Error(`Unexpected 3x Osc render peak: ${oscPeak}`);
}
const oscFirstSample = instance.exports.lynx_web_three_osc_sample(2);
if (!Number.isFinite(oscFirstSample) || Math.abs(oscFirstSample) < 1e-6) {
  throw new Error(`Unexpected first 3x Osc stereo sample: ${oscFirstSample}`);
}
if (instance.exports.lynx_web_three_osc_sample(-1) !== 0) {
  throw new Error("3x Osc sample bounds check failed");
}
console.log(`LYNX 3x Osc renderer: ${oscFrames} stereo frames, peak ${oscPeak}`);

const liveFrames = instance.exports.lynx_web_three_osc_live_frames();
const livePeak = instance.exports.lynx_web_three_osc_live_peak();
if (liveFrames !== 2048) {
  throw new Error(`Unexpected live 3x Osc render length: ${liveFrames}`);
}
if (!Number.isFinite(livePeak) || livePeak < 1e-5 || livePeak > 2.0) {
  throw new Error(`Unexpected live 3x Osc output peak: ${livePeak}`);
}
const liveFirstSample = instance.exports.lynx_web_three_osc_live_sample(2);
if (!Number.isFinite(liveFirstSample) || Math.abs(liveFirstSample) < 1e-6) {
  throw new Error(`Unexpected live 3x Osc first sample: ${liveFirstSample}`);
}
if (instance.exports.lynx_web_three_osc_live_sample(-1) !== 0) {
  throw new Error("Live 3x Osc sample bounds check failed");
}
console.log(`LYNX real-time Instrument interface: ${liveFrames} frames, peak ${livePeak}`);

const workspacePassed = instance.exports.lynx_web_workspace_layout_smoke_test();
if (workspacePassed !== 1) {
  throw new Error(`LYNX workspace layout smoke test failed (returned ${workspacePassed})`);
}
console.log("LYNX workspace model: default panels, focus toggle, Browser docking and layout save/restore verified");

if (instance.exports.lynx_web_three_osc_realtime_prepare(44100) !== 1) {
  throw new Error("Could not prepare persistent LYNX 3x Osc runtime");
}
if (instance.exports.lynx_web_three_osc_realtime_note_on(69, 0.9) !== 1) {
  throw new Error("Could not send 3x Osc note-on");
}
if (instance.exports.lynx_web_three_osc_realtime_render(128) !== 1) {
  throw new Error("Could not render a 3x Osc audio block");
}
const realtimePointer = instance.exports.lynx_web_three_osc_realtime_buffer_ptr();
if (!instance.exports.memory || realtimePointer === 0) {
  throw new Error("Persistent 3x Osc audio buffer or exported memory is missing");
}
const realtimeSamples = new Float32Array(instance.exports.memory.buffer, realtimePointer, 256);
let realtimePeak = 0;
for (const sample of realtimeSamples) {
  if (!Number.isFinite(sample)) throw new Error("Non-finite sample in persistent 3x Osc block");
  realtimePeak = Math.max(realtimePeak, Math.abs(sample));
}
if (realtimePeak < 1e-5 || realtimePeak > 2.0) {
  throw new Error(`Unexpected persistent 3x Osc block peak: ${realtimePeak}`);
}
if (instance.exports.lynx_web_three_osc_realtime_note_off(69) !== 1 ||
    instance.exports.lynx_web_three_osc_realtime_render(128) !== 1) {
  throw new Error("Could not release and render the persistent 3x Osc voice");
}
console.log(`LYNX persistent 3x Osc runtime: 128-frame block, peak ${realtimePeak}`);
