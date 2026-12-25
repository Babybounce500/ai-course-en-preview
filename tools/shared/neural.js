/*
 * Begleit-Skript zu neural.css: Theme-Toggle (persistiert), Hamburger-Menue/Mobile-Drawer,
 * optionaler Ambient-Neural-Canvas-Hintergrund. Framework-frei, kein Build-Step.
 *
 * Einbindung: script-Tag mit src="/shared/js/neural.js" einbinden -- initialisiert sich
 * automatisch bei DOMContentLoaded ueber vorhandene IDs/Klassen, macht bei fehlenden
 * Elementen nichts kaputt (jede Funktion prueft erst, ob ihr Ziel-Element existiert).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'neuralTheme';

  function initTheme() {
    const root = document.documentElement;
    const toggleBtn = document.getElementById('neuralThemeToggle');
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);

    function currentIsDark() {
      const attr = root.getAttribute('data-theme');
      if (attr === 'dark') return true;
      if (attr === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    function updateIcon() {
      if (!toggleBtn) return;
      toggleBtn.setAttribute('aria-pressed', String(currentIsDark()));
      toggleBtn.innerHTML = currentIsDark()
        ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    }
    updateIcon();

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const next = currentIsDark() ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        localStorage.setItem(STORAGE_KEY, next);
        updateIcon();
      });
    }
  }

  function initBurgerMenu() {
    const burger = document.getElementById('neuralBurger');
    const drawer = document.getElementById('neuralNavLinks');
    const overlay = document.getElementById('neuralDrawerOverlay');
    if (!burger || !drawer) return;

    function close() {
      drawer.classList.remove('open');
      if (overlay) overlay.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    }
    function open() {
      drawer.classList.add('open');
      if (overlay) overlay.classList.add('open');
      burger.setAttribute('aria-expanded', 'true');
      const firstLink = drawer.querySelector('a, button');
      if (firstLink) firstLink.focus();
    }
    burger.addEventListener('click', () => {
      drawer.classList.contains('open') ? close() : open();
    });
    if (overlay) overlay.addEventListener('click', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
  }

  // Dezentes Node-Link-Netzwerk als Ambient-Hintergrund -- rein dekorativ, per
  // <canvas class="n-ambient-canvas" id="neuralAmbientCanvas"></canvas> aktiviert.
  function initAmbientCanvas() {
    const canvas = document.getElementById('neuralAmbientCanvas');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    let nodes = [];
    let raf = null;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.max(20, Math.min(60, Math.floor((canvas.width * canvas.height) / 30000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3
      }));
    }

    function accentColor() {
      const styles = getComputedStyle(document.documentElement);
      return styles.getPropertyValue('--accent').trim() || '#22d3ee';
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const color = accentColor();
      nodes.forEach((n) => {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
      });
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 140) {
            ctx.strokeStyle = color;
            ctx.globalAlpha = (1 - dist / 140) * 0.25;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = color;
      nodes.forEach((n) => { ctx.beginPath(); ctx.arc(n.x, n.y, 1.6, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    }

    window.addEventListener('resize', resize);
    resize();
    draw();
  }

  function init() {
    initTheme();
    initBurgerMenu();
    initAmbientCanvas();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.NeuralUI = { initTheme, initBurgerMenu, initAmbientCanvas };
})(typeof window !== 'undefined' ? window : globalThis);
