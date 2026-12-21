# Web port: source-level core audit

This audit is based on the current source on `web-port/initial-scaffold`. It is deliberately conservative: a JUCE-free header is not automatically a WebAssembly-ready subsystem.

## Candidate boundaries

| Component | Source evidence | Web-port assessment |
|---|---|---|
| Song model | `src/core/Song.h` describes the model as independent of JUCE and uses standard C++ containers/types. | Best first candidate for a standalone WebAssembly compile check. Its transitive includes still need auditing. |
| Scheduler | `src/core/Scheduler.h` converts notes to sample-offset events and includes `Song.h`. | Candidate for a standalone compile/test target after the Song model's transitive headers compile. |
| Instruments | `src/core/Instruments.h` exposes a JUCE-free instrument interface and built-in instrument declarations. | Candidate, but implementations and sample/file dependencies must be mapped before including them. |
| RackRenderer | `src/core/RackRenderer.h` joins Song, instruments and scheduler, and includes worker, snapshot, live-input and hardware-output facilities. | Not a minimal first target. Its dependencies need to be split or adapted carefully. |
| Desktop AudioEngine | `src/engine/AudioEngine.h` directly includes JUCE audio utilities and native device, MIDI, plugin and platform facilities. | Must not be included in the browser build. A browser-specific backend is required. |

## Important implications

- The project already has a meaningful JUCE-free domain boundary: `Song`, `Scheduler` and parts of the instrument model.
- The full renderer is not automatically portable just because it is under `core/`. It references live I/O, hardware output, worker infrastructure and other subsystems.
- The desktop `AudioEngine` is coupled to JUCE's audio device layer and native integrations. A browser host must provide a distinct audio-device implementation based on Web Audio / AudioWorklet.
- Preserve the existing Song semantics and scheduler timing. Do not invent a parallel simplified song format as a substitute.
- Before a WebAssembly target is added, compile a small probe against the real Song and Scheduler headers with Emscripten. That probe will expose transitive dependencies rather than hiding them behind a speculative CMake target.

## Next implementation gate

1. Establish the exact compiler standard and compile definitions used by the native core.
2. Build a minimal Emscripten probe for `Song.h` and `Scheduler.h`.
3. Resolve only errors demonstrated by that build; keep native builds unchanged.
4. Add the AudioWorklet bridge only once the real scheduler/render boundary is clear.

No browser runtime or feature parity is claimed by this audit.

## Application entry-point and UI boundary

The desktop entry point is `src/Main.cpp`. It includes JUCE GUI headers and wires together the desktop engine, platform services, and a large set of UI components. The architecture document identifies `src/ui/` as the Channel Rack, Piano Roll, Playlist, Mixer, and related windows; these are native JUCE components, not browser-ready HTML.

This confirms that a faithful browser port needs two coordinated tracks:

- Keep the existing C++ song/model and audio-processing code wherever it can be built for WebAssembly, replacing only platform-specific audio/device and plugin-host services with browser equivalents.
- Recreate the existing UI workflows in browser technologies, using the original source and behavior as the specification. A screenshot-like static page would not be feature parity.

The current CI probe is intentionally narrow. It first checks the real model headers and then attempts to link a small standalone WebAssembly module exporting the default song tempo. It does not yet build the full renderer, audio engine, or user interface.
