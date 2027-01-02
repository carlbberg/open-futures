let audio: AudioContext | undefined;
/** A drop that falls into water: a short tone that rises, lower for a bigger drop. */
export function plop(size: number, later = 0): void {
  audio ??= new AudioContext();
  const at = audio.currentTime + later;
  const tone = audio.createOscillator();
  const loud = audio.createGain();
  const f = 620 - 380 * size;
  tone.frequency.setValueAtTime(f, at);
  tone.frequency.exponentialRampToValueAtTime(f * 2.1, at + 0.09);
  loud.gain.setValueAtTime(0.0001, at);
  loud.gain.exponentialRampToValueAtTime(0.16, at + 0.012);
  loud.gain.exponentialRampToValueAtTime(0.0001, at + 0.38);
  tone.connect(loud).connect(audio.destination);
  tone.start(at);
  tone.stop(at + 0.4);
}
