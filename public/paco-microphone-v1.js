// Fixed 20 ms frames, mono 16 kHz. No audio leaves this worklet until the
// server has confirmed the call. A new listening epoch drops any queued data.
class PacoMicrophone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.epoch = 0;
    this.port.onmessage = ({ data }) => {
      this.epoch = data;
      this.frame = new Float32Array(320);
      this.offset = this.phase = this.sum = this.count = 0;
    };
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!this.epoch || !channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.sum += channel[i];
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.frame[this.offset++] = this.sum / this.count;
      this.count = this.sum = 0;
      if (this.offset === this.frame.length) {
        this.port.postMessage({ epoch: this.epoch, frame: this.frame }, [
          this.frame.buffer,
        ]);
        this.frame = new Float32Array(320);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("paco-microphone", PacoMicrophone);
