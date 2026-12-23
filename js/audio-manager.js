(() => {
  'use strict';

  /**
   * Upgraded Persistent Background Music Player — Phoenix.mp3
   * --------------------------------------------------------------------------
   * Centralized audio engine & compact Persian Night player UI shared across
   * index.html and birthday.html using the single existing <audio id="ambientAudio">.
   *
   * Persists:
   *  - localStorage: volume, lastNonZeroVolume, muted
   *  - sessionStorage: currentTime, wasPlaying, userPaused, savedAt
   */

  const AUDIO_SRC = 'assets/audio/Time.mp3';
  const DEFAULT_VOLUME = 1.0;
  const PREFS_KEY = 'mohaddeseh_audio_prefs_v3';
  const NAV_STATE_KEY = 'mohaddeseh_audio_nav_v2';

  const audioEl = document.getElementById('ambientAudio');
  const musicDock = document.getElementById('musicDock');

  if (!audioEl || !musicDock) {
    window.AudioManager = {
      start: () => Promise.resolve(false),
      toggle: () => {},
      duckForVideo: () => {},
      restoreAfterVideo: () => {},
      prepareForNavigation: () => {},
      isMuted: () => false,
      isPlaying: () => false,
    };
    return;
  }

  /* ------------------------------------------------------------------------
     Storage Helpers
     ------------------------------------------------------------------------ */
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const vol = clamp(Number(parsed.volume), 0, 1);
        const lastVol = clamp(Number(parsed.lastNonZeroVolume), 0.05, 1);
        return {
          volume: Number.isFinite(vol) ? vol : DEFAULT_VOLUME,
          lastNonZeroVolume: Number.isFinite(lastVol) ? lastVol : DEFAULT_VOLUME,
          muted: Boolean(parsed.muted),
        };
      }
      // Migrate legacy mute key if present
      const legacyMuted = localStorage.getItem('mohaddeseh_audio_muted') === 'true';
      return {
        volume: DEFAULT_VOLUME,
        lastNonZeroVolume: DEFAULT_VOLUME,
        muted: legacyMuted,
      };
    } catch {
      return {
        volume: DEFAULT_VOLUME,
        lastNonZeroVolume: DEFAULT_VOLUME,
        muted: false,
      };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          volume: state.volume,
          lastNonZeroVolume: state.lastNonZeroVolume,
          muted: state.muted,
        })
      );
    } catch {
      // Ignore restricted storage environments
    }
  }

  function loadNavState() {
    try {
      const raw = sessionStorage.getItem(NAV_STATE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveNavState() {
    try {
      const current = Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : state.savedTime;
      sessionStorage.setItem(
        NAV_STATE_KEY,
        JSON.stringify({
          currentTime: current,
          wasPlaying: state.isPlaying && !audioEl.paused && !audioEl.ended,
          userPaused: state.userPaused,
          savedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function clamp(value, min, max) {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, value));
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  /* ------------------------------------------------------------------------
     Player State
     ------------------------------------------------------------------------ */
  const initialPrefs = loadPrefs();
  const initialNav = loadNavState();
  const isFreshHomeEntry =
    Boolean(document.getElementById('entryVeil')) &&
    (window.location.hash || '').toLowerCase() !== '#birthday';

  const state = {
    audioAvailable: true,
    isPlaying: !audioEl.paused && !audioEl.ended,
    userPaused: isFreshHomeEntry ? false : Boolean(initialNav && initialNav.userPaused),
    muted: initialPrefs.muted,
    volume: initialPrefs.volume > 0 ? initialPrefs.volume : DEFAULT_VOLUME,
    lastNonZeroVolume: initialPrefs.lastNonZeroVolume || DEFAULT_VOLUME,
    savedTime:
      isFreshHomeEntry
        ? 0
        : initialNav && Number.isFinite(initialNav.currentTime)
          ? initialNav.currentTime
          : 0,
    isDuckedForVideo: false,
    awaitingGesture: false,
    isScrubbing: false,
    scrubTime: 0,
    isMobileExpanded: false,
  };

  let fadeRaf = null;
  let progressRaf = null;
  let toastTimer = null;
  let volBadgeTimer = null;
  let playInFlight = null;
  let lastRenderedSecond = -1;
  let lastRenderedDuration = -1;

  /* ------------------------------------------------------------------------
     Render Compact Persian Night Player Markup Inside #musicDock
     ------------------------------------------------------------------------ */
  musicDock.innerHTML = `
    <div id="musicToast" class="music-toast" role="status" aria-live="polite"></div>

    <div id="musicPlayer" class="music-player" role="region" aria-label="پخش‌کننده‌ی موسیقی پس‌زمینه">
      <!-- Top Row: Playback Controls + Visualizer + Mobile Expand Toggle -->
      <div class="mp-primary-row">
        <div class="mp-transport">
          <button
            type="button"
            id="mpPlayPause"
            class="mp-icon-btn mp-play-btn"
            aria-label="پخش موسیقی"
            aria-pressed="false"
            title="پخش / مکث"
          >
            <svg class="mp-svg-play" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M8 5.5L19 12L8 18.5V5.5Z" fill="currentColor" />
            </svg>
            <svg class="mp-svg-pause" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="6.5" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor" />
              <rect x="13.7" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor" />
            </svg>
          </button>

          <button
            type="button"
            id="mpRestart"
            class="mp-icon-btn mp-secondary-btn"
            aria-label="پخش از ابتدا"
            title="از ابتدا (00:00)"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6.5V11.5H11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M7.1 11.2A6.5 6.5 0 1 1 6.4 15.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
            </svg>
          </button>
        </div>

        <div class="mp-track-meta">
          <div class="mp-track-heading">
            <span class="mp-status-dot" aria-hidden="true"></span>
            <span class="mp-track-name" dir="ltr" title="Hans Zimmer — Time">Time • Hans Zimmer</span>
          </div>
          <span id="mpMiniTime" class="mp-mini-time" dir="ltr">00:00</span>
        </div>

        <!-- Subtle Animated Persian Night Waveform Visualizer -->
        <div class="mp-visualizer" aria-hidden="true">
          <span class="mp-wave-bar"></span>
          <span class="mp-wave-bar"></span>
          <span class="mp-wave-bar"></span>
          <span class="mp-wave-bar"></span>
          <span class="mp-wave-bar"></span>
        </div>

        <!-- Mobile Collapse/Expand Trigger -->
        <button
          type="button"
          id="mpExpandBtn"
          class="mp-icon-btn mp-expand-btn"
          aria-label="گشودن تنظیمات موسیقی"
          aria-expanded="false"
          aria-controls="mpDrawer"
          title="تنظیمات پخش"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M7 14L12 9L17 14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </div>

      <!-- Thin ambient progress indicator visible even when collapsed on mobile -->
      <div class="mp-mini-progress-track" aria-hidden="true">
        <div id="mpMiniProgressFill" class="mp-mini-progress-fill"></div>
      </div>

      <!-- Collapsible Drawer (Always open on desktop, expandable on mobile) -->
      <div id="mpDrawer" class="mp-drawer">
        <div class="mp-drawer-inner">
          <!-- Interactive Seek Progress Bar + Time Readout -->
          <div class="mp-progress-section" dir="ltr">
            <span id="mpCurrentTime" class="mp-time">00:00</span>
            <div class="mp-seek-wrap">
              <div id="mpProgressTrack" class="mp-progress-track">
                <div id="mpProgressFill" class="mp-progress-fill"></div>
                <div id="mpProgressThumb" class="mp-progress-thumb"></div>
              </div>
              <input
                type="range"
                id="mpSeekInput"
                class="mp-range-overlay"
                min="0"
                max="1000"
                step="1"
                value="0"
                aria-label="جلو یا عقب بردن موسیقی"
                aria-valuetext="00:00"
              />
            </div>
            <span id="mpDuration" class="mp-time">--:--</span>
          </div>

          <!-- Bottom Row: Mobile Restart + Mute/Unmute + Volume Slider + Percentage -->
          <div class="mp-controls-row">
            <button
              type="button"
              id="mpRestartMobile"
              class="mp-icon-btn mp-mobile-restart"
              aria-label="پخش از ابتدا"
              title="از ابتدا (00:00)"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6 6.5V11.5H11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M7.1 11.2A6.5 6.5 0 1 1 6.4 15.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
            </button>

            <div class="mp-volume-group" dir="ltr">
              <button
                type="button"
                id="mpMuteBtn"
                class="mp-icon-btn mp-mute-btn"
                aria-label="بی‌صدا کردن موسیقی"
                aria-pressed="false"
                title="بی‌صدا / باصدا"
              >
                <svg class="mp-svg-vol-on" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M11 5.5L6.5 9.2H3.5V14.8H6.5L11 18.5V5.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
                  <path class="mp-vol-wave-1" d="M14.8 9.2C16.1 10.6 16.1 13.4 14.8 14.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                  <path class="mp-vol-wave-2" d="M17.6 6.8C20.2 9.7 20.2 14.3 17.6 17.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
                <svg class="mp-svg-vol-off" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M11 5.5L6.5 9.2H3.5V14.8H6.5L11 18.5V5.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
                  <path d="M15.5 9.5L20.5 14.5M20.5 9.5L15.5 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
              </button>

              <div class="mp-vol-slider-wrap">
                <div class="mp-vol-track">
                  <div id="mpVolFill" class="mp-vol-fill"></div>
                  <div id="mpVolThumb" class="mp-vol-thumb"></div>
                </div>
                <input
                  type="range"
                  id="mpVolInput"
                  class="mp-range-overlay"
                  min="0"
                  max="100"
                  step="1"
                  value="100"
                  aria-label="میزان صدا"
                />
              </div>

              <span id="mpVolPercent" class="mp-vol-percent" aria-live="polite">100%</span>
            </div>
          </div>

          <!-- Separate Subtle Sound Effects Volume Control -->
          <div class="mp-controls-row mp-sfx-row">
            <div class="mp-volume-group" dir="ltr">
              <button
                type="button"
                id="mpSfxBtn"
                class="mp-icon-btn mp-mute-btn mp-sfx-btn"
                aria-label="قطع یا وصل افکت‌های صوتی"
                aria-pressed="true"
                title="افکت‌های صوتی"
              >
                <svg class="mp-svg-sfx-on" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 3L14.2 9.2L20.5 11.4L14.2 13.6L12 19.8L9.8 13.6L3.5 11.4L9.8 9.2L12 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
                </svg>
                <svg class="mp-svg-sfx-off" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 4L14 9.5L19.5 11.5L14 13.5L12 19L10 13.5L4.5 11.5L10 9.5L12 4Z" stroke="currentColor" stroke-width="1.3" opacity="0.4" />
                  <path d="M5 5L19 19" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
              </button>

              <div class="mp-vol-slider-wrap">
                <div class="mp-vol-track">
                  <div id="mpSfxFill" class="mp-vol-fill mp-sfx-fill"></div>
                  <div id="mpSfxThumb" class="mp-vol-thumb"></div>
                </div>
                <input
                  type="range"
                  id="mpSfxInput"
                  class="mp-range-overlay"
                  min="0"
                  max="100"
                  step="1"
                  value="55"
                  aria-label="میزان صدای افکت‌ها"
                />
              </div>

              <span id="mpSfxPercent" class="mp-vol-percent" aria-live="polite">55%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  /* ------------------------------------------------------------------------
     Element References
     ------------------------------------------------------------------------ */
  const musicToast = document.getElementById('musicToast');
  const playerRoot = document.getElementById('musicPlayer');
  const playPauseBtn = document.getElementById('mpPlayPause');
  const restartBtn = document.getElementById('mpRestart');
  const restartMobileBtn = document.getElementById('mpRestartMobile');
  const expandBtn = document.getElementById('mpExpandBtn');
  const miniTimeEl = document.getElementById('mpMiniTime');
  const miniProgressFill = document.getElementById('mpMiniProgressFill');

  const currentTimeEl = document.getElementById('mpCurrentTime');
  const durationEl = document.getElementById('mpDuration');
  const seekInput = document.getElementById('mpSeekInput');
  const progressFill = document.getElementById('mpProgressFill');
  const progressThumb = document.getElementById('mpProgressThumb');

  const muteBtn = document.getElementById('mpMuteBtn');
  const volInput = document.getElementById('mpVolInput');
  const volFill = document.getElementById('mpVolFill');
  const volThumb = document.getElementById('mpVolThumb');
  const volPercentEl = document.getElementById('mpVolPercent');

  const sfxBtn = document.getElementById('mpSfxBtn');
  const sfxInput = document.getElementById('mpSfxInput');
  const sfxFill = document.getElementById('mpSfxFill');
  const sfxThumb = document.getElementById('mpSfxThumb');
  const sfxPercentEl = document.getElementById('mpSfxPercent');
  let sfxBadgeTimer = null;

  /* ------------------------------------------------------------------------
     UI Sync Helpers
     ------------------------------------------------------------------------ */
  function showToast(message) {
    if (!musicToast) return;
    musicToast.textContent = message;
    musicToast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      musicToast.classList.remove('is-visible');
    }, 3800);
  }

  function effectiveVolume() {
    return state.muted ? 0 : clamp(state.volume, 0, 1);
  }

  function updatePlaybackUI() {
    const active = state.isPlaying && !audioEl.paused;
    playerRoot.classList.toggle('is-playing', active);
    playerRoot.classList.toggle('is-awaiting', state.awaitingGesture && !active && !state.userPaused);
    playPauseBtn.setAttribute('aria-pressed', String(active));
    playPauseBtn.setAttribute('aria-label', active ? 'مکث موسیقی' : 'پخش موسیقی');
  }

  function updateVolumeUI({ showActivePercent = false } = {}) {
    const displayPct = Math.round(effectiveVolume() * 100);
    const isMuted = state.muted || displayPct === 0;

    playerRoot.classList.toggle('is-muted', isMuted);
    muteBtn.setAttribute('aria-pressed', String(isMuted));
    muteBtn.setAttribute('aria-label', isMuted ? 'وصل کردن صدا' : 'بی‌صدا کردن موسیقی');

    volInput.value = String(displayPct);
    volFill.style.width = `${displayPct}%`;
    volThumb.style.left = `${displayPct}%`;
    volPercentEl.textContent = `${displayPct}%`;

    if (showActivePercent) {
      volPercentEl.classList.add('is-adjusting');
      clearTimeout(volBadgeTimer);
      volBadgeTimer = setTimeout(() => {
        volPercentEl.classList.remove('is-adjusting');
      }, 1100);
    }
  }

  function updateProgressUI(force = false) {
    const duration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 0;
    const current = state.isScrubbing
      ? state.scrubTime
      : Number.isFinite(audioEl.currentTime)
        ? audioEl.currentTime
        : state.savedTime;

    const pct = duration > 0 ? clamp((current / duration) * 100, 0, 100) : 0;

    progressFill.style.width = `${pct.toFixed(2)}%`;
    progressThumb.style.left = `${pct.toFixed(2)}%`;
    miniProgressFill.style.width = `${pct.toFixed(2)}%`;

    if (!state.isScrubbing) {
      seekInput.value = String(Math.round(pct * 10));
    }

    const wholeSec = Math.floor(current);
    if (force || wholeSec !== lastRenderedSecond) {
      lastRenderedSecond = wholeSec;
      const formatted = formatTime(current);
      currentTimeEl.textContent = formatted;
      miniTimeEl.textContent = formatted;
      seekInput.setAttribute('aria-valuetext', formatted);
    }

    const wholeDur = Math.floor(duration);
    if (force || wholeDur !== lastRenderedDuration) {
      lastRenderedDuration = wholeDur;
      durationEl.textContent = duration > 0 ? formatTime(duration) : '--:--';
    }
  }

  /* ------------------------------------------------------------------------
     Smooth Progress Loop (Runs ONLY while audio is actively playing)
     ------------------------------------------------------------------------ */
  function startProgressLoop() {
    if (progressRaf) return;
    const tick = () => {
      if (!state.isPlaying || audioEl.paused) {
        progressRaf = null;
        return;
      }
      if (!state.isScrubbing) {
        updateProgressUI(false);
      }
      progressRaf = requestAnimationFrame(tick);
    };
    progressRaf = requestAnimationFrame(tick);
  }

  function stopProgressLoop() {
    if (progressRaf) {
      cancelAnimationFrame(progressRaf);
      progressRaf = null;
    }
  }

  /* ------------------------------------------------------------------------
     Smooth Volume Fade
     ------------------------------------------------------------------------ */
  function fadeToVolume(toVol, durationMs, onComplete) {
    if (fadeRaf) cancelAnimationFrame(fadeRaf);
    const target = clamp(toVol, 0, 1);

    if (durationMs <= 16) {
      audioEl.volume = target;
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const startVol = audioEl.volume;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min((now - startTime) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      audioEl.volume = clamp(startVol + (target - startVol) * eased, 0, 1);
      if (progress < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
        if (typeof onComplete === 'function') onComplete();
      }
    }

    fadeRaf = requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------------------
     Core Playback Controls
     ------------------------------------------------------------------------ */
  function attemptPlay({ fadeMs = 700, isUserGesture = false, silentFail = true } = {}) {
    if (!state.audioAvailable) {
      if (!silentFail) {
        showToast('فایل موسیقی در مسیر assets/audio/Time.mp3 قرار داده نشده است.');
      }
      return Promise.resolve(false);
    }

    if (isUserGesture) {
      state.userPaused = false;
      state.isDuckedForVideo = false;
    }

    if (state.userPaused && !isUserGesture) {
      updatePlaybackUI();
      return Promise.resolve(false);
    }

    if (fadeRaf) {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = null;
    }

    const targetVol = effectiveVolume();
    audioEl.muted = state.muted;

    if (!audioEl.paused && state.isPlaying) {
      fadeToVolume(targetVol, 220);
      updatePlaybackUI();
      startProgressLoop();
      return Promise.resolve(true);
    }

    if (playInFlight && !isUserGesture) {
      return playInFlight;
    }

    if (audioEl.paused) {
      audioEl.volume = state.muted ? 0 : Math.min(0.05, targetVol);
    }

    const playPromise = audioEl.play();
    if (!playPromise || typeof playPromise.then !== 'function') {
      state.isPlaying = true;
      state.awaitingGesture = false;
      fadeToVolume(targetVol, fadeMs);
      updatePlaybackUI();
      startProgressLoop();
      saveNavState();
      return Promise.resolve(true);
    }

    playInFlight = playPromise
      .then(() => {
        playInFlight = null;
        state.isPlaying = true;
        state.awaitingGesture = false;
        removeGestureUnlockListeners();
        fadeToVolume(targetVol, fadeMs);
        updatePlaybackUI();
        startProgressLoop();
        saveNavState();
        return true;
      })
      .catch(() => {
        playInFlight = null;
        state.isPlaying = false;
        state.awaitingGesture = true;
        stopProgressLoop();
        attachGestureUnlockListeners();
        updatePlaybackUI();
        if (!silentFail) {
          showToast('برای پخش موسیقی یک بار دیگر روی دکمه پخش بزنید.');
        }
        return false;
      });

    return playInFlight;
  }

  function pausePlayback({ fadeMs = 300, markUserPaused = true } = {}) {
    if (markUserPaused) {
      state.userPaused = true;
    }
    stopProgressLoop();

    if (audioEl.paused) {
      state.isPlaying = false;
      updatePlaybackUI();
      saveNavState();
      return;
    }

    fadeToVolume(0, fadeMs, () => {
      audioEl.pause();
      state.isPlaying = false;
      // Restore internal volume level so next play/unmute uses right baseline
      audioEl.volume = effectiveVolume();
      updatePlaybackUI();
      updateProgressUI(true);
      saveNavState();
    });
  }

  function togglePlayPause() {
    if (state.isPlaying && !audioEl.paused) {
      pausePlayback({ fadeMs: 260, markUserPaused: true });
    } else {
      attemptPlay({ fadeMs: 420, isUserGesture: true, silentFail: false });
    }
  }

  function restartTrack() {
    const wasPlaying = state.isPlaying && !audioEl.paused;
    try {
      audioEl.currentTime = 0;
    } catch {
      // Ignore if metadata not ready yet
    }
    state.savedTime = 0;
    state.scrubTime = 0;
    updateProgressUI(true);

    if (wasPlaying) {
      if (audioEl.paused) {
        attemptPlay({ fadeMs: 120, isUserGesture: true, silentFail: true });
      }
      startProgressLoop();
    }
    saveNavState();
  }

  function setVolumePercent(percent, { showBadge = true } = {}) {
    const clampedPct = clamp(Number(percent), 0, 100);
    const nextVol = clampedPct / 100;

    if (fadeRaf) {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = null;
    }

    state.volume = nextVol;
    if (nextVol > 0) {
      state.lastNonZeroVolume = nextVol;
      state.muted = false;
    } else {
      state.muted = true;
    }

    audioEl.muted = state.muted;
    audioEl.volume = effectiveVolume();

    updateVolumeUI({ showActivePercent: showBadge });
    savePrefs();
  }

  function toggleMute() {
    if (fadeRaf) {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = null;
    }

    if (state.muted || state.volume === 0) {
      state.muted = false;
      if (state.volume <= 0.01) {
        state.volume = state.lastNonZeroVolume > 0.05 ? state.lastNonZeroVolume : DEFAULT_VOLUME;
      }
    } else {
      state.muted = true;
    }

    audioEl.muted = state.muted;
    audioEl.volume = effectiveVolume();

    updateVolumeUI({ showActivePercent: true });
    savePrefs();
  }

  function seekFromSliderValue(val) {
    const duration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 0;
    if (!duration) return;
    const ratio = clamp(Number(val) / 1000, 0, 1);
    const targetTime = ratio * duration;
    state.scrubTime = targetTime;
    updateProgressUI(true);
  }

  function commitSeek() {
    const duration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 0;
    if (duration > 0) {
      try {
        audioEl.currentTime = clamp(state.scrubTime, 0, Math.max(0, duration - 0.1));
      } catch {
        // Ignore seek errors
      }
      state.savedTime = audioEl.currentTime;
    }
    state.isScrubbing = false;
    updateProgressUI(true);
    saveNavState();
  }

  /* ------------------------------------------------------------------------
     Autoplay Gesture Unlock (Clean, Respects Browser Policies)
     ------------------------------------------------------------------------ */
  let gestureListenersAttached = false;

  function onFirstPermittedGesture(e) {
    // Let direct player clicks handle themselves without double-triggering
    if (musicDock.contains(e.target)) return;
    if (state.userPaused) {
      removeGestureUnlockListeners();
      return;
    }
    attemptPlay({ fadeMs: 850, isUserGesture: true, silentFail: true });
  }

  function attachGestureUnlockListeners() {
    if (gestureListenersAttached) return;
    gestureListenersAttached = true;
    window.addEventListener('pointerdown', onFirstPermittedGesture, { capture: true, passive: true });
    window.addEventListener('mousedown', onFirstPermittedGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onFirstPermittedGesture, { capture: true, passive: true });
    window.addEventListener('click', onFirstPermittedGesture, { capture: true, passive: true });
    window.addEventListener('pointerup', onFirstPermittedGesture, { capture: true, passive: true });
    window.addEventListener('touchend', onFirstPermittedGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onFirstPermittedGesture, { capture: true, passive: true });
  }

  function removeGestureUnlockListeners() {
    if (!gestureListenersAttached) return;
    gestureListenersAttached = false;
    window.removeEventListener('pointerdown', onFirstPermittedGesture, { capture: true });
    window.removeEventListener('mousedown', onFirstPermittedGesture, { capture: true });
    window.removeEventListener('touchstart', onFirstPermittedGesture, { capture: true });
    window.removeEventListener('click', onFirstPermittedGesture, { capture: true });
    window.removeEventListener('pointerup', onFirstPermittedGesture, { capture: true });
    window.removeEventListener('touchend', onFirstPermittedGesture, { capture: true });
    window.removeEventListener('keydown', onFirstPermittedGesture, { capture: true });
  }

  /* ------------------------------------------------------------------------
     Restore Timestamp Across Page Navigation
     ------------------------------------------------------------------------ */
  function applySavedTimestamp() {
    if (!initialNav || typeof initialNav.currentTime !== 'number') return;

    const elapsedSec =
      initialNav.wasPlaying && !initialNav.userPaused
        ? clamp((Date.now() - (initialNav.savedAt || Date.now())) / 1000, 0, 4)
        : 0;
    const targetTime = Math.max(0, initialNav.currentTime + elapsedSec);

    const seek = () => {
      try {
        if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
          audioEl.currentTime = targetTime % audioEl.duration;
        } else if (targetTime > 0) {
          audioEl.currentTime = targetTime;
        }
        state.savedTime = audioEl.currentTime;
      } catch {
        // Ignore seek errors
      }
      updateProgressUI(true);
    };

    if (audioEl.readyState >= 1) {
      seek();
    } else {
      audioEl.addEventListener('loadedmetadata', seek, { once: true });
    }
  }

  /* ------------------------------------------------------------------------
     Bind UI Events
     ------------------------------------------------------------------------ */
  playPauseBtn.addEventListener('click', togglePlayPause);
  restartBtn.addEventListener('click', restartTrack);
  restartMobileBtn.addEventListener('click', restartTrack);
  muteBtn.addEventListener('click', toggleMute);

  expandBtn.addEventListener('click', () => {
    state.isMobileExpanded = !state.isMobileExpanded;
    playerRoot.classList.toggle('is-expanded', state.isMobileExpanded);
    expandBtn.setAttribute('aria-expanded', String(state.isMobileExpanded));
    expandBtn.setAttribute(
      'aria-label',
      state.isMobileExpanded ? 'بستن تنظیمات موسیقی' : 'گشودن تنظیمات موسیقی'
    );
  });

  function updateSfxUI({ showActivePercent = false } = {}) {
    if (!sfxBtn || !sfxInput || !sfxFill || !sfxThumb || !sfxPercentEl) return;
    const engine = window.SfxEngine;
    const enabled = engine ? engine.isEnabled() : false;
    const pct = engine && enabled ? Math.round(engine.getVolume() * 100) : 0;

    playerRoot.classList.toggle('is-sfx-off', !enabled || pct === 0);
    sfxBtn.setAttribute('aria-pressed', String(enabled && pct > 0));
    sfxInput.value = String(pct);
    sfxFill.style.width = `${pct}%`;
    sfxThumb.style.left = `${pct}%`;
    sfxPercentEl.textContent = `${pct}%`;

    if (showActivePercent) {
      sfxPercentEl.classList.add('is-adjusting');
      clearTimeout(sfxBadgeTimer);
      sfxBadgeTimer = setTimeout(() => {
        sfxPercentEl.classList.remove('is-adjusting');
      }, 1000);
    }
  }

  // Separate SFX controls
  if (sfxBtn && sfxInput) {
    sfxBtn.addEventListener('click', () => {
      if (!window.SfxEngine) return;
      const next = !window.SfxEngine.isEnabled();
      window.SfxEngine.setEnabled(next);
      updateSfxUI({ showActivePercent: true });
      if (next) window.SfxEngine.play('click');
    });

    sfxInput.addEventListener('input', (e) => {
      if (!window.SfxEngine) return;
      const pct = clamp(Number(e.target.value), 0, 100);
      window.SfxEngine.setVolume(pct / 100);
      updateSfxUI({ showActivePercent: true });
    });

    sfxInput.addEventListener('change', () => {
      if (window.SfxEngine && window.SfxEngine.isEnabled()) {
        window.SfxEngine.play('click');
      }
    });
  }

  // Volume Slider (smooth live adjustment)
  volInput.addEventListener('input', (e) => {
    setVolumePercent(e.target.value, { showBadge: true });
  });

  // Progress Seek Bar (smooth click, drag, touch, and keyboard support)
  const beginScrub = () => {
    state.isScrubbing = true;
    state.scrubTime = Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : state.savedTime;
    playerRoot.classList.add('is-scrubbing');
  };

  seekInput.addEventListener('pointerdown', beginScrub, { passive: true });
  seekInput.addEventListener('mousedown', beginScrub, { passive: true });
  seekInput.addEventListener('touchstart', beginScrub, { passive: true });

  seekInput.addEventListener('input', (e) => {
    state.isScrubbing = true;
    seekFromSliderValue(e.target.value);
  });

  seekInput.addEventListener('change', (e) => {
    seekFromSliderValue(e.target.value);
    commitSeek();
    playerRoot.classList.remove('is-scrubbing');
  });

  window.addEventListener('pointerup', () => {
    if (state.isScrubbing) {
      seekFromSliderValue(seekInput.value);
      commitSeek();
      playerRoot.classList.remove('is-scrubbing');
    }
  });

  /* ------------------------------------------------------------------------
     Audio Element Lifecycle & Persistence Events
     ------------------------------------------------------------------------ */
  const sourceEl = audioEl.querySelector('source');
  if (sourceEl) {
    if (!sourceEl.getAttribute('src') || !sourceEl.getAttribute('src').includes('Time.mp3')) {
      sourceEl.setAttribute('src', AUDIO_SRC);
      audioEl.load();
    }
    sourceEl.addEventListener('error', () => {
      state.audioAvailable = false;
      state.isPlaying = false;
      stopProgressLoop();
      updatePlaybackUI();
    });
  }

  audioEl.addEventListener('error', () => {
    state.audioAvailable = false;
    state.isPlaying = false;
    stopProgressLoop();
    updatePlaybackUI();
  });

  audioEl.addEventListener('loadedmetadata', () => {
    state.audioAvailable = true;
    updateProgressUI(true);
  });

  audioEl.addEventListener('durationchange', () => {
    updateProgressUI(true);
  });

  audioEl.addEventListener('canplay', () => {
    state.audioAvailable = true;
    updateProgressUI(false);
    // Retry autoplay once buffer is ready if still idle and not explicitly paused
    if (!state.isPlaying && audioEl.paused && !state.userPaused && !playInFlight) {
      attemptPlay({ fadeMs: 900, isUserGesture: false, silentFail: true });
    }
  });

  audioEl.addEventListener('timeupdate', () => {
    if (!state.isScrubbing && !progressRaf) {
      updateProgressUI(false);
    }
  });

  audioEl.addEventListener('play', () => {
    state.isPlaying = true;
    updatePlaybackUI();
    startProgressLoop();
  });

  audioEl.addEventListener('pause', () => {
    state.isPlaying = false;
    stopProgressLoop();
    updatePlaybackUI();
    updateProgressUI(true);
  });

  // Periodic navigation checkpoint & page-leave flush
  window.setInterval(() => {
    if (state.isPlaying && !audioEl.paused) {
      saveNavState();
    }
  }, 1000);

  window.addEventListener('pagehide', saveNavState);
  window.addEventListener('beforeunload', saveNavState);

  /* ------------------------------------------------------------------------
     Initialize State & Attempt Autoplay
     ------------------------------------------------------------------------ */
  audioEl.muted = state.muted;
  audioEl.volume = effectiveVolume();

  updateVolumeUI({ showActivePercent: false });
  updateSfxUI({ showActivePercent: false });
  updatePlaybackUI();
  updateProgressUI(true);
  applySavedTimestamp();

  // Attempt immediate autoplay unless user explicitly paused on a previous page
  if (state.userPaused) {
    audioEl.pause();
    state.isPlaying = false;
    updatePlaybackUI();
  } else if (!audioEl.paused && !audioEl.ended) {
    // Native <audio autoplay> already succeeded before script execution
    state.isPlaying = true;
    state.awaitingGesture = false;
    audioEl.volume = effectiveVolume();
    updatePlaybackUI();
    startProgressLoop();
  } else {
    const resumingFromNav = Boolean(!isFreshHomeEntry && initialNav && initialNav.wasPlaying);
    attemptPlay({
      fadeMs: resumingFromNav ? 360 : 900,
      isUserGesture: false,
      silentFail: true,
    });

    // Retry once on window load in case audio buffer wasn't ready at init
    window.addEventListener(
      'load',
      () => {
        if (!state.isPlaying && audioEl.paused && !state.userPaused && !playInFlight) {
          attemptPlay({ fadeMs: 850, isUserGesture: false, silentFail: true });
        }
      },
      { once: true }
    );
  }

  /* ------------------------------------------------------------------------
     Public API (Maintains Compatibility with script.js & birthday.js)
     ------------------------------------------------------------------------ */
  window.AudioManager = {
    start: ({ forceFromEntry = false } = {}) => {
      if (state.userPaused && !forceFromEntry) return Promise.resolve(false);
      return attemptPlay({
        fadeMs: 900,
        isUserGesture: forceFromEntry,
        silentFail: true,
      });
    },
    toggle: togglePlayPause,
    toggleMute,
    restart: restartTrack,
    setVolume: (pct) => setVolumePercent(pct, { showBadge: false }),
    duckForVideo: () => {
      if (state.isPlaying && !audioEl.paused) {
        state.isDuckedForVideo = true;
        pausePlayback({ fadeMs: 280, markUserPaused: false });
      }
    },
    restoreAfterVideo: () => {
      if (fadeRaf) {
        cancelAnimationFrame(fadeRaf);
        fadeRaf = null;
      }
      if ((state.isDuckedForVideo || audioEl.paused) && !state.userPaused) {
        state.isDuckedForVideo = false;
        attemptPlay({ fadeMs: 650, isUserGesture: true, silentFail: true });
      }
    },
    prepareForNavigation: saveNavState,
    isMuted: () => state.muted,
    isPlaying: () => state.isPlaying && !audioEl.paused,
  };
})();
