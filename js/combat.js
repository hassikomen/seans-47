'use strict';
/* ==========================================================================
   SEANS 47 — combat.js
   Silahlar, vuruş tespiti, mermiler, gürültü ve düşman mermileri.
   ========================================================================== */
(function (HK) {
  HK.WEAPONS = {
    pipe: { name: 'Demir Boru', melee: true, dmg: 24, range: 25, arc: 2.1, cd: 0.46, stamina: 11, noise: 60 },
    pistol: { name: 'Tabanca', dmg: 22, mag: 8, ammo: 'ammo_p', cd: 0.27, reload: 1.15, spread: 0.03, pellets: 1, noise: 270, sound: 'shot', shake: 2.2 },
    shotgun: { name: 'Pompalı', dmg: 12, mag: 4, ammo: 'ammo_s', cd: 0.95, reload: 1.7, spread: 0.19, pellets: 6, noise: 350, sound: 'shotgun', shake: 5 },
  };

  const C = (HK.Combat = {
    tracers: [],
    shots: [],   // düşman mermileri
    rings: [],   // duyulabilen gürültünün yarıçapı (oyuncu görsün)
    clear() { this.tracers.length = 0; this.shots.length = 0; this.rings.length = 0; },

    noise(x, y, radius) {
      if (C.rings.length < 8) C.rings.push({ x, y, r: radius * 0.75, t: 0 });
      for (const e of HK.G.enemies) e.hear(x, y, radius);
    },

    startReload(p) {
      const w = HK.WEAPONS[p.weapon];
      if (!w || w.melee || p.reloadT > 0) return false;
      if (p.mags[p.weapon] >= w.mag || !HK.Inventory.has(w.ammo)) return false;
      p.reloadT = w.reload;
      HK.Audio.play('reload', 0.8);
      return true;
    },
    finishReload(p) {
      const w = HK.WEAPONS[p.weapon];
      if (!w || w.melee) return;
      const n = Math.min(w.mag - p.mags[p.weapon], HK.Inventory.count(w.ammo));
      if (n <= 0) return;
      p.mags[p.weapon] += n;
      HK.Inventory.remove(w.ammo, n);
    },

    attack(p) {
      const w = HK.WEAPONS[p.weapon];
      if (!w || p.cd > 0 || p.reloadT > 0) return false;
      if (w.melee) return C.swing(p, w);
      if (p.mags[p.weapon] <= 0) {
        p.cd = 0.3;
        if (!C.startReload(p)) HK.Audio.play('empty');
        return false;
      }
      p.mags[p.weapon]--;
      p.cd = w.cd;
      p.muzzleT = 0.07;
      p.recoil = 3;
      const a = p.angle, mx = p.x + Math.cos(a) * 11, my = p.y + Math.sin(a) * 11;
      HK.Audio.play(w.sound, 0.9);
      HK.Cam.shake(w.shake);
      HK.Cam.kick(a + Math.PI, w.shake);
      HK.FX.casing(p.x, p.y - 6, a);
      HK.FX.smoke(mx, my - 8, 1);
      for (let i = 0; i < w.pellets; i++) {
        const ang = a + HK.rand(-w.spread, w.spread);
        C.hitscan(p.x, p.y, ang, w.dmg);
      }
      C.noise(p.x, p.y, w.noise);
      return true;
    },

    hitscan(x, y, ang, dmg) {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let best = HK.World.rayLength(x, y, ang, 280), target = null;
      for (const t of C.targets()) {
        const rx = t.x - x, ry = t.y - y;
        const along = rx * dx + ry * dy, perp = Math.abs(rx * dy - ry * dx);
        if (along > 0 && along < best + 2 && perp < t.hitR) { best = along; target = t; }
      }
      const hx = x + dx * best, hy = y + dy * best;
      C.tracers.push({ x0: x + dx * 12, y0: y + dy * 12 - 8, x1: hx, y1: hy - 8, life: 0.06 });
      if (target) target.damage(dmg, ang, 70);
      else { HK.FX.sparks(hx, hy - 8, ang); }
    },
    targets() {
      const list = HK.G.enemies.filter((e) => e.targetable);
      return HK.G.hittables.length ? list.concat(HK.G.hittables.filter((h) => !h.dead)) : list;
    },

    swing(p, w) {
      if (p.stamina < 5) return false;
      p.stamina = Math.max(0, p.stamina - w.stamina);
      p.cd = w.cd;
      p.swingT = 0.22;
      p.swingDir = -(p.swingDir || 1);
      HK.Audio.play('swing', 0.8);
      let landed = false;
      for (const t of C.targets()) {
        const d = HK.dist(p.x, p.y, t.x, t.y);
        if (d > w.range + t.hitR) continue;
        const a = Math.atan2(t.y - p.y, t.x - p.x);
        if (Math.abs(HK.angDiff(p.angle, a)) > w.arc / 2 && d > 9) continue;
        if (!HK.World.lineClear(p.x, p.y, t.x, t.y)) continue;
        t.damage(w.dmg, a, 170);
        landed = true;
      }
      if (landed) { HK.Audio.play('hit'); HK.Audio.play('clank', 0.5); HK.Cam.shake(2.6); HK.FX.glitch(0.12); HK.G.hitStop = 0.05; }
      else {
        const hx = p.x + Math.cos(p.angle) * 18, hy = p.y + Math.sin(p.angle) * 18;
        if (HK.World.solid(Math.floor(hx / HK.T), Math.floor(hy / HK.T))) { HK.Audio.play('clank'); HK.FX.sparks(hx, hy - 6, p.angle); HK.Cam.shake(1.4); }
      }
      C.noise(p.x, p.y, landed ? w.noise * 1.6 : w.noise);
      return true;
    },

    shoot(x, y, ang, speed, dmg) {
      C.shots.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg, life: 3.2 });
    },

    update(dt) {
      for (let i = C.tracers.length - 1; i >= 0; i--) if ((C.tracers[i].life -= dt) <= 0) C.tracers.splice(i, 1);
      for (let i = C.rings.length - 1; i >= 0; i--) if ((C.rings[i].t += dt) > 0.45) C.rings.splice(i, 1);
      const p = HK.G.player;
      for (let i = C.shots.length - 1; i >= 0; i--) {
        const s = C.shots[i];
        s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (Math.random() < dt * 26) HK.FX.spawn({ x: s.x, y: s.y - 6, life: 0.3, color: '#8e8a9a', drag: 3 });
        if (HK.dist(s.x, s.y, p.x, p.y) < p.r + 3) { p.damage(s.dmg, Math.atan2(s.vy, s.vx)); C.shots.splice(i, 1); continue; }
        if (s.life <= 0 || HK.World.opaque(Math.floor(s.x / HK.T), Math.floor(s.y / HK.T))) C.shots.splice(i, 1);
      }
    },
    draw(g, camX, camY) {
      g.fillStyle = '#c9c4b4';
      for (const n of C.rings) {
        const k = n.t / 0.45, r = n.r * (0.3 + 0.7 * Math.sqrt(k)), dots = Math.max(16, Math.round(r / 5));
        g.globalAlpha = 0.3 * (1 - k);
        for (let i = 0; i < dots; i++) {
          const a = (i / dots) * HK.TAU;
          g.fillRect(Math.round(n.x - camX + Math.cos(a) * r), Math.round(n.y - camY + Math.sin(a) * r), 2, 1);
        }
      }
      g.globalAlpha = 1;
      for (const t of C.tracers) line(g, t.x0 - camX, t.y0 - camY, t.x1 - camX, t.y1 - camY, '#e8d9a0', 1, 0.75);
      for (const s of C.shots) {
        const x = Math.round(s.x - camX), y = Math.round(s.y - camY - 6);
        g.fillStyle = Math.random() < 0.5 ? '#e8e3d4' : '#86222a';
        g.fillRect(x - 2, y - 1, 4, 2); g.fillRect(x - 1, y - 2, 2, 4);
      }
    },
  });

  /** Bresenham: her açıda keskin piksel çizgisi. */
  function line(g, x0, y0, x1, y1, color, size = 1, alpha = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, n = 0;
    g.globalAlpha = alpha;
    g.fillStyle = color;
    for (;;) {
      g.fillRect(x0, y0, size, size);
      if ((x0 === x1 && y0 === y1) || ++n > 600) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    g.globalAlpha = 1;
  }
  HK.line = line;
})(window.HK);
