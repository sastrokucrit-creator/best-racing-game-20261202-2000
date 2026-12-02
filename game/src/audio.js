// DUSK RUSH — synthesised sound: engine hum that follows speed, countdown
// beeps, a scrape when the car kisses the edge, and a little finish fanfare.
// WebAudio only, no audio files, nothing loaded over the network. Silent
// until the player first presses a key or clicks (browsers demand a gesture).

export function createAudio() {
  return { ctx: null, engine: null, engineGain: null, muted: false, started: false };
}

export function ensureAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    const osc = audio.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;
    const low = audio.ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 420;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0;
    osc.connect(low).connect(gain).connect(audio.ctx.destination);
    osc.start();
    audio.engine = osc;
    audio.engineGain = gain;
    audio.started = true;
  } catch {
    audio.started = false;
  }
}

export function setEngine(audio, speed01, racing) {
  if (!audio.started || audio.muted) return;
  const target = racing ? 0.045 + speed01 * 0.075 : 0;
  audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  audio.engine.frequency.setTargetAtTime(55 + speed01 * 165, audio.ctx.currentTime, 0.08);
}

function beep(audio, freq, seconds, when = 0) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

export function countdownBeep(audio, last) {
  beep(audio, last ? 880 : 440, last ? 0.5 : 0.18);
}

export function scrapeSound(audio) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  const buffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate * 0.12, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const gain = audio.ctx.createGain();
  gain.gain.value = 0.18;
  src.connect(filter).connect(gain).connect(audio.ctx.destination);
  src.start(t);
}

export function fanfare(audio) {
  [523, 659, 784, 1047].forEach((f, i) => beep(audio, f, 0.35, i * 0.12));
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.started) audio.engineGain.gain.value = 0;
  return audio.muted;
}
