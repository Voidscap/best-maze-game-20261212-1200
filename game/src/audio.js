// All sound is synthesised with WebAudio: no audio files, no network.
// Short plucked notes for pickups, a low thud for traps, a small arpeggio
// when the dawn gate opens. Audio starts only after a user gesture.
let context = null;

export function unlockAudio() {
  if (!context) {
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (Factory) context = new Factory();
  }
  if (context && context.state === "suspended") context.resume();
}

function tone(freq, seconds, type, gainValue, delay = 0) {
  if (!context) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(context.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export const sounds = {
  step() { tone(180 + Math.random() * 40, 0.05, "triangle", 0.015); },
  key() { tone(880, 0.16, "sine", 0.07); tone(1318, 0.22, "sine", 0.06, 0.09); },
  oil() { tone(520, 0.14, "sine", 0.05); tone(780, 0.18, "sine", 0.045, 0.08); },
  trap() { tone(96, 0.28, "sawtooth", 0.08); tone(64, 0.34, "triangle", 0.09, 0.03); },
  emberHit() { tone(220, 0.2, "square", 0.05); tone(147, 0.3, "square", 0.045, 0.08); },
  flare() { tone(1046, 0.3, "sine", 0.05); tone(1568, 0.36, "sine", 0.035, 0.06); },
  chalk() { tone(340, 0.06, "triangle", 0.03); },
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "sine", 0.06, i * 0.11)); },
  win() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.42, "triangle", 0.07, i * 0.13)); },
  locked() { tone(196, 0.14, "square", 0.04); tone(196, 0.14, "square", 0.04, 0.16); },
};
