// audio.js — synthesized sound, no audio files: an engine hum that follows
// speed, a skid scrape, countdown beeps and a finish jingle. All WebAudio.

export function makeAudio() {
  let ctx = null, engineOsc = null, engineGain = null, skidSrc = null, skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Looped noise for skids, kept silent until a drift starts.
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buf;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, when = 0, type = 'sine', vol = 0.22) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(speed, racing) {
      if (!ensure() || muted) return;
      const target = racing ? 0.05 + Math.min(0.11, Math.abs(speed) / 640 * 0.11) : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.16, ctx.currentTime, 0.05);
    },
    skid(on) {
      if (!ensure() || muted) return;
      skidGain.gain.setTargetAtTime(on ? 0.07 : 0, ctx.currentTime, 0.06);
    },
    countdown(n) { beep(n === 0 ? 880 : 440, n === 0 ? 0.5 : 0.18, 0, 'square', 0.16); },
    lap() { beep(660, 0.12); beep(990, 0.2, 0.12); },
    finish() {
      [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.28, i * 0.14, 'triangle', 0.2));
    },
  };
}
