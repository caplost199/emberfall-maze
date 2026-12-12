// Synthesised sound: no audio files, everything is Web Audio oscillators
// and filtered noise. A low drone pad under the maze, chimes for keys,
// a soft thump when a wisp lands a hit, an arpeggio at the gate.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let droneNodes = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startDrone();
    return true;
  }

  function startDrone() {
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    for (const freq of [73.4, 110, 146.8]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    filter.connect(gain);
    gain.connect(master);
    droneNodes = { gain };
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.16, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (!ctx || muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 900;
    const gain = ctx.createGain();
    gain.gain.value = vol || 0.12;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start();
  }

  const cues = {
    dash: () => noise(0.18, 0.1, 1400),
    pulse: () => { tone(520, 0.5, 'sine', 0.14, 1040); tone(780, 0.5, 'sine', 0.08, 1560, 0.05); },
    chalk: () => noise(0.08, 0.07, 2600),
    ember: () => tone(1180, 0.16, 'sine', 0.1, 1560),
    key: () => { tone(880, 0.22, 'triangle', 0.16); tone(1318, 0.3, 'triangle', 0.16, null, 0.09); },
    gate: () => { noise(0.7, 0.14, 180); tone(98, 0.8, 'sawtooth', 0.08, 65); },
    locked: () => tone(160, 0.2, 'square', 0.07, 120),
    hurt: () => { tone(220, 0.3, 'sawtooth', 0.16, 90); noise(0.2, 0.12, 500); },
    gameover: () => { tone(392, 0.5, 'triangle', 0.15); tone(311, 0.5, 'triangle', 0.15, null, 0.3); tone(233, 0.9, 'triangle', 0.15, null, 0.6); },
    win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.15, null, i * 0.12)),
    step: () => noise(0.05, 0.03, 700),
  };

  return {
    unlock: ensure,
    play(name) { if (ctx && cues[name]) cues[name](); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
  };
}
