(() => {
  'use strict';

  /**
   * Modular Interactive Layered Glassmorphism Carousel
   * --------------------------------------------------------------------------
   * Reads dynamically from window.FRIENDS_MESSAGES (supports both written
   * message cards and `type: 'video'` video-message cards).
   *
   * Supports: arrows, click-on-adjacent cards, touch/pointer swipe, dots,
   * keyboard navigation, uniform stacked card sizing, and full gesture
   * isolation for embedded video controls.
   */
  const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function toPersianNum(n) {
    return String(n).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
  }

  function hexToRgba(hex, alpha) {
    if (!hex || typeof hex !== 'string') return `rgba(226, 184, 107, ${alpha})`;
    const clean = hex.replace('#', '').trim();
    if (clean.length !== 6) return `rgba(226, 184, 107, ${alpha})`;
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function createFriendsCarousel(options = {}) {
    const root = options.root || document.getElementById('friendsCarousel');
    const stage = options.stage || document.getElementById('carouselStage');
    const dotsWrap = options.dotsWrap || document.getElementById('carouselDots');
    const counterEl = options.counterEl || document.getElementById('carouselCounter');
    const prevBtn = options.prevBtn || document.getElementById('carouselPrevBtn');
    const nextBtn = options.nextBtn || document.getElementById('carouselNextBtn');
    const messages = Array.isArray(options.messages)
      ? options.messages
      : Array.isArray(window.FRIENDS_MESSAGES)
        ? window.FRIENDS_MESSAGES
        : [];

    if (!root || !stage || messages.length === 0) return null;

    let activeIndex = 0;
    const cardEls = [];
    const dotEls = [];
    const videoControllers = new Map();

    stage.innerHTML = '';
    if (dotsWrap) dotsWrap.innerHTML = '';

    function buildVideoBody(item, cardIndex) {
      const wrap = document.createElement('div');
      wrap.className = 'friend-video-wrap';

      // Isolate all pointer/touch/click events inside video area so interacting
      // with Play/Pause/Scrubber NEVER triggers carousel swipe or card click
      ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'click'].forEach(
        (evtName) => {
          wrap.addEventListener(evtName, (e) => {
            e.stopPropagation();
          });
        }
      );

      const frame = document.createElement('div');
      frame.className = 'friend-video-frame';

      const video = document.createElement('video');
      video.className = 'friend-video-el';
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.autoplay = false; // Never autoplay when card becomes active
      if (item.videoPoster) {
        video.poster = item.videoPoster;
      }

      const source = document.createElement('source');
      source.src = item.videoSrc || '';
      source.type = 'video/mp4';
      video.appendChild(source);

      // Visual Preview / Thumbnail Overlay before playback
      const cover = document.createElement('div');
      cover.className = 'friend-video-cover';

      const previewBg = document.createElement('div');
      previewBg.className = 'friend-video-preview-bg';
      const fallbackBgImg = item.videoPoster || item.avatar || '';
      if (fallbackBgImg) {
        previewBg.style.backgroundImage = `url('${fallbackBgImg}')`;
      }
      cover.appendChild(previewBg);

      const playOverlayBtn = document.createElement('button');
      playOverlayBtn.type = 'button';
      playOverlayBtn.className = 'friend-video-play-btn';
      playOverlayBtn.setAttribute('aria-label', `پخش پیام ویدیویی ${item.name}`);
      playOverlayBtn.innerHTML = `
        <span class="friend-video-play-ring" aria-hidden="true"></span>
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path d="M10 7.5L21 14L10 20.5V7.5Z" fill="currentColor" />
        </svg>
      `;
      cover.appendChild(playOverlayBtn);

      const coverStatus = document.createElement('p');
      coverStatus.className = 'friend-video-status';
      coverStatus.textContent = 'پخشِ پیامِ ویدیویی';
      cover.appendChild(coverStatus);

      // Subtle local file preview button shown only if video file isn't in assets yet
      const pickBtn = document.createElement('button');
      pickBtn.type = 'button';
      pickBtn.className = 'friend-video-pick-btn is-hidden';
      pickBtn.textContent = 'انتخابِ فایل ویدیو';

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'video/*';
      fileInput.hidden = true;
      fileInput.setAttribute('aria-label', `انتخاب فایل ویدیویی ${item.name}`);

      cover.appendChild(pickBtn);
      cover.appendChild(fileInput);

      let hasVideoSource = false;

      const markVideoAvailable = () => {
        hasVideoSource = true;
        coverStatus.textContent = 'پخشِ پیامِ ویدیویی';
        pickBtn.classList.add('is-hidden');
      };

      const markVideoMissing = () => {
        if (hasVideoSource) return;
        const shortName = (item.videoSrc || 'mido-video.mp4').split('/').pop();
        coverStatus.innerHTML = `در انتظارِ فایل <code dir="ltr" class="friend-video-code">${shortName}</code>`;
        pickBtn.classList.remove('is-hidden');
      };

      video.addEventListener('loadedmetadata', markVideoAvailable);
      video.addEventListener('canplay', markVideoAvailable);
      video.addEventListener('error', markVideoMissing);
      source.addEventListener('error', markVideoMissing);

      setTimeout(() => {
        if (video.readyState === 0 && !hasVideoSource) {
          markVideoMissing();
        }
      }, 850);

      // Check if optional custom poster exists; if not, keep clean avatar preview tint
      if (item.videoPoster) {
        const probe = new Image();
        probe.onload = () => {
          previewBg.style.backgroundImage = `url('${item.videoPoster}')`;
        };
        probe.onerror = () => {
          video.removeAttribute('poster');
          if (item.avatar) {
            previewBg.style.backgroundImage = `url('${item.avatar}')`;
          }
        };
        probe.src = item.videoPoster;
      }

      playOverlayBtn.addEventListener('click', () => {
        if (window.SfxEngine) window.SfxEngine.play('click');
        if (hasVideoSource || video.readyState >= 1) {
          cover.classList.add('is-hidden');
          video.play().catch(() => {});
        } else {
          fileInput.click();
        }
      });

      pickBtn.addEventListener('click', () => {
        if (window.SfxEngine) window.SfxEngine.play('click');
        fileInput.click();
      });

      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const objectUrl = URL.createObjectURL(file);
        video.src = objectUrl;
        video.load();
        markVideoAvailable();
        cover.classList.add('is-hidden');
        video.play().catch(() => {});
      });

      video.addEventListener('play', () => {
        cover.classList.add('is-hidden');
        if (window.AudioManager) window.AudioManager.duckForVideo();
      });

      const onVideoStop = () => {
        if (window.AudioManager) window.AudioManager.restoreAfterVideo();
      };

      video.addEventListener('pause', onVideoStop);
      video.addEventListener('ended', () => {
        onVideoStop();
        cover.classList.remove('is-hidden');
      });

      frame.appendChild(video);
      frame.appendChild(cover);
      wrap.appendChild(frame);

      videoControllers.set(cardIndex, {
        pauseIfPlaying: () => {
          if (!video.paused) {
            video.pause();
            if (window.AudioManager) window.AudioManager.restoreAfterVideo();
          }
        },
      });

      return wrap;
    }

    messages.forEach((item, idx) => {
      const isVideoCard = item.type === 'video';
      const card = document.createElement('article');
      card.className = isVideoCard ? 'friend-card friend-card--video' : 'friend-card';
      card.setAttribute('role', 'group');
      card.setAttribute('aria-roledescription', 'slide');
      card.setAttribute('aria-label', `${toPersianNum(idx + 1)} از ${toPersianNum(messages.length)}: ${item.name}`);

      if (item.accent) {
        card.style.setProperty('--card-accent', item.accent);
        card.style.setProperty('--card-accent-soft', hexToRgba(item.accent, 0.17));
        card.style.setProperty('--card-accent-border', hexToRgba(item.accent, 0.36));
        card.style.setProperty('--card-accent-glow', hexToRgba(item.accent, 0.2));
      }

      const fallbackChar = (item.initials || item.name || '✦').trim().charAt(0);

      // Head: Avatar + Name + Optional Relation
      const head = document.createElement('div');
      head.className = 'friend-card-head';

      const avatarWrap = document.createElement('div');
      avatarWrap.className = 'friend-avatar-wrap';

      const fallback = document.createElement('span');
      fallback.className = 'friend-avatar-fallback';
      fallback.textContent = fallbackChar;
      fallback.setAttribute('aria-hidden', 'true');
      avatarWrap.appendChild(fallback);

      if (item.avatar) {
        const img = document.createElement('img');
        img.className = 'friend-avatar-img';
        img.src = item.avatar;
        img.alt = item.name;
        img.decoding = 'async';
        if (item.avatarPosition) {
          img.style.objectPosition = item.avatarPosition;
        }
        const markLoaded = () => {
          if (img.naturalWidth > 0) {
            avatarWrap.classList.add('has-img');
          }
        };
        img.addEventListener('load', markLoaded);
        img.addEventListener('error', () => {
          avatarWrap.classList.remove('has-img');
          img.style.display = 'none';
        });
        avatarWrap.appendChild(img);
        if (img.complete && img.naturalWidth > 0) {
          markLoaded();
        }
      }

      const identity = document.createElement('div');
      identity.className = 'friend-identity';

      const nameEl = document.createElement('h3');
      nameEl.className = 'friend-name';
      nameEl.dir = 'auto';
      nameEl.textContent = item.name;
      identity.appendChild(nameEl);

      if (item.relation) {
        const relEl = document.createElement('span');
        relEl.className = 'friend-relation';
        relEl.textContent = item.relation;
        identity.appendChild(relEl);
      }

      head.appendChild(avatarWrap);
      head.appendChild(identity);

      // Body: Written Message OR Video Message Player
      let bodyEl;
      if (isVideoCard) {
        bodyEl = buildVideoBody(item, idx);
      } else {
        const quoteWrap = document.createElement('div');
        quoteWrap.className = 'friend-quote-wrap';

        const quoteMark = document.createElement('span');
        quoteMark.className = 'friend-quote-mark';
        quoteMark.setAttribute('aria-hidden', 'true');
        quoteMark.textContent = '«';

        const msgEl = document.createElement('p');
        msgEl.className = item.dir === 'ltr' ? 'friend-message is-ltr' : 'friend-message';
        if (item.dir) msgEl.dir = item.dir;
        msgEl.textContent = item.message;

        quoteWrap.appendChild(quoteMark);
        quoteWrap.appendChild(msgEl);
        bodyEl = quoteWrap;
      }

      // Footer
      const foot = document.createElement('div');
      foot.className = 'friend-card-foot';

      const indexBadge = document.createElement('span');
      indexBadge.textContent = isVideoCard
        ? `پیامِ ویدیوییِ ${toPersianNum(idx + 1)}`
        : `یادداشتِ ${toPersianNum(idx + 1)}`;
      foot.appendChild(indexBadge);

      if (item.isPlaceholder) {
        const phTag = document.createElement('span');
        phTag.className = 'friend-placeholder-tag';
        phTag.textContent = 'متن و عکسِ نمونه — قابل جایگزینی';
        foot.appendChild(phTag);
      } else {
        const star = document.createElement('span');
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '✦';
        foot.appendChild(star);
      }

      card.appendChild(head);
      card.appendChild(bodyEl);
      card.appendChild(foot);

      card.addEventListener('click', () => {
        if (idx !== activeIndex) {
          goTo(idx);
        }
      });

      stage.appendChild(card);
      cardEls.push(card);

      // Indicator dot
      if (dotsWrap) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'carousel-dot';
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-label', `نمایش پیام ${toPersianNum(idx + 1)}`);
        dot.addEventListener('click', () => goTo(idx));
        dotsWrap.appendChild(dot);
        dotEls.push(dot);
      }
    });

    function getRelativeOffset(index) {
      const total = messages.length;
      let diff = index - activeIndex;
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;
      return diff;
    }

    function updateLayout() {
      cardEls.forEach((card, idx) => {
        const diff = getRelativeOffset(idx);
        let pos = 'hidden-next';
        if (diff === 0) pos = 'active';
        else if (diff === 1) pos = 'next';
        else if (diff === -1) pos = 'prev';
        else if (diff < -1) pos = 'hidden-prev';

        card.dataset.pos = pos;
        card.setAttribute('aria-hidden', String(diff !== 0));
      });

      dotEls.forEach((dot, idx) => {
        const active = idx === activeIndex;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-selected', String(active));
      });

      if (counterEl) {
        counterEl.textContent = `${toPersianNum(activeIndex + 1)} از ${toPersianNum(messages.length)}`;
      }
    }

    function pauseInactiveVideos(nextIndex) {
      videoControllers.forEach((ctrl, idx) => {
        if (idx !== nextIndex) {
          ctrl.pauseIfPlaying();
        }
      });
    }

    function goTo(index, { silent = false } = {}) {
      const total = messages.length;
      const nextIndex = ((index % total) + total) % total;
      if (nextIndex !== activeIndex) {
        pauseInactiveVideos(nextIndex);
        if (!silent && window.SfxEngine) {
          window.SfxEngine.play('cardSwipe');
        }
      }
      activeIndex = nextIndex;
      updateLayout();
    }

    function next() {
      goTo(activeIndex + 1);
    }

    function prev() {
      goTo(activeIndex - 1);
    }

    if (prevBtn) prevBtn.addEventListener('click', prev);
    if (nextBtn) nextBtn.addEventListener('click', next);

    // Keyboard Navigation (RTL-aware)
    root.addEventListener('keydown', (e) => {
      if (e.target && e.target.closest && e.target.closest('.friend-video-wrap')) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        prev();
      }
    });

    // Natural Touch & Pointer Swipe Gestures (ignores interactions inside video controls)
    let dragStartX = 0;
    let dragStartY = 0;
    let isDragging = false;
    let activePointerId = null;

    stage.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (e.target && e.target.closest && e.target.closest('.friend-video-wrap')) return;
        isDragging = true;
        activePointerId = e.pointerId;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
      },
      { passive: true }
    );

    stage.addEventListener(
      'pointerup',
      (e) => {
        if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
        isDragging = false;
        activePointerId = null;
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.1) {
          if (dx > 0) {
            next();
          } else {
            prev();
          }
        }
      },
      { passive: true }
    );

    stage.addEventListener('pointercancel', () => {
      isDragging = false;
      activePointerId = null;
    });

    function syncStageHeight() {
      cardEls.forEach((card) => {
        card.style.height = 'auto';
      });

      let maxH = window.innerWidth <= 600 ? 390 : 420;
      cardEls.forEach((card) => {
        const h = card.offsetHeight;
        if (h > maxH) maxH = h;
      });

      cardEls.forEach((card) => {
        card.style.height = `${maxH}px`;
      });

      stage.style.minHeight = `${maxH + 36}px`;
    }

    updateLayout();
    requestAnimationFrame(syncStageHeight);
    window.addEventListener('resize', syncStageHeight, { passive: true });

    return { goTo, next, prev, syncStageHeight };
  }

  window.FriendsCarousel = { create: createFriendsCarousel };
})();
