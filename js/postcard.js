/* ==========================================================================
   雪落平安夜 · postcard.js
   Live preview, four tones, three themes, PNG export & share links
   ========================================================================== */
(function () {
  'use strict';
  const X = window.Xmas;
  if (!X) return;
  const { $, $$, cleanName, clamp } = X;

  /* ---------- copy presets ---------- */
  const STYLES = {
    gentle: {
      name: '温柔',
      text: '愿这个冬天，有人问你粥可温，有人陪你立黄昏。圣诞快乐，愿你被世界温柔以待。'
    },
    playful: {
      name: '俏皮',
      text: '圣诞老人太忙啦，你的礼物就由我代送：一袋开心、一罐好运，还有一整年的好胃口！'
    },
    poetic: {
      name: '诗意',
      text: '雪落在松枝上，灯亮在归途里。愿你三冬暖，春不寒，天黑有灯，下雨有伞。'
    },
    sincere: {
      name: '真挚',
      text: '谢谢你出现在我的这一年。不用事事顺利，只愿你平安、自在，累了就歇一歇。圣诞快乐。'
    }
  };
  const STYLE_IDS = Object.keys(STYLES);
  const FALLBACK_TO = '你';
  const FALLBACK_FROM = '一个惦记你的人';
  const MSG_PLACEHOLDER = '写下想对 TA 说的话，它会出现在这里。';

  /* ---------- palettes & artwork (keep in sync with css/style.css) ---------- */
  const THEMES = {
    pine: {
      label: '松夜',
      art: 'assets/art/postcard-pine.svg',
      bg: ['#061a15', '#0d3027', '#134435'],
      glow: 'rgba(42,112,92,.85)',
      glowFade: 'rgba(42,112,92,0)',
      ink: '#fbf1dd',
      sub: '#efcc94',
      line: 'rgba(246,210,141,.42)'
    },
    candle: {
      label: '炉火',
      art: 'assets/art/postcard-candle.svg',
      bg: ['#260e0c', '#461c14', '#6a2f1e'],
      glow: 'rgba(150,70,38,.85)',
      glowFade: 'rgba(150,70,38,0)',
      ink: '#fff3df',
      sub: '#f6ce93',
      line: 'rgba(246,210,141,.42)'
    },
    snow: {
      label: '初雪',
      art: 'assets/art/postcard-snow.svg',
      bg: ['#d2e4e8', '#e8f2f2', '#f6f8f5'],
      glow: 'rgba(255,255,255,.9)',
      glowFade: 'rgba(255,255,255,0)',
      ink: '#163840',
      sub: '#3b6570',
      line: 'rgba(22,56,64,.28)'
    }
  };
  const THEME_IDS = Object.keys(THEMES);

  const FONT_SERIF = '"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun",serif';
  const FONT_SCRIPT = '"Ma Shan Zheng","STKaiti","KaiTi","Noto Serif SC",serif';
  const FONT_LATIN = '"Cormorant Garamond","Times New Roman",Georgia,"Noto Serif SC",serif';
  const FONT_UI = '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Segoe UI",sans-serif';

  /* ---------- elements ---------- */
  const form = $('#cardForm');
  const preview = $('#pcPreview');
  if (!form || !preview) return;
  const toInput = $('#cardTo');
  const fromInput = $('#cardFrom');
  const msgInput = $('#cardMsg');
  const countEl = $('#cardCount');
  const styleWrap = $('#styleChips');
  const themePicker = $('#themePicker');
  const downloadBtn = $('#cardDownload');
  const copyBtn = $('#cardCopy');
  const pcTo = $('#pcTo');
  const pcFrom = $('#pcFrom');
  const pcMsg = $('#pcMsg');
  const styleBtns = styleWrap ? $$('button[data-style]', styleWrap) : [];
  const themeBtns = themePicker ? $$('button[data-theme-opt]', themePicker) : [];
  const downloadLabel = downloadBtn ? $('span', downloadBtn) : null;
  const copyLabel = copyBtn ? $('span', copyBtn) : null;

  /* ---------- text helpers ---------- */
  function sanitizeMsg(value, max) {
    const limit = max || 64;
    return String(value == null ? '' : value)
      .replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
      .slice(0, limit);
  }
  function cleanMsg(value, max) {
    return X.cleanText(sanitizeMsg(value, max || 64), max || 64);
  }
  function hasVisibleMsg(value) {
    return cleanMsg(value, 64).length > 0;
  }
  function msgForPreview(value) {
    return String(value || '').replace(/^\s+|\s+$/g, '');
  }
  function findStyleFor(text) {
    const t = cleanMsg(text, 64);
    for (let i = 0; i < STYLE_IDS.length; i++) {
      if (cleanMsg(STYLES[STYLE_IDS[i]].text, 64) === t) return STYLE_IDS[i];
    }
    return null;
  }
  function yearText() {
    const y = $('.pc-date [data-year]');
    const n = y ? parseInt(y.textContent, 10) : NaN;
    return isFinite(n) ? n : new Date().getFullYear();
  }

  /* ---------- state ---------- */
  function readDraft() {
    try {
      const raw = JSON.parse(X.store.get('xmas-postcard-draft', 'null'));
      if (raw && typeof raw === 'object') return raw;
    } catch (e) {}
    return null;
  }

  const draft = readDraft();
  const urlTheme = THEMES[X.params.theme] ? X.params.theme : null;
  const draftTheme = draft && THEMES[draft.theme] ? draft.theme : null;
  const incoming = !!(X.params.to || X.params.from || X.params.msg);

  let initTo = '';
  let initFrom = '';
  let initMsg = '';
  if (incoming) {
    initTo = cleanName(X.params.to, 10);
    initFrom = cleanName(X.params.from, 10);
    initMsg = cleanMsg(X.params.msg, 64);
    if (!initMsg) initMsg = STYLES.gentle.text;
  } else {
    initTo = draft ? cleanName(draft.to, 10) : '';
    initFrom = draft ? cleanName(draft.from, 10) : '';
    initMsg = draft && typeof draft.msg === 'string' ? sanitizeMsg(draft.msg, 64) : '';
    if (!hasVisibleMsg(initMsg)) initMsg = STYLES.gentle.text;
  }
  const initTheme = incoming ? (urlTheme || 'pine') : (urlTheme || draftTheme || 'pine');

  const state = {
    to: initTo,
    from: initFrom,
    msg: initMsg,
    theme: initTheme
  };

  /* ---------- draft persistence (only on user interaction) ---------- */
  function saveDraft() {
    X.store.set('xmas-postcard-draft', JSON.stringify({
      to: cleanName(state.to, 10),
      from: cleanName(state.from, 10),
      msg: sanitizeMsg(state.msg, 64),
      theme: state.theme,
      style: findStyleFor(state.msg)
    }));
  }

  /* ---------- live preview ---------- */
  function syncPreview() {
    const to = cleanName(state.to, 10) || FALLBACK_TO;
    const from = cleanName(state.from, 10) || FALLBACK_FROM;
    if (pcTo) pcTo.textContent = to;
    if (pcFrom) pcFrom.textContent = from;
    if (pcMsg) {
      const shown = msgForPreview(state.msg);
      const empty = !hasVisibleMsg(shown);
      pcMsg.textContent = empty ? MSG_PLACEHOLDER : shown;
      pcMsg.classList.toggle('is-placeholder', empty);
    }
  }

  function syncCounter() {
    if (!countEl) return;
    const len = state.msg.length;
    countEl.textContent = String(len);
    const wrap = countEl.parentElement;
    if (wrap) wrap.classList.toggle('is-near', len >= 56);
  }

  function syncChips() {
    const active = findStyleFor(state.msg);
    styleBtns.forEach((btn) => {
      const on = btn.dataset.style === active;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    return active;
  }

  function syncAll() {
    syncPreview();
    syncCounter();
    syncChips();
  }

  /* ---------- fields ---------- */
  if (toInput) {
    toInput.value = state.to;
    toInput.addEventListener('input', () => {
      let v = cleanName(toInput.value, 10);
      if (toInput.value.length > 10) toInput.value = toInput.value.slice(0, 10);
      state.to = v;
      syncPreview();
      saveDraft();
    });
    toInput.addEventListener('blur', () => {
      const v = cleanName(toInput.value, 10);
      if (toInput.value !== v) toInput.value = v;
      state.to = v;
      syncPreview();
    });
  }

  if (fromInput) {
    fromInput.value = state.from;
    fromInput.addEventListener('input', () => {
      if (fromInput.value.length > 10) fromInput.value = fromInput.value.slice(0, 10);
      state.from = cleanName(fromInput.value, 10);
      syncPreview();
      saveDraft();
    });
    fromInput.addEventListener('blur', () => {
      const v = cleanName(fromInput.value, 10);
      if (fromInput.value !== v) fromInput.value = v;
      state.from = v;
      syncPreview();
    });
  }

  if (msgInput) {
    msgInput.value = state.msg;
    msgInput.addEventListener('input', () => {
      let raw = sanitizeMsg(msgInput.value, 64);
      if (raw !== msgInput.value) {
        const atEnd = msgInput.selectionStart === msgInput.value.length;
        msgInput.value = raw;
        if (atEnd) {
          try { msgInput.setSelectionRange(raw.length, raw.length); } catch (e) {}
        }
      }
      msgInput.classList.remove('is-nudge');
      state.msg = raw;
      syncPreview();
      syncCounter();
      syncChips();
      saveDraft();
    });
  }

  /* ---------- tone chips ---------- */
  styleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.style;
      const preset = STYLES[id];
      if (!preset) return;
      if (msgInput) {
        msgInput.value = preset.text;
        state.msg = preset.text;
        msgInput.classList.remove('is-nudge');
      }
      syncAll();
      saveDraft();
    });
  });

  /* ---------- theme picker ---------- */
  function setTheme(id, opts) {
    opts = opts || {};
    if (!THEMES[id]) return;
    state.theme = id;
    preview.dataset.theme = id;
    themeBtns.forEach((btn) => {
      const on = btn.dataset.themeOpt === id;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', String(on));
      btn.tabIndex = on ? 0 : -1;
    });
    if (opts.focus) {
      const target = themeBtns.find((btn) => btn.dataset.themeOpt === id);
      if (target) target.focus({ preventScroll: true });
    }
    if (opts.save !== false) saveDraft();
  }

  themeBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.themeOpt));
    btn.addEventListener('keydown', (e) => {
      let next = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % themeBtns.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + themeBtns.length) % themeBtns.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = themeBtns.length - 1;
      if (next < 0) return;
      e.preventDefault();
      setTheme(themeBtns[next].dataset.themeOpt, { focus: true });
    });
  });

  /* ---------- validation & feedback ---------- */
  function ensureMessage() {
    if (msgInput && hasVisibleMsg(state.msg)) return true;
    if (msgInput) {
      msgInput.classList.remove('is-nudge');
      void msgInput.offsetWidth;
      msgInput.classList.add('is-nudge');
      msgInput.focus({ preventScroll: false });
      window.setTimeout(() => msgInput.classList.remove('is-nudge'), 650);
    }
    X.showToast('先写一句想对 TA 说的话，再保存或分享吧。', { light: true, duration: 2800 });
    return false;
  }

  function feedback(btn, label, text, resetAfter) {
    if (!btn || !label) return;
    btn.classList.add('is-done');
    label.textContent = text;
    window.clearTimeout(btn._doneTimer);
    btn._doneTimer = window.setTimeout(() => {
      btn.classList.remove('is-done');
      label.textContent = resetAfter;
    }, 2200);
  }

  /* ---------- share link ---------- */
  function buildShareUrl() {
    let base;
    try { base = new URL(window.location.href); }
    catch (e) { base = new URL('https://example.com/'); }
    base.hash = '';
    const q = new URLSearchParams();
    const to = cleanName(state.to, 10);
    const from = cleanName(state.from, 10);
    const msg = cleanMsg(state.msg, 64);
    if (to) q.set('to', to);
    if (from) q.set('from', from);
    if (msg) q.set('msg', msg);
    if (state.theme && state.theme !== 'pine') q.set('theme', state.theme);
    const qs = q.toString();
    base.search = qs ? '?' + qs : '';
    return base.href;
  }

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    document.body.appendChild(ta);
    const prevFocus = document.activeElement;
    let ok = false;
    try {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    ta.remove();
    if (prevFocus && typeof prevFocus.focus === 'function') {
      try { prevFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    return ok;
  }

  async function copyShareLink() {
    if (!ensureMessage()) return;
    const url = buildShareUrl();
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (e) { copied = false; }
    if (!copied) copied = legacyCopy(url);

    if (copied) {
      const localNote = window.location.protocol === 'file:' ? '（本地打开时，上线后才能发给别人哦）' : '';
      X.showToast('祝福链接已复制，发给 TA 吧。' + localNote, { light: true, duration: 3000 });
      feedback(copyBtn, copyLabel, '已复制链接', '复制祝福链接');
    } else {
      // last resort: let the person copy it by hand
      window.prompt('请复制下面的祝福链接，发给 TA：', url);
    }
    X.snow.burst(window.innerWidth * 0.5, window.innerHeight * 0.35, 10, { gold: true, power: 110, up: 20 });
  }

  /* ======================================================================
     CANVAS · 1440 × 960 postcard renderer
     ====================================================================== */
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function setFont(ctx, font) {
    if (ctx.font !== font) ctx.font = font;
    if ('letterSpacing' in ctx && ctx.letterSpacing !== '0px') ctx.letterSpacing = '0px';
  }

  function measureTracked(ctx, text, tracking) {
    setFont(ctx, ctx.font);
    if (!tracking) return ctx.measureText(text).width;
    let width = 0;
    const chars = Array.from(text);
    for (let i = 0; i < chars.length; i++) width += ctx.measureText(chars[i]).width;
    return width + tracking * Math.max(0, chars.length - 1);
  }

  function drawTracked(ctx, text, x, y, tracking) {
    if (!tracking) { ctx.fillText(text, x, y); return measureTracked(ctx, text, 0); }
    const chars = Array.from(text);
    let cx = x;
    const prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cx, y);
      cx += ctx.measureText(chars[i]).width + tracking;
    }
    ctx.textAlign = prevAlign;
    return cx - x - tracking;
  }

  function baselineAt(ctx, top, lineHeight, font, sample) {
    setFont(ctx, font);
    const m = ctx.measureText(sample || '国Hg');
    const asc = m.actualBoundingBoxAscent || 0;
    const desc = m.actualBoundingBoxDescent || 0;
    const lead = (lineHeight - (asc + desc)) / 2;
    return top + lead + asc;
  }

  function fitEllipsis(ctx, text, maxWidth) {
    setFont(ctx, ctx.font);
    const chars = Array.from(String(text));
    if (ctx.measureText(chars.join('')).width <= maxWidth) return chars.join('');
    const ell = '…';
    let cut = chars.slice();
    while (cut.length > 0) {
      cut.pop();
      const candidate = cut.join('').replace(/\s+$/, '') + ell;
      if (ctx.measureText(candidate).width <= maxWidth) return candidate;
    }
    return ell;
  }

  function drawSparkle(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.3;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Wrap with Latin word-awareness and CJK character-awareness.
  function wrapMessage(ctx, text, maxWidth) {
    const lines = [];
    const paras = String(text).replace(/\r\n?/g, '\n').split('\n');
    const tokenRe = /[A-Za-z0-9\u00C0-\u024F'’\-]+|[ \t]+|[\s\S]/gu;

    for (let p = 0; p < paras.length; p++) {
      const para = paras[p];
      if (!para.trim()) { lines.push(''); continue; }
      const tokens = para.match(tokenRe) || [];
      let line = '';
      const pushLine = () => {
        lines.push(line.replace(/\s+$/g, ''));
        line = '';
      };
      for (let t = 0; t < tokens.length; t++) {
        let token = tokens[t];
        if (/^[ \t]+$/.test(token)) {
          if (!line) continue;
          token = ' ';
          if (ctx.measureText(line + token).width <= maxWidth) line += token;
          else pushLine();
          continue;
        }
        if (ctx.measureText(line + token).width <= maxWidth) {
          line += token;
          continue;
        }
        if (line) pushLine();
        if (ctx.measureText(token).width <= maxWidth) {
          line = token;
          continue;
        }
        // a single unbreakable run wider than the line: split per glyph
        const glyphs = Array.from(token);
        let cur = '';
        for (let g = 0; g < glyphs.length; g++) {
          if (cur && ctx.measureText(cur + glyphs[g]).width > maxWidth) {
            lines.push(cur);
            cur = '';
          }
          cur += glyphs[g];
        }
        line = cur;
      }
      pushLine();
    }
    return lines;
  }

  function drawArtwork(ctx, W, H, img, theme) {
    const ax = W * 0.42;
    const aw = W * 0.58;
    const layer = document.createElement('canvas');
    layer.width = W;
    layer.height = H;
    const lctx = layer.getContext('2d');

    const iw = img.naturalWidth || img.width || 400;
    const ih = img.naturalHeight || img.height || 480;
    // Rasterise the SVG first at high resolution: cropping an SVG source directly
    // in the 9-arg drawImage silently draws nothing in Chromium, while a canvas source works.
    const density = Math.max(1, Math.ceil((H * 1.25) / ih));
    const rw = Math.round(iw * density);
    const rh = Math.round(ih * density);
    const source = document.createElement('canvas');
    source.width = rw;
    source.height = rh;
    const sctx = source.getContext('2d');
    sctx.drawImage(img, 0, 0, rw, rh);

    const boxAspect = aw / H;
    const imgAspect = rw / rh;
    let sx, sy, sw, sh;
    if (imgAspect > boxAspect) {
      // crop horizontally, object-position-x = 72%
      sh = rh;
      sw = sh * boxAspect;
      sx = (rw - sw) * 0.72;
      sy = 0;
    } else {
      // crop vertically, object-position-y = 42%
      sw = rw;
      sh = sw / boxAspect;
      sx = 0;
      sy = (rh - sh) * 0.42;
    }
    lctx.drawImage(source, sx, sy, sw, sh, ax, 0, aw, H);

    // fade the left edge into the solid ground colours
    lctx.globalCompositeOperation = 'destination-in';
    const mask = lctx.createLinearGradient(ax, 0, W, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.2, 'rgba(0,0,0,0.55)');
    mask.addColorStop(0.46, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,1)');
    lctx.fillStyle = mask;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'source-over';

    ctx.drawImage(layer, 0, 0);
  }

  function drawGround(ctx, W, H, theme) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, theme.bg[0]);
    g.addColorStop(0.52, theme.bg[1]);
    g.addColorStop(1, theme.bg[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const gx = W * 0.8;
    const gy = H * 0.34;
    const far = Math.hypot(Math.max(gx, W - gx), Math.max(gy, H - gy));
    const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, far);
    rg.addColorStop(0, theme.glow);
    rg.addColorStop(0.55, theme.glowFade);
    rg.addColorStop(1, theme.glowFade);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawContent(ctx, W, H, opts, theme) {
    const cq = W / 100;                 // 1cqw in px (14.4 at 1440)
    const left = 9.2 * cq;
    const right = W * 0.66 - 2 * cq;
    const top = 8.6 * cq;
    const bottom = H - 7 * cq;
    const width = right - left;

    let y = top;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    /* overline */
    const overSize = 2.15 * cq;
    const overLH = overSize * 1.1;
    setFont(ctx, '700 ' + overSize + 'px ' + FONT_LATIN);
    ctx.fillStyle = theme.sub;
    let base = baselineAt(ctx, y, overLH, '700 ' + overSize + 'px ' + FONT_LATIN, 'A CHRISTMAS');
    drawTracked(ctx, 'A CHRISTMAS POSTCARD', left, base, 0.26 * overSize);
    y += overLH;

    /* title */
    y += 1.3 * cq;
    const titleSize = 7.1 * cq;
    const titleFont = 'italic 600 ' + titleSize + 'px ' + FONT_LATIN;
    setFont(ctx, titleFont);
    ctx.fillStyle = theme.ink;
    base = baselineAt(ctx, y, titleSize, titleFont, 'Merry Christmas');
    ctx.fillText('Merry Christmas', left, base);
    y += titleSize;
    y += 2.7 * cq;

    /* salute · 亲爱的 {name}： */
    const saluteSize = 3.05 * cq;
    const saluteLH = saluteSize * 1.4;
    const saluteFont = '600 ' + saluteSize + 'px ' + FONT_SERIF;
    setFont(ctx, saluteFont);
    const to = opts.to || FALLBACK_TO;
    const prefix = '亲爱的 ';
    const suffix = '：';
    const prefixW = ctx.measureText(prefix).width;
    const suffixW = ctx.measureText(suffix).width;
    const nameMax = Math.max(saluteSize, width - prefixW - suffixW);
    const name = fitEllipsis(ctx, to, nameMax);
    const nameW = ctx.measureText(name).width;
    base = baselineAt(ctx, y, saluteLH, saluteFont, '亲爱的你：');
    ctx.fillStyle = theme.ink;
    ctx.fillText(prefix, left, base);
    ctx.fillStyle = theme.sub;
    ctx.fillText(name, left + prefixW, base);
    ctx.fillStyle = theme.ink;
    ctx.fillText(suffix, left + prefixW + nameW, base);
    y += saluteLH;
    y += 1.4 * cq;

    /* footer geometry (footer hugs the bottom padding) */
    const signSize = 3.2 * cq;
    const signLH = signSize * 1.2;
    const dateSize = 2.05 * cq;
    const dateLH = dateSize * 1.2;
    const footH = Math.max(signLH, dateLH);
    const footGap = 1.8 * cq;
    const footBottom = bottom;
    const footTop = footBottom - footH;

    /* message */
    const msgTop = y;
    const msgBottom = footTop - footGap;
    const msgMaxH = Math.max(msgBottom - msgTop, 0);
    const rawMsg = msgForPreview(opts.msg);
    let msgSize = 2.68 * cq;
    let msgLH = msgSize * 1.78;
    let msgFont = '400 ' + msgSize + 'px ' + FONT_SERIF;
    setFont(ctx, msgFont);
    let lines = wrapMessage(ctx, rawMsg, width);
    let guard = 0;
    // gentle auto-fit for messages with lots of manual line breaks
    while (lines.length * msgLH > msgMaxH + 0.5 && msgSize > 1.45 * cq && guard < 26) {
      msgSize -= 0.75;
      msgLH = msgSize * 1.78;
      msgFont = '400 ' + msgSize + 'px ' + FONT_SERIF;
      setFont(ctx, msgFont);
      lines = wrapMessage(ctx, rawMsg, width);
      guard += 1;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 3, msgTop, width + 6, msgMaxH + 1);
    ctx.clip();
    setFont(ctx, msgFont);
    ctx.fillStyle = theme.ink;
    ctx.globalAlpha = 0.93;
    for (let i = 0; i < lines.length; i++) {
      const lineTop = msgTop + i * msgLH;
      if (lineTop > msgBottom + 1) break;
      const lineBase = baselineAt(ctx, lineTop, msgLH, msgFont, '国');
      if (lines[i]) ctx.fillText(lines[i], left, lineBase);
    }
    ctx.restore();

    /* date (right, bottom aligned) */
    const dateFont = '600 ' + dateSize + 'px ' + FONT_LATIN;
    setFont(ctx, dateFont);
    const dateText = String(opts.year) + ' · 12 · 25';
    const dateTracking = 0.1 * dateSize;
    const dateW = measureTracked(ctx, dateText, dateTracking);
    const dateX = right - dateW;
    const dateBase = baselineAt(ctx, footBottom - dateLH, dateLH, dateFont, '2026');
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = theme.ink;
    drawTracked(ctx, dateText, dateX, dateBase, dateTracking);
    ctx.restore();

    /* sign (left, squeezed if needed) */
    const signFont = '400 ' + signSize + 'px ' + FONT_SCRIPT;
    setFont(ctx, signFont);
    const footGapPx = 2 * cq;
    const signMax = Math.max(signSize * 3, width - dateW - footGapPx);
    const signText = fitEllipsis(ctx, '—— ' + (opts.from || FALLBACK_FROM), signMax);
    const signBase = baselineAt(ctx, footBottom - signLH, signLH, signFont, '—— 你');
    ctx.fillStyle = theme.sub;
    ctx.fillText(signText, left, signBase);

    ctx.restore();
  }

  function drawFrame(ctx, W, H, theme) {
    const cq = W / 100;
    ctx.save();
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 0.12 * cq;
    roundRectPath(ctx, 2.6 * cq, 2.6 * cq, W - 5.2 * cq, H - 5.2 * cq, 0.8 * cq);
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 0.1 * cq;
    roundRectPath(ctx, 3.15 * cq, 3.15 * cq, W - 6.3 * cq, H - 6.3 * cq, 0.5 * cq);
    ctx.stroke();
    ctx.restore();
  }

  function drawStamp(ctx, W, H, theme) {
    const cq = W / 100;
    const w = 11.2 * cq;
    const h = 13.4 * cq;
    const top = 6.4 * cq;
    const right = 6 * cq;
    const cx = W - right - w / 2;
    const cy = top + h / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((4 * Math.PI) / 180);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    // cream paper body with soft drop shadow
    ctx.save();
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 0);
    ctx.shadowColor = 'rgba(0,0,0,.28)';
    ctx.shadowBlur = 0.8 * cq;
    ctx.shadowOffsetY = 0.8 * cq;
    ctx.fillStyle = '#f8efdd';
    ctx.fill();
    ctx.restore();

    // inner dashed frame
    ctx.save();
    const inset = 0.6 * cq;
    roundRectPath(ctx, -w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2, 0);
    ctx.strokeStyle = 'rgba(31,66,56,.55)';
    ctx.lineWidth = 0.14 * cq;
    ctx.setLineDash([0.36 * cq, 0.3 * cq]);
    ctx.stroke();
    ctx.restore();

    // column content, centred like the CSS flex column
    const starSize = 2.3 * cq;
    const numSize = 4.6 * cq;
    const decSize = 1.55 * cq;
    const gap = 0.2 * cq;
    const totalH = starSize + gap + numSize + gap + decSize;
    let ty = -h / 2 + (h - totalH) / 2;

    // star ✦
    ctx.fillStyle = '#c8964d';
    drawSparkle(ctx, 0, ty + starSize / 2, starSize * 0.42);
    ty += starSize + gap;

    // 25
    const numFont = '700 ' + numSize + 'px ' + FONT_LATIN;
    setFont(ctx, numFont);
    ctx.fillStyle = '#b3423a';
    ctx.textAlign = 'center';
    let base = baselineAt(ctx, ty, numSize, numFont, '25');
    ctx.fillText('25', 0, base);
    ty += numSize + gap;

    // DEC
    const decFont = '700 ' + decSize + 'px ' + FONT_UI;
    setFont(ctx, decFont);
    ctx.fillStyle = '#47695c';
    ctx.textAlign = 'left';
    base = baselineAt(ctx, ty, decSize, decFont, 'DEC');
    const decTracking = 0.16 * decSize;
    const decW = measureTracked(ctx, 'DEC', decTracking);
    drawTracked(ctx, 'DEC', -decW / 2, base, decTracking);

    ctx.restore();
  }

  function drawPostmark(ctx, W, H, theme) {
    const cq = W / 100;
    const size = 11.6 * cq;
    const top = 15.6 * cq;
    const right = 14.6 * cq;
    const cx = W - right - size / 2;
    const cy = top + size / 2;
    const radius = size / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((-13 * Math.PI) / 180);
    ctx.textBaseline = 'alphabetic';

    // outer ring + copy
    ctx.globalAlpha = 0.62;
    ctx.strokeStyle = theme.sub;
    ctx.lineWidth = 0.14 * cq;
    ctx.beginPath();
    ctx.arc(0, 0, radius - ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.stroke();

    // inner dashed ring
    ctx.save();
    ctx.globalAlpha = 0.434;
    ctx.lineWidth = 0.1 * cq;
    ctx.setLineDash([0.36 * cq, 0.3 * cq]);
    ctx.beginPath();
    ctx.arc(0, 0, radius - 0.7 * cq - 0.05 * cq, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = theme.sub;
    const spanSize = 1.15 * cq;
    const numSize = 2.25 * cq;
    const tagSize = 1 * cq;
    const gap = 0.25 * cq;
    const lhSpan = spanSize * 1.1;
    const lhNum = numSize * 1.1;
    const lhTag = tagSize * 1.1;
    const totalH = lhSpan + gap + lhNum + gap + lhTag;
    let ty = -totalH / 2;

    const spanFont = '600 ' + spanSize + 'px ' + FONT_UI;
    setFont(ctx, spanFont);
    ctx.textAlign = 'left';
    const spanTrack = 0.12 * spanSize;
    const spanW = measureTracked(ctx, 'NORTH POLE', spanTrack);
    let base = baselineAt(ctx, ty, lhSpan, spanFont, 'NORTH POLE');
    drawTracked(ctx, 'NORTH POLE', -spanW / 2, base, spanTrack);
    ty += lhSpan + gap;

    const numFont = '600 ' + numSize + 'px ' + FONT_LATIN;
    setFont(ctx, numFont);
    ctx.textAlign = 'center';
    base = baselineAt(ctx, ty, lhNum, numFont, '25 · 12');
    ctx.fillText('25 · 12', 0, base);
    ty += lhNum + gap;

    const tagFont = '400 ' + tagSize + 'px ' + FONT_UI;
    setFont(ctx, tagFont);
    ctx.textAlign = 'left';
    const tagTrack = 0.12 * tagSize;
    const tagW = measureTracked(ctx, 'GREETINGS', tagTrack);
    base = baselineAt(ctx, ty, lhTag, tagFont, 'GREETINGS');
    drawTracked(ctx, 'GREETINGS', -tagW / 2, base, tagTrack);

    ctx.restore();
  }

  function renderPostcard(ctx, W, H, opts, img, theme) {
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    drawGround(ctx, W, H, theme);
    drawArtwork(ctx, W, H, img, theme);
    drawContent(ctx, W, H, opts, theme);
    drawFrame(ctx, W, H, theme);
    drawStamp(ctx, W, H, theme);
    drawPostmark(ctx, W, H, theme);
    ctx.restore();
  }

  /* ---------- asset loading ---------- */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('postcard artwork failed to load'));
      img.src = src;
      if (img.complete && img.naturalWidth > 0) resolve(img);
    });
  }

  async function ensureFonts() {
    if (!document.fonts) return;
    const loads = [];
    try {
      loads.push(document.fonts.load('600 44px "Noto Serif SC"', '亲爱的愿你平安'));
      loads.push(document.fonts.load('700 31px "Cormorant Garamond"', 'A CHRISTMAS 25'));
      loads.push(document.fonts.load('italic 600 100px "Cormorant Garamond"', 'Merry Christmas'));
      loads.push(document.fonts.load('400 46px "Ma Shan Zheng"', '—— 一个惦记你的人'));
    } catch (e) {}
    try {
      await Promise.allSettled(loads);
      if (document.fonts.ready) await document.fonts.ready;
    } catch (e) {}
  }

  function snapshotOpts() {
    return {
      to: cleanName(state.to, 10),
      from: cleanName(state.from, 10),
      msg: sanitizeMsg(state.msg, 64),
      year: yearText(),
      theme: state.theme
    };
  }

  async function renderBlob() {
    const opts = snapshotOpts();
    const theme = THEMES[opts.theme] || THEMES.pine;
    const results = await Promise.all([loadImage(theme.art), ensureFonts()]);
    const img = results[0];
    const W = 1440;
    const H = 960;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d context unavailable');
    renderPostcard(ctx, W, H, opts, img, theme);
    return await new Promise((resolve, reject) => {
      try {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('postcard export failed'));
        }, 'image/png');
      } catch (e) { reject(e); }
    });
  }

  function safeFileName(name) {
    const n = String(name || FALLBACK_TO)
      .replace(/[\\/:*?"<>|\r\n\t]/g, '')
      .replace(/\s+/g, '')
      .slice(0, 10);
    return n || FALLBACK_TO;
  }

  let exporting = false;
  let exportOk = false;
  let downloadResetTimer = 0;
  async function downloadPostcard() {
    if (exporting) return;
    if (!ensureMessage()) return;
    exporting = true;
    exportOk = false;
    window.clearTimeout(downloadResetTimer);
    const originalLabel = downloadLabel ? downloadLabel.textContent : '';
    if (downloadBtn) {
      downloadBtn.classList.remove('is-done');
      downloadBtn.disabled = true;
      downloadBtn.classList.add('is-working');
      downloadBtn.setAttribute('aria-busy', 'true');
    }
    if (downloadLabel) downloadLabel.textContent = '正在生成明信片…';
    try {
      const blob = await renderBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '圣诞明信片-给' + safeFileName(state.to) + '.png';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      X.showToast('明信片已经保存成图片啦，去下载里看看。', { light: true, duration: 3200 });
      X.snow.burst(window.innerWidth * 0.62, window.innerHeight * 0.42, 16, { gold: true, power: 130, up: 26 });
      exportOk = true;
    } catch (err) {
      X.showToast('图片暂时没能生成，请稍后再试一次。', { light: true, duration: 3000 });
      if (window.console && console.warn) console.warn('[postcard] export failed:', err);
    } finally {
      exporting = false;
      window.clearTimeout(downloadResetTimer);
      if (downloadBtn) {
        downloadBtn.disabled = false;
        downloadBtn.classList.remove('is-working');
        downloadBtn.removeAttribute('aria-busy');
      }
      if (exportOk) {
        if (downloadBtn) downloadBtn.classList.add('is-done');
        if (downloadLabel) downloadLabel.textContent = '已保存图片';
        downloadResetTimer = window.setTimeout(() => {
          if (downloadBtn) downloadBtn.classList.remove('is-done');
          if (downloadLabel) downloadLabel.textContent = originalLabel || '保存明信片图片';
        }, 2200);
      } else if (downloadLabel) {
        downloadLabel.textContent = originalLabel || '保存明信片图片';
      }
    }
  }

  /* ---------- bind actions ---------- */
  if (downloadBtn) downloadBtn.addEventListener('click', downloadPostcard);
  if (copyBtn) copyBtn.addEventListener('click', copyShareLink);

  /* ---------- boot ---------- */
  setTheme(initTheme, { save: false });
  syncAll();
  // the preview theme lives on the preview card, not on <html>
  preview.dataset.theme = state.theme;

  /* public handle for tests / console */
  X.postcard = {
    buildShareUrl,
    renderBlob,
    getState() { return { to: state.to, from: state.from, msg: state.msg, theme: state.theme }; }
  };
})();
