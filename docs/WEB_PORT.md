# LYNX SHARE Web Port

This branch contains an experimental browser port of LYNX SHARE. The native desktop application remains unchanged.

## Goal and boundaries

This is a port of the existing C++ project, not a visual-only imitation. The browser build reuses selected JUCE-independent production code. Desktop-only JUCE windows, audio devices, plugin hosting and filesystem APIs are not compiled unchanged for the browser.

## Implemented and CI-verified

- Browser workspace shell with the original LYNX theme palette and panel names.
- Production `lynx::workspace::Layout` model compiled to WebAssembly: panel geometry, visibility, stacking, docking, resize, move, maximise and restore.
- Production `Song` / `Pattern` model: Channel Rack step editing, Piano Roll note editing, tempo and Playlist pattern clips.
- Playlist clip creation, drag movement, snapping and removal.
- Pattern-mode playback through the production `schedulePatternLoop` scheduler.
- Song-mode playback through the production `scheduleSong` scheduler using Playlist pattern clips.
- Persistent browser AudioWorklet host with four independent production C++ `lynx::Instrument` 3x Osc channel instances.
- Browser panel maximise/restore state now follows the production workspace model.

GitHub Actions run [50865185233](https://github.com/evowip98-cpu/LYNX-SHARE/actions/runs/50865185233) passed all stages: Emscripten setup, C++ syntax compilation, WebAssembly link, browser/worklet JavaScript syntax checks, and Node runtime behavior tests. The Node tests confirmed non-silent audio from both Pattern and Song scheduling. The workflow now commits the verified browser probe module into the web-port branch after a successful push build, and also uploads it as an Actions artifact.

## Current limitations

This is not yet a complete LYNX SHARE replacement. Pattern and Song playback currently route the four starter channels to four independent 3x Osc instances. Other built-in instruments and instrument selection, effects, mixer graph and full channel processing, audio clips, automation playback, recording, undo/redo, sample browser, project import/export and native plugin hosting are not connected.

The native `.lynx` project serialization lives in `src/engine/ProjectFile.cpp` and is coupled to JUCE. The browser does not yet read or write native `.lynx` projects; a substitute file format must not be presented as compatible.

The browser shell is additive. Do not remove or alter the native desktop target while expanding the web port.

## Next engineering gates

1. Replace the fixed four-channel 3x Osc starter bank with a channel-type-aware production instrument factory and real per-channel configuration.
2. Audit and port the production mixer/effects graph in small dependency-checked slices.
3. Design a browser-compatible adapter for native project serialization and prove round-trip compatibility with real `.lynx` fixtures.
4. Add sample import, browser file access and supported audio clip playback.
5. Expand the UI and test it in actual desktop and mobile browsers.
6. Perform a separate security review and malware scan of distributable artifacts before release.


## Opening the browser preview

The GitHub Pages deployment workflow publishes the `web/` directory from `web-port/initial-scaffold`. Enable **Settings → Pages → Build and deployment → Source: GitHub Actions** once in the fork. The expected address is `https://evowip98-cpu.github.io/LYNX-SHARE/`. If Pages is unavailable, use the local Python server described in `web/README.md`.


## Latest verified build

The current branch build [50865185233](https://github.com/evowip98-cpu/LYNX-SHARE/actions/runs/50865185233) passed all steps, including C++ syntax compilation, WebAssembly link, JavaScript syntax, runtime model tests, mixer state validation, Pattern/Song non-silent audio tests, artifact upload and automatic commit of the newly built browser module. The latest verified module is committed to `web/wasm/lynx-core-probe.wasm`.
