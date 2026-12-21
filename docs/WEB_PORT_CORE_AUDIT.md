# Web port: source-level core audit

This audit is based on the source on `web-port/initial-scaffold`. It is deliberately conservative: a JUCE-free header is not automatically a WebAssembly-ready subsystem.

## Candidate boundaries

| Component | Source evidence | Web-port assessment |
|---|---|---|
| Song model | `src/core/Song.h` describes the model as independent of JUCE and uses standard C++ containers/types. | Candidate for reuse, but its full transitive dependency graph is not yet proven portable. |
| Scheduler | `src/core/Scheduler.h` converts notes to sample-offset events and includes `Song.h`. | Candidate for a later standalone test once the actual scheduling/render boundary is mapped. |
| MIDI generator model | `src/core/MidiGenerateOptions.h` contains plain settings data; `src/core/MidiGenerate.cpp` implements generator logic and the Shape preset constructor. | First real implementation unit now compiled and linked into a standalone WebAssembly probe. |
| Instruments | `src/core/Instruments.h` exposes a JUCE-free instrument interface and built-in instrument declarations. | Candidate, but implementations and sample/file dependencies must be mapped before including them. |
| RackRenderer | `src/core/RackRenderer.h` joins Song, instruments and scheduler, and includes worker, snapshot, live-input and hardware-output facilities. | Not a minimal first target. Its dependencies need to be split or adapted carefully. |
| Desktop AudioEngine | `src/engine/AudioEngine.h` directly includes JUCE audio utilities and native device, MIDI, plugin and platform facilities. | Must not be included in the browser build. A browser-specific backend is required. |

## Important implications

- The project has useful JUCE-free domain code, but each subsystem still needs a real compiler/linker test before being considered browser-compatible.
- The full renderer is not automatically portable just because it is under `core/`. It references live I/O, hardware output, worker infrastructure and other subsystems.
- The desktop `AudioEngine` is coupled to JUCE's audio device layer and native integrations. A browser host must provide a distinct audio-device implementation based on Web Audio / AudioWorklet.
- Preserve the existing Song semantics and scheduler timing. Do not invent a parallel simplified song format as a substitute.
- The first successful WebAssembly probe links the real MIDI generator implementation and exports a function that reads the default Shape preset level. This proves that this narrow code path can be compiled and linked; it does not prove that the Song renderer or audio engine is portable.

## Next implementation gate

1. Extend the compile/link probe to the real Song and Scheduler behavior, resolving only errors demonstrated by Emscripten.
2. Map the audio-render boundary and determine which processing units can run without native device services.
3. Add an AudioWorklet bridge only once a real render function can be called safely from the browser.
4. Keep native desktop builds unchanged throughout.

No complete browser runtime or feature parity is claimed by this audit.

## Application entry-point and UI boundary

The desktop entry point is `src/Main.cpp`. It includes JUCE GUI headers and wires together the desktop engine, platform services, and a large set of UI components. The architecture document identifies `src/ui/` as the Channel Rack, Piano Roll, Playlist, Mixer, and related windows; these are native JUCE components, not browser-ready HTML.

This confirms that a faithful browser port needs two coordinated tracks:

- Keep the existing C++ song/model and audio-processing code wherever it can be built for WebAssembly, replacing only platform-specific audio/device and plugin-host services with browser equivalents.
- Recreate the existing UI workflows in browser technologies, using the original source and behavior as the specification. A screenshot-like static page would not be feature parity.

The current CI probe compiles the real core headers, links `MidiGenerate.cpp` into a standalone WebAssembly module, validates that the expected function export exists, and uploads the module as a workflow artifact. It does not yet build the full renderer, audio engine, or user interface.
