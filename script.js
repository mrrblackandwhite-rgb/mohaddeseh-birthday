(() => {
  'use strict';

  /* =========================================================================
     DOM References
     ========================================================================= */
  const body = document.body;
  const entryVeil = document.getElementById('entryVeil');
  const enterBtn = document.getElementById('enterBtn');
  const mainExperience = document.getElementById('mainExperience');
  const birthdayView = document.getElementById('birthdayView');
  const backToStartLink = document.getElementById('backToStartLink');

  const heroBgImg = document.getElementById('heroBgImg');
  const heroBgVideo = document.getElementById('heroBgVideo');

  const surpriseVideo = document.getElementById('surpriseVideo');
  const miniCinema = document.getElementById('miniCinema');
  const cinemaPlayBtn = document.getElementById('cinemaPlayBtn');
  const cinemaStage = document.getElementById('cinemaStage');
  const minimalStatCode = document.getElementById('minimalStatCode');
  const minimalStatTag = document.getElementById('minimalStatTag');
  const minimalStatTitle = document.getElementById('minimalStatTitle');
  const minimalStatValue = document.getElementById('minimalStatValue');
  const minimalStatCaption = document.getElementById('minimalStatCaption');
  const cinemaCounter = document.getElementById('cinemaCounter');
  const cinemaProgressBar = document.getElementById('cinemaProgressBar');
  const cinemaPrevBtn = document.getElementById('cinemaPrevBtn');
  const cinemaPauseBtn = document.getElementById('cinemaPauseBtn');
  const cinemaNextBtn = document.getElementById('cinemaNextBtn');
  const cinemaReplayBtn = document.getElementById('cinemaReplayBtn');
  const loadCustomVideoBtn = document.getElementById('loadCustomVideoBtn');
  const customVideoInput = document.getElementById('customVideoInput');

  const glassCards = Array.from(document.querySelectorAll('.glass-card'));

  const finaleSection = document.getElementById('finale');
  const lanternTrigger = document.getElementById('lanternTrigger');
  const portalCtaBtn = document.getElementById('portalCtaBtn');
  const lanternHint = document.getElementById('lanternHint');
  const portalTransition = document.getElementById('portalTransition');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOME_TITLE = 'برای محدثه — نوری در شب';
  const BIRTHDAY_TITLE = 'تولدت مبارک، محدثه ✦';

  /* =========================================================================
     1. Entry Veil Transition (گشودن نور)
     ========================================================================= */
  function enterSanctuary({ instant = false } = {}) {
    if (body.classList.contains('has-entered')) return;

    if (window.AudioManager) {
      window.AudioManager.start({ forceFromEntry: !instant });
    }

    if (entryVeil) {
      if (instant) {
        entryVeil.style.display = 'none';
        entryVeil.setAttribute('aria-hidden', 'true');
      } else {
        entryVeil.classList.add('is-exiting');
        entryVeil.setAttribute('aria-hidden', 'true');
        setTimeout(() => {
          entryVeil.style.display = 'none';
        }, 1450);
      }
    }

    window.scrollTo(0, 0);
    body.classList.remove('is-locked');
    body.classList.add('has-entered');

    if (mainExperience && body.dataset.activeView !== 'birthday') {
      mainExperience.setAttribute('aria-hidden', 'false');
    }
  }

  if (enterBtn) {
    enterBtn.addEventListener('click', () => {
      if (window.SfxEngine) {
        window.SfxEngine.play('click');
        window.SfxEngine.play('whoosh');
      }
      enterSanctuary({ instant: false });
    });
  }

  /* =========================================================================
     2. Hero Atmospheric Media Handling (Image + Optional 10s Looping Video)
     ========================================================================= */
  if (heroBgImg) {
    const showImg = () => heroBgImg.classList.add('is-loaded');
    if (heroBgImg.complete && heroBgImg.naturalWidth > 0) {
      showImg();
    } else {
      heroBgImg.addEventListener('load', showImg);
      heroBgImg.addEventListener('error', () => {
        heroBgImg.style.display = 'none';
      });
    }
  }

  if (heroBgVideo) {
    const heroVideoSource = heroBgVideo.querySelector('source');
    const hideHeroVideo = () => {
      heroBgVideo.style.display = 'none';
    };

    heroBgVideo.addEventListener('playing', () => {
      heroBgVideo.classList.add('is-playing');
    });
    heroBgVideo.addEventListener('error', hideHeroVideo);
    if (heroVideoSource) {
      heroVideoSource.addEventListener('error', hideHeroVideo);
    }
  }

  /* =========================================================================
     3. Minimal One-Statistic-At-A-Time Annual Report (9 Casual Reports)
     ========================================================================= */
  const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function toPersianDigits(input) {
    return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
  }

  function formatPersianNumber(n) {
    const formatted = Math.round(n).toLocaleString('en-US').replace(/,/g, '٬');
    return toPersianDigits(formatted);
  }

  const REPORT_ITEMS = Array.isArray(window.ANNUAL_REPORT_ITEMS)
    ? window.ANNUAL_REPORT_ITEMS
    : [];
  const STAT_GAP_MS = 650;

  if (surpriseVideo && miniCinema && REPORT_ITEMS.length > 0) {
    const videoSource = surpriseVideo.querySelector('source');
    let hasRealVideo = false;
    let itemIdx = 0;
    let itemTimer = null;
    let swapTimer = null;
    let counterRaf = null;
    let progressRaf = null;
    let itemStartTime = 0;
    let itemElapsedBeforePause = 0;
    let isCinemaPlaying = false;
    let isCinemaPaused = false;

    const showMiniCinema = () => {
      if (hasRealVideo) return;
      surpriseVideo.classList.add('is-missing');
      miniCinema.classList.add('is-visible');
    };

    const showRealVideo = () => {
      hasRealVideo = true;
      stopCinema();
      surpriseVideo.classList.remove('is-missing');
      miniCinema.classList.remove('is-visible');
    };

    surpriseVideo.addEventListener('loadedmetadata', showRealVideo);
    surpriseVideo.addEventListener('canplay', showRealVideo);
    surpriseVideo.addEventListener('error', showMiniCinema);
    if (videoSource) {
      videoSource.addEventListener('error', showMiniCinema);
    }

    setTimeout(() => {
      if (surpriseVideo.readyState === 0 && !hasRealVideo) {
        showMiniCinema();
      }
    }, 750);

    // Duck background music ONLY when a custom MP4 video with its own audio plays
    surpriseVideo.addEventListener('play', () => {
      if (window.AudioManager) window.AudioManager.duckForVideo();
    });
    const restoreAfterRealVideo = () => {
      if (window.AudioManager) window.AudioManager.restoreAfterVideo();
    };
    surpriseVideo.addEventListener('pause', restoreAfterRealVideo);
    surpriseVideo.addEventListener('ended', restoreAfterRealVideo);

    function clearCinemaTimers() {
      clearTimeout(itemTimer);
      clearTimeout(swapTimer);
      if (counterRaf) cancelAnimationFrame(counterRaf);
      counterRaf = null;
      if (progressRaf) cancelAnimationFrame(progressRaf);
      progressRaf = null;
    }

    function stopCinema() {
      clearCinemaTimers();
      isCinemaPlaying = false;
      isCinemaPaused = false;
      miniCinema.classList.remove('is-playing');
    }

    function animateCounter(el, targetValue, prefix = '', suffix = '') {
      if (prefersReducedMotion || targetValue <= 1) {
        el.textContent = `${prefix}${formatPersianNumber(targetValue)}${suffix}`;
        return;
      }
      const durationMs = 1150;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = Math.max(0, Math.round(targetValue * eased));
        el.textContent = `${prefix}${formatPersianNumber(current)}${suffix}`;
        if (t < 1) {
          counterRaf = requestAnimationFrame(step);
        } else {
          counterRaf = null;
        }
      };
      counterRaf = requestAnimationFrame(step);
    }

    function updateProgressBar() {
      if (!isCinemaPlaying || isCinemaPaused) return;
      const item = REPORT_ITEMS[itemIdx];
      const elapsed = itemElapsedBeforePause + (performance.now() - itemStartTime);
      const frac = Math.min(1, elapsed / item.duration);
      const totalPct = ((itemIdx + frac) / REPORT_ITEMS.length) * 100;
      if (cinemaProgressBar) {
        cinemaProgressBar.style.width = `${totalPct.toFixed(2)}%`;
      }
      if (frac < 1) {
        progressRaf = requestAnimationFrame(updateProgressBar);
      }
    }

    function renderStat(index, { autoAdvance = true, immediate = false } = {}) {
      clearCinemaTimers();
      itemIdx = Math.max(0, Math.min(REPORT_ITEMS.length - 1, index));
      const item = REPORT_ITEMS[itemIdx];
      const isLast = itemIdx === REPORT_ITEMS.length - 1;
      const transitionWait = immediate || prefersReducedMotion ? 160 : STAT_GAP_MS;

      if (cinemaStage) cinemaStage.classList.add('is-switching');

      swapTimer = setTimeout(() => {
        const totalStr = toPersianDigits(String(REPORT_ITEMS.length).padStart(2, '0'));
        const curStr = toPersianDigits(String(itemIdx + 1).padStart(2, '0'));

        if (cinemaCounter) cinemaCounter.textContent = `${curStr} / ${totalStr}`;
        if (minimalStatCode) minimalStatCode.textContent = item.code || '';
        if (minimalStatTag) minimalStatTag.textContent = item.tag || '';
        if (minimalStatTitle) minimalStatTitle.textContent = item.title || '';
        if (minimalStatCaption) minimalStatCaption.textContent = item.caption || '';

        if (minimalStatValue) {
          const hasNumeric = item.value !== undefined && item.value !== null;
          minimalStatValue.classList.toggle('is-symbol', Boolean(item.isSymbol));
          minimalStatValue.classList.toggle('is-phrase', !hasNumeric && !item.isSymbol);

          if (hasNumeric) {
            minimalStatValue.textContent = `${item.prefix || ''}۰${item.suffix || ''}`;
            animateCounter(minimalStatValue, Number(item.value), item.prefix || '', item.suffix || '');
          } else {
            minimalStatValue.textContent = item.displayText || '';
          }
        }

        if (cinemaStage) cinemaStage.classList.remove('is-switching');
        if (window.SfxEngine) window.SfxEngine.play('statTick');
      }, transitionWait);

      if (cinemaReplayBtn) cinemaReplayBtn.classList.toggle('is-hidden', !isLast);
      if (cinemaPauseBtn) {
        cinemaPauseBtn.textContent = isCinemaPaused ? 'ادامه' : 'مکث';
        cinemaPauseBtn.classList.toggle('is-hidden', false);
      }

      itemElapsedBeforePause = 0;
      itemStartTime = performance.now();

      if (autoAdvance && !isCinemaPaused) {
        progressRaf = requestAnimationFrame(updateProgressBar);
        itemTimer = setTimeout(() => {
          if (!isLast) {
            renderStat(itemIdx + 1, { autoAdvance: true });
          } else {
            if (cinemaProgressBar) cinemaProgressBar.style.width = '100%';
            if (cinemaPauseBtn) cinemaPauseBtn.classList.add('is-hidden');
          }
        }, item.duration + transitionWait);
      } else if (cinemaProgressBar) {
        cinemaProgressBar.style.width = `${((itemIdx + 0.05) / REPORT_ITEMS.length) * 100}%`;
      }
    }

    function startMiniCinema() {
      if (window.SfxEngine) window.SfxEngine.play('click');
      isCinemaPlaying = true;
      isCinemaPaused = false;
      miniCinema.classList.add('is-playing');
      if (cinemaStage) cinemaStage.setAttribute('aria-hidden', 'false');
      renderStat(0, { autoAdvance: true, immediate: true });
    }

    if (cinemaPlayBtn) {
      cinemaPlayBtn.addEventListener('click', startMiniCinema);
    }

    if (cinemaPrevBtn) {
      cinemaPrevBtn.addEventListener('click', () => {
        if (window.SfxEngine) window.SfxEngine.play('click');
        isCinemaPaused = false;
        renderStat(itemIdx > 0 ? itemIdx - 1 : 0, { autoAdvance: true });
      });
    }

    if (cinemaNextBtn) {
      cinemaNextBtn.addEventListener('click', () => {
        if (window.SfxEngine) window.SfxEngine.play('click');
        isCinemaPaused = false;
        const next = itemIdx < REPORT_ITEMS.length - 1 ? itemIdx + 1 : 0;
        renderStat(next, { autoAdvance: true });
      });
    }

    if (cinemaPauseBtn) {
      cinemaPauseBtn.addEventListener('click', () => {
        if (!isCinemaPlaying) return;
        if (window.SfxEngine) window.SfxEngine.play('click');
        const item = REPORT_ITEMS[itemIdx];
        if (!isCinemaPaused) {
          isCinemaPaused = true;
          itemElapsedBeforePause += performance.now() - itemStartTime;
          clearCinemaTimers();
          cinemaPauseBtn.textContent = 'ادامه';
        } else {
          isCinemaPaused = false;
          cinemaPauseBtn.textContent = 'مکث';
          const remaining = Math.max(900, item.duration - itemElapsedBeforePause);
          itemStartTime = performance.now();
          progressRaf = requestAnimationFrame(updateProgressBar);
          itemTimer = setTimeout(() => {
            if (itemIdx < REPORT_ITEMS.length - 1) {
              renderStat(itemIdx + 1, { autoAdvance: true });
            } else if (cinemaProgressBar) {
              cinemaProgressBar.style.width = '100%';
            }
          }, remaining);
        }
      });
    }

    if (cinemaReplayBtn) {
      cinemaReplayBtn.addEventListener('click', () => {
        if (window.SfxEngine) window.SfxEngine.play('click');
        isCinemaPaused = false;
        renderStat(0, { autoAdvance: true, immediate: true });
      });
    }

    if (loadCustomVideoBtn && customVideoInput) {
      loadCustomVideoBtn.addEventListener('click', () => customVideoInput.click());
      customVideoInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        surpriseVideo.src = url;
        surpriseVideo.load();
        showRealVideo();
        surpriseVideo.play().catch(() => {});
      });
    }
  }

  /* =========================================================================
     3.5 Aparat Embedded Video (Piper — Video by Mr. Rad) + Music Ducking
     ========================================================================= */
  const piperSection = document.getElementById('piperSanctuary');
  const aparatFrame = document.getElementById('aparatVideoFrame');
  const aparatResumeMusicBtn = document.getElementById('aparatResumeMusicBtn');

  if (aparatFrame) {
    let aparatPlaying = false;

    const pauseMusicForAparat = () => {
      if (aparatPlaying) return;
      if (window.AudioManager && window.AudioManager.isPlaying()) {
        aparatPlaying = true;
        window.AudioManager.duckForVideo();
        if (aparatResumeMusicBtn) {
          aparatResumeMusicBtn.classList.remove('is-hidden');
        }
      }
    };

    const restoreMusicAfterAparat = () => {
      if (!aparatPlaying) return;
      aparatPlaying = false;
      if (aparatResumeMusicBtn) {
        aparatResumeMusicBtn.classList.add('is-hidden');
      }
      if (window.AudioManager) {
        window.AudioManager.restoreAfterVideo();
      }
    };

    // Detect user clicking/tapping inside cross-origin Aparat iframe to start playback
    window.addEventListener('blur', () => {
      setTimeout(() => {
        if (document.activeElement === aparatFrame) {
          pauseMusicForAparat();
        }
      }, 0);
    });

    // Automatically restore music when user returns focus back to the main page after stopping/watching Aparat
    window.addEventListener('focus', () => {
      if (aparatPlaying) {
        restoreMusicAfterAparat();
      }
    });

    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!aparatPlaying) return;
        if (e.target && e.target.closest && e.target.closest('#musicDock')) return;
        if (e.target !== aparatFrame) {
          restoreMusicAfterAparat();
        }
      },
      { passive: true }
    );

    // Listen for any postMessage playback events from Aparat player if emitted
    window.addEventListener('message', (event) => {
      if (!event.origin || !event.origin.includes('aparat.com')) return;
      const payload = typeof event.data === 'string' ? event.data.toLowerCase() : JSON.stringify(event.data || '').toLowerCase();
      if (payload.includes('play') && !payload.includes('pause')) {
        pauseMusicForAparat();
      } else if (payload.includes('pause') || payload.includes('ended') || payload.includes('stop')) {
        restoreMusicAfterAparat();
      }
    });

    // Manual one-tap restore pill if user pauses inside iframe and stays on section
    if (aparatResumeMusicBtn) {
      aparatResumeMusicBtn.addEventListener('click', () => {
        if (window.SfxEngine) window.SfxEngine.play('click');
        restoreMusicAfterAparat();
      });
    }

    // Automatically restore background music if user scrolls away from the video section
    if (piperSection && 'IntersectionObserver' in window) {
      const aparatObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting && aparatPlaying) {
              restoreMusicAfterAparat();
            }
          });
        },
        { threshold: 0.05 }
      );
      aparatObserver.observe(piperSection);
    }
  }

  /* =========================================================================
     4. Interactive Philosophical Glass Cards (Hover + Click/Tap + Keyboard)
     ========================================================================= */
  glassCards.forEach((card) => {
    const cueText = card.querySelector('.card-cue-text');

    const toggleCard = () => {
      const nextOpen = !card.classList.contains('is-open');
      card.classList.toggle('is-open', nextOpen);
      card.setAttribute('aria-expanded', String(nextOpen));
      if (cueText) {
        cueText.textContent = nextOpen ? 'گشوده شد' : 'گشودنِ نوشته';
      }
      if (window.SfxEngine) window.SfxEngine.play('click');
    };

    card.addEventListener('click', toggleCard);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleCard();
      }
    });
  });

  /* =========================================================================
     5. Scroll Reveal Observer (Home View)
     ========================================================================= */
  const homeRevealEls = mainExperience
    ? mainExperience.querySelectorAll('.reveal-on-scroll')
    : document.querySelectorAll('.reveal-on-scroll');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );
    homeRevealEls.forEach((el) => observer.observe(el));
  } else {
    homeRevealEls.forEach((el) => el.classList.add('is-revealed'));
  }

  /* =========================================================================
     6. Single-Document SPA View Switching (Zero Audio Interruption!)
     ========================================================================= */
  let isTransitioning = false;

  function showView(viewName, { updateHash = true } = {}) {
    const isBirthday = viewName === 'birthday';
    body.dataset.activeView = isBirthday ? 'birthday' : 'home';
    body.classList.toggle('birthday-page', isBirthday);

    if (mainExperience) {
      mainExperience.classList.toggle('is-view-hidden', isBirthday);
      mainExperience.hidden = isBirthday;
      mainExperience.setAttribute('aria-hidden', String(isBirthday));
    }

    if (birthdayView) {
      birthdayView.classList.toggle('is-view-hidden', !isBirthday);
      birthdayView.hidden = !isBirthday;
      birthdayView.setAttribute('aria-hidden', String(!isBirthday));
    }

    document.title = isBirthday ? BIRTHDAY_TITLE : HOME_TITLE;
    window.scrollTo(0, 0);

    if (updateHash) {
      const targetHash = isBirthday ? '#birthday' : '#home';
      if (window.location.hash !== targetHash) {
        try {
          window.history.pushState({ view: viewName }, '', targetHash);
        } catch {
          window.location.hash = targetHash;
        }
      }
    }

    if (isBirthday && window.BirthdayView) {
      window.BirthdayView.activate();
    } else if (!isBirthday) {
      body.classList.remove('bday-ready');
      if (window.NightCanvas) {
        window.NightCanvas.convergeToCenter(false);
        window.NightCanvas.setBoost(1);
      }
      if (finaleSection) finaleSection.classList.remove('is-lit');
      body.classList.remove('lantern-lit');
      if (lanternHint) {
        lanternHint.textContent = 'بر این نور لمس کن — شگفتیِ اصلی آن‌سوی این دروازه است';
      }
    }
  }

  function resetPortalClasses() {
    if (!portalTransition) return;
    portalTransition.classList.remove('is-active', 'stage-1', 'stage-1-out', 'stage-2', 'stage-3', 'is-exiting');
    portalTransition.setAttribute('aria-hidden', 'true');
  }

  /**
   * Slow, Readable 4-Beat Celestial Portal Transition -> Birthday View
   * Keeps the single <audio id="ambientAudio"> alive with ZERO interruption.
   */
  function launchBirthdayPortal(triggerEl) {
    if (isTransitioning || !birthdayView) return;
    isTransitioning = true;

    if (finaleSection) {
      finaleSection.classList.add('is-lit');
    }
    body.classList.add('lantern-lit');

    if (lanternTrigger) {
      lanternTrigger.setAttribute('aria-expanded', 'true');
    }
    if (lanternHint) {
      lanternHint.textContent = 'دروازه‌ی نور گشوده شد...';
    }

    if (window.NightCanvas && triggerEl) {
      const rect = triggerEl.getBoundingClientRect();
      window.NightCanvas.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 52);
      window.NightCanvas.setBoost(1.85);
      window.NightCanvas.convergeToCenter(true);
    }

    // Ensure background music is active if not paused (never restarts it!)
    if (window.AudioManager) {
      window.AudioManager.restoreAfterVideo();
      window.AudioManager.start();
    }

    if (window.SfxEngine) {
      window.SfxEngine.play('reveal');
    }

    const completeIntoBirthday = () => {
      showView('birthday', { updateHash: true });
      if (window.NightCanvas) {
        window.NightCanvas.convergeToCenter(false);
        window.NightCanvas.setBoost(1.15);
      }
      if (portalTransition) {
        portalTransition.classList.add('is-exiting');
        setTimeout(() => {
          resetPortalClasses();
          isTransitioning = false;
        }, 1250);
      } else {
        isTransitioning = false;
      }
    };

    if (!portalTransition) {
      setTimeout(completeIntoBirthday, 500);
      return;
    }

    if (prefersReducedMotion) {
      portalTransition.classList.add('is-active', 'stage-1');
      portalTransition.setAttribute('aria-hidden', 'false');
      setTimeout(() => {
        portalTransition.classList.add('stage-1-out');
      }, 1500);
      setTimeout(() => {
        portalTransition.classList.add('stage-2');
      }, 1900);
      setTimeout(completeIntoBirthday, 3700);
      return;
    }

    // Beat 1: Lantern blooms -> Portal opens -> Primary message holds comfortably (2.75s)
    setTimeout(() => {
      portalTransition.classList.add('is-active', 'stage-1');
      portalTransition.setAttribute('aria-hidden', 'false');
      if (window.SfxEngine) window.SfxEngine.play('whoosh');
    }, 650);

    // Deliberate quiet breath pause between consecutive messages (0.75s)
    setTimeout(() => {
      portalTransition.classList.add('stage-1-out');
    }, 3400);

    // Beat 2: Horizon light draws -> Secondary message holds comfortably (3.05s)
    setTimeout(() => {
      portalTransition.classList.add('stage-2');
      if (window.NightCanvas) {
        window.NightCanvas.burst(window.innerWidth / 2, window.innerHeight / 2, 40);
      }
    }, 4150);

    // Beat 3: Warm golden bloom swells -> Swap view seamlessly without interrupting Phoenix.mp3
    setTimeout(() => {
      portalTransition.classList.add('stage-3');
      if (window.SfxEngine) window.SfxEngine.play('whoosh');
    }, 7200);

    setTimeout(completeIntoBirthday, 8150);
  }

  if (lanternTrigger) {
    lanternTrigger.addEventListener('click', () => launchBirthdayPortal(lanternTrigger));
  }

  if (portalCtaBtn) {
    portalCtaBtn.addEventListener('click', () => launchBirthdayPortal(lanternTrigger || portalCtaBtn));
  }

  // Smooth SPA return from Birthday View back to Home View (zero audio interruption)
  if (backToStartLink && birthdayView) {
    backToStartLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (isTransitioning) return;
      isTransitioning = true;
      if (window.SfxEngine) window.SfxEngine.play('whoosh');

      if (portalTransition && !prefersReducedMotion) {
        portalTransition.classList.add('is-active', 'stage-3');
        portalTransition.setAttribute('aria-hidden', 'false');
        setTimeout(() => {
          enterSanctuary({ instant: true });
          showView('home', { updateHash: true });
          portalTransition.classList.add('is-exiting');
          setTimeout(() => {
            resetPortalClasses();
            isTransitioning = false;
          }, 850);
        }, 550);
      } else {
        enterSanctuary({ instant: true });
        showView('home', { updateHash: true });
        isTransitioning = false;
      }
    });
  }

  // Safe in-page smooth scrolling for Home View anchors (prevents hash route collisions)
  if (mainExperience) {
    mainExperience.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const targetId = (link.getAttribute('href') || '').slice(1);
        if (!targetId) return;
        const targetEl = mainExperience.querySelector(`#${CSS.escape(targetId)}`);
        if (!targetEl) return;
        e.preventDefault();
        targetEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      });
    });
  }

  // Support browser Back/Forward & direct #birthday / #letterSection / #home URLs without reloading audio
  const BIRTHDAY_HASHES = new Set([
    '#birthday',
    '#birthdayhero',
    '#lettersection',
    '#friendssection',
    '#creatorsignature',
  ]);

  function syncFromLocation() {
    const rawHash = window.location.hash || '';
    const hash = rawHash.toLowerCase();
    const skipEntry = new URLSearchParams(window.location.search).get('skipEntry') === '1';

    if (BIRTHDAY_HASHES.has(hash) && birthdayView) {
      enterSanctuary({ instant: true });
      if (body.dataset.activeView !== 'birthday') {
        showView('birthday', { updateHash: false });
      }
      if (hash !== '#birthday') {
        const targetId = rawHash.slice(1);
        const targetEl = birthdayView.querySelector(`#${CSS.escape(targetId)}`) || document.getElementById(targetId);
        if (targetEl) {
          requestAnimationFrame(() => {
            targetEl.scrollIntoView({
              behavior: prefersReducedMotion ? 'auto' : 'smooth',
              block: 'start',
            });
          });
        }
      }
    } else if (hash === '#home' || skipEntry) {
      enterSanctuary({ instant: true });
      showView('home', { updateHash: false });
    } else if (hash === '' && body.dataset.activeView === 'birthday') {
      showView('home', { updateHash: false });
    }
  }

  window.addEventListener('popstate', syncFromLocation);
  window.addEventListener('hashchange', syncFromLocation);
  syncFromLocation();
})();
