'use strict';
/* ==========================================================================
   SEANS 47 — engine.js
   Çekirdek: sabitler, matematik, rastgelelik, girdi, ekran ve kamera.
   ========================================================================== */
window.HK = window.HK || {};

(function (HK) {
  let W = 480, H = 270;
  const T = 16, TAU = Math.PI * 2;
  // W×H iç çözünürlük; telefonda dikeyde değişir. pad: alttaki dokunmatik alan,
  // top: üstteki düğme şeridi, oy: 270 yüksekliğe göre tasarlanmış ekranları ortalama payı.
  Object.assign(HK, { W, H, T, TAU, pad: 0, top: 0, oy: 0 });
  const sizeWatchers = [];
  HK.onSize = (fn) => { sizeWatchers.push(fn); fn(); };
  HK.setSize = (w, h) => {
    if (w === W && h === H) return;
    W = HK.W = w; H = HK.H = h;
    sizeWatchers.forEach((fn) => fn());
  };

  /* ---- Matematik -------------------------------------------------------- */
  HK.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  HK.lerp = (a, b, t) => a + (b - a) * t;
  HK.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  HK.rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  HK.randi = (a, b) => Math.floor(HK.rand(a, b + 1));
  HK.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  HK.dist = (x0, y0, x1, y1) => Math.hypot(x1 - x0, y1 - y0);
  HK.angDiff = (a, b) => {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };
  /** Tekrarlanabilir rastgele sayı üreteci (mulberry32). */
  HK.rng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  HK.hash = (x, y, s = 0) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647 ^ 0x5bd1e995);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  /** 4x4 Bayer matrisi: ışık ve gölgede piksel sanatına uygun titreşimli geçiş. */
  HK.BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  HK.canvas = (w, h, opts) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    c.g = c.getContext('2d', opts);
    c.g.imageSmoothingEnabled = false;
    return c;
  };

  /* ---- Girdi ------------------------------------------------------------ */
  const Input = (HK.Input = {
    keys: Object.create(null),
    hits: Object.create(null),
    typed: [],
    mouse: { x: W / 2, y: H / 2, down: false, hit: false, right: false, moved: false, wheel: 0 },
    usedMouse: false,
    down(...codes) { return codes.some((c) => this.keys[c]); },
    pressed(...codes) { return codes.some((c) => this.hits[c]); },
    /** Bir ekran açıldığında aynı tuş vuruşunun alttaki katmana sızmasını önler. */
    flush() {
      this.hits = Object.create(null);
      this.typed.length = 0;
      this.mouse.hit = false;
      this.mouse.wheel = 0;
    },
    endFrame() { this.flush(); this.mouse.moved = false; },
    releaseAll() { this.keys = Object.create(null); this.mouse.down = false; this.mouse.right = false; this.flush(); },
  });

  const SWALLOW = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', 'Quote', 'Slash']);

  HK.initInput = (screen) => {
    const m = Input.mouse;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (SWALLOW.has(e.code)) e.preventDefault();
      if (!e.repeat) {
        Input.hits[e.code] = true;
        if (e.key.length === 1) Input.typed.push(e.key);
      } else if (HK.UI && HK.UI.top() && /Arrow|Key[WASD]/.test(e.code)) {
        Input.hits[e.code] = true;
      }
      Input.keys[e.code] = true;
      HK.onGesture && HK.onGesture();
    });
    addEventListener('keyup', (e) => { Input.keys[e.code] = false; });
    const place = (e) => {
      const r = screen.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * W, ny = ((e.clientY - r.top) / r.height) * H;
      if (Math.abs(nx - m.x) + Math.abs(ny - m.y) > 0.4) { m.moved = true; Input.usedMouse = true; }
      m.x = HK.clamp(nx, 0, W - 1);
      m.y = HK.clamp(ny, 0, H - 1);
    };
    addEventListener('mousemove', place);
    addEventListener('mousedown', (e) => {
      place(e);
      if (e.button === 0) { m.down = true; m.hit = true; }
      if (e.button === 2) m.right = true;
      HK.onGesture && HK.onGesture();
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) m.down = false;
      if (e.button === 2) m.right = false;
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { m.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('blur', () => {
      Input.releaseAll();
      HK.onBlur && HK.onBlur();
    });
  };

  /* ---- Ekran ------------------------------------------------------------ */
  const Display = (HK.Display = {
    view: null, g: null, screen: null, sg: null, k: 2,
    init(screen) {
      this.screen = screen;
      this.sg = screen.getContext('2d', { alpha: false });
      this.view = HK.canvas(W, H, { alpha: false });
      this.g = this.view.g;
      addEventListener('resize', () => this.resize());
      document.addEventListener('fullscreenchange', () => this.resize());
      this.resize();
    },
    resize() {
      const dpr = window.devicePixelRatio || 1;
      const portrait = !!(HK.Touch && HK.Touch.on) && innerHeight > innerWidth;
      HK.setSize(portrait ? 270 : 480, portrait ? HK.clamp(Math.round((270 * innerHeight) / innerWidth), 420, 600) : 270);
      const unit = 270 / innerWidth, safe = portrait ? HK.Touch.safe() : null;
      HK.pad = portrait ? Math.round((200 + safe.bottom) * unit) : 0;
      HK.top = portrait ? Math.round((46 + safe.top) * unit) : 0;
      HK.oy = portrait ? Math.round((H - 270) / 2) : 0;
      if (this.view.width !== W || this.view.height !== H) { this.view.width = W; this.view.height = H; this.g.imageSmoothingEnabled = false; }
      const fit = Math.min(innerWidth / W, innerHeight / H);
      // telefonda çözünürlüğü sınırla: akıcılık için
      this.k = HK.clamp(Math.round(fit * dpr), 1, HK.Touch && HK.Touch.on ? 3 : 5);
      this.screen.width = W * this.k;
      this.screen.height = H * this.k;
      this.screen.style.width = Math.floor(W * fit) + 'px';
      this.screen.style.height = Math.floor(H * fit) + 'px';
      this.sg.imageSmoothingEnabled = false;
      HK.Post && HK.Post.onResize(this.k);
    },
    toggleFullscreen(on) {
      const el = document.documentElement;
      const want = on === undefined ? !document.fullscreenElement : on;
      if (want && !document.fullscreenElement) {
        const p = el.requestFullscreen && el.requestFullscreen();
        if (p) p.then(() => {
          // ESC'in duraklatma tuşu olarak kalabilmesi için (Chrome destekliyor).
          if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape']).catch(() => {});
        }).catch(() => {});
      } else if (!want && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    },
  });

  /* ---- Kamera ----------------------------------------------------------- */
  const Cam = (HK.Cam = {
    x: 0, y: 0, fx: 0, fy: 0, shakeAmt: 0, kickX: 0, kickY: 0, ox: 0, oy: 0, focus: null,
    shake(v) { if (HK.Settings.data.shake) this.shakeAmt = Math.min(9, Math.max(this.shakeAmt, v)); },
    kick(a, v) { if (HK.Settings.data.shake) { this.kickX += Math.cos(a) * v; this.kickY += Math.sin(a) * v; } },
    snap(x, y) { this.fx = x; this.fy = y; this.apply(0); },
    follow(x, y, dt, k = 6) {
      this.fx = HK.damp(this.fx, x, k, dt);
      this.fy = HK.damp(this.fy, y, k, dt);
      this.apply(dt);
    },
    apply(dt) {
      const lw = HK.World.w * T, lh = HK.World.h * T;
      const cx = lw <= W ? (lw - W) / 2 : HK.clamp(this.fx - W / 2, 0, lw - W);
      // dikeyde oyuncu, dokunmatik alanın üstünde kalan bölümün ortasında durur
      const vh = H - HK.pad;
      const cy = lh <= vh ? (lh - vh) / 2 : HK.clamp(this.fy - vh / 2, 0, lh - vh);
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * (6 + this.shakeAmt * 5));
      this.kickX = HK.damp(this.kickX, 0, 14, dt);
      this.kickY = HK.damp(this.kickY, 0, 14, dt);
      const s = this.shakeAmt;
      this.ox = (Math.random() * 2 - 1) * s + this.kickX;
      this.oy = (Math.random() * 2 - 1) * s + this.kickY;
      this.x = Math.round(cx + this.ox);
      this.y = Math.round(cy + this.oy);
    },
    sees(x, y, m = 40) {
      return x > this.x - m && x < this.x + W + m && y > this.y - m && y < this.y + H + m;
    },
  });

  /** Üreteç tabanlı sahne betikleri: `yield 1.5` bekler, `yield () => koşul` koşulu bekler. */
  const Script = (HK.Script = {
    list: [],
    run(genFn, opts = {}) {
      const s = { it: genFn(), wait: 0, cond: null, block: !!opts.block, tag: opts.tag || '' };
      this.list.push(s);
      return s;
    },
    get blocking() { return this.list.some((s) => s.block); },
    clear() { this.list.length = 0; },
    update(dt) {
      for (const s of this.list.slice()) {
        if (!this.list.includes(s)) continue;
        if (s.wait > 0) { s.wait -= dt; if (s.wait > 0) continue; }
        if (s.cond) { if (!s.cond()) continue; s.cond = null; }
        const r = s.it.next();
        if (r.done) { const i = this.list.indexOf(s); if (i >= 0) this.list.splice(i, 1); continue; }
        if (typeof r.value === 'number') s.wait = r.value;
        else if (typeof r.value === 'function') s.cond = r.value;
      }
    },
  });
  void Display; void Cam; void Script;
})(window.HK);
