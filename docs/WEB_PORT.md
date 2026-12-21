# LYNX SHARE Web Port

This branch is the start of a browser port of LYNX SHARE. The desktop application remains unchanged on `main`.

## Goal

Bring the existing LYNX SHARE workflow to the browser while preserving the original project model and feature set wherever browser APIs permit. This is a porting effort, not a visual mock-up and not a claim that the desktop application already runs in a browser.

## Existing architecture to preserve

The desktop project documents these layers:

- `core/`: song model, scheduler, built-in instruments/effects, renderer and FLP import.
- `engine/`: audio device/transport, plugin host, project files, sample library and export.
- `ui/`: Channel Rack, Piano Roll, Playlist, Mixer, plugin/EQ/automation windows and browser.

## Proposed browser architecture

1. **Core compatibility:** keep the existing JUCE-independent song model and scheduler as the source of truth. Audit platform dependencies before attempting a WebAssembly build.
2. **Audio backend:** implement a browser backend using Web Audio / AudioWorklet. The audio callback must remain real-time safe; UI-to-audio updates should use immutable snapshots or lock-free messaging.
3. **User interface:** port the existing UI workflows and state model to a browser UI. Preserve Pattern, Clip-launch and Simple modes, plus the Channel Rack, Piano Roll, Playlist, Mixer and automation workflows.
4. **Files:** use browser file pickers and downloads for project/sample access. Browser storage may be offered as an additional convenience, never as the only project format.
5. **Compatibility boundaries:** native VST3/CLAP binaries and arbitrary desktop file-system access cannot run directly in a normal browser. These require explicit alternatives (for example supported WebAudio/WebAssembly instruments and browser file permissions); do not silently claim full compatibility.

## Milestones

- [x] Create an isolated working branch.
- [x] Record the porting architecture and browser compatibility boundaries.
- [x] Audit the root CMake targets for WebAssembly support (no Emscripten target exists; the desktop GUI is JUCE-based).
- [x] Map the primary UI workflows to their native source files and define browser parity criteria.
- [x] Compile and link a narrow real-core WebAssembly probe for the MIDI generator model.
- [x] Add a CI check that validates the generated module and executes its exported function.
- [x] Compile and exercise the production Pattern scheduler in WebAssembly; CI verifies exact note-on and note-off sample offsets.
- [ ] Identify and isolate desktop-only APIs in the core build.
- [ ] Add a WebAssembly build target for reusable audio-processing core code.
- [ ] Build the complete real-time song audio backend around AudioWorklet (isolated metronome and 3x Osc previews exist; full transport/mixer graph is not implemented).
- [ ] Port UI modes and feature panels incrementally.
- [ ] Add project/sample import and export tests.
- [ ] Run browser builds and automated tests before calling the port usable.

## Current status

The WebAssembly probe has compiled and run successfully in GitHub Actions (run 50843503660). It links production `MidiGenerate.cpp`, `Scheduler.cpp`, `Song.cpp`, `MetronomeVoice.h` and `ThreeOsc.cpp` code. Node instantiates the module and checks the Shape preset endpoint, real Pattern note-on/off sample offsets, metronome sample data, and a 2,048-frame stereo render from the production `lynx::threeosc::renderReference` path. This confirms these narrow code paths execute in WebAssembly; it does not prove the full Song renderer, real-time instrument engine, mixer or complete application.

The source-level boundary assessment is in `docs/WEB_PORT_CORE_AUDIT.md`; the visible feature inventory is in `docs/WEB_PORT_UI_INVENTORY.md`; the browser audio boundary is in `docs/WEB_PORT_AUDIO_BOUNDARY.md`, and the production renderer dependency audit is in `docs/WEB_PORT_RENDERER_AUDIT.md`. A production Scheduler smoke test creates a real Pattern note, calls `schedulePatternLoop`, and checks the resulting note-on and note-off sample offsets; this passes in CI. Two isolated browser previews now route the original metronome sample and a block-rendered 3x Osc note through separate AudioWorklets. The 3x Osc probe exercises `makeThreeOscInstrument`, `prepare`, `noteOn`, repeated `render` blocks and `noteOff`; the browser still plays the resulting short buffer rather than running the synth continuously inside AudioWorklet. The renderer audit confirms that `RackRenderer.cpp` pulls in a large production dependency graph, so the next implementation slice must be one real built-in instrument with a narrow render entry point, not the entire native renderer at once. Keep the desktop build working throughout.


## Browser audio proof of concept (in progress)

- Added `web/wasm/metronome-preview.html` and `web/wasm/metronome-worklet.js`.
- The page loads the compiled WebAssembly probe, reads samples produced by the original `lynx::metronome::fallbackSound` implementation, resamples them for the browser audio context, and sends them to an AudioWorklet.
- The probe now exports sample access and checks the metronome sample length, peak, and bounds in Node.
- The Emscripten/Node checks for the core probe and 3x Osc renderer passed in GitHub Actions run 50843503660. The new browser preview pages and AudioWorklet syntax checks were added afterward; their updated workflow run must pass before those additions are considered CI-validated.
- This remains a narrow audio integration proof of concept. It is not the complete song renderer, instrument rack, mixer, or LYNX SHARE web interface.

Next: validate this probe, then investigate a minimal real instrument rendering entry point and its transitive dependencies before wiring any instrument into the browser worklet.


## First built-in instrument probe (CI validation pending)

- Added a WebAssembly probe that calls the production `lynx::threeosc::renderReference` implementation from `src/core/ThreeOsc.cpp`.
- The probe constructs a minimal version-14 3x Osc state with the production default voice-processor snapshot, triggers one note, and renders 2,048 stereo frames.
- Node-side checks verify the render length, non-silent finite peak, sample access, and bounds handling.
- The Emscripten workflow links `ThreeOsc.cpp`; compile, link and Node runtime checks passed in GitHub Actions run 50843503660.
- This is an offline reference-renderer test. A separate stereo AudioWorklet preview now plays samples from the production Instrument interface; the voice is rendered in a test harness before playback, not yet continuously inside AudioWorklet.



## 3x Osc browser preview

- Added `three-osc-preview.html` and `three-osc-worklet.js` to play stereo samples rendered by the production C++ reference renderer.
- The worklet preserves interleaved left/right samples. The page resamples the 44.1 kHz probe output to the browser AudioContext sample rate.
- The CI workflow now syntax-checks both metronome and 3x Osc worklet scripts; this newer workflow revision is awaiting its run result.
- This is a short offline render followed by browser playback, not a real-time instrument integrated into the song transport.


## Production Instrument API probe

- The probe now instantiates the original 3x Osc with `makeThreeOscInstrument`, prepares it at 44.1 kHz, triggers a note, renders 128-frame blocks, sends note-off, and captures stereo output.
- The 3x Osc preview page now plays this production `Instrument`-interface output rather than the separate offline reference-renderer export.
- The expanded Emscripten link, browser AudioWorklet syntax checks, WASM instantiation and production Instrument API assertions passed in GitHub Actions run 50845319692. The new workspace model probe is a later change and is still awaiting its own CI result.
- Remaining gap: move the actual voice rendering into a persistent AudioWorklet/WASM instance with a sample-accurate command queue; this test currently renders its short sequence before playback.


## Browser filesystem boundary

- The first real-time Instrument probe exposed WASI file-descriptor imports from the native 3x Osc WAV-path reader. That is not a suitable browser dependency.
- `ThreeOsc.cpp` now excludes native path/file-stream access when compiled with Emscripten; desktop builds keep the existing WAV path reader unchanged.
- Browser custom-wave loading remains intentionally unsupported until a web adapter can pass decoded sample data into the instrument without native paths.
- GitHub Actions run 50845319692 passed: the module linked without WASI host imports and the production Instrument API test executed successfully. Browser custom-wave loading remains unsupported until decoded sample data can be supplied through a web adapter.


## Persistent live 3x Osc AudioWorklet

- Added a persistent C++ runtime API for prepare, note-on, note-off and bounded audio-block rendering.
- Added `three-osc-live-worklet.js`, which instantiates the standalone WebAssembly module inside AudioWorklet, prepares the instrument before processing, and copies interleaved stereo samples into the browser's output channels.
- Added `three-osc-live-preview.html` with Start audio and Stop note controls.
- The runtime uses a fixed 512-frame stereo buffer in WASM memory. It still needs successful CI validation and a browser playback check; no claim of end-to-end playback testing is made here.
- The browser AudioWorklet is currently a single-instrument proof of concept. It does not yet consume the production song scheduler, support polyphonic note queues or render the full rack/mixer/effects graph.


## Browser workspace shell

- Added `web/index.html`, `web/styles.css` and `web/app.js` as the first browser UI shell.
- It uses the actual theme palette values from `src/ui/Theme.h` and the real panel names and default arrangement from `src/core/Workspace.h`: Browser, Playlist, Channel Rack, Piano Roll and Mixer.
- The shell includes show/hide, basic drag/maximise behavior, panel shortcuts, a 16-step visual grid and a link to the live 3x Osc AudioWorklet proof of concept.
- This is not yet a functional DAW port: transport, clips, steps, mixer, project menus and tempo are not connected to the production song/audio engine. The scope and local serving instructions are in `web/README.md`.
- GitHub Actions now syntax-checks the browser app JavaScript as well as the AudioWorklets and watches changes to the top-level web UI files.

- The browser shell now loads the production workspace model through exported WebAssembly functions: initial layout, panel visibility, focus-aware toggles, hide, stacking order and resize. If the artifact is not present it retains a CSS fallback. New assertions check the exact default rectangles, enum ordering, toggle semantics, Browser-first stacking and dock-width preservation on resize.
