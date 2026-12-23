(() => {
  'use strict';

  /**
   * Creator Signature — Animated Golden Shrek Star Outline («سازنده سایت»)
   * --------------------------------------------------------------------------
   * Orchestrates the 4-stage reveal when scrolled into view:
   *   1. Golden point of light appears
   *   2. Bespoke 5-pointed star outline draws itself
   *   3. Stylized Shrek vector line-art portrait draws stroke-by-stroke
   *   4. «سازنده سایت» fades in smoothly beneath the star
   *
   * Automatically prepares exact SVG path lengths and respects prefers-reduced-motion.
   */

  function prepareStrokeLengths(svg) {
    const drawables = svg.querySelectorAll('.sig-draw-path');
    drawables.forEach((el) => {
      let length = 300;
      try {
        if (typeof el.getTotalLength === 'function') {
          length = Math.ceil(el.getTotalLength());
        }
      } catch {
        length = 300;
      }
      el.style.setProperty('--path-len', String(length));
      el.style.strokeDasharray = `${length}`;
      el.style.strokeDashoffset = `${length}`;
    });
  }

  function initCreatorSignature() {
    const section = document.getElementById('creatorSignature');
    const stage = document.getElementById('shrekStarStage');
    const svg = document.getElementById('shrekStarSvg');

    if (!section || !stage || !svg) return null;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    prepareStrokeLengths(svg);

    let hasPlayed = false;
    let observer = null;
    let sfxTimers = [];

    function clearSfxTimers() {
      sfxTimers.forEach((id) => clearTimeout(id));
      sfxTimers = [];
    }

    function triggerReveal({ forceReplay = false } = {}) {
      if (hasPlayed && !forceReplay) return;
      clearSfxTimers();

      if (prefersReducedMotion) {
        hasPlayed = true;
        section.classList.add('is-animated', 'is-reduced');
        if (window.SfxEngine) window.SfxEngine.play('shrekWink');
        return;
      }

      if (forceReplay) {
        section.classList.remove('is-animated');
        prepareStrokeLengths(svg);
        // Force style flush so stroke animations restart cleanly
        void svg.getBoundingClientRect();
      }

      hasPlayed = true;
      requestAnimationFrame(() => {
        section.classList.add('is-animated');
      });

      if (window.SfxEngine) {
        sfxTimers.push(setTimeout(() => window.SfxEngine.play('shrekDraw'), 650));
        sfxTimers.push(setTimeout(() => window.SfxEngine.play('shrekWink'), 3950));
      }
    }

    function observe() {
      if (observer) observer.disconnect();

      if (prefersReducedMotion) {
        triggerReveal();
        return;
      }

      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting && !hasPlayed) {
                triggerReveal();
                observer.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.28, rootMargin: '0px 0px -30px 0px' }
        );
        observer.observe(section);
      } else {
        triggerReveal();
      }
    }

    // Subtle easter-egg interaction: clicking/pressing Enter on the star replays the drawing
    stage.addEventListener('click', () => {
      if (!prefersReducedMotion) {
        triggerReveal({ forceReplay: true });
      }
      if (window.NightCanvas) {
        const rect = stage.getBoundingClientRect();
        window.NightCanvas.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 22);
      }
    });

    stage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        stage.click();
      }
    });

    observe();

    return {
      refresh: () => {
        clearSfxTimers();
        hasPlayed = false;
        section.classList.remove('is-animated');
        prepareStrokeLengths(svg);
        observe();
      },
      triggerReveal,
    };
  }

  window.CreatorSignature = { init: initCreatorSignature };
})();
