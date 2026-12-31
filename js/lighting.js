'use strict';
/* ==========================================================================
   SEANS 47 — lighting.js
   Karanlık katmanı, titreşimli (dithered) ışık maskeleri ve duvar gölgeleri.
   Gölgeler, ışık kaynağından karolara gönderilen ışınlardan oluşan
   görünürlük çokgeniyle kırpılır.
   ========================================================================== */
(function (HK) {
  const { T, TAU } = HK;
  let W, H;
  HK.onSize(() => ({ W, H } = HK));
  const radial = new Map(), cones = new Map(), glows = new Map();
  let dark = null;

  function mask(w, h, fn) {
    const c = HK.canvas(w, h);
    const img = c.g.createImageData(w, h);
    const LEVELS = 7;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = HK.clamp(fn(x + 0.5, y + 0.5), 0, 1);
      const q = Math.min(LEVELS, Math.floor(a * LEVELS + HK.BAYER[(x & 3) + (y & 3) * 4])) / LEVELS;
      img.data[(y * w + x) * 4 + 3] = Math.round(q * 255);
    }
    c.g.putImageData(img, 0, 0);
    return c;
  }
  function radialMask(r) {
    r = Math.max(4, Math.round(r / 4) * 4);
    let c = radial.get(r);
    if (!c) {
      c = mask(r * 2, r * 2, (x, y) => {
        const d = Math.hypot(x - r, y - r) / r;
        return Math.pow(HK.clamp(1 - d, 0, 1), 0.8) * 1.35;
      });
      radial.set(r, c);
    }
    return c;
  }
  function coneMask(len, half) {
    const key = len + ':' + half.toFixed(2);
    let c = cones.get(key);
    if (!c) {
      const hh = Math.ceil(len * Math.sin(Math.min(half, 1.4))) + 2;
      c = mask(len, hh * 2, (x, y) => {
        const d = Math.hypot(x, y - hh) / len;
        const a = Math.abs(Math.atan2(y - hh, x)) / half;
        if (d > 1 || a > 1) return 0;
        return Math.min(1, (1 - d) * 1.9) * Math.min(1, (1 - a) * 2.6);
      });
      cones.set(key, c);
    }
    return c;
  }
  const beams = new Map();
  function beamSprite(len, half, color) {
    const key = len + ':' + half.toFixed(2) + color;
    let c = beams.get(key);
    if (!c) {
      const m = coneMask(len, half);
      c = HK.canvas(m.width, m.height);
      c.g.drawImage(m, 0, 0);
      c.g.globalCompositeOperation = 'source-in';
      c.g.fillStyle = color;
      c.g.fillRect(0, 0, c.width, c.height);
      beams.set(key, c);
    }
    return c;
  }
  function glowSprite(color, r) {
    r = Math.round(r / 8) * 8 || 8;
    const key = color + r;
    let c = glows.get(key);
    if (!c) {
      c = HK.canvas(r * 2, r * 2);
      const gr = c.g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.g.fillStyle = gr;
      c.g.fillRect(0, 0, r * 2, r * 2);
      glows.set(key, c);
    }
    return c;
  }

  /** Işın izleme: opak bir karoya kadar olan uzaklık (DDA). */
  function cast(x, y, ang, max) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let tx = Math.floor(x / T), ty = Math.floor(y / T);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const ddx = dx === 0 ? Infinity : Math.abs(T / dx), ddy = dy === 0 ? Infinity : Math.abs(T / dy);
    let nx = dx === 0 ? Infinity : ((dx > 0 ? (tx + 1) * T - x : x - tx * T) / Math.abs(dx));
    let ny = dy === 0 ? Infinity : ((dy > 0 ? (ty + 1) * T - y : y - ty * T) / Math.abs(dy));
    let d = 0;
    while (d < max) {
      if (nx < ny) { d = nx; nx += ddx; tx += sx; } else { d = ny; ny += ddy; ty += sy; }
      if (HK.World.opaque(tx, ty)) return Math.min(d, max);
    }
    return max;
  }
  function polygon(x, y, radius, a0, a1, rays) {
    const pts = [x, y];
    for (let i = 0; i <= rays; i++) {
      const a = a0 + ((a1 - a0) * i) / rays;
      const d = Math.min(radius, cast(x, y, a, radius) + 11); // duvar yüzü de aydınlansın
      pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    return pts;
  }
  function clipTo(g, pts, camX, camY) {
    g.beginPath();
    g.moveTo(pts[0] - camX, pts[1] - camY);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] - camX, pts[i + 1] - camY);
    g.closePath();
    g.clip();
  }

  HK.Light = {
    cast,
    flicker(mode, t, seed) {
      if (!mode) return 1;
      if (mode === 'soft') return 0.92 + Math.sin(t * 7 + seed) * 0.04 + Math.sin(t * 13 + seed * 3) * 0.04;
      if (mode === 'broken') {
        const s = HK.hash(Math.floor(t * 11), seed | 0, 9);
        return Math.sin(t * 0.9 + seed) > 0.35 ? (s > 0.55 ? 1 : 0.08) : s > 0.93 ? 0.1 : 0.95;
      }
      if (mode === 'alarm') return 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 3 + seed)), 2);
      if (mode === 'tv') return 0.7 + HK.hash(Math.floor(t * 14), seed | 0) * 0.3;
      return 1;
    },
    /**
     * lights: {x,y,r,intensity,color,glow,shadows,cone:{angle,half},cache}
     * Dünya koordinatlarıyla verilir.
     */
    render(g, lights, ambient, camX, camY) {
      if (!dark || dark.width !== W || dark.height !== H) dark = HK.canvas(W, H);
      const d = dark.g;
      d.globalCompositeOperation = 'source-over';
      d.clearRect(0, 0, W, H);
      d.fillStyle = `rgba(3,4,8,${ambient})`;
      d.fillRect(0, 0, W, H);
      d.globalCompositeOperation = 'destination-out';
      const version = HK.World.version;
      for (const l of lights) {
        if (l.intensity <= 0.01) continue;
        const sx = l.x - camX, sy = l.y - camY;
        if (sx < -l.r || sy < -l.r || sx > W + l.r || sy > H + l.r) continue;
        d.save();
        d.globalAlpha = Math.min(1, l.intensity);
        if (l.cone) {
          const { angle, half } = l.cone;
          clipTo(d, polygon(l.x, l.y, l.r, angle - half, angle + half, 56), camX, camY);
          const m = coneMask(l.r, half);
          d.translate(Math.round(sx), Math.round(sy));
          d.rotate(angle);
          d.drawImage(m, 0, -m.height / 2);
        } else {
          if (l.shadows) {
            let pts = l.cache;
            if (!pts || l.cacheVersion !== version || l.cacheX !== l.x || l.cacheY !== l.y) {
              pts = polygon(l.x, l.y, l.r, 0, TAU, 72);
              l.cache = pts; l.cacheVersion = version; l.cacheX = l.x; l.cacheY = l.y;
            }
            clipTo(d, pts, camX, camY);
          }
          const m = radialMask(l.r);
          d.drawImage(m, Math.round(sx - m.width / 2), Math.round(sy - m.height / 2));
        }
        d.restore();
      }
      g.drawImage(dark, 0, 0);
      // renkli hale
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        if (!l.color || l.intensity <= 0.05) continue;
        const r = l.r * 0.8;
        const sx = l.x - camX, sy = l.y - camY;
        if (sx < -r || sy < -r || sx > W + r || sy > H + r) continue;
        if (l.cone) {
          const { angle, half } = l.cone;
          g.save();
          clipTo(g, polygon(l.x, l.y, l.r, angle - half, angle + half, 40), camX, camY);
          g.globalAlpha = (l.glow === undefined ? 0.16 : l.glow) * l.intensity;
          const b = beamSprite(l.r, half, l.color);
          g.translate(Math.round(sx), Math.round(sy));
          g.rotate(angle);
          g.drawImage(b, 0, -b.height / 2);
          g.restore();
          continue;
        }
        g.globalAlpha = (l.glow === undefined ? 0.16 : l.glow) * l.intensity;
        const s = glowSprite(l.color, r);
        g.drawImage(s, Math.round(sx - s.width / 2), Math.round(sy - s.height / 2));
      }
      g.restore();
    },
  };
})(window.HK);
