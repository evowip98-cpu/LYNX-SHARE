# Browser audio boundary

## What CI now proves

The WebAssembly build compiles and links selected production LYNX C++ sources, including the Pattern and Song schedulers, Song model, Groove, PatternBlocks, VideoTrack, FL curve helpers and 3x Osc instrument.

GitHub Actions run [50862771800](https://github.com/evowip98-cpu/LYNX-SHARE/actions/runs/50862771800) passed:
- Emscripten C++ syntax and WebAssembly linking.
- Browser app and AudioWorklet JavaScript syntax checks.
- Node instantiation and runtime assertions.
- Production Pattern scheduler audio output.
- Production Song scheduler audio output from a Playlist pattern clip.
- Four independently instantiated production 3x Osc channel instruments.
- Persistent 3x Osc Instrument rendering and metronome sample checks.

The test output was finite and non-silent for both Pattern and Song scheduling. This is a real production-code proof. Pattern and Song events are routed by channel to four separate production 3x Osc instances, but the web audio path is still a limited starter bank rather than the full desktop renderer.

## Current audio architecture

JavaScript owns browser permissions, UI events and AudioWorklet lifecycle. The AudioWorklet instantiates the standalone WebAssembly module, sends bounded state snapshots, and copies stereo output into the browser audio buffer. The C++ side owns the production Song model, scheduler and four persistent 3x Osc instruments, one for each starter channel. The four channels currently use the same instrument type and default sound; there is no channel-type factory or full channel-level processing yet.

The desktop `src/engine/AudioEngine.h` depends on JUCE audio-device and MIDI APIs and is not a browser audio backend. It must not be compiled unchanged into the web target.

## Remaining audio work

1. Replace the fixed four-channel 3x Osc starter bank with a channel-type-aware production instrument factory and real per-channel configuration.
2. Audit and add supported built-in effects and mixer routing.
3. Add audio clip and automation scheduling/playback.
4. Keep the AudioWorklet callback bounded and real-time safe; no blocking, file/network access or unbounded allocation.
5. Compare deterministic browser output with native renderer fixtures before claiming parity.

VST/AU/CLAP hosting, native device selection and direct hardware MIDI cannot be assumed to work in a normal browser. They require explicit supported alternatives or documented incompatibility.


## Starter mixer controls

The browser Song probe now creates a Master track and four insert tracks in the production `Song::mixer` collection. The C ABI exposes track level, pan, mute and solo state with input validation. The browser mixer edits that model, sends snapshots to the AudioWorklet's independent Song instance, and the WebAssembly render path applies those controls while summing the four channel instruments. This is a deliberately small fader/pan/mute/solo path; it is not the native mixer graph and does not implement effects, sends, sidechains, PDC, automation or native metering.
