# Production renderer feasibility audit

## Findings

The production audio renderer is `src/core/RackRenderer.cpp` / `src/core/RackRenderer.h`. It is not a small JUCE-free render function. Its implementation includes a broad set of production modules: instrument engines, samplers and sample precomputation, time stretching, effects, automation, MIDI routing, clip launching, patcher/VFX, mixer operations, worker pools, and platform/native integration.

The renderer header itself includes mutexes, atomics, dynamic containers, snapshot and worker infrastructure, and many engine modules. The implementation directly includes native/plugin-oriented components such as NativeData, FL engine integrations, hardware inserts, plugin/rack infrastructure, and worker-pool support.

`src/engine/AudioEngine.h` is an even higher-level native host: it derives from JUCE audio-device and MIDI callbacks and owns device management, MIDI I/O, transport, plugin hosting, recording, and native stream prefetching. It is not a browser target.

## WebAssembly slice now proven

The browser branch now compiles and links the production Song model, Pattern and Song schedulers, and production 3x Osc implementation. The AudioWorklet calls a bounded C ABI render function. Pattern and Song events are routed by their production channel index to four persistent, independent 3x Osc instances.

GitHub Actions run [50862771800](https://github.com/evowip98-cpu/LYNX-SHARE/actions/runs/50862771800) passed:
- Emscripten C++ syntax compilation and WebAssembly linking.
- Browser app and AudioWorklet JavaScript syntax checks.
- Node WebAssembly instantiation and runtime assertions.
- Production Pattern scheduler audio output.
- Production Song scheduler audio output from a Playlist pattern clip.
- Four independently prepared 3x Osc channel instances.
- Persistent instrument rendering and metronome sample checks.

This is a real production-code proof, but it is not the full RackRenderer. The four starter channels currently use the same 3x Osc type and default sound. Channel-specific instrument construction/configuration, full channel processing, mixer routing/effects, sample loading and native project persistence are still absent. The tests verify finite, non-silent audio; deterministic equivalence against native render fixtures has not yet been established.

## Why the full renderer is not the next one-step port

Do not try to compile all of RackRenderer into WebAssembly as a single change. That would pull in a large dependency graph and conceal the actual portability boundary. The renderer is the real target for eventual fidelity, but it must be decomposed into explicit browser-supported services.

## Remaining audio gates

1. Replace the fixed four-channel 3x Osc starter bank with a channel-type-aware production instrument factory and real per-channel configuration.
2. Audit and port the production mixer/effects graph in small dependency-checked slices. The native renderer's graph also handles sends, sidechains, PDC, automation, plugin slots, channel polyphony, and live level updates; a basic fader mock is not equivalent.
3. Add sample loading and supported audio clip playback with browser file/asset access.
4. Add automation playback and compare deterministic output with native reference fixtures.
5. Keep the AudioWorklet callback bounded and real-time safe: no blocking, file/network access or unbounded allocation.

VST/AU/CLAP hosting, native device selection and direct hardware MIDI cannot be assumed to work in a normal browser. They require explicit supported alternatives or documented incompatibility.
