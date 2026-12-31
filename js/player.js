'use strict';
/* ==========================================================================
   SEANS 47 — player.js
   Oyuncu: sekiz yönlü hareket, dayanıklılık, fener, silah tutuşu.
   ========================================================================== */
(function (HK) {
  const WALK = 64, RUN = 104;

  HK.Player = class {
    constructor(x, y) {
      this.x = x; this.y = y; this.r = 4.6;
      this.hp = 100; this.stamina = 100; this.battery = 100;
      this.weapon = null;
      this.mags = { pistol: 8, shotgun: 4 };
      this.angle = Math.PI / 2;
      this.anim = 0; this.moving = false; this.running = false;
      this.cd = 0; this.reloadT = 0; this.swingT = 0; this.swingDir = 1; this.muzzleT = 0; this.recoil = 0;
      this.invuln = 0; this.focus = false; this.exhausted = false; this.stepT = 0;
      this.kx = 0; this.ky = 0; this.dead = false; this.frozen = false; this.heartT = 0;
    }

    equip(id) {
      if (!HK.Inventory.has(id) || !HK.WEAPONS[id] || this.weapon === id) return false;
      this.weapon = id; this.reloadT = 0; this.cd = 0.15;
      HK.Audio.play('ui');
      return true;
    }
    cycle(dir) {
      const owned = ['pipe', 'pistol', 'shotgun'].filter((w) => HK.Inventory.has(w));
      if (owned.length < 2) return;
      this.equip(owned[(owned.indexOf(this.weapon) + dir + owned.length) % owned.length]);
    }
    heal() {
      if (this.hp >= 100 || !HK.Inventory.has('medkit')) return false;
      HK.Inventory.remove('medkit');
      this.hp = Math.min(100, this.hp + 45);
      HK.Audio.play('heal');
      return true;
    }
    damage(amount, ang) {
      if (this.invuln > 0 || this.dead) return;
      this.hp = Math.max(0, this.hp - amount * HK.Settings.difficulty.dmg);
      this.invuln = 0.75;
      this.kx = Math.cos(ang) * 160; this.ky = Math.sin(ang) * 160;
      HK.FX.hurtAmt = 1; HK.FX.glitch(0.55);
      HK.Cam.shake(5);
      HK.Audio.play('hurt');
      HK.FX.burst(this.x, this.y - 8, '#86222a', 10, 70);
      if (this.hp <= 0) { this.dead = true; HK.G.onDeath(); }
    }

    /** input = false ise oyuncu kontrolü kapalıdır (konuşma, sahne). */
    update(dt, input) {
      const I = HK.Input, m = I.mouse;
      this.cd = Math.max(0, this.cd - dt);
      this.invuln = Math.max(0, this.invuln - dt);
      this.muzzleT = Math.max(0, this.muzzleT - dt);
      this.swingT = Math.max(0, this.swingT - dt);
      this.recoil = HK.damp(this.recoil, 0, 16, dt);
      if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) HK.Combat.finishReload(this); }
      if (this.dead) return;

      let mx = 0, my = 0;
      this.focus = false;
      if (input) {
        if (I.down('KeyW', 'ArrowUp')) my -= 1;
        if (I.down('KeyS', 'ArrowDown')) my += 1;
        if (I.down('KeyA', 'ArrowLeft')) mx -= 1;
        if (I.down('KeyD', 'ArrowRight')) mx += 1;
      }
      const moving = mx !== 0 || my !== 0;
      if (moving) { const n = Math.hypot(mx, my); mx /= n; my /= n; }

      // nişan: fare; fare hiç kullanılmadıysa yürüyüş yönü
      if (input) {
        if (m.moved || m.down) I.usedMouse = true;
        if (I.usedMouse) {
          const ax = m.x + HK.Cam.x - this.x, ay = m.y + HK.Cam.y - (this.y - 8);
          if (Math.hypot(ax, ay) > 3) this.angle = Math.atan2(ay, ax);
        } else if (moving) this.angle = Math.atan2(my, mx);
        const t = HK.Touch && HK.Touch.angle(this);
        if (t !== null && t !== undefined) this.angle = t;
      }

      if (input && (m.right || I.down('KeyF')) && this.battery > 1) {
        this.focus = true;
        this.battery = Math.max(0, this.battery - dt * 24);
      } else this.battery = Math.min(100, this.battery + dt * 11);

      if (this.exhausted && this.stamina > 30) this.exhausted = false;
      this.running = moving && input && I.down('ShiftLeft', 'ShiftRight') && !this.exhausted && !this.focus;
      if (this.running) {
        this.stamina = Math.max(0, this.stamina - dt * 24);
        if (this.stamina <= 0) this.exhausted = true;
      } else this.stamina = Math.min(100, this.stamina + dt * (moving ? 14 : 24));

      let speed = this.running ? RUN : WALK;
      if (this.focus) speed *= 0.62;
      const ox = this.x, oy = this.y;
      HK.World.move(this, mx * speed * dt + this.kx * dt, my * speed * dt + this.ky * dt);
      this.kx = HK.damp(this.kx, 0, 12, dt); this.ky = HK.damp(this.ky, 0, 12, dt);

      const travelled = Math.hypot(this.x - ox, this.y - oy);
      this.moving = moving && travelled > speed * dt * 0.2;
      if (this.moving) {
        this.anim += travelled / 9;
        this.stepT += travelled;
        if (this.stepT > (this.running ? 26 : 20)) {
          this.stepT = 0;
          const surf = HK.World.surfaceAt(this.x, this.y);
          HK.Audio.play('step', this.running ? 0.95 : 0.5, { surface: surf });
          if (this.running) HK.Combat.noise(this.x, this.y, 120);
          if (surf === 'wet') HK.FX.burst(this.x, this.y, '#6f8296', 3, 26, 0.25);
        }
      } else this.anim = 0;

      if (input) {
        const w = HK.WEAPONS[this.weapon];
        if (w && (m.hit || (w.melee && m.down))) HK.Combat.attack(this);
        if (I.pressed('Space') && w) HK.Combat.attack(this);
        if (I.pressed('KeyR')) HK.Combat.startReload(this);
        if (I.pressed('KeyQ') && !this.heal()) HK.Audio.play('empty');
        if (I.pressed('Digit1')) this.equip('pipe');
        if (I.pressed('Digit2')) this.equip('pistol');
        if (I.pressed('Digit3')) this.equip('shotgun');
        if (m.wheel) this.cycle(Math.sign(m.wheel));
      }
      if (this.hp < 30) {
        this.heartT -= dt;
        if (this.heartT <= 0) { this.heartT = 0.5 + this.hp / 50; HK.Audio.play('heart', 0.7); }
      }
    }

    lights(t, out) {
      const hx = this.x, hy = this.y - 4;
      const flick = this.battery < 12 && this.focus ? (Math.random() < 0.4 ? 0.3 : 1) : 1;
      out.push({ x: hx, y: hy, r: 60, intensity: 0.86, shadows: true });
      if (this.focus) out.push({ x: hx, y: hy, r: 176, intensity: flick, cone: { angle: this.angle, half: 0.34 }, color: '#d8d2b0', glow: 0.2 });
      else out.push({ x: hx, y: hy, r: 148, intensity: 0.94, cone: { angle: this.angle, half: 0.56 }, color: '#b8b49c', glow: 0.12 });
      if (this.muzzleT > 0) out.push({ x: hx + Math.cos(this.angle) * 14, y: hy + Math.sin(this.angle) * 14, r: 110, intensity: 1, color: '#e8b84a', glow: 0.4, shadows: true });
    }

    draw(g, camX, camY) {
      const x = Math.round(this.x - camX), y = Math.round(this.y - camY);
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(x - 6, y - 1, 12, 3); g.fillRect(x - 4, y - 2, 8, 5);
      if (this.invuln > 0 && ((this.invuln * 18) | 0) % 2) return;
      const view = HK.Sprites.viewFor(this.angle);
      let f = 0;
      if (this.moving) {
        f = 1 + (Math.floor(this.anim) % 4);
        // geri geri yürürken döngü tersine döner
        const bx = Math.cos(this.angle);
        if (HK.Input.down('KeyA') && bx > 0.5 || HK.Input.down('KeyD') && bx < -0.5) f = 5 - f;
      }
      const img = HK.Sprites.player[view][f];
      const behind = Math.sin(this.angle) < -0.35;
      if (behind) this.drawArms(g, x, y);
      g.drawImage(img, x - 8, y - 22);
      if (!behind) this.drawArms(g, x, y);
      if (this.reloadT > 0) {
        const w = HK.WEAPONS[this.weapon];
        const k = 1 - this.reloadT / w.reload;
        g.fillStyle = '#000'; g.fillRect(x - 9, y - 29, 18, 4);
        g.fillStyle = '#c9c4b4'; g.fillRect(x - 8, y - 28, Math.round(16 * k), 2);
      }
    }

    drawArms(g, x, y) {
      const L = HK.line;
      let a = this.angle;
      const sw = this.swingT > 0 ? 1 - this.swingT / 0.22 : -1;
      if (sw >= 0) a += this.swingDir * (-1.25 + sw * 2.5);
      const sx = x + Math.cos(this.angle + Math.PI / 2) * 3, sy = y - 10;
      const reach = 6 - this.recoil;
      const hx = sx + Math.cos(a) * reach, hy = sy + Math.sin(a) * reach * 0.8 + 1;
      L(g, sx, sy, hx, hy, '#07070a', 3);
      L(g, sx, sy, hx, hy, '#333f54', 2);
      const c = Math.cos(a), s = Math.sin(a) * 0.85;
      if (this.weapon === 'pipe') {
        L(g, hx - c * 2, hy - s * 2, hx + c * 12, hy + s * 12, '#07070a', 3);
        L(g, hx - c * 2, hy - s * 2, hx + c * 12, hy + s * 12, '#8a867f', 2);
        if (sw >= 0) for (let i = 1; i <= 3; i++) {
          const ta = a - this.swingDir * i * 0.24;
          L(g, hx + Math.cos(ta) * 9, hy + Math.sin(ta) * 8, hx + Math.cos(ta) * 15, hy + Math.sin(ta) * 13, '#c9c4b4', 1, 0.5 - i * 0.13);
        }
      } else if (this.weapon === 'pistol') {
        L(g, hx, hy - 1, hx + c * 5, hy + s * 5 - 1, '#07070a', 3);
        L(g, hx, hy - 1, hx + c * 5, hy + s * 5 - 1, '#77737a', 2);
      } else if (this.weapon === 'shotgun') {
        L(g, hx - c * 4, hy - s * 4, hx + c * 11, hy + s * 11, '#07070a', 3);
        L(g, hx - c * 4, hy - s * 4, hx + c * 1, hy + s * 1, '#5a3426', 2);
        L(g, hx + c * 1, hy + s * 1, hx + c * 11, hy + s * 11, '#8a867f', 2);
      }
      g.fillStyle = '#b39884';
      g.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
      if (this.muzzleT > 0) {
        const mx = Math.round(hx + c * (this.weapon === 'shotgun' ? 14 : 8)), my = Math.round(hy + s * (this.weapon === 'shotgun' ? 14 : 8));
        g.fillStyle = '#d4ac3a'; g.fillRect(mx - 3, my - 1, 6, 3); g.fillRect(mx - 1, my - 3, 3, 6);
        g.fillStyle = '#fff'; g.fillRect(mx - 1, my - 1, 3, 3);
      }
    }
  };
})(window.HK);
