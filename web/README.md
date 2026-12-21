# LYNX SHARE web workspace prototype

Serve the repository's `web/` directory over HTTP (for example with `python3 -m http.server 8000` from the repository root) and open `/web/`.

## What is implemented

- A browser workspace shell using the original LYNX theme palette and panel names.
- The initial desktop arrangement, panel geometry, focus toggles, stacking order and resize behavior are now loaded from the production `lynx::workspace::Layout` C++ model compiled to WebAssembly. A CSS fallback remains if the WASM artifact is absent.
- Show/hide controls, production C++ window dragging/snapping/maximising, F5/F6/F7/F9 and Alt+B shortcuts.
- The Channel Rack's 16-step buttons call the real C++ `Pattern::toggleStep` on a production `Song` model compiled to WebAssembly.
- The Piano Roll's 16×8 note grid adds/removes real `lynx::Note` objects in that same production Song model; its C4–C5 keys play the production 3x Osc instrument in a Web Audio AudioWorklet.
- The tempo field updates the production Song model (20–300 BPM).
- The Playlist can create, display, drag between tracks/bars and remove pattern clips in the production `Song::playlist` model; movement snaps to whole bars and positions/lengths are expressed in musical ticks.
- An interactive 16-step visual grid with example patterns.
- A link to the isolated live 3x Osc WebAssembly/AudioWorklet proof of concept.

## Important limits

This is an early browser UI shell, not a complete port of the JUCE application. The Playlist's basic pattern-clip creation, display and removal now use the production Song model, but drag editing, arrangement switching, undo history, project file formats, sample browser, audio scheduler and full mixer are not yet connected. Step patterns and Piano Roll note editing modify the in-memory Song model; persistence is not implemented yet. The production Song editor, Piano Roll keyboard and isolated 3x Osc test all require `web/wasm/lynx-core-probe.wasm` from a successful Actions run. The Piano Roll sends live note events to the persistent C++ instrument runtime.

The current GitHub Actions artifact contains `lynx-core-probe.wasm`; place it in `web/wasm/` as `lynx-core-probe.wasm` to activate the production workspace model and the separate live instrument test. The browser workspace still needs a successful Actions run after the latest workspace API changes.

The native desktop app remains unchanged. This web folder is additive.
