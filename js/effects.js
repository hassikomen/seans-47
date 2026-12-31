'use strict';
/* ==========================================================================
   SEANS 47 — effects.js
   Parçacık havuzu, yağmur, sis, duman, yazı kırıntıları ve ekran efektleri
   (CRT, parazit, kararma, geçiş).
   ========================================================================== */
(function (HK) {
  const { T } = HK;
  let W, H;
  HK.onSize(() => ({ W, H } = HK));
  const MAX = 700;
  const parts = [];
  for (let i = 0; i < MAX; i++) parts.push({ on: false });
  let cursor = 0;
  const drops = [];
  let fogTex = null, words = [];

  function spawn(o) {
    for (let n = 0; n < MAX; n++) {
      cursor = (cursor + 1) % MAX;
      if (!parts[cursor].on) break;
    }
    const p = parts[cursor];
    p.on = true; p.x = o.x; p.y = o.y; p.vx = o.vx || 0; p.vy = o.vy || 0;
    p.life = p.max = o.life || 0.5; p.color = o.color || '#c9c4b4'; p.size = o.size || 1;
    p.grav = o.grav || 0; p.drag = o.drag === undefined ? 2 : o.drag; p.fade = o.fade !== false;
    p.grow = o.grow || 0; p.alpha = o.alpha === undefined ? 1 : o.alpha; p.lit = !!o.lit;
    return p;
  }

  function makeFog() {
    const S = 256, c = HK.canvas(S, S), img = c.g.createImageData(S, S);
    const oct = (x, y, cells, seed) => {
      const fx = (x / S) * cells, fy = (y / S) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
      const ux = fx - ix, uy = fy - iy, sx = ux * ux * (3 - 2 * ux), sy = uy * uy * (3 - 2 * uy);
      const h = (a, b) => HK.hash((a % cells + cells) % cells, (b % cells + cells) % cells, seed);
      return HK.lerp(HK.lerp(h(ix, iy), h(ix + 1, iy), sx), HK.lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx), sy);
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = oct(x, y, 4, 1) * 0.6 + oct(x, y, 9, 2) * 0.3 + oct(x, y, 21, 3) * 0.1;
      let a = HK.clamp((v - 0.42) * 2.4, 0, 1);
      a = Math.floor(a * 5 + HK.BAYER[(x & 3) + (y & 3) * 4]) / 5;
      const i = (y * S + x) * 4;
      img.data[i] = 150; img.data[i + 1] = 156; img.data[i + 2] = 160; img.data[i + 3] = a * 255;
    }
    c.g.putImageData(img, 0, 0);
    return c;
  }

  const FX = (HK.FX = {
    time: 0,
    lightningAmt: 0,
    glitchAmt: 0,
    hurtAmt: 0,
    fade: 0,
    fadeTarget: 0,
    fadeSpeed: 2,
    staticAmt: 0,
    whiteAmt: 0,
    spawn,
    clear() {
      for (const p of parts) p.on = false;
      words = [];
      drops.length = 0;
      this.glitchAmt = this.hurtAmt = this.staticAmt = this.lightningAmt = this.whiteAmt = 0;
    },
    lightning() { this.lightningAmt = 1; },
    glitch(v) { this.glitchAmt = Math.max(this.glitchAmt, v); },
    fadeOut(speed = 2) { this.fadeTarget = 1; this.fadeSpeed = speed; },
    fadeIn(speed = 1.2) { this.fadeTarget = 0; this.fadeSpeed = speed; },
    blackout() { this.fade = 1; this.fadeTarget = 1; },
    burst(x, y, color, n, speed, life = 0.45, extra) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * HK.TAU, s = Math.random() * speed;
        spawn(Object.assign({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * HK.rand(0.5, 1.3), color, drag: 5 }, extra));
      }
    },
    sparks(x, y, ang) {
      for (let i = 0; i < 7; i++) {
        const a = ang + Math.PI + HK.rand(-0.9, 0.9), s = HK.rand(40, 130);
        spawn({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HK.rand(0.08, 0.28), color: i % 3 ? '#d4ac3a' : '#e8e3d4', drag: 6, lit: true });
      }
    },
    /** Yankılar kan değil parazit ve mürekkep saçar. */
    ink(x, y, ang, n = 12) {
      for (let i = 0; i < n; i++) {
        const a = ang + HK.rand(-0.7, 0.7), s = HK.rand(20, 110);
        spawn({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: HK.rand(0.2, 0.6), color: HK.pick(['#09090c', '#09090c', '#53131a', '#c9c4b4']), size: Math.random() < 0.3 ? 2 : 1, drag: 6 });
      }
    },
    smoke(x, y, n = 1, color = '#6a6e74') {
      for (let i = 0; i < n; i++) spawn({ x: x + HK.rand(-3, 3), y: y + HK.rand(-2, 2), vx: HK.rand(-3, 7), vy: HK.rand(-17, -8), life: HK.rand(1.6, 3), color, size: 2, grow: 2.4, drag: 0.3, alpha: 0.2 });
    },
    casing(x, y, ang) {
      spawn({ x, y, vx: Math.cos(ang + 1.9) * HK.rand(30, 60), vy: Math.sin(ang + 1.9) * HK.rand(30, 60) - 20, grav: 90, life: 0.55, color: '#9d7b22', drag: 3, fade: false });
    },
    words(x, y, text, color = '#c9c4b4', life = 3.6) { words.push({ x, y, text, color, life, max: life }); },

    update(dt) {
      this.time += dt;
      this.lightningAmt = Math.max(0, this.lightningAmt - dt * 2.6);
      this.glitchAmt = Math.max(0, this.glitchAmt - dt * 1.7);
      this.hurtAmt = Math.max(0, this.hurtAmt - dt * 1.8);
      this.staticAmt = Math.max(0, this.staticAmt - dt * 1.6);
      this.whiteAmt = Math.max(0, this.whiteAmt - dt * 0.6);
      if (this.fade !== this.fadeTarget) {
        const s = Math.sign(this.fadeTarget - this.fade);
        this.fade = HK.clamp(this.fade + s * this.fadeSpeed * dt, 0, 1);
        if (s > 0 ? this.fade > this.fadeTarget : this.fade < this.fadeTarget) this.fade = this.fadeTarget;
      }
    },
    updateWorld(dt) {
      for (const p of parts) {
        if (!p.on) continue;
        p.life -= dt;
        if (p.life <= 0) { p.on = false; continue; }
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy *= d; p.vy += p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.size += p.grow * dt;
      }
      for (let i = words.length - 1; i >= 0; i--) {
        words[i].life -= dt; words[i].y -= dt * 6;
        if (words[i].life <= 0) words.splice(i, 1);
      }
    },
    /** lit=true olanlar karanlıktan sonra (kendi ışığıyla) çizilir. */
    draw(g, camX, camY, lit) {
      for (const p of parts) {
        if (!p.on || p.lit !== lit) continue;
        const x = p.x - camX, y = p.y - camY;
        if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
        const s = Math.max(1, Math.round(p.size));
        g.globalAlpha = p.alpha * (p.fade ? Math.min(1, (p.life / p.max) * 2) : 1);
        g.fillStyle = p.color;
        g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
      }
      g.globalAlpha = 1;
    },
    drawWords(g, camX, camY) {
      for (const w of words) {
        const a = Math.min(1, w.life, (w.max - w.life) * 3);
        HK.Font.draw(g, w.text, w.x - camX, w.y - camY, { color: w.color, alpha: a, align: 'center' });
      }
    },

    /* ---- Yağmur --------------------------------------------------------- */
    rain(dt, g, camX, camY, density) {
      const want = Math.round(260 * density);
      while (drops.length < want) drops.push({ x: camX + HK.rand(-40, W + 40), y: camY + HK.rand(-20, H + 40), z: HK.rand(0, 150), s: HK.rand(300, 420), splash: 0 });
      drops.length = want;
      g.fillStyle = '#8496a8';
      for (const d of drops) {
        if (d.splash > 0) {
          d.splash -= dt;
          const x = Math.round(d.x - camX), y = Math.round(d.y - camY), r = d.splash > 0.06 ? 1 : 2;
          g.globalAlpha = 0.38;
          g.fillRect(x - r, y, 1, 1); g.fillRect(x + r, y, 1, 1); g.fillRect(x, y - 1, 1, 1);
          if (d.splash <= 0) { d.z = HK.rand(90, 160); d.x = camX + HK.rand(-40, W + 60); d.y = camY + HK.rand(-20, H + 40); }
          continue;
        }
        d.z -= d.s * dt; d.x -= dt * 46;
        const out = HK.World.outdoor(Math.floor(d.x / T), Math.floor(d.y / T));
        if (d.z <= 0) {
          if (out) { d.splash = 0.12; d.z = 0; } else { d.z = HK.rand(90, 160); d.x = camX + HK.rand(-40, W + 60); d.y = camY + HK.rand(-20, H + 40); }
          continue;
        }
        if (!out) continue;
        const x = Math.round(d.x - camX), y = Math.round(d.y - camY - d.z);
        g.globalAlpha = 0.34;
        g.fillRect(x, y, 1, 3); g.fillRect(x + 1, y - 3, 1, 3);
      }
      g.globalAlpha = 1;
    },
    /* ---- Sis ------------------------------------------------------------ */
    fog(g, camX, camY, amount) {
      if (amount <= 0) return;
      if (!fogTex) fogTex = makeFog();
      const layer = (ox, oy, alpha) => {
        g.globalAlpha = alpha * amount;
        const x0 = -(((ox % 256) + 256) % 256), y0 = -(((oy % 256) + 256) % 256);
        for (let y = y0; y < H; y += 256) for (let x = x0; x < W; x += 256) g.drawImage(fogTex, Math.round(x), Math.round(y));
      };
      layer(camX * 1.1 + this.time * 9, camY * 1.1 + this.time * 2, 0.15);
      layer(camX * 0.85 - this.time * 5 + 90, camY * 0.85 + 130 + this.time * 3, 0.1);
      g.globalAlpha = 1;
    },
  });

  /* ---- Son işleme (büyütülmüş ekranda) ---------------------------------- */
  let scan = null, vignette = null, grain = [], tmp = null;
  HK.Post = {
    onResize(k) {
      if (vignette && (vignette.width !== W || vignette.height !== H)) { vignette = null; grain = []; }
      scan = HK.canvas(4, k);
      scan.g.fillStyle = 'rgba(0,0,0,0.2)';
      scan.g.fillRect(0, k - Math.max(1, Math.floor(k / 2.5)), 4, Math.max(1, Math.floor(k / 2.5)));
      scan.pattern = null;
    },
    build() {
      vignette = HK.canvas(W, H);
      const gr = vignette.g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(0,0,0,0.58)');
      vignette.g.fillStyle = gr;
      vignette.g.fillRect(0, 0, W, H);
      for (let n = 0; n < 4; n++) {
        const c = HK.canvas(W, H), img = c.g.createImageData(W, H);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = (Math.random() * 255) | 0;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        c.g.putImageData(img, 0, 0);
        grain.push(c);
      }
      tmp = HK.canvas(W, H);
    },
    present() {
      const D = HK.Display, g = D.g, sg = D.sg, k = D.k, set = HK.Settings.data;
      if (!vignette) this.build();
      // oyun katmanındaki ekran efektleri
      if (FX.lightningAmt > 0) {
        g.globalAlpha = FX.lightningAmt * FX.lightningAmt * (0.3 + Math.random() * 0.2);
        g.fillStyle = '#cdd8e4'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      }
      if (FX.hurtAmt > 0) {
        g.globalAlpha = Math.min(0.55, FX.hurtAmt * 0.55);
        g.fillStyle = '#5e1519'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
        g.drawImage(vignette, 0, 0);
      }
      if (FX.staticAmt > 0) {
        g.globalAlpha = Math.min(1, FX.staticAmt);
        g.drawImage(grain[(Math.random() * 4) | 0], 0, 0); g.globalAlpha = 1;
      }
      sg.globalCompositeOperation = 'source-over';
      sg.imageSmoothingEnabled = false;
      sg.drawImage(D.view, 0, 0, W * k, H * k);
      const gl = FX.glitchAmt;
      if (gl > 0.02) {
        for (let i = 0; i < 3 + gl * 8; i++) {
          const y = (Math.random() * H) | 0, h = 1 + ((Math.random() * 14 * gl) | 0), dx = ((Math.random() * 2 - 1) * 26 * gl) | 0;
          sg.drawImage(D.view, 0, y, W, h, dx * k, y * k, W * k, h * k);
        }
        if (set.crt) {
          tmp.g.globalCompositeOperation = 'source-over';
          tmp.g.drawImage(D.view, 0, 0);
          tmp.g.globalCompositeOperation = 'multiply';
          tmp.g.fillStyle = '#ff2030'; tmp.g.fillRect(0, 0, W, H);
          sg.globalCompositeOperation = 'lighter';
          sg.globalAlpha = Math.min(0.5, gl * 0.5);
          sg.drawImage(tmp, Math.round(3 * gl) * k + k, 0, W * k, H * k);
          sg.globalAlpha = 1;
          sg.globalCompositeOperation = 'source-over';
        }
      }
      if (set.crt) {
        sg.globalAlpha = 0.05;
        sg.drawImage(grain[(Math.random() * 4) | 0], 0, 0, W * k, H * k);
        sg.globalAlpha = 1;
        sg.drawImage(vignette, 0, 0, W * k, H * k);
        if (!scan.pattern) scan.pattern = sg.createPattern(scan, 'repeat');
        if (k > 1) { sg.fillStyle = scan.pattern; sg.fillRect(0, 0, W * k, H * k); }
        // yavaşça inen tarama bandı
        const by = ((FX.time * 34) % (H + 60)) - 30;
        sg.fillStyle = 'rgba(190,210,200,0.025)';
        sg.fillRect(0, by * k, W * k, 18 * k);
      }
    },
  };
})(window.HK);
