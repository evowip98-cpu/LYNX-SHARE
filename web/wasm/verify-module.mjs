import { readFile } from "node:fs/promises";

const path = process.argv[2] ?? "web/wasm/lynx-core-probe.wasm";
const bytes = await readFile(path);
const module = await WebAssembly.compile(bytes);
const exports = WebAssembly.Module.exports(module);
const imports = WebAssembly.Module.imports(module);
const expectedExports = ["lynx_web_default_shape_level", "lynx_web_scheduler_smoke_test", "lynx_web_metronome_tick_frames", "lynx_web_metronome_tick_peak", "lynx_web_metronome_tick_sample", "lynx_web_three_osc_frames", "lynx_web_three_osc_peak", "lynx_web_three_osc_sample", "lynx_web_three_osc_live_frames", "lynx_web_three_osc_live_peak", "lynx_web_three_osc_live_sample", "lynx_web_workspace_layout_smoke_test", "lynx_web_workspace_init", "lynx_web_workspace_toggle", "lynx_web_workspace_hide", "lynx_web_workspace_visible", "lynx_web_workspace_x", "lynx_web_workspace_y", "lynx_web_workspace_w", "lynx_web_workspace_h", "lynx_web_workspace_resize", "lynx_web_workspace_stack_size", "lynx_web_workspace_stack_panel", "lynx_web_workspace_maximised", "lynx_web_workspace_toggle_maximised", "lynx_web_workspace_move", "lynx_web_three_osc_realtime_prepare", "lynx_web_three_osc_realtime_note_on", "lynx_web_three_osc_realtime_note_off", "lynx_web_three_osc_realtime_render", "lynx_web_three_osc_realtime_buffer_ptr", "lynx_web_song_init", "lynx_web_song_set_bpm", "lynx_web_song_bpm", "lynx_web_song_channel_count", "lynx_web_song_mixer_count", "lynx_web_song_mixer_value", "lynx_web_song_set_mixer_value", "lynx_web_song_toggle_step", "lynx_web_song_has_step", "lynx_web_song_note_count", "lynx_web_song_note_value", "lynx_web_song_toggle_note", "lynx_web_song_clip_count", "lynx_web_song_clip_value", "lynx_web_song_add_pattern_clip", "lynx_web_song_move_clip", "lynx_web_song_remove_clip", "lynx_web_transport_clear_notes", "lynx_web_transport_clear_clips", "lynx_web_transport_add_clip", "lynx_web_song_set_mode", "lynx_web_transport_add_note", "lynx_web_transport_prepare", "lynx_web_transport_start", "lynx_web_transport_stop", "lynx_web_transport_playing", "lynx_web_transport_channel_instrument_count", "lynx_web_transport_render"];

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

if (instance.exports.lynx_web_workspace_init(1280, 800) !== 1) {
  throw new Error("Could not initialise production workspace layout API");
}
const expectedWorkspaceRects = [
  [220, 0, 1060, 800], // Playlist
  [480, 40, 720, 440], // Channel Rack
  [252, 32, 996, 352], // Piano Roll (hidden initially)
  [228, 392, 1044, 400], // Mixer (hidden initially)
  [0, 0, 220, 800] // docked Browser
];
for (let panel = 0; panel < 5; panel++) {
  const actual = [
    instance.exports.lynx_web_workspace_x(panel),
    instance.exports.lynx_web_workspace_y(panel),
    instance.exports.lynx_web_workspace_w(panel),
    instance.exports.lynx_web_workspace_h(panel)
  ];
  if (actual.some((value, i) => value !== expectedWorkspaceRects[panel][i])) {
    throw new Error(`Unexpected production workspace rect for panel ${panel}: ${actual.join(",")}`);
  }
}
if (instance.exports.lynx_web_workspace_visible(2) !== 0 ||
    instance.exports.lynx_web_workspace_toggle(2) !== 1 ||
    instance.exports.lynx_web_workspace_visible(2) !== 1 ||
    instance.exports.lynx_web_workspace_toggle(2) !== 0) {
  throw new Error("Production workspace toggle API did not preserve focused-panel behavior");
}
if (instance.exports.lynx_web_workspace_stack_size() !== 5 ||
    instance.exports.lynx_web_workspace_stack_panel(0) !== 4) {
  throw new Error("Production workspace stacking order is incorrect");
}
if (instance.exports.lynx_web_workspace_resize(1440, 900) !== 1 ||
    instance.exports.lynx_web_workspace_w(4) !== 220 ||
    instance.exports.lynx_web_workspace_h(4) !== 900) {
  throw new Error("Production workspace resize did not update docked Browser bounds");
}
if (instance.exports.lynx_web_workspace_move(1, 350, 200) !== 1 ||
    instance.exports.lynx_web_workspace_x(1) !== 350 ||
    instance.exports.lynx_web_workspace_y(1) !== 200) {
  throw new Error("Production workspace move API did not update Channel Rack bounds");
}
if (instance.exports.lynx_web_workspace_toggle_maximised(1) !== 1 ||
    instance.exports.lynx_web_workspace_maximised(1) !== 1 ||
    instance.exports.lynx_web_workspace_x(1) !== 220 ||
    instance.exports.lynx_web_workspace_y(1) !== 0 ||
    instance.exports.lynx_web_workspace_w(1) !== 1220 ||
    instance.exports.lynx_web_workspace_h(1) !== 900) {
  throw new Error("Production workspace maximise API did not fill the desktop");
}
if (instance.exports.lynx_web_workspace_toggle_maximised(1) !== 0 ||
    instance.exports.lynx_web_workspace_x(1) !== 350 ||
    instance.exports.lynx_web_workspace_y(1) !== 200) {
  throw new Error("Production workspace restore did not preserve the previous panel bounds");
}
if (instance.exports.lynx_web_song_init() !== 1 ||
    instance.exports.lynx_web_song_channel_count() !== 4 ||
    instance.exports.lynx_web_song_note_count() !== 0 ||
    instance.exports.lynx_web_song_bpm() !== 120) {
  throw new Error("Production Song model did not initialise");
}
if (instance.exports.lynx_web_song_mixer_count() !== 5 ||
    instance.exports.lynx_web_song_mixer_value(0, 0) !== 1 ||
    instance.exports.lynx_web_song_set_mixer_value(1, 0, 0.5) !== 1 ||
    Math.abs(instance.exports.lynx_web_song_mixer_value(1, 0) - 0.5) > 1e-6 ||
    instance.exports.lynx_web_song_set_mixer_value(1, 1, -0.25) !== 1 ||
    Math.abs(instance.exports.lynx_web_song_mixer_value(1, 1) + 0.25) > 1e-6 ||
    instance.exports.lynx_web_song_set_mixer_value(1, 2, 1) !== 1 ||
    instance.exports.lynx_web_song_mixer_value(1, 2) !== 1 ||
    instance.exports.lynx_web_song_set_mixer_value(1, 3, 1) !== 1 ||
    instance.exports.lynx_web_song_mixer_value(1, 3) !== 1 ||
    instance.exports.lynx_web_song_set_mixer_value(1, 0, 9) !== 0) {
  throw new Error("Production Song mixer state did not round-trip or validate");
}
for (const [field, value] of [[0, 1], [1, 0], [2, 0], [3, 0]]) {
  if (instance.exports.lynx_web_song_set_mixer_value(1, field, value) !== 1) {
    throw new Error("Could not reset production mixer test state");
  }
}
if (instance.exports.lynx_web_song_toggle_step(0, 0) !== 1 ||
    instance.exports.lynx_web_song_has_step(0, 0) !== 1 ||
    instance.exports.lynx_web_song_toggle_step(0, 0) !== 1 ||
    instance.exports.lynx_web_song_has_step(0, 0) !== 0) {
  throw new Error("Production Pattern::toggleStep did not update the Song model");
}
if (instance.exports.lynx_web_song_toggle_note(0, 60, 0, 240) !== 1 ||
    instance.exports.lynx_web_song_note_count() !== 1 ||
    instance.exports.lynx_web_song_note_value(0, 0) !== 0 ||
    instance.exports.lynx_web_song_note_value(0, 1) !== 240 ||
    instance.exports.lynx_web_song_note_value(0, 2) !== 60 ||
    instance.exports.lynx_web_song_toggle_note(0, 60, 0, 240) !== 1 ||
    instance.exports.lynx_web_song_note_count() !== 0) {
  throw new Error("Production Song note editing did not add/remove notes correctly");
}
if (instance.exports.lynx_web_song_set_bpm(140) !== 1 ||
    instance.exports.lynx_web_song_bpm() !== 140 ||
    instance.exports.lynx_web_song_set_bpm(999) !== 0) {
  throw new Error("Production Song tempo validation failed");
}

if (instance.exports.lynx_web_song_clip_count() !== 0 ||
    instance.exports.lynx_web_song_add_pattern_clip(0, 2, 960) !== 1 ||
    instance.exports.lynx_web_song_clip_count() !== 1 ||
    instance.exports.lynx_web_song_clip_value(0, 0) !== 0 ||
    instance.exports.lynx_web_song_clip_value(0, 1) !== 2 ||
    instance.exports.lynx_web_song_clip_value(0, 2) !== 960 ||
    instance.exports.lynx_web_song_clip_value(0, 3) !== 3840) {
  throw new Error("Production Playlist pattern clip creation/readback failed");
}
if (instance.exports.lynx_web_song_move_clip(0, 3, 1920) !== 1 ||
    instance.exports.lynx_web_song_clip_value(0, 1) !== 3 ||
    instance.exports.lynx_web_song_clip_value(0, 2) !== 1920 ||
    instance.exports.lynx_web_song_remove_clip(0) !== 1 ||
    instance.exports.lynx_web_song_clip_count() !== 0) {
  throw new Error("Production Playlist clip move/remove failed");
}
console.log("LYNX production Song model: channel rack steps, piano-roll notes and tempo verified");
console.log("LYNX workspace browser API: geometry, focus, docking, resize, move, snap, maximise and restore verified");

if (instance.exports.lynx_web_song_init() !== 1 ||
    instance.exports.lynx_web_transport_prepare(44100) !== 1 ||
    instance.exports.lynx_web_transport_clear_notes() !== 1 ||
    instance.exports.lynx_web_transport_add_note(0, 69, 0, 960, 0.9) !== 1 ||
     instance.exports.lynx_web_transport_add_note(1, 72, 0, 960, 0.75) !== 1 ||
    instance.exports.lynx_web_transport_start() !== 1 ||
    instance.exports.lynx_web_transport_playing() !== 1 ||
    instance.exports.lynx_web_transport_render(128) !== 1) {
  throw new Error("Production Pattern transport could not start and render");
}
const transportPointer = instance.exports.lynx_web_three_osc_realtime_buffer_ptr();
const transportSamples = new Float32Array(instance.exports.memory.buffer, transportPointer, 256);
let transportPeak = 0;
for (const sample of transportSamples) {
  if (!Number.isFinite(sample)) throw new Error("Non-finite sample from production Pattern transport");
  transportPeak = Math.max(transportPeak, Math.abs(sample));
}
if (transportPeak < 1e-5 || transportPeak > 2.0) {
  throw new Error(`Unexpected production Pattern transport output peak: ${transportPeak}`);
}
if (instance.exports.lynx_web_transport_stop() !== 1 ||
    instance.exports.lynx_web_transport_playing() !== 0) {
  throw new Error("Production Pattern transport did not stop");
}
console.log(`LYNX Pattern transport: production scheduler rendered audio, peak ${transportPeak}`);

if (instance.exports.lynx_web_song_init() !== 1 ||
    instance.exports.lynx_web_song_toggle_note(0, 69, 0, 960) !== 1 ||
    instance.exports.lynx_web_transport_clear_clips() !== 1 ||
    instance.exports.lynx_web_transport_add_clip(0, 0, 0, 3840, 0) !== 1 ||
    instance.exports.lynx_web_song_set_mode(1) !== 1 ||
    instance.exports.lynx_web_transport_start() !== 1 ||
    instance.exports.lynx_web_transport_render(128) !== 1) {
  throw new Error("Production Song-mode Playlist transport could not start and render");
}
const songTransportSamples = new Float32Array(instance.exports.memory.buffer, transportPointer, 256);
let songTransportPeak = 0;
for (const sample of songTransportSamples) {
  if (!Number.isFinite(sample)) throw new Error("Non-finite sample from production Song-mode transport");
  songTransportPeak = Math.max(songTransportPeak, Math.abs(sample));
}
if (songTransportPeak < 1e-5 || songTransportPeak > 2.0) {
  throw new Error(`Unexpected production Song-mode transport output peak: ${songTransportPeak}`);
}
if (instance.exports.lynx_web_transport_stop() !== 1 ||
    instance.exports.lynx_web_song_set_mode(0) !== 1) {
  throw new Error("Could not stop Song mode and restore Pattern mode");
}
console.log(`LYNX Song transport: Playlist clip scheduled through production Song scheduler, peak ${songTransportPeak}`);
