# Browser UI parity inventory

This inventory defines the visible workflows that a browser port must preserve. It is not a proposal to simplify or redesign LYNX SHARE. The native JUCE implementation remains the behavioural and visual reference.

## Primary workspace

| Area | Native source reference | Browser parity requirement |
|---|---|---|
| Main workspace and window layout | `src/ui/MainComponent.*`, `src/ui/Workspace.*` | Same workspace composition, docking/window behaviour, sizing and layout persistence |
| Toolbar and transport | `src/ui/Toolbar.*`, `src/engine/AudioEngine.*` | Same transport controls, tempo, meter, playback state and shortcuts |
| Browser | `src/ui/BrowserComponent.*` | Same navigation, categories, search, preview and drag/drop semantics, using browser-safe file access |
| Channel Rack | `src/ui/ChannelRackComponent.*` | Same channel rows, step editing, mute/solo, pattern selection and channel settings |
| Piano Roll | `src/ui/PianoRollComponent.*` | Same note editing, snapping, selection, tools, velocity and controller lanes |
| Playlist | `src/ui/PlaylistComponent.*` | Same tracks, clips, arrangements, markers, editing gestures and timeline navigation |
| Mixer | `src/ui/MixerComponent.*`, `src/ui/MixerRowsView.*` | Same inserts, sends, routing, effect slots, meters and mixer editing |
| Detail / plugin editors | `src/ui/DetailView.*`, `src/ui/PluginEditors.*` | Preserve each editor's controls and state; native plugin binaries need a separate browser-compatible strategy |

## Other layouts and workflows

- Clip-launch layout: session grid, scenes, clip view and device view.
- Simple layout: single-window track timeline, loops, pads, drum machine and recording.
- Project open/save/import/export, undo/redo, preferences, keyboard shortcuts and accessibility.
- MIDI, audio, video and sample workflows, subject to browser file and codec capabilities.
- Collaboration, plugin hosting and platform integrations require explicit browser-compatible replacements; they must not be silently represented as supported.

## Visual reference

The repository's README documents the three layouts and includes the primary workspace screenshot at `docs/img/workspace.png`, with dedicated screenshots for the Channel Rack, Piano Roll, Playlist, Mixer and Clip-launch layout. These images and the native components are the parity reference.

## Implementation rule

Do not mark a feature as ported because a control is merely visible. A workflow is ported only when its state, editing behaviour, keyboard/mouse interaction, persistence and audio result are implemented and tested. Keep a parity checklist per component and record unsupported browser constraints explicitly.


## Workspace model already covered by WebAssembly probe

The layout model in `src/core/Workspace.h/.cpp` is JUCE-free and is now included in the browser-port smoke test. The test exercises the real default desktop arrangement (Browser docked left, Playlist beside it, Channel Rack visible, Piano Roll and Mixer initially hidden), panel focus/toggle behavior, docking the Browser right, and serialise/restore at a different desktop size. This validates the layout rules only; drawing, pointer gestures, floating windows and detached native windows still need browser implementations.
