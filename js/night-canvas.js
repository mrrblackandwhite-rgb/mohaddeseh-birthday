(() => {
  'use strict';

  /**
   * Shared Starry Persian Night & Floating Lantern Embers Canvas
   * Used across both index.html and birthday.html for visual continuity.
   */
  const canvas = document.getElementById('nightCanvas');
  if (!canvas) {
    window.NightCanvas = {
      burst: () => {},
      setBoost: () => {},
      convergeToCenter: () => {},
    };
    return;
  }

  const ctx = canvas.getContext('2d');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let boostMultiplier = 1;
  let convergeMode = false;
  let rafId = null;

  const stars = [];
  const embers = [];
  const burstParticles = [];
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    const isMobile = width <= 640;
    dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedSky();
  }

  function seedSky() {
    stars.length = 0;
    embers.length = 0;

    const isMobile = width <= 640;
    const starCount = isMobile
      ? 44
      : Math.min(130, Math.max(55, Math.floor((width * height) / 15000)));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.35 + 0.3,
        baseAlpha: Math.random() * 0.55 + 0.16,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.012 + 0.004,
        warm: Math.random() > 0.72,
        depth: Math.random() * 0.7 + 0.3,
      });
    }

    const emberCount = isMobile
      ? 14
      : Math.min(30, Math.max(12, Math.floor(width / 58)));
    for (let i = 0; i < emberCount; i++) {
      embers.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2 + 0.8,
        vy: -(Math.random() * 0.24 + 0.08),
        vx: (Math.random() - 0.5) * 0.14,
        alpha: Math.random() * 0.36 + 0.12,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function burst(originX, originY, count = 40) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 2.4 + 0.55;
      burstParticles.push({
        x: originX + (Math.random() - 0.5) * 24,
        y: originY + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed * 0.82,
        vy: Math.sin(angle) * speed * 0.72 - (Math.random() * 1.3 + 0.4),
        r: Math.random() * 2.7 + 1,
        life: 1,
        decay: Math.random() * 0.0075 + 0.0045,
      });
    }
  }

  function setBoost(val) {
    boostMultiplier = Math.max(0.6, Math.min(3, Number(val) || 1));
  }

  function convergeToCenter(active) {
    convergeMode = Boolean(active);
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.targetX = (e.clientX / Math.max(width, 1) - 0.5) * 14;
      pointer.targetY = (e.clientY / Math.max(height, 1) - 0.5) * 10;
    },
    { passive: true }
  );

  function renderFrame(time) {
    ctx.clearRect(0, 0, width, height);

    pointer.x += (pointer.targetX - pointer.x) * 0.04;
    pointer.y += (pointer.targetY - pointer.y) * 0.04;

    const cx = width * 0.5;
    const cy = height * 0.5;

    // Gentle twinkling stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = prefersReducedMotion
        ? 1
        : 0.62 + 0.38 * Math.sin(time * s.speed * 0.08 + s.phase);
      const alpha = s.baseAlpha * twinkle;
      const sx = s.x - pointer.x * s.depth;
      const sy = s.y - pointer.y * s.depth;

      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.warm
        ? `rgba(245, 218, 151, ${alpha.toFixed(3)})`
        : `rgba(243, 239, 230, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    // Softly rising warm lantern dust motes
    const lanternLitBoost = document.body.classList.contains('lantern-lit') ? 1.5 : 1;
    const activeBoost = boostMultiplier * lanternLitBoost;

    for (let i = 0; i < embers.length; i++) {
      const m = embers[i];
      if (!prefersReducedMotion) {
        if (convergeMode) {
          m.x += (cx - m.x) * 0.018;
          m.y += (cy - m.y) * 0.018;
        } else {
          m.y += m.vy * activeBoost;
          m.x += m.vx + Math.sin(time * 0.0006 + m.phase) * 0.12;
          if (m.y < -20) {
            m.y = height + 20;
            m.x = Math.random() * width;
          }
          if (m.x < -20) m.x = width + 20;
          if (m.x > width + 20) m.x = -20;
        }
      }

      const glowAlpha = Math.min(0.88, m.alpha * activeBoost);
      const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 4.5);
      grad.addColorStop(0, `rgba(255, 244, 210, ${glowAlpha.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(226, 184, 107, ${(glowAlpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(226, 184, 107, 0)');

      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 4.5, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Burst sparks
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const p = burstParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy -= 0.008;
      p.vx *= 0.992;
      p.life -= p.decay;

      if (p.life <= 0) {
        burstParticles.splice(i, 1);
        continue;
      }

      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      grad.addColorStop(0, `rgba(255, 248, 224, ${(p.life * 0.92).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(226, 184, 107, ${(p.life * 0.5).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(212, 175, 55, 0)');

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    rafId = requestAnimationFrame(renderFrame);
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });

  // Pause rendering when tab/app is backgrounded to save mobile battery
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (!rafId) {
      rafId = requestAnimationFrame(renderFrame);
    }
  });

  rafId = requestAnimationFrame(renderFrame);

  window.NightCanvas = {
    burst,
    setBoost,
    convergeToCenter,
  };
})();
