// A short pre-roll avoids clipping first syllables. Keep everything in RAM
// and discard unvoiced frames, brief clicks and any partial turn on mute.
export function utterance() {
  const frames: Float32Array[] = [];
  let voiced = 0,
    quiet = 0;
  function reset() {
    frames.length = voiced = quiet = 0;
  }
  function push(frame: Float32Array): Blob | undefined {
    if (frame.length !== 320) throw Error("FRAME_SIZE");
    let energy = 0;
    for (const sample of frame) energy += sample * sample;
    const speaking = energy > frame.length * 0.012 ** 2;
    frames.push(frame);
    if (speaking) {
      voiced++;
      quiet = 0;
    } else {
      quiet++;
      if (voiced < 7 && quiet > 8) voiced = 0;
    }
    if (!voiced && frames.length > 10) frames.splice(0, frames.length - 10);
    // 140 ms of activity, then 780 ms of silence, or a hard stop at 15 s.
    if (frames.length < 750 && (voiced < 7 || quiet < 39)) return;
    const clip = voiced >= 7 ? wav(frames) : undefined;
    reset();
    return clip;
  }
  return { push, reset };
}

function wav(frames: Float32Array[]) {
  const bytes = 2 * frames.length * 320;
  const buffer = new ArrayBuffer(44 + bytes);
  const view = new DataView(buffer);
  view.setUint32(0, 0x52494646); // RIFF
  view.setUint32(4, bytes + 36, true);
  view.setUint32(8, 0x57415645); // WAVE
  view.setUint32(12, 0x666d7420); // fmt
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461); // data
  view.setUint32(40, bytes, true);
  let offset = 44;
  for (const frame of frames)
    for (const sample of frame) {
      view.setInt16(
        offset,
        Math.max(-32768, Math.min(32767, Math.round(sample * 32768))),
        true,
      );
      offset += 2;
    }
  return new Blob([buffer], { type: "audio/wav" });
}
