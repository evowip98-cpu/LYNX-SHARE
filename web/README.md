# LYNX SHARE web workspace

This branch contains an experimental browser port. Serve the repository root over HTTP, for example:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/web/`.

## Implemented

- Browser workspace shell using the original LYNX theme palette and panel names.
- Production C++ workspace layout compiled to WebAssembly: panel geometry, visibility, stacking, docking, resize, move, maximise and restore.
- Channel Rack 16-step editing against the production `Song` / `Pattern` model.
- Piano Roll 16×8 note editing against production `lynx::Note` objects.
- Live Piano Roll keyboard playback through a persistent production 3x Osc Instrument in AudioWorklet.
- Pattern and Song playback with four independent production 3x Osc channel instances.
- Production Song mixer controls for Master and four inserts: level, pan, mute and solo, applied to the browser's per-channel audio mix.
- Tempo control connected to the production Song model.
- Playlist pattern clip creation, display, drag movement, snapping and removal.
- Pattern-mode playback through production `schedulePatternLoop`.
- Song-mode playback through production `scheduleSong` using Playlist pattern clips.

## Verification

GitHub Actions run [50865185233](https://github.com/evowip98-cpu/LYNX-SHARE/actions/runs/50865185233) passed Emscripten setup, C++ syntax compilation, WebAssembly linking, browser/worklet syntax checks and Node runtime tests. The tests verified finite, non-silent audio output from both Pattern and Song schedulers.

On a successful push build, GitHub Actions verifies and commits `web/wasm/lynx-core-probe.wasm` into this branch automatically. The same file is also uploaded as the `lynx-core-webassembly-probe` Actions artifact. This makes the production workspace and Song model load when the repository is served locally; the module is still a portability probe, not a complete DAW engine.

## Important limits

This is not a complete port of the JUCE application. Playback currently gives each of the four starter channels its own production 3x Osc instance. Arbitrary instrument selection, other generators, effects, full mixer routing, audio clips, automation playback, recording, undo/redo, sample browser and native project persistence are not connected.

Native `.lynx` project serialization is JUCE-coupled and is not yet ported. Do not treat any browser-only snapshot as a native LYNX project. Native VST/AU/CLAP hosting and direct hardware/device access are not available in a normal browser without alternatives.

The native desktop app remains unchanged. This web folder is additive.


## Publish and open the web preview

The repository includes a GitHub Pages workflow at `.github/workflows/web-pages.yml`. It publishes the contents of this `web/` directory after a push to `web-port/initial-scaffold`.

One-time GitHub setting (repository owner action):
1. Open the repository **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Return to the **Actions** tab and run **Publish LYNX SHARE Web preview** with **Run workflow** if the first automatic deployment did not start.

After the workflow reports success, the website address is:

`https://evowip98-cpu.github.io/LYNX-SHARE/`

If GitHub Pages is unavailable or disabled for the fork, run locally from the repository root:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/web/` in a browser. Keep the terminal window open while using the site.


## Windows quick start

From the repository folder, double-click `open-lynx-share.bat` in the repository root. It starts a local HTTP server and opens `http://localhost:8000/` in your browser. Keep the small server window open while using the app. Python 3 must be installed. If port 8000 is already in use, stop the other server first.


The latest mixer-enabled module was built and verified by [GitHub Actions run 50865185233](https://github.com/evowip98-cpu/LYNX-SHARE/actions/runs/50865185233). The Pages deployment workflow is ready, but GitHub did not permit the workflow token to create the Pages site automatically. The repository owner must enable it once under **Settings → Pages → Build and deployment → Source: GitHub Actions**. The Windows local launcher works without Pages.
