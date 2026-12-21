# LYNX SHARE web-port security review

Review scope: static inspection of the public source tree and web-port branch on 2026-12-21. This is not an antivirus scan, a complete source audit, or a certification that the software is malware-free.

## Findings

- The initial source-tree inventory found no native installers or plugin binaries (`.exe`, `.dll`, `.so`, `.dylib`, `.msi`, `.appx`, `.apk`, `.jar` or `.class`). The web-port branch now contains `web/wasm/lynx-core-probe.wasm`, a generated browser test module built by the repository's Emscripten workflow from checked-out source. It is not a native installer or desktop executable.
- The browser port is additive. Its application loads the local WebAssembly module and AudioWorklet from `web/wasm/`; the generated module is committed by CI only after compilation, import checks and runtime assertions pass. The verifier currently allows only the `wasi_snapshot_preview1.fd_close` WebAssembly import. The browser shell does not need the native installers or separate server deployment scripts.
- The committed `.wasm` is a portability/test probe, not the complete LYNX SHARE application. Its successful runtime checks do not certify every source file or feature in the repository.
- `resources/plugin/install.cmd` and `resources/plugin/install.sh` copy plugin bundles into system/common plugin scan directories; the Windows script requires administrator rights. Do not run these unless you deliberately want to install the LYNX plugins.
- `resources/linux/install.sh` installs the desktop app in the current user's home directories. Its uninstall mode removes the named LYNX install paths.
- `server/setup.sh` is a server-administration script: it installs packages and configures services, logs, firewall-related components and systemd units. It is unrelated to the browser port and should not be run on a personal PC to use the web app.
- `scripts/fetch-onnxruntime.sh` downloads ONNX Runtime libraries from Microsoft/NuGet or a LYNX release fallback and checks SHA-256 hashes before installation. Those downloaded runtime binaries are separate from the source repository and should be scanned independently if used.
- The native application contains optional network features: online sessions use a WebSocket relay and invite-code-based end-to-end encryption (as described in `docs/design/ONLINE_SESSIONS.md`); the Remote Control API is documented as disabled by default and uses a local token-authenticated interface; Ableton Link uses the local network. These are expected product features, not by themselves evidence of malware.
- `src/ui/RecentDownloads.cpp` watches the user's Downloads folder and LYNX's downloaded-audio folder for new audio files. This is a convenience feature of the native app.

## Safe-use guidance

1. For the browser port, use the web files and the CI-generated `web/wasm/lynx-core-probe.wasm` from this branch. Do not run the desktop/plugin installers or server scripts.
2. Keep Remote Control disabled unless you intentionally need it. Treat its token and online-session invite codes as credentials.
3. If you later download a native release or plugin bundle, scan that exact downloaded file with Windows Security or another reputable antivirus before opening/installing it.
4. Review the exact release, commit and download source before trusting any binary. A source-only inspection cannot prove what a separately built binary contains.

## What was not done

No native Windows/macOS/Linux executable or plugin binary was submitted to an antivirus service. The browser `.wasm` module was compiled from source and checked for unexpected imports and runtime behavior, but no Windows Defender, VirusTotal or other malware scanner was run. No claim of “virus-free” is made. The checks above are limited to repository inventory, targeted static source inspection and the stated WebAssembly tests.
