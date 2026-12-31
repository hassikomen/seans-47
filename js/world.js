'use strict';
/* ==========================================================================
   SEANS 47 — world.js
   Karo ızgarası, çarpışma çözümü, görüş hattı ve yol bulma (akış alanı).
   ========================================================================== */
(function (HK) {
  const T = HK.T, TAU = HK.TAU;

  const World = (HK.World = {
    w: 1, h: 1, grid: [' '], doorAt: new Map(), solids: [], floor: null, version: 0,
    blocked: new Uint8Array(1),

    load(w, h, grid) {
      this.w = w; this.h = h; this.grid = grid;
      this.doorAt = new Map(); this.solids = []; this.floor = null;
      this.blocked = new Uint8Array(w * h);
      this.version++;
    },
    char(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? ' ' : this.grid[y * this.w + x]; },
    setChar(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) { this.grid[y * this.w + x] = c; this.version++; } },
    info(x, y) { return HK.TILES[this.char(x, y)] || HK.TILES[' ']; },
    solid(x, y) {
      if (this.info(x, y).solid) return true;
      const d = this.doorAt.get(y * this.w + x);
      return !!d && !d.open;
    },
    opaque(x, y) {
      if (this.info(x, y).opaque) return true;
      const d = this.doorAt.get(y * this.w + x);
      return !!d && !d.open && !d.seeThrough;
    },
    outdoor(x, y) { return this.info(x, y).outdoor; },
    surfaceAt(px, py) { return this.info(Math.floor(px / T), Math.floor(py / T)).surface; },

    addDoor(d) { for (const [x, y] of d.tiles) this.doorAt.set(y * this.w + x, d); this.version++; },
    addSolid(r) { this.solids.push(r); this.rebuildBlocked(); },
    removeSolid(r) { const i = this.solids.indexOf(r); if (i >= 0) { this.solids.splice(i, 1); this.rebuildBlocked(); } },
    /** Yol bulmada eşyaların kapladığı karolar. */
    rebuildBlocked() {
      this.blocked.fill(0);
      for (const r of this.solids) {
        const x0 = Math.floor((r.x + 3) / T), x1 = Math.floor((r.x + r.w - 4) / T);
        const y0 = Math.floor((r.y + 3) / T), y1 = Math.floor((r.y + r.h - 4) / T);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.blocked[y * this.w + x] = 1;
      }
    },
    passable(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && !this.solid(x, y) && !this.blocked[y * this.w + x]; },

    /* ---- Çarpışma ------------------------------------------------------- */
    pushOut(e, rx, ry, rw, rh) {
      const r = e.r;
      const cx = HK.clamp(e.x, rx, rx + rw), cy = HK.clamp(e.y, ry, ry + rh);
      const dx = e.x - cx, dy = e.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) return false;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        e.x += (dx / d) * (r - d); e.y += (dy / d) * (r - d);
      } else {
        const l = e.x - rx, rr = rx + rw - e.x, t = e.y - ry, b = ry + rh - e.y, m = Math.min(l, rr, t, b);
        if (m === l) e.x = rx - r; else if (m === rr) e.x = rx + rw + r; else if (m === t) e.y = ry - r; else e.y = ry + rh + r;
      }
      return true;
    },
    resolve(e) {
      let hit = false;
      const r = e.r;
      const x0 = Math.floor((e.x - r) / T), x1 = Math.floor((e.x + r) / T);
      const y0 = Math.floor((e.y - r) / T), y1 = Math.floor((e.y + r) / T);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.solid(x, y)) hit = this.pushOut(e, x * T, y * T, T, T) || hit;
      for (const s of this.solids) {
        if (e.x + r < s.x || e.x - r > s.x + s.w || e.y + r < s.y || e.y - r > s.y + s.h) continue;
        hit = this.pushOut(e, s.x, s.y, s.w, s.h) || hit;
      }
      return hit;
    },
    /** Cisim şu anda bir duvarın ya da katı eşyanın içinde mi? Konumu değiştirmez. */
    overlaps(e) {
      const r = e.r - 0.05;
      const hits = (rx, ry, rw, rh) => {
        const dx = e.x - HK.clamp(e.x, rx, rx + rw), dy = e.y - HK.clamp(e.y, ry, ry + rh);
        return dx * dx + dy * dy < r * r;
      };
      for (let y = Math.floor((e.y - r) / T); y <= Math.floor((e.y + r) / T); y++)
        for (let x = Math.floor((e.x - r) / T); x <= Math.floor((e.x + r) / T); x++) if (this.solid(x, y) && hits(x * T, y * T, T, T)) return true;
      return this.solids.some((s) => hits(s.x, s.y, s.w, s.h));
    },
    /** Dairesel cismi alt adımlarla hareket ettirir; duvar boyunca kayar. */
    move(e, dx, dy) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3));
      let hit = false;
      const step = (sx, sy) => {
        const px = e.x, py = e.y, wasClear = !this.overlaps(e);
        e.x += sx; e.y += sy;
        hit = this.resolve(e) || hit;
        // Cisimden dar bir aralıkta bir engelden itilen gövde ötekinin içine girer: o adımı geri al.
        if (wasClear && this.overlaps(e)) { e.x = px; e.y = py; hit = true; }
      };
      for (let i = 0; i < steps; i++) { step(dx / steps, 0); step(0, dy / steps); }
      return hit;
    },
    free(x, y, r) { const e = { x, y, r }; return !this.resolve(e); },

    /* ---- Görüş ve atış -------------------------------------------------- */
    /** İki nokta arasında görüşü kesen opak karo veya kapalı kapı var mı? */
    lineClear(x0, y0, x1, y1) {
      const d = Math.hypot(x1 - x0, y1 - y0);
      if (d < 1) return true;
      return HK.Light.cast(x0, y0, Math.atan2(y1 - y0, x1 - x0), d) >= d - 0.5;
    },
    /** Mermi: duvarlara ve katı eşyalara kadar olan uzaklık. */
    rayLength(x, y, ang, max) {
      let d = HK.Light.cast(x, y, ang, max);
      const dx = Math.cos(ang), dy = Math.sin(ang);
      for (const s of this.solids) {
        if (s.low) continue;
        let tmin = 0, tmax = d;
        const slab = (o, v, lo, hi) => {
          if (Math.abs(v) < 1e-6) return o >= lo && o <= hi;
          let a = (lo - o) / v, b = (hi - o) / v;
          if (a > b) { const t = a; a = b; b = t; }
          tmin = Math.max(tmin, a); tmax = Math.min(tmax, b);
          return tmin <= tmax;
        };
        if (slab(x, dx, s.x, s.x + s.w) && slab(y, dy, s.y, s.y + s.h)) d = tmin;
      }
      return d;
    },

    /* ---- Akış alanı ----------------------------------------------------- */
    flow(tx, ty, out) {
      const W = this.w, H = this.h;
      if (!out || out.length !== W * H) out = new Int16Array(W * H);
      out.fill(-1);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return out;
      const q = [ty * W + tx];
      out[q[0]] = 0;
      for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % W, y = (i / W) | 0;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          if (!this.passable(nx, ny)) continue;
          const j = ny * W + nx;
          if (out[j] >= 0) continue;
          out[j] = out[i] + 1;
          q.push(j);
        }
      }
      return out;
    },
    /** Akış alanında (x,y)'den hedefe doğru yön (radyan) ya da null. */
    steer(field, x, y) {
      const tx = Math.floor(x / T), ty = Math.floor(y / T), W = this.w;
      let best = field[ty * W + tx] >= 0 ? field[ty * W + tx] : 32000, bx = 0, by = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (!this.passable(tx + dx, ty + dy)) continue;
        if (dx && dy && (!this.passable(tx + dx, ty) || !this.passable(tx, ty + dy))) continue;
        const v = field[(ty + dy) * W + tx + dx];
        if (v >= 0 && v < best) { best = v; bx = dx; by = dy; }
      }
      if (!bx && !by) return null;
      return Math.atan2((ty + by) * T + T / 2 - y, (tx + bx) * T + T / 2 - x);
    },
  });
  void TAU; void World;
})(window.HK);
