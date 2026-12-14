// Tiny WebAudio synth: every sound is generated, no audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const amp = ac.createGain();
  amp.gain.value = gain;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.06); },
  select() { tone(520, 0.07, 'triangle', 0.07); tone(780, 0.07, 'triangle', 0.05, null, 0.05); },
  move() { noiseBurst(0.14, 0.05); tone(180, 0.12, 'sine', 0.05, 120); },
  splash() { noiseBurst(0.3, 0.09); },
  hit() { noiseBurst(0.12, 0.14); tone(140, 0.16, 'square', 0.07, 70); },
  dart() { tone(1400, 0.12, 'sine', 0.06, 500); },
  miss() { tone(900, 0.16, 'sine', 0.05, 350); },
  heal() { tone(523, 0.16, 'sine', 0.08); tone(784, 0.2, 'sine', 0.08, null, 0.1); },
  pickup() { tone(392, 0.1, 'triangle', 0.09); tone(587, 0.14, 'triangle', 0.09, null, 0.08); },
  deliver() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, null, i * 0.09)); },
  flood() { noiseBurst(0.7, 0.12); tone(90, 0.7, 'sine', 0.1, 55); },
  horn() { tone(233, 0.4, 'sawtooth', 0.05); tone(349, 0.4, 'sawtooth', 0.04, null, 0.02); },
  death() { tone(220, 0.4, 'triangle', 0.1, 55); },
  win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.1, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.16)); },
};
