(() => {
  'use strict';

  /**
   * Birthday Experience Controller
   * Works seamlessly both as the SPA #birthdayView inside index.html
   * AND as the standalone birthday.html page.
   */
  const body = document.body;
  const embeddedView = document.getElementById('birthdayView');
  const arrivalVeil = document.getElementById('arrivalVeil');
  const backToStartLink = document.getElementById('backToStartLink');

  const rootScope = embeddedView || document;
  const envelopeStage = rootScope.querySelector('.envelope-stage');
  const envelopeWrapper = rootScope.querySelector('#envelopeWrapper');
  const envelopeInstruction = rootScope.querySelector('#envelopeInstruction');
  const unfoldedLetter = rootScope.querySelector('#unfoldedLetter');
  const revealFriendsBtn = rootScope.querySelector('#revealFriendsBtn');
  const friendsSection = rootScope.querySelector('#friendsSection');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let isEnvelopeOpen = false;
  let carouselInitialized = false;
  let signatureCtrl = null;
  let scrollObserver = null;

  /* =========================================================================
     0. Safe In-Page Smooth Scroll Links (Never Triggers Route Back-Navigation)
     ========================================================================= */
  const inPageLinks = rootScope.querySelectorAll('a[href^="#"]:not(#backToStartLink)');
  inPageLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetId = (link.getAttribute('href') || '').slice(1);
      if (!targetId) return;
      const targetEl = rootScope.querySelector(`#${CSS.escape(targetId)}`) || document.getElementById(targetId);
      if (!targetEl) return;

      e.preventDefault();
      targetEl.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  });

  /* =========================================================================
     1. Scroll Reveal Observer (Scoped to Birthday View)
     ========================================================================= */
  function initScrollReveals() {
    if (scrollObserver) scrollObserver.disconnect();
    const revealEls = rootScope.querySelectorAll('.reveal-on-scroll');

    if ('IntersectionObserver' in window) {
      scrollObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              scrollObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.14, rootMargin: '0px 0px -36px 0px' }
      );
      revealEls.forEach((el) => scrollObserver.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
    }
  }

  /* =========================================================================
     2. Interactive 3D Envelope & Unfolding Letter
     ========================================================================= */
  function openEnvelope() {
    if (isEnvelopeOpen) return;
    isEnvelopeOpen = true;

    if (envelopeWrapper) {
      envelopeWrapper.classList.add('is-open');
      envelopeWrapper.setAttribute('aria-expanded', 'true');
    }
    if (envelopeStage) {
      envelopeStage.classList.add('is-opened');
    }
    if (envelopeInstruction) {
      envelopeInstruction.textContent = 'پاکت گشوده شد';
    }
    if (unfoldedLetter) {
      unfoldedLetter.classList.add('is-unfolded');
      unfoldedLetter.setAttribute('aria-hidden', 'false');
    }

    if (window.SfxEngine) {
      window.SfxEngine.play('envelope');
      setTimeout(() => {
        window.SfxEngine.play('unfold');
      }, 460);
    }

    if (window.NightCanvas && envelopeWrapper) {
      const rect = envelopeWrapper.getBoundingClientRect();
      window.NightCanvas.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 26);
    }

    if (window.AudioManager) {
      window.AudioManager.start();
    }
  }

  if (envelopeWrapper) {
    envelopeWrapper.addEventListener('click', openEnvelope);
    envelopeWrapper.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openEnvelope();
      }
    });
  }

  /* =========================================================================
     3. Reveal Messages From Friends Carousel
     ========================================================================= */
  function revealFriendsCarousel() {
    if (!friendsSection) return;

    if (friendsSection.classList.contains('is-collapsed')) {
      if (window.SfxEngine) {
        window.SfxEngine.play('click');
        window.SfxEngine.play('reveal');
      }
      friendsSection.classList.remove('is-collapsed');
      friendsSection.setAttribute('aria-hidden', 'false');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          friendsSection.classList.add('is-revealed');
        });
      });

      if (!carouselInitialized && window.FriendsCarousel) {
        const instance = window.FriendsCarousel.create();
        carouselInitialized = true;
        if (instance && typeof instance.syncStageHeight === 'function') {
          setTimeout(() => instance.syncStageHeight(), 80);
          if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => instance.syncStageHeight());
          }
        }
      }
    }

    if (revealFriendsBtn) {
      revealFriendsBtn.setAttribute('aria-expanded', 'true');
    }

    setTimeout(() => {
      friendsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 180);
  }

  if (revealFriendsBtn) {
    revealFriendsBtn.addEventListener('click', revealFriendsCarousel);
  }

  /* =========================================================================
     4. Activation Lifecycle (SPA View Activation OR Standalone Page Load)
     ========================================================================= */
  function activateBirthdayExperience() {
    initScrollReveals();

    if (window.CreatorSignature) {
      if (!signatureCtrl) {
        signatureCtrl = window.CreatorSignature.init();
      } else {
        signatureCtrl.refresh();
      }
    }

    requestAnimationFrame(() => {
      setTimeout(() => {
        if (arrivalVeil) arrivalVeil.classList.add('is-gone');
        body.classList.add('bday-ready');
        if (window.NightCanvas) {
          window.NightCanvas.burst(window.innerWidth / 2, window.innerHeight * 0.42, 34);
        }
      }, 140);
    });
  }

  // Standalone birthday.html mode (when not embedded inside index.html SPA)
  if (!embeddedView) {
    if (backToStartLink) {
      backToStartLink.addEventListener('click', () => {
        if (window.AudioManager) {
          window.AudioManager.prepareForNavigation();
        }
      });
    }
    activateBirthdayExperience();
  }

  window.BirthdayView = {
    activate: activateBirthdayExperience,
  };
})();
