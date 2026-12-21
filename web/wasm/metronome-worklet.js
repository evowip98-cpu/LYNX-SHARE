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
    for (let channel = 0; channel < channels.length; channel++) {
      const output = channels[channel];
      for (let i = 0; i < output.length; i++) {
        output[i] = samples && this.position < samples.length ? samples[this.position] : 0;
        if (channel === 0) this.position++;
      }
    }
    if (samples && this.position >= samples.length) this.samples = null;
    return true;
  }
}

registerProcessor("lynx-metronome-preview", LynxMetronomePreview);
