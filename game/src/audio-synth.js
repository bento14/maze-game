// Every sound is synthesized with WebAudio: no audio files, no network.
// Short pitched blips with envelopes, a low vault drone under the run, and
// a little arpeggio when a level clears. M mutes; the first key or click
// unlocks the context, as browsers require.

export function createAudio() {
  let ctx = null, master = null, muted = false, droneNodes = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    step: () => tone(140 + Math.random() * 40, 0.05, { type: 'triangle', gain: 0.03 }),
    gem: (combo = 0) => tone(880 * Math.pow(1.059, Math.min(combo, 12)), 0.18, { gain: 0.14 }),
    key: () => { tone(660, 0.14, { type: 'square', gain: 0.07 }); tone(990, 0.22, { type: 'square', gain: 0.07, delay: 0.09 }); },
    seal: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { gain: 0.13, delay: i * 0.09 })),
    door: () => tone(90, 0.45, { type: 'sawtooth', gain: 0.08, slideTo: 55 }),
    locked: () => tone(180, 0.16, { type: 'square', gain: 0.08, slideTo: 140 }),
    hurt: () => tone(320, 0.3, { type: 'sawtooth', gain: 0.16, slideTo: 90 }),
    trap: () => tone(1200, 0.12, { type: 'square', gain: 0.1, slideTo: 300 }),
    flare: () => tone(400, 0.5, { gain: 0.14, slideTo: 1600 }),
    dash: () => tone(300, 0.16, { type: 'triangle', gain: 0.08, slideTo: 700 }),
    heart: () => { tone(587, 0.2, { gain: 0.13 }); tone(880, 0.3, { gain: 0.13, delay: 0.11 }); },
    portal: () => { tone(520, 0.34, { gain: 0.12, slideTo: 1560 }); tone(1040, 0.3, { gain: 0.08, delay: 0.08, slideTo: 2080 }); },
    shrine: () => [659, 880, 1318].forEach((f, i) => tone(f, 0.36, { gain: 0.11, delay: i * 0.1 })),
    clear: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, { gain: 0.14, delay: i * 0.11 })),
    gameOver: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.14, delay: i * 0.17 })),
    startDrone() {
      if (!ensure() || droneNodes) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = 55;
      gain.gain.value = 0.035;
      osc.connect(gain).connect(master);
      osc.start();
      droneNodes = { osc, gain };
    },
  };
}
