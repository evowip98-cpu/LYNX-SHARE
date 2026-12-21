# LYNX SHARE web-port security review

Review scope: static inspection of the public source tree and web-port branch on 2026-12-21. This is not an antivirus scan, a complete source audit, or a certification that the software is malware-free.

## Findings

- The tracked repository tree inspected for this review contained no prebuilt `.exe`, `.dll`, `.so`, `.dylib`, `.msi`, `.wasm`, `.appx`, `.apk`, `.jar` or `.class` files. It does contain source code, scripts, fonts, images, model/data assets and third-party libraries.
- The browser port is additive. Its current application files load the local WebAssembly module and AudioWorklet from the same `web/wasm/` directory; the browser shell does not need the native installers or the separate server deployment scripts.
- `resources/plugin/install.cmd` and `resources/plugin/install.sh` copy plugin bundles into system/common plugin scan directories; the Windows script requires administrator rights. Do not run these unless you deliberately want to install the LYNX plugins.
- `resources/linux/install.sh` installs the desktop app in the current user's home directories. Its uninstall mode removes the named LYNX install paths.
- `server/setup.sh` is a server-administration script: it installs packages and configures services, logs, firewall-related components and systemd units. It is unrelated to the browser port and should not be run on a personal PC to use the web app.
- `scripts/fetch-onnxruntime.sh` downloads ONNX Runtime libraries from Microsoft/NuGet or a LYNX release fallback and checks SHA-256 hashes before installation. Those downloaded runtime binaries are separate from the source repository and should be scanned independently if used.
- The native application contains optional network features: online sessions use a WebSocket relay and invite-code-based end-to-end encryption (as described in `docs/design/ONLINE_SESSIONS.md`); the Remote Control API is documented as disabled by default and uses a local token-authenticated interface; Ableton Link uses the local network. These are expected product features, not by themselves evidence of malware.
- `src/ui/RecentDownloads.cpp` watches the user's Downloads folder and LYNX's downloaded-audio folder for new audio files. This is a convenience feature of the native app.

## Safe-use guidance

1. For the browser port, use only the web files and the WebAssembly artifact produced by the repository's own successful Actions workflow. Do not run the desktop/plugin installers or server scripts.
2. Keep Remote Control disabled unless you intentionally need it. Treat its token and online-session invite codes as credentials.
3. If you later download a native release or plugin bundle, scan that exact downloaded file with Windows Security or another reputable antivirus before opening/installing it.
4. Review the exact release, commit and download source before trusting any binary. A source-only inspection cannot prove what a separately built binary contains.

## What was not done

No executable binary was available in the inspected tracked tree for an antivirus upload/scan. No Windows Defender, VirusTotal or other malware scanner was run. No claim of “virus-free” is made. The checks above are limited to repository inventory and targeted static source inspection.
