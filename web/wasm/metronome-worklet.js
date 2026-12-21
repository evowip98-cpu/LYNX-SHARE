class LynxMetronomePreview extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = null;
    this.position = 0;
    this.port.onmessage = ({ data }) => {
      this.samples = data instanceof Float32Array ? data : new Float32Array(data);
      this.position = 0;
    };
  }

  process(_inputs, outputs) {
    const channels = outputs[0];
    const samples = this.samples;
    const frameCount = channels[0]?.length ?? 0;
    for (let frame = 0; frame < frameCount; frame++) {
      const value = samples && this.position < samples.length ? samples[this.position] : 0;
      for (let channel = 0; channel < channels.length; channel++) {
        channels[channel][frame] = value;
      }
      this.position++;
    }
    if (samples && this.position >= samples.length) this.samples = null;
    return true;
  }
}

registerProcessor("lynx-metronome-preview", LynxMetronomePreview);
