# Web port: source-level core audit

This audit is based on the source on `web-port/initial-scaffold`. It is deliberately conservative: a JUCE-free header is not automatically a WebAssembly-ready subsystem.

## Candidate boundaries and current evidence

| Component | Source evidence | Web-port assessment |
|---|---|---|
| Song model | `src/core/Song.h` describes the model as independent of JUCE and uses standard C++ containers/types. | Compiled and exercised in WebAssembly for tempo, Pattern steps, Piano Roll notes and Playlist clips. Full model semantics are not all exposed to the browser. |
| Scheduler | `src/core/Scheduler.h` converts notes to sample-offset events and includes `Song.h`. | Production Pattern and Song scheduling are compiled, linked and runtime-tested in WebAssembly. |
| MIDI generator model | `src/core/MidiGenerateOptions.h` contains plain settings data; `src/core/MidiGenerate.cpp` implements generator logic and the Shape preset constructor. | Compiled and linked into the standalone WebAssembly probe. |
| Instruments | `src/core/Instruments.h` exposes a JUCE-free instrument interface and built-in instrument declarations. | Production `lynx::Instrument` and 3x Osc implementation are compiled and run. Four independent 3x Osc instances are routed by scheduler channel. Other instrument implementations are not yet linked. |
| Workspace | `src/core/Workspace.h` contains a plain C++ panel layout model. | Production layout model is compiled and used for panel geometry, visibility, stacking, docking, resize, move, maximise and restore. |
| Mixer | `src/core/Song.h` stores mixer tracks and routing; `src/core/RackRenderer.cpp` processes the actual graph. | Song mixer state exists, but the browser does not yet execute the production mixer/effects graph. |
| RackRenderer | `src/core/RackRenderer.h` joins Song, instruments and scheduler, and includes worker, snapshot, live-input and hardware-output facilities. | Not a minimal first target. Its dependencies need to be split or adapted carefully. |
| Desktop AudioEngine | `src/engine/AudioEngine.h` directly includes JUCE audio utilities and native device, MIDI, plugin and platform facilities. | Must not be included in the browser build. A browser-specific backend is required. |
| Native project files | `src/engine/ProjectFile.h/.cpp` use JUCE `String`, `var`, `File`, and the native safe-write path. | The browser does not yet read or write native `.lynx` projects. A replacement format must not be presented as compatible. |

## Important implications

- The project has useful JUCE-free domain code, but each subsystem still needs a real compiler/linker test before being considered browser-compatible.
- The full renderer is not automatically portable just because it is under `core/`. It references live I/O, hardware output, worker infrastructure and other subsystems.
- The desktop `AudioEngine` is coupled to JUCE's audio device layer and native integrations. A browser host must provide a distinct audio-device implementation based on Web Audio / AudioWorklet.
- Preserve the existing Song semantics and scheduler timing. Do not invent a parallel simplified song format as a substitute.
- The current WebAssembly probe validates finite, non-silent Pattern and Song audio from the production scheduler and four independent 3x Osc instances. It does not prove complete instrument, mixer, project-file or desktop renderer parity.

## Next implementation gates

1. Add a channel-type-aware instrument factory and channel configuration rather than assigning 3x Osc to every starter channel.
2. Audit the production mixer/effects graph and port the smallest useful slice with native-reference tests.
3. Design a browser-compatible path for native `.lynx` serialization and prove round-trip compatibility with real fixtures.
4. Add browser sample loading, audio clips and automation only after their production dependencies are mapped.
5. Test the application in actual desktop and mobile browsers.
6. Keep native desktop builds unchanged throughout.

No complete browser runtime or feature parity is claimed by this audit.

## Application entry-point and UI boundary

The desktop entry point is `src/Main.cpp`. It includes JUCE GUI headers and wires together the desktop engine, platform services, and a large set of UI components. The architecture document identifies `src/ui/` as the Channel Rack, Piano Roll, Playlist, Mixer, and related windows; these are native JUCE components, not browser-ready HTML.

This confirms that a faithful browser port needs two coordinated tracks:

- Keep the existing C++ song/model and audio-processing code wherever it can be built for WebAssembly, replacing only platform-specific audio/device and plugin-host services with browser equivalents.
- Recreate the existing UI workflows in browser technologies, using the original source and behavior as the specification. A screenshot-like static page would not be feature parity.
