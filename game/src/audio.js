// Original WebAudio: engine hum that follows the throttle, ring chime,
// cargo thunk, warning beep and a soft aurora pad. No audio files.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;

  function ensureContext() {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 62;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, delay = 0) {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start); osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() { ensureContext(); },
    setEngine(throttle, speed, flying) {
      if (!ctx || !engine) return;
      engine.frequency.value = 52 + throttle * 88 + speed * 0.12;
      engineGain.gain.value = muted || !flying ? 0 : 0.028 + throttle * 0.05;
    },
    ringChime() { tone(880, 0.35, 'sine', 0.18); tone(1318, 0.5, 'sine', 0.14, 0.09); },
    cargoThunk() { tone(96, 0.3, 'triangle', 0.3); tone(58, 0.45, 'sine', 0.26, 0.03); },
    warningBeep() { tone(1174, 0.14, 'square', 0.05); },
    touchdown() { tone(140, 0.22, 'triangle', 0.24); tone(660, 0.4, 'sine', 0.12, 0.12); },
    crash() { tone(48, 0.9, 'sawtooth', 0.3); tone(72, 0.7, 'triangle', 0.24, 0.05); },
    uiClick() { tone(740, 0.08, 'sine', 0.08); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted() { return muted; },
  };
}
