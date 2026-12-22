/* ==========================================================================
   雪落平安夜 · scenes.js
   Four little gifts, world carousel & wish wall
   ========================================================================== */
(function () {
  'use strict';
  const X = window.Xmas;
  if (!X) return;
  const { $, $$, pad2, pick, clamp } = X;

  const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  function retrigger(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function spawnSparkles(container, clientX, clientY, count, spread, colors) {
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const palette = colors || ['#f6d28d', '#ffe8b0', '#ff9b8c', '#b9d8d2', '#fbe3b3'];
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      s.textContent = Math.random() < 0.34 ? '✦' : Math.random() < 0.5 ? '✧' : '⋆';
      const angle = Math.random() * Math.PI * 2;
      const dist = spread * (0.35 + Math.random() * 0.95);
      s.style.setProperty('--x', (clientX - rect.left + (Math.random() - 0.5) * 26).toFixed(1) + 'px');
      s.style.setProperty('--y', (clientY - rect.top + (Math.random() - 0.5) * 26).toFixed(1) + 'px');
      s.style.setProperty('--tx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      s.style.setProperty('--ty', (Math.sin(angle) * dist - 16).toFixed(1) + 'px');
      s.style.setProperty('--s', (9 + Math.random() * 15).toFixed(1) + 'px');
      s.style.setProperty('--c', pick(palette));
      s.style.setProperty('--dur', (0.8 + Math.random() * 0.55).toFixed(2) + 's');
      s.style.setProperty('--delay', (Math.random() * 0.16).toFixed(2) + 's');
      container.appendChild(s);
      window.setTimeout(() => s.remove(), 1900);
    }
  }

  /* ======================================================================
     GIFT 01 · 点亮圣诞树
     ====================================================================== */
  (function initTree() {
    const scene = $('#treeScene');
    const wrap = $('#treeBaubles');
    const card = $('.gift-card--tree');
    const result = $('#treeResult');
    const btn = $('#treeBtn');
    const sparkles = $('#treeSparkles');
    if (!scene || !wrap || !btn) return;
    const baubles = $$('.bauble', wrap);
    const btnLabel = $('span', btn);
    let busy = false;

    const snapshot = () => {
      const on = baubles.filter((b) => b.classList.contains('is-on'));
      return { count: on.length, words: on.map((b) => b.dataset.word || '') };
    };

    function setButtonLabel(count) {
      if (btnLabel) btnLabel.textContent = count === 6 ? '再挂一遍' : count === 0 ? '挂上第一颗彩球' : '挂上下一个彩球';
    }

    function updateUI(opts) {
      opts = opts || {};
      const s = snapshot();
      scene.classList.toggle('is-lit', s.count > 0);
      if (card) card.classList.toggle('is-complete', s.count === 6);

      baubles.forEach((b) => { b.classList.remove('is-next'); });
      const next = baubles.find((b) => !b.classList.contains('is-on'));
      if (next) next.classList.add('is-next');

      if (s.count === 0) {
        result.classList.remove('is-bright');
        result.textContent = '还差 6 颗彩球，树就能亮起来。';
      } else if (s.count < 6) {
        result.classList.add('is-bright');
        result.textContent = '已挂上 ' + s.count + ' 颗：' + s.words.join('、') + '。还差 ' + (6 - s.count) + ' 颗，树就要亮啦。';
      } else {
        result.classList.add('is-bright');
        result.textContent = '整棵树都亮了。平安、喜乐、顺遂、有光、被爱、好梦，今晚全都归你。';
      }

      setButtonLabel(s.count);
      btn.disabled = !!opts.busy;
    }

    function celebrateTree() {
      const rect = scene.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.42;
      spawnSparkles(sparkles, cx, cy, 32, 118, ['#f6d28d', '#ffe8b0', '#ff9b8c', '#b9d8d2', '#fbe3b3']);
      X.snow.burst(cx, cy, 30, { gold: true, power: 175, up: 44 });
      X.showToast('树亮啦！愿平安、喜乐、顺遂、有光、被爱、好梦，今晚都落在你身上。', { duration: 3600 });
    }

    function attach(bauble) {
      if (bauble.classList.contains('is-on')) return;
      const before = snapshot().count;
      bauble.classList.add('is-on');
      bauble.classList.remove('is-next');
      bauble.setAttribute('aria-pressed', 'true');

      const r = bauble.getBoundingClientRect();
      spawnSparkles(sparkles, r.left + r.width / 2, r.top + r.height / 2, 6, 34, ['#ffe8b0', '#f6d28d', '#ffffff']);
      X.snow.burst(r.left + r.width / 2, r.top + r.height / 2, 5, { gold: before >= 4, power: 85, up: 12 });

      const after = snapshot().count;
      updateUI({ busy: busy });
      if (after === 6 && before < 6) celebrateTree();
    }

    function resetTree() {
      busy = false;
      baubles.forEach((b) => {
        b.classList.remove('is-on', 'is-next');
        b.setAttribute('aria-pressed', 'false');
      });
      if (sparkles) sparkles.innerHTML = '';
      updateUI({ busy: false });
    }

    baubles.forEach((bauble) => {
      bauble.addEventListener('click', () => {
        if (busy || bauble.classList.contains('is-on')) return;
        attach(bauble);
      });
    });

    btn.addEventListener('click', async () => {
      if (busy) return;
      const s = snapshot();
      if (s.count === 6) { resetTree(); return; }

      busy = true;
      btn.disabled = true;
      const remaining = baubles.filter((b) => !b.classList.contains('is-on'));
      for (let i = 0; i < remaining.length; i++) {
        attach(remaining[i]);
        if (i < remaining.length - 1) await delay(X.reduceMotion ? 45 : 450);
      }
      busy = false;
      updateUI({ busy: false });
    });

    updateUI({ busy: false });
  })();

  /* ======================================================================
     GIFT 02 · 摇一摇水晶球
     ====================================================================== */
  (function initGlobe() {
    const globe = $('#globeBtn');
    const flakesWrap = $('#globeFlakes');
    const result = $('#globeResult');
    const shakeBtn = $('#globeShakeBtn');
    if (!globe || !result) return;

    const messages = [
      '雪落下来的时候，所有没说完的话，都会被温柔接住。',
      '今晚不用赶路，慢慢走，灯会等你。',
      '把冻僵的手揣进兜里，把心放在暖和的地方。',
      '有人正在想你，只是还没来得及告诉你。',
      '生活偶尔冷一点没关系，你口袋里一直有糖。',
      '愿你这个冬天，被窝是暖的，心事是轻的。'
    ];
    let lastIdx = -1;
    let shakeTimer = 0;
    let snowTimer = 0;

    function makeFlakes() {
      if (!flakesWrap) return;
      const frag = document.createDocumentFragment();
      const count = 26;
      for (let i = 0; i < count; i++) {
        const f = document.createElement('span');
        f.className = 'flake';
        f.style.setProperty('--x', (7 + Math.random() * 86).toFixed(1) + '%');
        f.style.setProperty('--s', (2.6 + Math.random() * 4.2).toFixed(1) + 'px');
        f.style.setProperty('--t', (1.7 + Math.random() * 1.7).toFixed(2) + 's');
        f.style.setProperty('--dl', (Math.random() * 1.7).toFixed(2) + 's');
        f.style.setProperty('--dx', (Math.random() * 34 - 17).toFixed(0) + 'px');
        f.style.setProperty('--o', (0.62 + Math.random() * 0.36).toFixed(2));
        f.style.setProperty('--rot', Math.round(90 + Math.random() * 220) + 'deg');
        frag.appendChild(f);
      }
      flakesWrap.innerHTML = '';
      flakesWrap.appendChild(frag);
    }

    function shake() {
      globe.classList.remove('is-shaking');
      void globe.offsetWidth;
      makeFlakes();
      globe.classList.add('is-shaking', 'is-snowing');
      window.clearTimeout(shakeTimer);
      shakeTimer = window.setTimeout(() => globe.classList.remove('is-shaking'), 950);
      window.clearTimeout(snowTimer);
      snowTimer = window.setTimeout(() => globe.classList.remove('is-snowing'), 6600);

      let idx;
      do { idx = Math.floor(Math.random() * messages.length); } while (idx === lastIdx && messages.length > 1);
      lastIdx = idx;
      result.textContent = '“' + messages[idx] + '”';
      retrigger(result, 'is-swap');

      const r = globe.getBoundingClientRect();
      X.snow.burst(r.left + r.width / 2, r.top + r.height * 0.2, 8, { gold: false, power: 82, up: 8 });
    }

    globe.addEventListener('click', shake);
    if (shakeBtn) shakeBtn.addEventListener('click', shake);
  })();

  /* ======================================================================
     GIFT 03 · 抽一支今日圣诞签
     ====================================================================== */
  (function initFortune() {
    const slip = $('#fortuneSlip');
    const levelEl = $('#fortuneLevel');
    const noEl = $('#fortuneNo');
    const textEl = $('#fortuneText');
    const yiEl = $('#fortuneYi');
    const jiEl = $('#fortuneJi');
    const hintEl = $('#fortuneHint');
    const btn = $('#fortuneBtn');
    if (!slip || !btn) return;
    const btnLabel = $('span', btn);

    const fortunes = [
      { level: '上上签 · 好眠', text: '今晚的烦恼到此为止。把手机放远一点，被子拉高一点，剩下的交给明天。', yi: '早点睡', ji: '翻旧账' },
      { level: '上上签 · 被爱', text: '你不需要在今晚变得闪闪发光。有人喜欢你，就是因为你本来的样子。', yi: '做自己', ji: '自我怀疑' },
      { level: '中吉签 · 松弛', text: '把“坚持”暂时换成“歇一会儿”。能走到这里，你已经很了不起了。', yi: '歇一歇', ji: '硬撑' },
      { level: '大吉签 · 胃口', text: '认真吃饭的人运气不会太差。今晚想吃点热的，就现在去吃。', yi: '热汤面', ji: '凑合吃' },
      { level: '上上签 · 相遇', text: '想见的人，别只放在心里。发一句“最近好吗”，故事可能就续上了。', yi: '主动问候', ji: '已读不回' },
      { level: '小吉签 · 自在', text: '不必把每一件事都做到满分。今天有一顿饭吃得开心，就算赢了。', yi: '放过自己', ji: '追求满分' },
      { level: '上上签 · 团圆', text: '给家里打个电话吧。不用报喜不报忧，听听他们的声音，也是一种团圆。', yi: '打个电话', ji: '报喜不报忧' },
      { level: '中吉签 · 勇气', text: '你犹豫了很久的那件事，答案其实已经在心里了。慢慢来，但别骗自己。', yi: '听内心', ji: '反复纠结' },
      { level: '上上签 · 平安', text: '出门记得戴围巾，过马路记得看灯。平平安安，是所有好运的前提。', yi: '慢慢走', ji: '闯红灯' },
      { level: '小吉签 · 放下', text: '有些事没做好，不代表你不好。允许遗憾存在，也允许自己翻篇。', yi: '翻篇', ji: '反复复盘' },
      { level: '上上签 · 小确幸', text: '明天会有一件很小的事让你笑出来——可能是一杯热饮，也可能是路边亮着的灯。', yi: '抬头看看', ji: '低头赶路' },
      { level: '大吉签 · 好运', text: '吃到好运的人，也会把好运分给别人。所以今晚，你就是那颗藏起来的杏仁。', yi: '收下好运', ji: '谦虚过头' }
    ];

    let bag = [];
    let lastIdx = -1;
    let drawCount = 0;
    let busy = false;

    function refillBag() {
      bag = fortunes.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
      }
      if (bag.length > 1 && bag[bag.length - 1] === lastIdx) {
        const t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t;
      }
    }

    function draw() {
      if (busy) return;
      busy = true;
      if (!bag.length) refillBag();
      const idx = bag.pop();
      lastIdx = idx;
      drawCount += 1;
      const f = fortunes[idx];

      retrigger(slip, 'is-drawing');
      slip.classList.remove('is-fresh');

      const swap = () => {
        levelEl.textContent = f.level;
        noEl.textContent = 'NO. ' + pad2(idx + 1) + ' / 12';
        textEl.textContent = f.text;
        yiEl.textContent = f.yi;
        jiEl.textContent = f.ji;
        slip.classList.add('is-fresh');
        hintEl.textContent = '已为你抽出今晚的第 ' + drawCount + ' 支签 · 愿它刚好说中你需要的那句话。';
        if (btnLabel) btnLabel.textContent = '再抽一支';
        const r = slip.getBoundingClientRect();
        X.snow.burst(r.left + r.width / 2, r.top + 18, 10, { gold: true, power: 95, up: 16 });
      };

      if (X.reduceMotion) swap(); else window.setTimeout(swap, 190);
      window.setTimeout(() => { busy = false; }, X.reduceMotion ? 40 : 560);
    }

    slip.setAttribute('aria-live', 'polite');
    btn.addEventListener('click', draw);
  })();

  /* ======================================================================
     GIFT 04 · 手摇八音盒（Web Audio 合成《铃儿响叮当》）
     ====================================================================== */
  (function initMusicBox() {
    const btn = $('#mboxBtn');
    const mbox = $('#mbox');
    const lightsWrap = $('#mboxLights');
    const result = $('#mboxResult');
    if (!btn || !mbox || !result) return;
    const btnLabel = $('span', btn);
    const lights = lightsWrap ? $$('i', lightsWrap) : [];

    const SLOT = 0.19;          // one eighth-note step in seconds
    const BARS = 8;
    const SLOTS = 64;           // 8 bars * 8 eighth-note steps
    const RING = 0.55;          // let the last chord ring before releasing
    const TOTAL_SEC = SLOTS * SLOT + RING;
    const MASTER = 0.82;

    // [step, midi note, held steps] — condensed 8-bar chorus in C major
    const melody = [
      [0, 76, 2], [1, 76, 1], [2, 76, 2], [4, 76, 1], [5, 76, 1], [6, 76, 2],
      [8, 76, 1], [9, 79, 1], [10, 72, 1], [11, 74, 1], [12, 76, 2.2],
      [16, 77, 1], [17, 77, 1], [18, 77, 1], [19, 77, 1],
      [20, 77, 1], [21, 76, 1], [22, 76, 1], [23, 76, 1],
      [24, 76, 1], [25, 74, 1], [26, 74, 1], [27, 76, 1], [28, 74, 2], [31, 79, 1],
      [32, 76, 2], [33, 76, 1], [34, 76, 2], [36, 76, 1], [37, 76, 1], [38, 76, 2],
      [40, 76, 1], [41, 79, 1], [42, 72, 1], [43, 74, 1], [44, 76, 2.2],
      [48, 77, 1], [49, 77, 1], [50, 77, 1], [51, 77, 1],
      [52, 77, 1], [53, 76, 1], [54, 76, 1], [55, 76, 1],
      [56, 79, 1], [57, 79, 1], [58, 77, 1], [59, 74, 1], [60, 72, 2.6]
    ];
    const barChords = [
      { bass: [48, 55], arp: [60, 64, 67, 72] }, // C
      { bass: [48, 55], arp: [60, 64, 67, 72] },
      { bass: [41, 48], arp: [53, 57, 60, 65] }, // F
      { bass: [48, 55], arp: [60, 64, 67, 72] }, // C
      { bass: [48, 55], arp: [60, 64, 67, 72] },
      { bass: [48, 55], arp: [60, 64, 67, 72] },
      { bass: [41, 48], arp: [53, 57, 60, 65] }, // F
      { bass: [43, 50], arp: [55, 59, 62, 67] }  // G
    ];

    let ctx = null, bus = null, script = null;
    let starting = false, playing = false, usedAudio = false;
    let startCtxTime = 0, startPerf = 0, endTimer = 0, rafId = 0, lastLight = -1;

    const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

    function makeImpulse(seconds, decay) {
      const rate = ctx.sampleRate;
      const len = Math.max(1, Math.floor(rate * seconds));
      const buf = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
        }
      }
      return buf;
    }

    function ensureContext() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      bus = ctx.createGain();
      bus.gain.value = MASTER;

      const dry = ctx.createGain();
      dry.gain.value = 0.86;
      const wet = ctx.createGain();
      wet.gain.value = 0.3;
      const reverb = ctx.createConvolver();
      reverb.buffer = makeImpulse(1.6, 2.6);

      bus.connect(dry);
      dry.connect(ctx.destination);
      bus.connect(reverb);
      reverb.connect(wet);
      wet.connect(ctx.destination);
      return ctx;
    }

    // A small bell-like "tine": sine fundamental plus inharmonic shimmer
    function tine(midiNote, when, peak, decay) {
      const f = midiToFreq(midiNote);
      const partials = [
        [1, 1, 1],
        [2.003, 0.26, 0.52],
        [3.008, 0.1, 0.32],
        [4.17, 0.055, 0.2],
        [5.43, 0.025, 0.14]
      ];
      for (let i = 0; i < partials.length; i++) {
        const mult = partials[i][0], amp = partials[i][1], dk = partials[i][2];
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f * mult;
        const g = ctx.createGain();
        const target = Math.max(0.0002, peak * amp);
        const end = when + decay * dk;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(target, when + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(g);
        g.connect(bus);
        osc.start(when);
        osc.stop(end + 0.05);
      }
    }

    function scheduleSong(t0) {
      // melody
      for (let i = 0; i < melody.length; i++) {
        const step = melody[i][0], note = melody[i][1], held = melody[i][2];
        const when = t0 + step * SLOT;
        const decay = Math.min(2.1, 0.52 + held * SLOT * 2.7);
        tine(note, when, 0.3, decay);
        tine(note - 12, when, 0.042, decay * 0.9);
      }
      // soft bass + music-box counter arpeggio
      for (let b = 0; b < BARS; b++) {
        const chord = barChords[b];
        const b0 = t0 + b * 8 * SLOT;
        tine(chord.bass[0], b0, 0.085, 0.95);
        tine(chord.bass[1], b0 + 4 * SLOT, 0.062, 0.82);
        const offsets = [1, 2, 3, 5, 6, 7];
        for (let k = 0; k < offsets.length; k++) {
          const n = chord.arp[k % chord.arp.length] + 12;
          tine(n, b0 + offsets[k] * SLOT, 0.032, 0.52);
        }
      }
      // final C chord + little flourish
      const endT = t0 + 60 * SLOT;
      const chord = [[48, 0.085], [55, 0.062], [60, 0.052], [64, 0.058], [67, 0.058], [72, 0.088], [84, 0.046]];
      for (let i = 0; i < chord.length; i++) tine(chord[i][0], endT, chord[i][1], 2.0);
      const flourish = [79, 84, 88];
      for (let i = 0; i < flourish.length; i++) tine(flourish[i], endT + (i + 1) * SLOT, 0.033, 0.9);
    }

    function setLights(activeIndex) {
      for (let i = 0; i < lights.length; i++) lights[i].classList.toggle('is-on', i === activeIndex);
    }

    function finish() {
      if (!playing) return;
      playing = false;
      window.clearTimeout(endTimer);
      window.cancelAnimationFrame(rafId);
      mbox.classList.remove('is-playing');
      setLights(-1);
      btn.disabled = false;
      if (btnLabel) btnLabel.textContent = '再摇一遍';
      result.textContent = usedAudio
        ? '♪ 叮叮当——这一小段，送给小时候的你。'
        : '♪ 发条慢慢停了。声音好像走丢了，再点一次试试？';
      X.audio.duck(false);
    }

    function beginPlayback(audioOk) {
      playing = true;
      usedAudio = !!audioOk;
      startPerf = performance.now();
      mbox.classList.add('is-playing');
      btn.disabled = true;
      if (btnLabel) btnLabel.textContent = '正在演奏…';
      result.textContent = '♪ 叮叮当，叮叮当，铃儿响叮当…';
      X.audio.duck(true);

      const reduced = X.reduceMotion;
      if (reduced) setLights(0);
      else if (!audioOk) setLights(0);

      endTimer = window.setTimeout(finish, TOTAL_SEC * 1000 + 140);

      if (!reduced) {
        lastLight = -1;
        const loop = () => {
          if (!playing) return;
          const elapsed = audioOk && ctx ? ctx.currentTime - startCtxTime + 0.12 : (performance.now() - startPerf) / 1000;
          const step = Math.floor(elapsed / SLOT);
          if (step >= 0) {
            const active = step >= SLOTS ? 7 : step % 8;
            if (active !== lastLight) { lastLight = active; setLights(active); }
          }
          rafId = window.requestAnimationFrame(loop);
        };
        rafId = window.requestAnimationFrame(loop);
      }
    }

    async function start() {
      if (starting || playing) return;
      starting = true;
      btn.disabled = true;
      let ok = false;
      try {
        const c = ensureContext();
        if (c) {
          if (c.state === 'suspended') await c.resume();
          if (c.state === 'running') {
            startCtxTime = c.currentTime;
            scheduleSong(c.currentTime + 0.12);
            ok = true;
          }
        }
      } catch (err) {
        ok = false;
      }
      if ('speechSynthesis' in window) { /* no-op, keeps older engines happy */ }
      starting = false;
      btn.disabled = false;
      beginPlayback(ok);
      if (!ok) {
        X.showToast('八音盒的声音暂时没能响起来，不过它还是为你转了一圈。', { duration: 3000 });
      }
    }

    btn.addEventListener('click', start);
  })();

  /* ======================================================================
     WORLD · 环球圣诞明信片轮播
     ====================================================================== */
  (function initWorld() {
    const deck = $('#worldDeck');
    const viewport = $('#worldViewport');
    if (!deck || !viewport) return;
    const slides = $$('.world-slide', viewport);
    const prevBtn = $('#worldPrev');
    const nextBtn = $('#worldNext');
    const dots = $$('.world-dot', $('#worldDots'));
    const currentEl = $('#worldCurrent');
    const live = $('#worldLive');
    if (slides.length < 2) return;

    let index = 0;
    let liveTimer = 0;

    function announce(slide, i) {
      if (!live) return;
      window.clearTimeout(liveTimer);
      const place = $('.world-place', slide);
      const title = $('.world-title', slide);
      const label = '第 ' + (i + 1) + ' 张，共 ' + slides.length + ' 张：' + (place ? place.textContent.trim() : '') + '，' + (title ? title.textContent.trim() : '');
      live.textContent = '';
      liveTimer = window.setTimeout(() => { live.textContent = label; }, 40);
    }

    function goTo(next, opts) {
      opts = opts || {};
      const target = ((next % slides.length) + slides.length) % slides.length;
      if (target === index) return;
      slides.forEach((slide, i) => {
        const active = i === target;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
        if (active) slide.removeAttribute('inert');
        else slide.setAttribute('inert', '');
      });
      dots.forEach((dot, i) => {
        const active = i === target;
        dot.classList.toggle('is-active', active);
        if (active) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      if (currentEl) currentEl.textContent = pad2(target + 1);
      index = target;
      if (opts.announce !== false) announce(slides[index], index);
    }

    if (prevBtn) prevBtn.addEventListener('click', () => goTo(index - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => goTo(index + 1));
    dots.forEach((dot, i) => dot.addEventListener('click', () => goTo(i)));

    deck.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1); }
    });

    // touch swipe (horizontal)
    let touchX = 0, touchY = 0, tracking = false;
    viewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      tracking = true; touchX = e.clientX; touchY = e.clientY;
    }, { passive: true });
    viewport.addEventListener('pointerup', (e) => {
      if (!tracking || e.pointerType === 'mouse') return;
      tracking = false;
      const dx = e.clientX - touchX;
      const dy = e.clientY - touchY;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        if (dx < 0) goTo(index + 1); else goTo(index - 1);
      }
    }, { passive: true });
    viewport.addEventListener('pointercancel', () => { tracking = false; }, { passive: true });

    // make sure initial ARIA state matches HTML
    slides.forEach((slide, i) => {
      const active = i === 0;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      if (active) slide.removeAttribute('inert'); else slide.setAttribute('inert', '');
    });
  })();

  /* ======================================================================
     WISH · 把心愿挂在今晚的星星上
     ====================================================================== */
  (function initWish() {
    const form = $('#wishForm');
    const input = $('#wishInput');
    const field = $('#wishField');
    const countEl = $('#wishCount');
    const result = $('#wishResult');
    const borrowBtn = $('#wishBorrow');
    const wrap = form ? $('.wish-input-wrap', form) : null;
    const starsWrap = $('#wishStars');
    if (!form || !input || !field) return;

    const SEED_COUNT = 3;
    const MAX_STORED = 40;
    const MAX_SHOWN = 5;

    /* twinkling background stars */
    if (starsWrap) {
      const frag = document.createDocumentFragment();
      const total = X.reduceMotion ? 44 : 86;
      for (let i = 0; i < total; i++) {
        const s = document.createElement('i');
        s.style.setProperty('--x', (Math.random() * 100).toFixed(2) + '%');
        s.style.setProperty('--y', (Math.random() * 90).toFixed(2) + '%');
        s.style.setProperty('--s', (1 + Math.random() * 1.9).toFixed(2) + 'px');
        s.style.setProperty('--o', (0.25 + Math.random() * 0.72).toFixed(2));
        s.style.setProperty('--t', (2.6 + Math.random() * 4.4).toFixed(2) + 's');
        s.style.setProperty('--dl', (-Math.random() * 6).toFixed(2) + 's');
        frag.appendChild(s);
      }
      starsWrap.innerHTML = '';
      starsWrap.appendChild(frag);
    }

    /* restore wishes */
    let wishes = [];
    try {
      const raw = JSON.parse(X.store.get('xmas-wishes', '[]'));
      if (Array.isArray(raw)) {
        wishes = raw.map((it) => X.cleanText(typeof it === 'string' ? it : (it && it.text), 26)).filter(Boolean).slice(-MAX_STORED);
      }
    } catch (e) { wishes = []; }

    let count = parseInt(X.store.get('xmas-wish-count', '0'), 10);
    if (!isFinite(count) || count < 0) count = 0;
    if (count < wishes.length) count = wishes.length;

    function persist() {
      X.store.set('xmas-wishes', JSON.stringify(wishes.slice(-MAX_STORED)));
      X.store.set('xmas-wish-count', count);
    }

    function updateCount() {
      if (countEl) countEl.textContent = String(SEED_COUNT + count);
    }

    function renderMine(newText) {
      $$('.wish-pill--mine', field).forEach((el) => el.remove());
      const shown = wishes.slice(-MAX_SHOWN);
      shown.forEach((text, i) => {
        const pill = document.createElement('span');
        pill.className = 'wish-pill wish-pill--mine';
        pill.textContent = text;
        if (newText && i === shown.length - 1 && text === newText) pill.classList.add('is-new');
        field.appendChild(pill);
      });
      return $$('.wish-pill--mine', field).pop();
    }

    function shakeInput() {
      if (!wrap) return;
      wrap.classList.remove('is-shaking');
      void wrap.offsetWidth;
      wrap.classList.add('is-shaking');
      window.setTimeout(() => wrap.classList.remove('is-shaking'), 520);
      input.focus({ preventScroll: true });
    }

    function resetField() {
      $$('.wish-pill--mine', field).forEach((el) => el.remove());
    }

    function addWish(rawText) {
      const text = X.cleanText(rawText, 26);
      if (!text) {
        shakeInput();
        if (result) result.textContent = '先写点什么吧，哪怕只有三个字。';
        return false;
      }
      wishes.push(text);
      if (wishes.length > MAX_STORED) wishes = wishes.slice(-MAX_STORED);
      count += 1;
      persist();
      updateCount();

      const pill = renderMine(text);
      if (result) result.textContent = '今晚的第 ' + (SEED_COUNT + count) + ' 颗心愿星，为你亮起来了。';
      input.value = '';

      if (pill) {
        const r = pill.getBoundingClientRect();
        X.snow.burst(r.left + r.width / 2, r.top + r.height / 2, 28, { gold: true, power: 165, up: 34 });
      }
      const fr = field.getBoundingClientRect();
      X.snow.burst(fr.left + fr.width / 2, fr.top + Math.min(fr.height * 0.4, 150), 12, { gold: true, power: 120, up: 22 });
      return true;
    }

    const suggestions = [
      '愿家人平安，朋友常在',
      '愿明天有一顿热乎的饭',
      '愿今年的辛苦都有回音',
      '愿想见的人，很快就能见到',
      '愿我少一点内耗，多一点好眠',
      '愿所有晚归的人，都有一盏灯',
      '愿明年比今年更自由一点',
      '愿喜欢的人，也刚好喜欢我',
      '愿爸妈身体健康，慢慢变老',
      '愿我在新的一年，更勇敢一点',
      '愿今晚睡个好觉，明天有好事',
      '愿朋友们都发财，也不忘我'
    ];
    let lastBorrow = -1;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      addWish(input.value);
    });

    if (borrowBtn) {
      borrowBtn.addEventListener('click', () => {
        let idx;
        do { idx = Math.floor(Math.random() * suggestions.length); } while (idx === lastBorrow && suggestions.length > 1);
        lastBorrow = idx;
        input.value = suggestions[idx];
        input.focus({ preventScroll: true });
        try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) {}
        if (result) result.textContent = '借你一个愿望——点“挂上夜空”，它就属于你了。';
      });
    }

    /* initial paint */
    updateCount();
    resetField();
    if (wishes.length) renderMine(null);
    input.addEventListener('input', () => {
      if (result && result.textContent.indexOf('先写点什么') === 0) result.textContent = '';
    });
  })();
})();
