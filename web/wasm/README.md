# Browser audio probe

This is a deliberately narrow integration test, not the LYNX SHARE web port.

It plays the production C++ metronome fallback sample from `src/core/MetronomeVoice.h`:

1. Build the `lynx-core-webassembly-probe` artifact with the GitHub Actions workflow.
2. Extract `lynx-core-probe.wasm` next to `metronome-preview.html`.
3. Serve the repository over localhost (for example, with any static HTTP server); browsers do not reliably load WebAssembly from `file://`.
4. Open `metronome-preview.html` and press the play button.

The page reads the sample from the real WebAssembly exports, resamples it to the browser audio context's rate, and sends it to an AudioWorklet. No synthetic browser-side replacement sound is used.

The probe does not yet include the song renderer, instruments, mixer, project I/O, or the native LYNX interface.
