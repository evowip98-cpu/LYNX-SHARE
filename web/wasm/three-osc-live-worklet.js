class LynxThreeOscLiveProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.ready = false;
    this.wasm = null;
    this.samples = null;
    this.pendingMessages = [];
    this.port.onmessage = ({ data }) => {
      if (!this.ready) {
        this.pendingMessages.push(data);
        return;
      }
      this.handleMessage(data);
    };
    this.initialise(options.processorOptions.wasmUrl);
  }

  async initialise(wasmUrl) {
    try {
      const response = await fetch(wasmUrl);
      if (!response.ok) throw new Error(`WebAssembly request failed: ${response.status}`);
      const bytes = await response.arrayBuffer();
      const { instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: { fd_close: () => 0 } });
      const wasm = instance.exports;
      if (wasm.lynx_web_transport_prepare(sampleRate) !== 1 ||
          wasm.lynx_web_song_init() !== 1) {
        throw new Error("LYNX Pattern transport could not prepare for this audio device");
      }
      const pointer = wasm.lynx_web_three_osc_realtime_buffer_ptr();
      if (!wasm.memory || pointer === 0) throw new Error("LYNX audio buffer is unavailable");
      this.wasm = wasm;
      // The C++ runtime owns a fixed 512-frame buffer. prepare() is complete before this view is created;
      // render() and note events never grow WASM memory.
      this.samples = new Float32Array(wasm.memory.buffer, pointer, 1024);
      this.ready = true;
      for (const message of this.pendingMessages) this.handleMessage(message);
      this.pendingMessages.length = 0;
      this.port.postMessage({ type: "ready" });
    } catch (error) {
      this.port.postMessage({ type: "error", message: error.message });
    }
  }

  handleMessage(message) {
    if (!this.wasm) return;
    if (message?.type === "note-on") {
      this.wasm.lynx_web_three_osc_realtime_note_on(message.key, message.velocity);
    } else if (message?.type === "note-off") {
      this.wasm.lynx_web_three_osc_realtime_note_off(message.key);
    } else if (message?.type === "all-notes-off") {
      for (let key = 0; key < 128; key++) this.wasm.lynx_web_three_osc_realtime_note_off(key);
    } else if (message?.type === "song-notes" && Array.isArray(message.notes)) {
      this.wasm.lynx_web_transport_clear_notes();
      for (const note of message.notes) {
        this.wasm.lynx_web_transport_add_note(note.channel, note.key, note.start, note.length, note.velocity);
      }
    } else if (message?.type === "song-clips" && Array.isArray(message.clips)) {
      this.wasm.lynx_web_transport_clear_clips();
      for (const clip of message.clips) {
        this.wasm.lynx_web_transport_add_clip(clip.pattern, clip.track, clip.start, clip.length, clip.muted ? 1 : 0);
      }
    } else if (message?.type === "mixer-state" && Array.isArray(message.mixer)) {
      for (const track of message.mixer) {
        const index = Number(track.index);
        if (!Number.isInteger(index)) continue;
        this.wasm.lynx_web_song_set_mixer_value(index, 0, track.volume);
        this.wasm.lynx_web_song_set_mixer_value(index, 1, track.pan);
        this.wasm.lynx_web_song_set_mixer_value(index, 2, track.muted ? 1 : 0);
        if (index > 0) this.wasm.lynx_web_song_set_mixer_value(index, 3, track.solo ? 1 : 0);
      }
    } else if (message?.type === "play-mode") {
      this.wasm.lynx_web_song_set_mode(message.mode === "song" ? 1 : 0);
    } else if (message?.type === "tempo") {
      this.wasm.lynx_web_song_set_bpm(message.bpm);
    } else if (message?.type === "transport-start") {
      this.wasm.lynx_web_transport_start();
    } else if (message?.type === "transport-stop") {
      this.wasm.lynx_web_transport_stop();
    }
  }

  process(_inputs, outputs) {
    const channels = outputs[0];
    const frames = channels?.[0]?.length ?? 0;
    if (!this.ready || !this.wasm || frames <= 0 || frames > 512 ||
        (this.wasm.lynx_web_transport_playing()
          ? this.wasm.lynx_web_transport_render(frames)
          : this.wasm.lynx_web_three_osc_realtime_render(frames)) !== 1) {
      for (const channel of channels ?? []) channel.fill(0);
      return true;
    }
    const left = channels[0];
    const right = channels[1];
    for (let i = 0; i < frames; i++) {
      if (left) left[i] = this.samples[i * 2];
      if (right) right[i] = this.samples[i * 2 + 1];
      for (let ch = 2; ch < channels.length; ch++) channels[ch][i] = 0;
    }
    return true;
  }
}

registerProcessor("lynx-three-osc-live", LynxThreeOscLiveProcessor);
