/* ==========================================================================
   雪落平安夜 · main.js
   Shared helpers, personalisation, audio, snow, intro envelope, chrome & secrets
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- tiny helpers ---------- */
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const pad2 = (n) => String(n).padStart(2, '0');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;

  const store = {
    get(key, fallback) {
      try {
        const v = window.localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, String(value)); return true; } catch (e) { return false; }
    },
    remove(key) {
      try { window.localStorage.removeItem(key); } catch (e) {}
    }
  };
  const sessionStore = {
    get(key) { try { return window.sessionStorage.getItem(key); } catch (e) { return null; } },
    set(key, value) { try { window.sessionStorage.setItem(key, String(value)); } catch (e) {} }
  };

  function cleanText(value, max) {
    return String(value == null ? '' : value)
      .replace(/[\u0000-\u001f\u007f<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);
  }
  const cleanName = (v, max) => cleanText(v, max || 12);

  /* ---------- URL personalisation ---------- */
  const query = new URLSearchParams(window.location.search);
  const THEMES = ['pine', 'candle', 'snow'];
  const params = {
    to: cleanName(query.get('to'), 12),
    from: cleanName(query.get('from'), 12),
    msg: cleanText(query.get('msg'), 120),
    theme: THEMES.indexOf(query.get('theme')) >= 0 ? query.get('theme') : ''
  };

  const DEFAULT_NAME = '你';
  const DEFAULT_FROM = '一个真心希望你好的人';
  let savedName = cleanName(store.get('xmas-name', ''), 12);

  const state = {
    name: params.to || savedName || '',
    from: params.from || DEFAULT_FROM,
    msg: params.msg || '',
    theme: params.theme || '',
    auroraOn: false
  };

  /* ---------- toast ---------- */
  const toastEl = $('#toast');
  let toastTimer = 0;
  function showToast(text, opts) {
    if (!toastEl) return;
    opts = opts || {};
    window.clearTimeout(toastTimer);
    toastEl.textContent = text;
    toastEl.classList.toggle('is-light', !!opts.light);
    toastEl.classList.add('is-show');
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-show'), opts.duration || 2800);
  }

  /* ---------- countdown & year ---------- */
  function christmasInfo(now) {
    now = now || new Date();
    const y = now.getFullYear();
    const today = new Date(y, now.getMonth(), now.getDate());
    const thisYear = new Date(y, 11, 25);
    let target = thisYear;
    let rolled = false;
    if (today.getTime() > thisYear.getTime()) {
      target = new Date(y + 1, 11, 25);
      rolled = true;
    }
    const days = Math.round((target.getTime() - today.getTime()) / 86400000);
    return { target, days, rolled, today, thisYear };
  }

  function renderCalendar() {
    const info = christmasInfo();
    const year = info.target.getFullYear();
    const weekday = '星期' + '日一二三四五六'.charAt(info.target.getDay());
    $$('[data-year]').forEach((el) => { el.textContent = String(year); });
    $$('[data-weekday]').forEach((el) => { el.textContent = weekday; });
    let label;
    if (info.days === 0) label = '圣诞快乐 · 就是今天';
    else if (info.days === 1) label = '今晚是平安夜 · 距离圣诞 1 天';
    else if (info.rolled) label = '距离下个圣诞还有 ' + info.days + ' 天';
    else label = '距离圣诞还有 ' + info.days + ' 天';
    $$('[data-countdown]').forEach((el) => { el.textContent = label; });
  }

  /* ---------- name & sender binding ---------- */
  function displayName() { return state.name || DEFAULT_NAME; }

  function renderName(name) {
    const n = cleanName(name, 12) || DEFAULT_NAME;
    $$('[data-name]').forEach((el) => { el.textContent = n; });
    const envTo = $('#envTo');
    if (envTo) envTo.textContent = n;
  }

  function renderFrom() {
    $$('[data-from]').forEach((el) => { el.textContent = state.from || DEFAULT_FROM; });
  }

  function applyPersonalisation() {
    renderName(state.name);
    renderFrom();

    const introName = $('#introName');
    const introWrap = $('#introNameWrap');
    const introTo = $('#introTo');
    const introFrom = $('#introFromLine');

    if (params.to) {
      if (introWrap) introWrap.hidden = true;
      if (introTo) { introTo.hidden = false; introTo.textContent = params.to; }
    } else if (introName) {
      introName.value = savedName || '';
    }

    if (introFrom) {
      if (params.from || params.msg) {
        introFrom.hidden = false;
        introFrom.textContent = params.from
          ? params.from + ' 特意托我，把这份心意亲手交给你。'
          : '有一句话，已经悄悄藏进了今晚的夜色里。';
      }
    }

    if (state.msg) {
      const quote = $('#heroQuote');
      const quoteText = $('#heroQuoteText');
      if (quote && quoteText) {
        quoteText.textContent = state.msg;
        quote.hidden = false;
      }
    }
  }

  /* ---------- audio ---------- */
  const bgm = $('#bgm');
  const dock = $('#musicDock');
  const dockSub = $('#dockSub');
  const dockLabel = $('#dockLabel');
  const heroMusicBtn = $('#heroMusicBtn');
  const footerMusicBtn = $('#footerMusicBtn');

  const audio = (function () {
    let ducked = false;
    let fadeRaf = 0;
    let errorHandler = null;

    function sync() {
      const on = !!bgm && !bgm.paused;
      if (dock) {
        dock.classList.toggle('is-playing', on);
        dock.setAttribute('aria-pressed', String(on));
      }
      if (dockLabel) dockLabel.textContent = on ? '暂停背景音乐《雪落平安夜》' : '播放背景音乐《雪落平安夜》';
      if (dockSub) dockSub.textContent = on ? '正在播放 · 点一下暂停' : '原创 · 八音盒小夜曲';
      [heroMusicBtn, footerMusicBtn].forEach((btn) => {
        if (!btn) return;
        btn.setAttribute('aria-pressed', String(on));
        const label = $('.music-cta-label', btn);
        if (!label) return;
        if (btn === heroMusicBtn) label.textContent = on ? '正在播放 · 雪落平安夜' : '听，雪落的声音';
        else label.textContent = on ? '音乐还在，点此暂停' : '再听一会儿这首歌';
      });
      $$('.music-cta').forEach((btn) => {
        if (btn === heroMusicBtn || btn === footerMusicBtn) return;
        btn.setAttribute('aria-pressed', String(on));
      });
    }

    function fadeTo(target, ms) {
      if (!bgm) return;
      window.cancelAnimationFrame(fadeRaf);
      const from = bgm.volume;
      const start = performance.now();
      const tick = (now) => {
        const k = clamp((now - start) / ms, 0, 1);
        bgm.volume = clamp(from + (target - from) * k, 0, 1);
        if (k < 1) fadeRaf = window.requestAnimationFrame(tick);
      };
      fadeRaf = window.requestAnimationFrame(tick);
    }

    async function play() {
      if (!bgm) return false;
      try {
        bgm.volume = ducked ? 0.16 : 1;
        await bgm.play();
        sync();
        return true;
      } catch (err) {
        sync();
        if (typeof errorHandler === 'function') errorHandler(err);
        return false;
      }
    }

    function pause() {
      if (!bgm) return;
      bgm.pause();
      sync();
    }

    async function toggle() {
      if (!bgm) return 'error';
      if (!bgm.paused) { pause(); return 'paused'; }
      const ok = await play();
      return ok ? 'playing' : 'error';
    }

    function duck(on) {
      if (!bgm) return;
      ducked = !!on;
      if (bgm.paused) return;
      fadeTo(ducked ? 0.16 : 1, 240);
    }

    if (bgm) {
      bgm.addEventListener('play', sync);
      bgm.addEventListener('pause', sync);
      bgm.addEventListener('ended', () => { if (bgm.loop) { bgm.currentTime = 0; play(); } });
      bgm.addEventListener('error', () => {
        sync();
        if (typeof errorHandler === 'function') errorHandler(new Error('audio error'));
      });
      bgm.volume = 1;
    }

    return {
      play, pause, toggle, duck, sync,
      setErrorHandler(fn) { errorHandler = fn; },
      get playing() { return !!bgm && !bgm.paused; },
      get element() { return bgm; }
    };
  })();

  function hintDock() {
    if (!dock) return;
    dock.classList.add('is-hinting');
    window.setTimeout(() => dock.classList.remove('is-hinting'), 5200);
  }

  function handleAudioError() {
    showToast('音乐暂时没能响起来，点一下右下角的音符再试试。', { duration: 3400 });
    hintDock();
  }

  if (dock) dock.addEventListener('click', async () => {
    dock.classList.remove('is-hinting');
    const result = await audio.toggle();
    if (result === 'error') handleAudioError();
  });

  [heroMusicBtn, footerMusicBtn].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const result = await audio.toggle();
      if (result === 'error') handleAudioError();
    });
  });

  /* ---------- snow system (canvas overlay) ---------- */
  const snow = (function () {
    const canvas = $('#snowCanvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    let w = 0, h = 0, dpr = 1;
    let flakes = [];
    let parts = [];
    let raf = 0;
    let lastTime = 0;
    let running = false;
    let time = 0;
    let goldMix = 0;
    let goldTarget = 0;
    const reduced = reduceMotion;

    function flakeCount() {
      if (reduced) return 26;
      const area = clamp((w * h) / (1440 * 860), 0.55, 1.35);
      const base = w < 640 ? 54 : w < 1100 ? 78 : 96;
      return Math.round(base * area);
    }

    function makeFlake(anywhere) {
      const depth = Math.random();
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -12 - Math.random() * 40,
        r: 0.75 + depth * 2.15,
        speed: 13 + depth * 34 + Math.random() * 9,
        drift: 10 + Math.random() * 26,
        phase: Math.random() * TAU,
        freq: 0.35 + Math.random() * 0.85,
        alpha: 0.26 + depth * 0.55
      };
    }

    function rebuildFlakes() {
      flakes = [];
      const n = flakeCount();
      for (let i = 0; i < n; i++) flakes.push(makeFlake(true));
    }

    function resize(rebuild) {
      if (!canvas) return;
      const prevW = w;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (rebuild || prevW !== w) rebuildFlakes();
      if (reduced) drawStatic();
    }

    function flakeColor(alpha, gold) {
      const r = Math.round(236 + (253 - 236) * gold);
      const g = Math.round(246 + (221 - 246) * gold);
      const b = Math.round(242 + (155 - 242) * gold);
      return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(3) + ')';
    }

    function drawStar(x, y, size, rot, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = color;
      ctx.beginPath();
      const inner = size * 0.34;
      for (let i = 0; i < 8; i++) {
        const radius = i % 2 === 0 ? size : inner;
        const a = (i / 8) * TAU;
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawStatic() {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      const gold = goldTarget;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, TAU);
        ctx.fillStyle = flakeColor(f.alpha, gold);
        ctx.fill();
      }
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const lifeK = clamp(p.life / p.maxLife, 0, 1);
        drawStar(p.x, p.y, p.size, p.rot, flakeColor(lifeK * 0.95, p.gold ? 1 : gold));
      }
    }

    function frame(now) {
      if (!running || !ctx) return;
      raf = window.requestAnimationFrame(frame);
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      time += dt;

      goldMix += (goldTarget - goldMix) * Math.min(1, dt * 1.4);
      const nowSec = now / 1000;

      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        if (f.y > h + 12) {
          const nf = makeFlake(false);
          nf.y = -10;
          flakes[i] = nf;
          f.x = nf.x; f.y = nf.y;
        }
        const px = f.x + Math.sin(time * f.freq + f.phase) * f.drift;
        const py = f.y;
        ctx.beginPath();
        ctx.arc(px, py, f.r, 0, TAU);
        ctx.fillStyle = flakeColor(f.alpha, goldMix);
        ctx.fill();
      }

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.vx *= Math.pow(0.985, dt * 60);
        p.vy += 95 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const lifeK = clamp(p.life / p.maxLife, 0, 1);
        const alpha = Math.min(1, lifeK * 1.5) * p.alpha;
        if (p.shape === 'star') {
          drawStar(p.x, p.y, p.size, p.rot, flakeColor(alpha, p.gold ? 1 : goldMix));
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.55, 0, TAU);
          ctx.fillStyle = flakeColor(alpha, p.gold ? 1 : goldMix);
          ctx.fill();
        }
      }
    }

    function start() {
      if (!canvas || !ctx || reduced) return;
      if (running) return;
      running = true;
      lastTime = 0;
      raf = window.requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      window.cancelAnimationFrame(raf);
    }

    function burst(x, y, count, opts) {
      if (!ctx || reduced) return;
      opts = opts || {};
      const gold = !!opts.gold;
      const power = opts.power || 150;
      const spread = opts.spread || 1;
      const n = Math.min(count || 16, 70);
      for (let i = 0; i < n; i++) {
        const angle = Math.random() * TAU;
        const speed = (0.18 + Math.random() * 0.9) * power;
        const size = rand(2.2, 5.2) * (gold ? 1.12 : 0.9);
        const life = rand(0.75, 1.65) * (opts.life || 1);
        parts.push({
          x: x + rand(-6, 6) * spread,
          y: y + rand(-6, 6) * spread,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (opts.up || 34),
          life: life,
          maxLife: life,
          size: size,
          shape: gold || Math.random() < 0.28 ? 'star' : 'dot',
          rot: Math.random() * TAU,
          vr: rand(-3.5, 3.5),
          alpha: rand(0.8, 1),
          gold: gold
        });
      }
      if (parts.length > 520) parts.splice(0, parts.length - 520);
      start();
    }

    function setAurora(on) {
      goldTarget = on ? 1 : 0;
      if (reduced) { goldMix = goldTarget; drawStatic(); }
    }

    function init() {
      if (!canvas || !ctx) return;
      resize(true);
      if (!reduced) start();
      let resizeTimer = 0;
      window.addEventListener('resize', () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => resize(false), 140);
      });
      document.addEventListener('visibilitychange', () => {
        if (reduced) return;
        if (document.hidden) stop(); else start();
      });
    }

    return { init, burst, setAurora, start, stop, resize };
  })();

  /* ---------- hero sky (stars, parallax & soft meteors) ---------- */
  const heroSky = (function () {
    const canvas = $('#heroSky');
    const ctx = canvas ? canvas.getContext('2d') : null;
    if (!canvas || !ctx) return { init() {} };
    const hero = canvas.parentElement || canvas.closest('.hero');
    const reduced = reduceMotion;
    let w = 0, h = 0, dpr = 1;
    let stars = [];
    let meteors = [];
    let raf = 0;
    let lastTime = 0;
    let running = false;
    let inView = true;
    let nextMeteor = 3.5;
    let time = 0;

    function makeStars() {
      stars = [];
      const count = Math.round(clamp((w * h) / 10500, 40, w < 640 ? 78 : 150));
      for (let i = 0; i < count; i++) {
        const big = Math.random() < 0.08;
        stars.push({
          x: Math.random() * w,
          y: rand(-h * 0.22, h),
          r: big ? rand(1.7, 2.4) : rand(0.45, 1.35),
          base: rand(0.28, 0.86),
          speed: rand(0.35, 1.5),
          phase: Math.random() * TAU,
          warm: Math.random() < 0.2,
          big: big
        });
      }
    }

    function resize() {
      if (!ctx) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, canvas.clientWidth || window.innerWidth);
      h = Math.max(1, canvas.clientHeight || window.innerHeight);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      makeStars();
      if (reduced) draw(true);
    }

    function drawStaticFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      const par = reduced ? 0 : clamp(window.scrollY || 0, 0, h) * 0.22;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = reduced ? 1 : 0.7 + 0.3 * Math.sin(time * s.speed + s.phase);
        const y = s.y + par;
        if (y < -12 || y > h + 12) continue;
        const alpha = s.base * tw;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, 0, TAU);
        ctx.fillStyle = s.warm
          ? 'rgba(250,224,168,' + alpha.toFixed(3) + ')'
          : 'rgba(224,240,236,' + alpha.toFixed(3) + ')';
        ctx.fill();
        if (s.big) {
          const g = ctx.createRadialGradient(s.x, y, 0, s.x, y, s.r * 6);
          g.addColorStop(0, 'rgba(255,240,204,' + (alpha * 0.45).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,240,204,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(s.x, y, s.r * 6, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,244,214,' + (alpha * 0.5).toFixed(3) + ')';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(s.x - s.r * 4.5, y); ctx.lineTo(s.x + s.r * 4.5, y);
          ctx.moveTo(s.x, y - s.r * 4.5); ctx.lineTo(s.x, y + s.r * 4.5);
          ctx.stroke();
        }
      }
    }

    function drawMeteors(dt) {
      // spawn occasionally while the hero is on screen
      nextMeteor -= dt;
      if (nextMeteor <= 0 && w > 520) {
        nextMeteor = rand(5.5, 10.5);
        const speed = rand(430, 580);
        const angle = rand(0.48, 0.68); // down-left diagonal
        meteors.push({
          x: rand(w * 0.5, w * 0.98),
          y: rand(h * 0.05, h * 0.34),
          vx: -Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: rand(0.7, 1.05),
          age: 0,
          len: rand(90, 150)
        });
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.age += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.age >= m.life) { meteors.splice(i, 1); continue; }
        const k = Math.sin(clamp(m.age / m.life, 0, 1) * Math.PI);
        const speed = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / speed) * m.len * 0.55;
        const ty = m.y - (m.vy / speed) * m.len * 0.55;
        const g = ctx.createLinearGradient(m.x, m.y, tx, ty);
        g.addColorStop(0, 'rgba(255,248,226,' + (0.92 * k).toFixed(3) + ')');
        g.addColorStop(0.35, 'rgba(246,220,170,' + (0.42 * k).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(246,220,170,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1.8, 0, TAU);
        ctx.fillStyle = 'rgba(255,250,236,' + (0.95 * k).toFixed(3) + ')';
        ctx.fill();
      }
    }

    function draw(staticOnly) {
      if (!ctx) return;
      if (staticOnly) { drawStaticFrame(); return; }
      ctx.clearRect(0, 0, w, h);
      const par = clamp(window.scrollY || 0, 0, h) * 0.22;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.66 + 0.34 * Math.sin(time * s.speed + s.phase);
        const y = s.y + par;
        if (y < -12 || y > h + 12) continue;
        const alpha = s.base * tw;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r * (0.9 + 0.1 * tw), 0, TAU);
        ctx.fillStyle = s.warm
          ? 'rgba(250,224,168,' + alpha.toFixed(3) + ')'
          : 'rgba(224,240,236,' + alpha.toFixed(3) + ')';
        ctx.fill();
        if (s.big) {
          const g = ctx.createRadialGradient(s.x, y, 0, s.x, y, s.r * 6);
          g.addColorStop(0, 'rgba(255,240,204,' + (alpha * 0.45).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,240,204,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(s.x, y, s.r * 6, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,244,214,' + (alpha * 0.5).toFixed(3) + ')';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(s.x - s.r * 4.5, y); ctx.lineTo(s.x + s.r * 4.5, y);
          ctx.moveTo(s.x, y - s.r * 4.5); ctx.lineTo(s.x, y + s.r * 4.5);
          ctx.stroke();
        }
      }
    }

    function frame(now) {
      if (!running) return;
      raf = window.requestAnimationFrame(frame);
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      time += dt;

      ctx.clearRect(0, 0, w, h);
      const par = clamp(window.scrollY || 0, 0, h) * 0.22;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.66 + 0.34 * Math.sin(time * s.speed + s.phase);
        const y = s.y + par;
        if (y < -12 || y > h + 12) continue;
        const alpha = s.base * tw;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r * (0.9 + 0.1 * tw), 0, TAU);
        ctx.fillStyle = s.warm
          ? 'rgba(250,224,168,' + alpha.toFixed(3) + ')'
          : 'rgba(224,240,236,' + alpha.toFixed(3) + ')';
        ctx.fill();
        if (s.big) {
          const g = ctx.createRadialGradient(s.x, y, 0, s.x, y, s.r * 6);
          g.addColorStop(0, 'rgba(255,240,204,' + (alpha * 0.45).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,240,204,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(s.x, y, s.r * 6, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,244,214,' + (alpha * 0.5).toFixed(3) + ')';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(s.x - s.r * 4.5, y); ctx.lineTo(s.x + s.r * 4.5, y);
          ctx.moveTo(s.x, y - s.r * 4.5); ctx.lineTo(s.x, y + s.r * 4.5);
          ctx.stroke();
        }
      }
      drawMeteors(dt);
    }

    function start() {
      if (reduced || running) return;
      if (!inView || document.hidden) return;
      running = true;
      lastTime = 0;
      raf = window.requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      window.cancelAnimationFrame(raf);
    }

    function init() {
      if (!ctx) return;
      resize();
      if (reduced) { draw(true); }
      else {
        start();
        if ('IntersectionObserver' in window && hero) {
          const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
              inView = entry.isIntersecting;
              if (inView) start(); else stop();
            });
          }, { rootMargin: '40px 0px 0px 0px', threshold: 0 });
          io.observe(hero);
        }
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) stop(); else if (inView) start();
        });
        let resizeTimer = 0;
        window.addEventListener('resize', () => {
          window.clearTimeout(resizeTimer);
          resizeTimer = window.setTimeout(resize, 160);
        });
      }
    }

    return { init, resize };
  })();

  /* ---------- reveal on scroll ---------- */
  function initReveal() {
    const els = $$('[data-reveal]');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    els.forEach((el) => io.observe(el));
  }

  /* ---------- header state ---------- */
  const header = $('#siteHeader');
  function updateHeader() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 36);
  }

  /* ---------- secrets: moon, secret stars, aurora ---------- */
  const eggHint = $('#eggHint');
  const moonMessages = [
    '月亮说：今晚早点睡，明天的你会被好好接住。',
    '月亮把光借给你，记得也分一点给自己。',
    '它刚才轻轻眨了下眼，说今晚的雪是甜的。',
    '月亮说：想见的人，明天就去见吧。',
    '月亮替你保管了一个愿望，来年记得来取。',
    '晚安。今晚的梦，已经提前替你铺好被子了。'
  ];
  let moonIndex = 0;

  function initMoon() {
    const moon = $('#moonBtn');
    if (!moon) return;
    moon.addEventListener('click', () => {
      const rect = moon.getBoundingClientRect();
      snow.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 12, { gold: true, power: 110, up: 10 });
      moon.classList.remove('is-happy');
      void moon.offsetWidth;
      moon.classList.add('is-happy');
      window.setTimeout(() => moon.classList.remove('is-happy'), 850);
      showToast(moonMessages[moonIndex % moonMessages.length], { duration: 3200 });
      moonIndex += 1;
    });
  }

  let starClicks = 0;
  let starTimer = 0;

  function setAuroraUI() {
    $$('.secret-star').forEach((btn) => {
      btn.setAttribute('aria-pressed', 'true');
      btn.setAttribute('aria-label', '极光已点亮');
      btn.classList.remove('is-counting');
    });
    if (eggHint) eggHint.textContent = '极光已经亮起。今晚的夜空，会替你把心愿好好收着。';
  }

  function triggerAurora(celebrate) {
    if (state.auroraOn) return;
    state.auroraOn = true;
    document.body.classList.add('aurora-on');
    setAuroraUI();
    snow.setAurora(true);
    store.set('xmas-aurora', '1');
    if (!celebrate) return;

    snow.burst(window.innerWidth * 0.2, window.innerHeight * 0.24, 34, { gold: true, power: 190, up: 40 });
    snow.burst(window.innerWidth * 0.5, window.innerHeight * 0.15, 40, { gold: true, power: 220, up: 50 });
    snow.burst(window.innerWidth * 0.8, window.innerHeight * 0.25, 34, { gold: true, power: 190, up: 40 });
    window.setTimeout(() => {
      snow.burst(window.innerWidth * 0.34, window.innerHeight * 0.32, 28, { gold: true, power: 170, up: 30 });
      snow.burst(window.innerWidth * 0.66, window.innerHeight * 0.3, 28, { gold: true, power: 170, up: 30 });
    }, 220);
    showToast('极光来了。愿你所有没说出口的心愿，都被今晚的夜空听见。', { duration: 4400 });
  }

  function initSecretStars() {
    const stars = $$('.secret-star');
    stars.forEach((btn) => {
      btn.addEventListener('click', () => {
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        if (state.auroraOn) {
          snow.burst(cx, cy, 10, { gold: true, power: 100, up: 14 });
          showToast('极光正为你亮着呢。愿今晚的每个愿望，都被温柔接住。', { duration: 3000 });
          return;
        }

        starClicks += 1;
        window.clearTimeout(starTimer);
        starTimer = window.setTimeout(() => {
          starClicks = 0;
          stars.forEach((s) => s.classList.remove('is-counting'));
        }, 3400);

        if (starClicks === 1) {
          snow.burst(cx, cy, 12, { gold: true, power: 120, up: 16 });
          stars.forEach((s) => s.classList.add('is-counting'));
          showToast('咦，这颗星好像听见你了。', { duration: 2200 });
        } else if (starClicks === 2) {
          snow.burst(cx, cy, 20, { gold: true, power: 150, up: 20 });
          showToast('再轻轻点一下，它就把今晚的极光叫出来。', { duration: 2400 });
        } else {
          starClicks = 0;
          window.clearTimeout(starTimer);
          triggerAurora(true);
        }
      });
    });

    if (store.get('xmas-aurora', '') === '1') {
      state.auroraOn = true;
      document.body.classList.add('aurora-on');
      setAuroraUI();
      snow.setAurora(true);
    }
  }

  /* ---------- intro ---------- */
  const intro = $('#intro');
  const introForm = $('#introForm');
  const introName = $('#introName');
  const introOpenBtn = $('#introOpen');
  const introSkipBtn = $('#introSkip');
  const envelope = $('#envelope');
  const brandLink = $('.brand');
  let introDone = false;
  let introVisible = false;
  let entering = false;

  function getFocusable(root) {
    return $$('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter((el) => !el.hidden && el.offsetParent !== null && !el.closest('[hidden]'));
  }

  function storeNameFromInput() {
    if (params.to || !introName) return;
    const value = cleanName(introName.value, 12);
    state.name = value;
    savedName = value;
    if (value) store.set('xmas-name', value);
    renderName(value || DEFAULT_NAME);
  }

  function deferAudioErrorNotice() {
    window.setTimeout(() => {
      showToast('音乐暂时没能自己响起来，点一下右下角的音符，让它陪你过今晚。', { duration: 3800 });
      hintDock();
    }, 1300);
  }

  function finishEnter() {
    if (!intro) return;
    intro.classList.add('is-leaving');
    document.body.classList.remove('intro-locked');
    document.body.classList.add('entered');
    sessionStore.set('xmas-entered', '1');
    window.setTimeout(() => {
      intro.hidden = true;
      if (brandLink) brandLink.focus({ preventScroll: true });
    }, reduceMotion ? 30 : 780);
  }

  function startFromIntro(withAnimation) {
    if (entering) return;
    entering = true;
    if (withAnimation) {
      intro.classList.add('is-opening');
      // audio.play() must be invoked synchronously inside the user gesture
      audio.play().then((ok) => {
        if (!ok) deferAudioErrorNotice();
      });
      const wait = reduceMotion ? 220 : 1320;
      window.setTimeout(finishEnter, wait);
    } else {
      // skipping the envelope still counts as a gesture: let the music in
      audio.play().then((ok) => {
        if (!ok) deferAudioErrorNotice();
      });
      finishEnter();
    }
  }

  function openFromSkipped() {
    // page loaded with .intro-skipped (returning visit or deep link)
    introDone = true;
    introVisible = false;
    if (intro) { intro.hidden = true; intro.setAttribute('aria-hidden', 'true'); }
    document.body.classList.remove('intro-locked');
    document.body.classList.add('entered');

    // gentle one-time hint that the music is waiting
    window.setTimeout(() => {
      if (audio.playing) return;
      if (sessionStore.get('xmas-music-hint') === '1') return;
      sessionStore.set('xmas-music-hint', '1');
      hintDock();
      showToast('右下角有一首歌，点一下，让它陪你过今晚。', { duration: 3600 });
    }, 2200);
  }

  function bindIntro() {
    if (!intro) { document.body.classList.add('entered'); return; }

    if (!introVisible) return; // skipped, handled elsewhere

    intro.setAttribute('tabindex', '-1');

    if (introForm) {
      introForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (introDone) return;
        storeNameFromInput();
        introDone = true;
        startFromIntro(true);
      });
    }

    if (introSkipBtn) {
      introSkipBtn.addEventListener('click', () => {
        if (introDone) return;
        storeNameFromInput();
        introDone = true;
        startFromIntro(false);
      });
    }

    if (envelope) {
      envelope.addEventListener('click', () => {
        if (introDone) return;
        storeNameFromInput();
        introDone = true;
        startFromIntro(true);
      });
      envelope.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (introDone) return;
          storeNameFromInput();
          introDone = true;
          startFromIntro(true);
        }
      });
    }

    if (introName) {
      introName.addEventListener('input', () => {
        renderName(introName.value || DEFAULT_NAME);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (introDone || !introVisible) return;
      if (e.key === 'Escape') {
        // Esc gently skips the ceremony, matching the "先不拆" option
        if (!introDone) {
          storeNameFromInput();
          introDone = true;
          startFromIntro(false);
        }
        return;
      }
      if (e.key !== 'Tab') return;
      const focusables = getFocusable(intro);
      if (!focusables.length) { e.preventDefault(); intro.focus({ preventScroll: true }); return; }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const inside = intro.contains(active) && active !== intro;
      if (e.shiftKey) {
        if (!inside || active === first) { e.preventDefault(); last.focus(); }
      } else if (!inside || active === last) {
        e.preventDefault(); first.focus();
      }
    });

    window.requestAnimationFrame(() => {
      intro.focus({ preventScroll: true });
    });
  }

  /* ---------- boot ---------- */
  if (params.theme) document.documentElement.setAttribute('data-theme', params.theme);
  applyPersonalisation();
  renderCalendar();
  audio.sync();
  snow.init();
  heroSky.init();
  initReveal();
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  initMoon();
  initSecretStars();

  const wasSkipped = document.documentElement.classList.contains('intro-skipped');
  if (wasSkipped) {
    openFromSkipped();
  } else {
    introVisible = true;
    document.body.classList.add('intro-locked');
    bindIntro();
  }

  /* ---------- public API for scenes.js & postcard.js ---------- */
  window.Xmas = {
    $, $$, clamp, rand, pick, pad2, TAU, reduceMotion,
    store, sessionStore, cleanName, cleanText,
    params: { to: params.to, from: params.from, msg: params.msg, theme: params.theme },
    get state() { return state; },
    displayName,
    showToast,
    audio,
    snow,
    triggerAurora
  };
})();
