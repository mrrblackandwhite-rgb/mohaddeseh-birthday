(() => {
  'use strict';

  /**
   * Subtle Tactile Sound Effects Engine (Procedural Web Audio API)
   * --------------------------------------------------------------------------
   * Designed specifically for the Persian Night aesthetic:
   *  - Warm, organic filtered noise & soft low-passed harmonics (no harsh beeps)
   *  - Separate SFX volume & toggle persisted in localStorage
   *  - Respects AudioManager mute state so SFX never play while site audio is muted
   *  - Per-cue cooldowns & voice limiting prevent overlap during rapid interactions
   *  - Calibrated conservatively so Phoenix.mp3 always stays primary
   */

  const SFX_PREFS_KEY = 'mohaddeseh_sfx_prefs_v1';
  const DEFAULT_SFX_VOLUME = 0.55;
  const MASTER_CEILING = 0.24; // Keeps SFX subtle underneath Phoenix.mp3

  function clamp(n, min, max) {
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(SFX_PREFS_KEY);
      if (!raw) return { volume: DEFAULT_SFX_VOLUME, enabled: true };
      const parsed = JSON.parse(raw);
      return {
        volume: clamp(Number(parsed.volume), 0, 1),
        enabled: parsed.enabled !== false,
      };
    } catch {
      return { volume: DEFAULT_SFX_VOLUME, enabled: true };
    }
  }

  const prefs = loadPrefs();
  const state = {
    volume: prefs.volume,
    enabled: prefs.enabled,
  };

  let audioCtx = null;
  let noiseBuffer = null;
  const lastPlayedAt = Object.create(null);

  const COOLDOWNS = {
    click: 120,
    cardSwipe: 180,
    statTick: 240,
    whoosh: 450,
    envelope: 500,
    unfold: 500,
    reveal: 500,
    shrekDraw: 900,
    shrekWink: 900,
  };

  function savePrefs() {
    try {
      localStorage.setItem(
        SFX_PREFS_KEY,
        JSON.stringify({
          volume: state.volume,
          enabled: state.enabled,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function ensureContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (!noiseBuffer && audioCtx) {
      const sampleRate = audioCtx.sampleRate;
      const length = Math.floor(sampleRate * 1.2);
      const buffer = audioCtx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // Warm pink-tinted noise for realistic paper & silk whoosh textures
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 0.6;
      }
      noiseBuffer = buffer;
    }
    return audioCtx;
  }

  function canPlay(name) {
    if (!state.enabled || state.volume <= 0.01) return false;
    if (window.AudioManager && typeof window.AudioManager.isMuted === 'function' && window.AudioManager.isMuted()) {
      return false;
    }
    const nowMs = performance.now();
    const minGap = COOLDOWNS[name] || 140;
    if (lastPlayedAt[name] && nowMs - lastPlayedAt[name] < minGap) {
      return false;
    }
    lastPlayedAt[name] = nowMs;
    return true;
  }

  function masterGainValue(weight = 1) {
    return clamp(state.volume * MASTER_CEILING * weight, 0.0001, 0.32);
  }

  function playFilteredNoise(ctx, { duration, startFreq, endFreq, q = 1.4, peak = 0.5, attack = 0.03, delay = 0 }) {
    if (!noiseBuffer) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(startFreq, t0);
    if (endFreq && endFreq !== startFreq) {
      filter.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
    }

    const gain = ctx.createGain();
    const gPeak = masterGainValue(peak);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gPeak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(t0);
    src.stop(t0 + duration + 0.03);
  }

  function playTone(ctx, { type = 'sine', startFreq, endFreq, duration, peak = 0.4, attack = 0.015, delay = 0, lowpass = 2200 }) {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t0);
    if (endFreq && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;

    const gain = ctx.createGain();
    const gPeak = masterGainValue(peak);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gPeak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t0);
    osc.stop(t0 + duration + 0.04);
  }

  function play(name) {
    if (!canPlay(name)) return;
    const ctx = ensureContext();
    if (!ctx) return;

    switch (name) {
      case 'click':
        // Soft warm glass/wood button tap
        playTone(ctx, { type: 'sine', startFreq: 540, endFreq: 310, duration: 0.055, peak: 0.34, attack: 0.004, lowpass: 1400 });
        playFilteredNoise(ctx, { duration: 0.035, startFreq: 1600, endFreq: 900, q: 2.2, peak: 0.2, attack: 0.004 });
        break;

      case 'statTick':
        // Delicate statistical counter glass click
        playTone(ctx, { type: 'triangle', startFreq: 680, endFreq: 520, duration: 0.045, peak: 0.22, attack: 0.004, lowpass: 1500 });
        break;

      case 'cardSwipe':
        // Silky soft card slide across velvet/glass
        playFilteredNoise(ctx, { duration: 0.16, startFreq: 620, endFreq: 1450, q: 1.5, peak: 0.34, attack: 0.03 });
        playTone(ctx, { type: 'sine', startFreq: 390, endFreq: 460, duration: 0.11, peak: 0.14, attack: 0.02, delay: 0.03, lowpass: 1200 });
        break;

      case 'whoosh':
        // Gentle celestial air whoosh for page/portal transitions
        playFilteredNoise(ctx, { duration: 0.68, startFreq: 210, endFreq: 820, q: 1.3, peak: 0.45, attack: 0.22 });
        playTone(ctx, { type: 'sine', startFreq: 293.66, endFreq: 329.63, duration: 0.72, peak: 0.2, attack: 0.18, lowpass: 1100 });
        break;

      case 'envelope':
        // Crisp wax seal release + soft paper flap lift
        playTone(ctx, { type: 'triangle', startFreq: 420, endFreq: 180, duration: 0.05, peak: 0.32, attack: 0.003, lowpass: 1200 });
        playFilteredNoise(ctx, { duration: 0.32, startFreq: 1200, endFreq: 2300, q: 1.8, peak: 0.5, attack: 0.04, delay: 0.05 });
        break;

      case 'unfold':
        // Soft two-step parchment letter unfolding
        playFilteredNoise(ctx, { duration: 0.28, startFreq: 980, endFreq: 1950, q: 1.6, peak: 0.46, attack: 0.05 });
        playFilteredNoise(ctx, { duration: 0.34, startFreq: 1500, endFreq: 860, q: 1.5, peak: 0.36, attack: 0.06, delay: 0.22 });
        playTone(ctx, { type: 'sine', startFreq: 440, endFreq: 440, duration: 0.55, peak: 0.14, attack: 0.08, delay: 0.25, lowpass: 1400 });
        break;

      case 'reveal':
        // Satisfying warm Persian-night harmonic reveal (D major 9th softness)
        playTone(ctx, { type: 'sine', startFreq: 293.66, duration: 0.95, peak: 0.26, attack: 0.03, delay: 0, lowpass: 1500 });
        playTone(ctx, { type: 'triangle', startFreq: 369.99, duration: 0.9, peak: 0.22, attack: 0.04, delay: 0.09, lowpass: 1600 });
        playTone(ctx, { type: 'sine', startFreq: 440.0, duration: 1.05, peak: 0.24, attack: 0.04, delay: 0.18, lowpass: 1700 });
        playTone(ctx, { type: 'sine', startFreq: 587.33, duration: 1.15, peak: 0.2, attack: 0.05, delay: 0.28, lowpass: 1800 });
        break;

      case 'shrekDraw':
        // Delicate golden constellation shimmer when star starts drawing
        playTone(ctx, { type: 'sine', startFreq: 587.33, endFreq: 659.25, duration: 0.85, peak: 0.18, attack: 0.12, lowpass: 1800 });
        playFilteredNoise(ctx, { duration: 0.65, startFreq: 1800, endFreq: 2800, q: 2.8, peak: 0.2, attack: 0.15 });
        break;

      case 'shrekWink':
        // Subtle, warm comedic muted-marimba wink when Shrek finishes drawing
        playTone(ctx, { type: 'triangle', startFreq: 220, endFreq: 175, duration: 0.12, peak: 0.34, attack: 0.01, delay: 0, lowpass: 900 });
        playTone(ctx, { type: 'triangle', startFreq: 262, endFreq: 311, duration: 0.2, peak: 0.36, attack: 0.015, delay: 0.11, lowpass: 1100 });
        break;

      default:
        break;
    }
  }

  // Unlock AudioContext cleanly on first mobile/desktop interaction
  const unlock = () => {
    ensureContext();
    window.removeEventListener('pointerdown', unlock, { capture: true });
    window.removeEventListener('touchstart', unlock, { capture: true });
    window.removeEventListener('keydown', unlock, { capture: true });
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true, passive: true });

  window.SfxEngine = {
    play,
    getVolume: () => state.volume,
    isEnabled: () => state.enabled && state.volume > 0.01,
    setVolume: (vol) => {
      state.volume = clamp(Number(vol), 0, 1);
      state.enabled = state.volume > 0.01;
      savePrefs();
    },
    setEnabled: (enabled) => {
      state.enabled = Boolean(enabled);
      if (state.enabled && state.volume <= 0.01) {
        state.volume = DEFAULT_SFX_VOLUME;
      }
      savePrefs();
    },
  };
})();
