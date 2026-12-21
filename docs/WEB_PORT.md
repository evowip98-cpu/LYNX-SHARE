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
- [ ] Compile and exercise the real Song and Scheduler behavior in WebAssembly (production Scheduler probe added; CI result pending).
- [ ] Identify and isolate desktop-only APIs in the core build.
- [ ] Add a WebAssembly build target for reusable audio-processing core code.
- [ ] Add an AudioWorklet backend and verify scheduling/timing.
- [ ] Port UI modes and feature panels incrementally.
- [ ] Add project/sample import and export tests.
- [ ] Run browser builds and automated tests before calling the port usable.

## Current status

A narrow WebAssembly module built from the real `src/core/MidiGenerate.cpp` implementation has compiled and linked successfully in GitHub Actions. The CI validation script now checks the expected export, instantiates the module, calls the exported function and checks the default Shape preset endpoint. This is a focused proof for that MIDI generator path only; it is not the Song renderer, audio engine or full application.

The source-level boundary assessment is in `docs/WEB_PORT_CORE_AUDIT.md`; the visible feature inventory is in `docs/WEB_PORT_UI_INVENTORY.md`; the browser audio boundary is in `docs/WEB_PORT_AUDIO_BOUNDARY.md`, and the production renderer dependency audit is in `docs/WEB_PORT_RENDERER_AUDIT.md`. A production Scheduler smoke test has now been added: it creates a real Pattern note, calls `schedulePatternLoop`, and checks the resulting note-on and note-off sample offsets. Its latest CI run is still pending, so it is not counted as passed. The browser audio renderer and AudioWorklet do not exist yet. The renderer audit confirms that `RackRenderer.cpp` pulls in a large production dependency graph, so the next implementation slice must be one real built-in instrument with a narrow render entry point, not the entire native renderer at once. Keep the desktop build working throughout.


## Browser audio proof of concept (in progress)

- Added `web/wasm/metronome-preview.html` and `web/wasm/metronome-worklet.js`.
- The page loads the compiled WebAssembly probe, reads samples produced by the original `lynx::metronome::fallbackSound` implementation, resamples them for the browser audio context, and sends them to an AudioWorklet.
- The probe now exports sample access and checks the metronome sample length, peak, and bounds in Node.
- The workflow for the metronome additions is running; do not treat these latest changes as CI-validated until the matching GitHub Actions run completes successfully.
- This remains a narrow audio integration proof of concept. It is not the complete song renderer, instrument rack, mixer, or LYNX SHARE web interface.

Next: validate this probe, then investigate a minimal real instrument rendering entry point and its transitive dependencies before wiring any instrument into the browser worklet.


## First built-in instrument probe (CI validation pending)

- Added a WebAssembly probe that calls the production `lynx::threeosc::renderReference` implementation from `src/core/ThreeOsc.cpp`.
- The probe constructs a minimal version-14 3x Osc state with the production default voice-processor snapshot, triggers one note, and renders 2,048 stereo frames.
- Node-side checks verify the render length, non-silent finite peak, sample access, and bounds handling.
- The Emscripten workflow now links `ThreeOsc.cpp` into the probe. Its compile/link/runtime result is not yet confirmed; see the branch's Actions runs before treating this as working.
- This is an offline reference-renderer test, not yet a real-time instrument hosted by AudioWorklet. The browser worklet currently only previews the metronome test signal.

