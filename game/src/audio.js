// Procedural WebAudio: engine hum, drift squeal, item chimes, countdown, and a
// small original bass-and-arp loop. No audio files, nothing borrowed.
let ctx = null, master = null, engineOsc = null, engineGain = null, musicTimer = 0, step = 0;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 70;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(master); engineOsc.start();
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'square', vol = 0.16, slideTo = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.2); },
  pickup() { tone(660, 0.1); setTimeout(() => tone(990, 0.14), 70); },
  boost(tier) { tone(300 + tier * 120, 0.4, 'sawtooth', 0.14, 900 + tier * 250); },
  flip() { tone(520, 0.28, 'triangle', 0.2, 180); setTimeout(() => tone(210, 0.2, 'triangle', 0.16, 640), 120); },
  spin() { tone(700, 0.5, 'square', 0.14, 140); },
  horn() { tone(392, 0.3, 'square', 0.18); tone(494, 0.3, 'square', 0.12); },
  lap() { tone(784, 0.16); setTimeout(() => tone(1047, 0.24), 130); },
  finish() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.2), i * 150)); },
  click() { tone(740, 0.06, 'square', 0.08); }
};

const BASS = [110, 0, 110, 0, 131, 0, 98, 0, 110, 0, 110, 0, 147, 0, 131, 0];
const ARP = [440, 554, 659, 554, 523, 659, 784, 659, 440, 554, 659, 880, 784, 659, 554, 440];

export function updateAudio(dt, speedRatio, racing) {
  if (!ctx) return;
  engineGain.gain.value = muted || !racing ? 0 : 0.035 + speedRatio * 0.05;
  engineOsc.frequency.value = 65 + speedRatio * 165;
  if (!racing || muted) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 0.21;
    if (BASS[step % 16]) tone(BASS[step % 16], 0.18, 'triangle', 0.13);
    tone(ARP[step % 16], 0.12, 'square', 0.045);
    step++;
  }
}

export function toggleMute() { muted = !muted; return muted; }
