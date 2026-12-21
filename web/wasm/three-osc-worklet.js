class LynxThreeOscPreview extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = null;
    this.frame = 0;
    this.port.onmessage = ({ data }) => {
      const incoming = data instanceof Float32Array ? data : new Float32Array(data);
      // Audio samples are interleaved L,R; keep the transfer buffer owned by this worklet.
      this.samples = incoming;
      this.frame = 0;
    };
  }

  process(_inputs, outputs) {
    const channels = outputs[0];
    const samples = this.samples;
    const frames = channels[0]?.length ?? 0;
    for (let i = 0; i < frames; i++) {
      const offset = this.frame * 2;
      const left = samples && offset < samples.length ? samples[offset] : 0;
      const right = samples && offset + 1 < samples.length ? samples[offset + 1] : left;
      if (channels.length > 0) channels[0][i] = left;
      if (channels.length > 1) channels[1][i] = right;
      for (let ch = 2; ch < channels.length; ch++) channels[ch][i] = 0;
      this.frame++;
    }
    if (samples && this.frame * 2 >= samples.length) this.samples = null;
    return true;
  }
}

registerProcessor("lynx-three-osc-preview", LynxThreeOscPreview);
