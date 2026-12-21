# LYNX SHARE web workspace prototype

Serve the repository's `web/` directory over HTTP (for example with `python3 -m http.server 8000` from the repository root) and open `/web/`.

## What is implemented

- A browser workspace shell using the original LYNX theme palette and panel names.
- The initial desktop arrangement, panel geometry, focus toggles, stacking order and resize behavior are now loaded from the production `lynx::workspace::Layout` C++ model compiled to WebAssembly. A CSS fallback remains if the WASM artifact is absent.
- Show/hide controls, basic window dragging/maximising, F5/F6/F7/F9 and Alt+B shortcuts.
- An interactive 16-step visual grid with example patterns.
- A link to the isolated live 3x Osc WebAssembly/AudioWorklet proof of concept.

## Important limits

This is an early browser UI shell, not a complete port of the JUCE application. The arrangement clips, step patterns, mixer strips, transport, project menus and tempo display are currently presentation/interaction prototypes. They are not yet connected to the production Song model, undo history, project file formats, sample browser, audio scheduler or full mixer. The 3x Osc test is a separate instrument proof of concept and requires the `lynx-core-probe.wasm` artifact from a successful Actions run to be placed beside its preview HTML.

The current GitHub Actions artifact contains `lynx-core-probe.wasm`; place it in `web/wasm/` as `lynx-core-probe.wasm` to activate the production workspace model and the separate live instrument test. The browser workspace still needs a successful Actions run after the latest workspace API changes.

The native desktop app remains unchanged. This web folder is additive.
