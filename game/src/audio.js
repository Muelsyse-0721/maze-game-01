// All sound is synthesized with WebAudio — no audio files, no network.
// A soft lantern hum underlies short chimes for steps, embers and the gate.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // Lantern hum: two detuned low oscillators through a slow breathing gain.
    const humGain = ctx.createGain();
    humGain.gain.value = 0.015;
    humGain.connect(master);
    for (const freq of [110, 164.8]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(humGain);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.007;
    lfo.connect(lfoGain);
    lfoGain.connect(humGain.gain);
    lfo.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  return {
    unlock() { if (!muted) ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
    step() { tone(220 + Math.random() * 40, 0.07, 'triangle', 0.045); },
    bump() { tone(90, 0.1, 'square', 0.05, 60); },
    ember() { tone(880, 0.22, 'sine', 0.16); tone(1318, 0.3, 'sine', 0.12, null, 0.07); },
    unlockGate() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.15, null, i * 0.09)); },
    locked() { tone(196, 0.2, 'square', 0.07, 147); },
    pulse() { tone(392, 0.5, 'sine', 0.14, 1174); },
    chalk() { tone(1567, 0.06, 'triangle', 0.06); },
    caught() { tone(330, 0.45, 'sawtooth', 0.1, 82); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, null, i * 0.11)); },
    click() { tone(660, 0.06, 'triangle', 0.08); },
  };
}
