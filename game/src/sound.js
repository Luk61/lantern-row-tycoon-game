// Lantern Row — tiny WebAudio bleeps for sales, building and clicks. Nothing
// is loaded from anywhere: every sound is an oscillator started on the spot.
// The context is created on the first user gesture, so a silent screenshot
// run never touches audio at all.

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function blip(freq, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Audio is decoration; a failure here must never break the game.
    }
  }

  return {
    get muted() { return muted; },
    toggleMuted() { muted = !muted; return muted; },
    unlock() { ensure(); },
    click() { blip(660, 0.06, 'sine', 0.08); },
    coin() {
      blip(988, 0.09, 'sine', 0.12);
      setTimeout(() => blip(1319, 0.12, 'sine', 0.12), 70);
    },
    build() {
      blip(392, 0.1, 'triangle', 0.14);
      setTimeout(() => blip(523, 0.14, 'triangle', 0.14), 90);
    },
    error() { blip(180, 0.15, 'sawtooth', 0.08); },
    festival() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.12), i * 110));
    },
  };
}
