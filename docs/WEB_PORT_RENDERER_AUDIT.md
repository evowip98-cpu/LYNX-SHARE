# Production renderer feasibility audit

## Findings

The production audio renderer is `src/core/RackRenderer.cpp` / `src/core/RackRenderer.h`. It is not a small JUCE-free render function. Its implementation includes a broad set of production modules: instrument engines, samplers and sample precomputation, time stretching, effects, automation, MIDI routing, clip launching, patcher/VFX, mixer operations, worker pools, and platform/native integration.

The renderer header itself includes `<mutex>`, `<thread>`-adjacent infrastructure through its dependencies, dynamic containers, atomics, and many engine modules. The implementation directly includes native/plugin-oriented components such as NativeData, FL engine integrations, hardware inserts, plugin/rack infrastructure, and worker-pool support.

`src/engine/AudioEngine.h` is an even higher-level native host: it derives from JUCE audio-device and MIDI callbacks and owns device management, MIDI I/O, transport, plugin hosting, recording, and native stream prefetching. It is not a browser target.

## Candidate path

Do not try to compile all of RackRenderer into WebAssembly as the next step. That would pull in a large dependency graph and conceal the actual portability boundary.

Instead, keep the production Scheduler probe as the current verified seam, then select one explicit browser-supported built-in instrument implementation and audit its complete dependencies. A minimal browser render slice would need to:
1. create/configure that real instrument using production code;
2. feed it note events from the production scheduler;
3. render a fixed number of stereo float samples into caller-owned buffers;
4. expose only a narrow C ABI to the AudioWorklet host;
5. compare deterministic output with a native reference fixture.

The instrument cannot be replaced with a generated oscillator or mock if the goal is fidelity to LYNX SHARE. Any instrument requiring external sample data must expose a browser file/asset loading strategy before it can be considered supported.

## AudioWorklet integration gate

Only after a real instrument render slice compiles and executes in WebAssembly should the browser host be introduced. The AudioWorklet must call a bounded, allocation-free render entry point, avoid blocking and filesystem access in the audio callback, and handle browser sample-rate changes explicitly.

## Status

This is an audit and implementation plan, not a browser audio implementation. The full RackRenderer and AudioEngine are not yet compiled for WebAssembly.
