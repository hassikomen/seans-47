'use strict';
/* ==========================================================================
   SEANS 47 — enemies.js
   Yankılar (düşman yapay zekâsı).
     shadow   Gölge     : görünce takip eder
     crawler  Sıçrayan  : bekler, gerilir, ani atılır
     known    Tanıdık   : yaklaşınca kaybolur; sen bakmazken yaklaşır
     listener Dinleyen  : kördür, sese gelir
     grief    Keder     : son bölüm varlığı, silahla öldürülemez
   ========================================================================== */
(function (HK) {
  const T = HK.T, TAU = HK.TAU;
  const KINDS = {
    shadow: { hp: 60, r: 5, hitR: 8, speed: 37, sight: 150, dmg: 12, reach: 12, windup: 0.34, cd: 1.0, height: 22 },
    crawler: { hp: 40, r: 6, hitR: 10, speed: 22, sight: 132, dmg: 18, reach: 12, windup: 0.66, cd: 1.3, height: 12 },
    known: { hp: 30, r: 5, hitR: 8, speed: 42, sight: 175, dmg: 14, reach: 12, windup: 0.3, cd: 1.2, height: 21 },
    listener: { hp: 90, r: 6, hitR: 9, speed: 76, sight: 0, dmg: 22, reach: 13, windup: 0.42, cd: 1.3, height: 23 },
    grief: { hp: 1, r: 9, hitR: 14, speed: 27, sight: 999, dmg: 18, reach: 18, windup: 0.6, cd: 1.6, height: 46 },
  };

  const lit = (p, e, half, range) => {
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    const d = HK.dist(p.x, p.y, e.x, e.y);
    return d < range && Math.abs(HK.angDiff(p.angle, a)) < half && HK.World.lineClear(p.x, p.y, e.x, e.y);
  };

  HK.Enemy = class {
    constructor(id, kind, x, y, opts = {}) {
      const k = KINDS[kind];
      Object.assign(this, {
        id, kind, k, x, y, homeX: x, homeY: y, r: k.r, hitR: k.hitR, hp: opts.hp || k.hp,
        state: 'idle', t: Math.random() * 10, st: 0, cd: 0, anim: 0, flash: 0, face: 1,
        kx: 0, ky: 0, dead: false, deadT: 0, alpha: 1, stun: 0, seenT: 0, speakT: HK.rand(2, 6),
        tx: x, ty: y, field: null, wanderT: 0, moving: false, opts, mark: '', markT: 0,
      });
    }
    get targetable() { return !this.dead && this.state !== 'hidden' && this.kind !== 'grief'; }
    get alerted() { return !this.dead && this.state !== 'idle' && this.state !== 'hidden'; }
    set(state) {
      // oyuncunun okuyabileceği uyarı işaretleri: fark etti (!) ve arıyor (?)
      if (state === 'chase' && (this.state === 'idle' || this.state === 'seek')) this.flag('!', 0.9);
      if (state === 'seek' || (state === 'search' && this.state !== 'search')) this.flag('?', 1.6);
      this.state = state; this.st = 0;
    }
    flag(mark, t) { this.mark = mark; this.markT = t; }
    /** Bir noktayı kontrol etmeye git: ses ya da son görülen yer. */
    seek(x, y) {
      this.tx = x; this.ty = y;
      this.field = HK.World.flow(Math.floor(x / T), Math.floor(y / T), this.field);
      this.set('seek');
    }
    ai_seek(dt, speed) {
      if (HK.dist(this.x, this.y, this.tx, this.ty) > 9 && this.st < 7) return this.go(dt, speed, this.tx, this.ty, this.field);
      // vardı: kısa süre etrafına bakın, sonra vazgeç
      if (this.st < 7) this.st = 7;
      this.face = Math.sin(this.st * 3.2) > 0 ? 1 : -1;
      if (this.st > 9.6) this.set('idle');
    }

    say(force) {
      if (!force && this.speakT > 0) return;
      this.speakT = HK.rand(5, 10);
      const lines = HK.ECHO_LINES[this.kind];
      if (!lines) return;
      HK.FX.words(this.x, this.y - this.k.height - 6, HK.pick(lines), this.kind === 'crawler' ? '#c9606a' : '#8e8a9a', 2.6);
    }

    hear(x, y, radius) {
      if (this.dead || this.kind === 'grief' || this.kind === 'known') return;
      const d = HK.dist(x, y, this.x, this.y);
      const reach = this.kind === 'listener' ? radius * 1.25 : radius * 0.75;
      if (d > reach) return;
      if (this.kind === 'listener') {
        if (this.state === 'windup') return;
        this.tx = x; this.ty = y;
        this.field = HK.World.flow(Math.floor(x / T), Math.floor(y / T), this.field);
        if (this.state !== 'search') { HK.Audio.at('growl', this.x, this.y, 0.9); this.say(true); }
        this.set('search');
      } else if (this.state === 'idle' || this.state === 'seek') {
        // yerini bilmez; sesin geldiği yere bakmaya gider
        this.seek(x, y);
      }
    }

    damage(amount, ang, knock) {
      if (this.dead) return;
      if (this.kind === 'grief') return;
      this.hp -= amount;
      this.flash = 0.11;
      const m = this.kind === 'listener' ? 0.5 : 1;
      this.kx += Math.cos(ang) * knock * m; this.ky += Math.sin(ang) * knock * m;
      HK.FX.ink(this.x, this.y - this.k.height * 0.5, ang, 9);
      HK.Audio.at('hit', this.x, this.y, 0.8);
      if (this.hp <= 0) return this.die(ang);
      if (this.state === 'idle' || this.state === 'seek') { this.set('chase'); this.seenT = 4; }
      if (this.state === 'windup' && this.kind !== 'listener') { this.set('chase'); this.cd = 0.35; }
    }

    die(ang) {
      this.dead = true; this.deadT = 0; this.state = 'dead';
      HK.Audio.at('die', this.x, this.y, 1);
      HK.FX.ink(this.x, this.y - 8, ang, 26);
      HK.FX.burst(this.x, this.y - 8, '#c9c4b4', 20, 90, 0.7);
      HK.FX.glitch(0.3);
      HK.G.onKill(this);
    }

    /** Hedefe doğru yürü; görüş yoksa akış alanını izle. */
    go(dt, speed, tx, ty, field) {
      let a = null;
      if (HK.World.lineClear(this.x, this.y, tx, ty) && this.pathClear(tx, ty)) a = Math.atan2(ty - this.y, tx - this.x);
      else if (field) a = HK.World.steer(field, this.x, this.y);
      if (a === null) a = Math.atan2(ty - this.y, tx - this.x);
      const ox = this.x, oy = this.y;
      speed *= HK.Settings.difficulty.speed;
      HK.World.move(this, Math.cos(a) * speed * dt, Math.sin(a) * speed * dt);
      this.moved(dt, ox, oy);
    }
    pathClear(tx, ty) {
      const d = HK.dist(this.x, this.y, tx, ty), n = Math.ceil(d / 8);
      for (let i = 1; i < n; i++) {
        const x = Math.floor(HK.lerp(this.x, tx, i / n) / T), y = Math.floor(HK.lerp(this.y, ty, i / n) / T);
        if (!HK.World.passable(x, y)) return false;
      }
      return true;
    }
    moved(dt, ox, oy) {
      const d = HK.dist(ox, oy, this.x, this.y);
      this.moving = d > 0.05;
      this.anim += d / 7;
      // duyulabilen adımlar: karanlıkta yaklaşanı kulak seçer
      if (this.alerted && Math.floor(this.anim / 2) !== this.stepN) {
        this.stepN = Math.floor(this.anim / 2);
        HK.Audio.at('step', this.x, this.y, this.kind === 'listener' ? 0.9 : 0.45, { surface: this.kind === 'crawler' ? 'metal' : 'soft' });
      }
      if (Math.abs(this.x - ox) > 0.08) this.face = this.x > ox ? 1 : -1;
    }
    wander(dt) {
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = HK.rand(1.5, 4);
        this.wa = Math.random() < 0.45 ? null : Math.atan2(this.homeY - this.y + HK.rand(-40, 40), this.homeX - this.x + HK.rand(-40, 40));
      }
      this.moving = false;
      if (this.wa === null || this.wa === undefined) return;
      const ox = this.x, oy = this.y;
      HK.World.move(this, Math.cos(this.wa) * 11 * dt, Math.sin(this.wa) * 11 * dt);
      this.moved(dt, ox, oy);
    }
    tryAttack(p) {
      if (this.cd <= 0 && HK.dist(this.x, this.y, p.x, p.y) < this.k.reach + p.r + 2) { this.set('windup'); return true; }
      return false;
    }
    strike(p) {
      if (HK.dist(this.x, this.y, p.x, p.y) < this.k.reach + p.r + 6) p.damage(this.k.dmg, Math.atan2(p.y - this.y, p.x - this.x));
      this.cd = this.k.cd;
    }

    update(dt, G) {
      if (this.dead) { this.deadT += dt; return; }
      const p = G.player, k = this.k;
      this.t += dt; this.st += dt; this.cd -= dt; this.speakT -= dt;
      this.flash = Math.max(0, this.flash - dt);
      this.markT = Math.max(0, this.markT - dt);
      this.moving = false;
      if (this.kx || this.ky) {
        HK.World.move(this, this.kx * dt, this.ky * dt);
        this.kx = HK.damp(this.kx, 0, 11, dt); this.ky = HK.damp(this.ky, 0, 11, dt);
        if (Math.abs(this.kx) + Math.abs(this.ky) < 2) this.kx = this.ky = 0;
      }
      const d = HK.dist(this.x, this.y, p.x, p.y);
      if (this.kind === 'grief') return this.updateGrief(dt, G, p, d);

      // fener odağı: gözü olan yankıları dondurur
      if (p.focus && this.kind !== 'listener' && this.state !== 'hidden' && this.state !== 'lunge' && lit(p, this, 0.4, 118)) {
        this.stun = Math.min(1.4, this.stun + dt * 4);
      } else this.stun = Math.max(0, this.stun - dt);
      if (this.stun > 0.6) {
        if (this.state === 'windup') { this.set('chase'); this.cd = 0.5; }
        if (Math.random() < dt * 8) HK.FX.spawn({ x: this.x + HK.rand(-6, 6), y: this.y - HK.rand(2, k.height), vy: -14, life: 0.4, color: '#e8e3d4', lit: true });
        return;
      }

      const sees = !p.dead && d < k.sight && HK.World.lineClear(this.x, this.y, p.x, p.y);
      if (sees) { this.lx = p.x; this.ly = p.y; }
      this['ai_' + this.kind](dt, G, p, d, sees);
    }

    ai_shadow(dt, G, p, d, sees) {
      if (this.state === 'idle') {
        this.wander(dt);
        if (sees && (d < 112 || lit(p, this, 0.6, 150))) { this.set('chase'); this.seenT = 4; this.say(true); HK.Audio.at('growl', this.x, this.y, 0.7); }
      } else if (this.state === 'seek') {
        if (sees && (d < 112 || lit(p, this, 0.6, 150))) { this.set('chase'); this.seenT = 4; this.say(true); return; }
        this.ai_seek(dt, this.k.speed * 0.85);
      } else if (this.state === 'chase') {
        this.seenT = sees ? 4 : this.seenT - dt;
        // görüşü kaybetti: kısa süre izini sürer, sonra son gördüğü yere bakar
        if (this.seenT <= 2.4) return this.lx === undefined ? this.set('idle') : this.seek(this.lx, this.ly);
        if (this.tryAttack(p)) return;
        const surge = 1 + Math.max(0, Math.sin(this.t * 1.7)) * 0.3;
        if (d > this.k.reach) this.go(dt, this.k.speed * surge, p.x, p.y, G.flow);
        this.say();
      } else if (this.state === 'windup') {
        if (this.st > this.k.windup) { this.strike(p); this.set('chase'); HK.Audio.at('swing', this.x, this.y, 0.7); }
      }
    }

    ai_crawler(dt, G, p, d, sees) {
      if (this.state === 'idle') {
        if (sees && d < 130) { this.set('chase'); this.seenT = 3; HK.Audio.at('growl', this.x, this.y, 0.8); }
      } else if (this.state === 'seek') {
        if (sees && d < 130) { this.set('chase'); this.seenT = 3; return; }
        this.ai_seek(dt, this.k.speed);
      } else if (this.state === 'chase') {
        this.seenT = sees ? 3 : this.seenT - dt;
        if (this.seenT <= 1.2) return this.lx === undefined ? this.set('idle') : this.seek(this.lx, this.ly);
        if (sees && d < 100 && this.cd <= 0) { this.set('windup'); this.say(true); return; }
        this.go(dt, this.k.speed, p.x, p.y, G.flow);
      } else if (this.state === 'windup') {
        this.lungeA = Math.atan2(p.y - this.y, p.x - this.x);
        this.face = Math.cos(this.lungeA) > 0 ? 1 : -1;
        if (this.st > this.k.windup) { this.set('lunge'); this.struck = false; HK.Audio.at('screech', this.x, this.y, 1); }
      } else if (this.state === 'lunge') {
        const ox = this.x, oy = this.y;
        const hit = HK.World.move(this, Math.cos(this.lungeA) * 235 * dt, Math.sin(this.lungeA) * 235 * dt);
        this.moved(dt, ox, oy);
        if (!this.struck && d < this.k.reach + p.r + 2) { this.struck = true; p.damage(this.k.dmg, this.lungeA); }
        if (this.st > 0.34 || (hit && this.st > 0.08)) { this.set('recover'); if (hit) { HK.Audio.at('thud', this.x, this.y, 0.8); HK.Cam.shake(1.5); } }
      } else if (this.state === 'recover') {
        if (this.st > 1.15) { this.set('chase'); this.cd = 0.5; }
      }
    }

    ai_known(dt, G, p, d, sees) {
      const watched = sees && lit(p, this, 0.62, 160);
      if (this.state === 'idle') {
        if (sees) { this.face = p.x > this.x ? 1 : -1; this.say(); }
        if (sees && d < 58) this.vanish();
      } else if (this.state === 'fading') {
        this.alpha = Math.max(0, 1 - this.st / 0.3);
        if (this.st > 0.3) this.set('hidden');
      } else if (this.state === 'hidden') {
        this.alpha = 0;
        if (this.st > 1.6) this.reappear(p);
      } else if (this.state === 'stalk') {
        this.alpha = Math.min(1, this.alpha + dt * 2.5);
        this.face = p.x > this.x ? 1 : -1;
        if (watched) { this.say(); return; }
        if (d > 240) return this.set('idle');
        if (this.tryAttack(p)) return;
        this.go(dt, this.k.speed, p.x, p.y, G.flow);
      } else if (this.state === 'windup') {
        this.alpha = 1;
        if (this.st > this.k.windup) { this.strike(p); this.vanish(); }
      } else this.set('stalk');
    }
    vanish() {
      this.set('fading');
      HK.Audio.at('vanish', this.x, this.y, 0.8);
      HK.FX.burst(this.x, this.y - 10, '#c9c4b4', 12, 40, 0.6);
    }
    reappear(p) {
      for (let i = 0; i < 24; i++) {
        const a = p.angle + Math.PI + HK.rand(-1.1, 1.1), r = HK.rand(62, 108);
        const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (!HK.World.passable(Math.floor(x / T), Math.floor(y / T)) || !HK.World.free(x, y, this.r + 1)) continue;
        if (!HK.World.lineClear(x, y, p.x, p.y)) continue;
        this.x = x; this.y = y; this.set('stalk'); this.cd = 0.5;
        HK.Audio.at('whisper', x, y, 0.8);
        return;
      }
      this.x = this.homeX; this.y = this.homeY; this.alpha = 1; this.set('idle');
    }

    ai_listener(dt, G, p, d) {
      // tam dibinde hareket edersen nefesinden duyar
      const touching = !p.dead && d < 19 && (p.moving || d < 11);
      if (this.state === 'idle') {
        this.wander(dt);
        if (touching) { this.say(true); HK.Audio.at('growl', this.x, this.y, 1); this.set('windup'); }
        if (this.speakT <= 0 && d < 120) { this.say(); HK.Audio.at('whisper', this.x, this.y, 0.5); }
      } else if (this.state === 'search') {
        if (this.tryAttack(p) && (p.moving || d < 14)) return;
        if (this.state !== 'search') this.set('search');
        const dd = HK.dist(this.x, this.y, this.tx, this.ty);
        if (dd > 8 && this.st < 6) this.go(dt, this.k.speed, this.tx, this.ty, this.field);
        else if (this.st > 1.2) this.set('idle');
        if (dd <= 8 && this.st < 4.8) this.st = 4.8;
      } else if (this.state === 'windup') {
        if (this.st > this.k.windup) { this.strike(p); this.set('search'); this.tx = p.x; this.ty = p.y; this.st = 4.2; }
      } else this.set('idle');
    }

    updateGrief(dt, G, p, d) {
      const weak = G.relaysDown || 0;
      if (this.state === 'idle') { this.set('chase'); }
      if (this.state === 'chase') {
        this.go(dt, this.k.speed + weak * 5, p.x, p.y, G.flow);
        if (this.tryAttack(p)) return;
        this.volleyT = (this.volleyT === undefined ? 3 : this.volleyT) - dt;
        if (this.volleyT <= 0) this.set('cast');
      } else if (this.state === 'cast') {
        if (Math.random() < dt * 30) HK.FX.spawn({ x: this.x + HK.rand(-22, 22), y: this.y - HK.rand(0, 40), vy: -20, life: 0.5, color: '#c9606a', lit: true });
        if (this.st > 0.85) {
          const n = 10 + weak * 3, off = Math.random() * TAU;
          for (let i = 0; i < n; i++) HK.Combat.shoot(this.x, this.y - 4, off + (i / n) * TAU, 62 + weak * 9, 10);
          if (weak > 0) for (let i = -1; i <= 1; i++) HK.Combat.shoot(this.x, this.y - 4, Math.atan2(p.y - this.y, p.x - this.x) + i * 0.16, 108, 10);
          HK.Audio.at('screech', this.x, this.y, 0.8);
          HK.Cam.shake(3);
          this.volleyT = 4.6 - weak * 0.7;
          this.set('chase');
        }
      } else if (this.state === 'windup') {
        if (this.st > this.k.windup) { this.strike(p); this.set('chase'); }
      }
    }
    dissolve() {
      this.dead = true; this.deadT = 0; this.state = 'dead';
      HK.Audio.play('die', 1); HK.Audio.play('sting', 0.8);
      HK.FX.burst(this.x, this.y - 24, '#c9c4b4', 90, 130, 1.4);
      HK.FX.burst(this.x, this.y - 24, '#09090c', 70, 80, 1.6, { size: 2 });
      HK.FX.glitch(1); HK.Cam.shake(7);
    }

    draw(g, camX, camY) {
      if (this.state === 'hidden') return;
      if (this.dead) return this.drawDeath(g, camX, camY);
      let x = Math.round(this.x - camX), y = Math.round(this.y - camY);
      if (x < -40 || y < -20 || x > HK.W + 40 || y > HK.H + 60) return;
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(x - 6, y - 1, 12, 3); g.fillRect(x - 4, y - 2, 8, 5);
      if (this.kind === 'grief') return HK.Sprites.drawGrief(g, x, y, this.t, this.state === 'cast' && (this.st * 16 | 0) % 2, (HK.G.relaysDown || 0) > 0);
      const sheet = HK.Sprites[this.kind];
      const f = this.moving ? Math.floor(this.anim) % 4 : this.kind === 'shadow' || this.kind === 'listener' ? 0 : Math.floor(this.t * 1.4) % 2 * 2;
      const set = this.flash > 0 ? (this.face > 0 ? sheet.white : sheet.whiteL) : this.face > 0 ? sheet.right : sheet.left;
      const img = set[f % set.length];
      if (this.state === 'windup' || this.stun > 0.6) x += Math.random() < 0.5 ? -1 : 1;
      let dy = 0;
      if (this.kind === 'crawler' && this.state === 'windup') dy = 2;
      if (this.kind === 'crawler' && this.state === 'lunge') {
        g.globalAlpha = 0.28;
        for (let i = 1; i <= 2; i++) g.drawImage(img, Math.round(x - img.width / 2 - Math.cos(this.lungeA) * i * 9), Math.round(y - img.height + 1 - Math.sin(this.lungeA) * i * 9));
      }
      const left = Math.round(x - img.width / 2), top = y - img.height + 1 + dy;
      g.globalAlpha = this.kind === 'known' ? this.alpha * (0.82 + Math.sin(this.t * 9) * 0.08) : 1;
      if (this.kind === 'shadow' && this.flash <= 0) {
        // satır satır titreyen görüntü
        for (let r = 0; r < img.height; r += 2) {
          const j = HK.hash(Math.floor(this.t * 12), r, 3) < 0.12 ? (HK.hash(r, Math.floor(this.t * 12)) < 0.5 ? -2 : 2) : 0;
          g.drawImage(img, 0, r, img.width, 2, left + j, top + r, img.width, 2);
        }
      } else g.drawImage(img, left, top);
      g.globalAlpha = 1;
    }
    /** Silinen yankı satır satır dağılır. */
    drawDeath(g, camX, camY) {
      const sheet = HK.Sprites[this.kind];
      if (!sheet || this.deadT >= 0.6) return;
      const img = (this.face > 0 ? sheet.white : sheet.whiteL)[0];
      const k = this.deadT / 0.6;
      const left = Math.round(this.x - camX - img.width / 2), top = Math.round(this.y - camY) - img.height + 1;
      g.globalAlpha = 1 - k;
      for (let r = 0; r < img.height; r += 2) {
        const j = (HK.hash(r, 5) - 0.5) * 44 * k;
        g.drawImage(img, 0, r, img.width, 2, Math.round(left + j), Math.round(top + r - k * 10 * HK.hash(r, 9)), img.width, 2);
      }
      g.globalAlpha = 1;
    }

    /** Baş üstü işaretler: saldırı hazırlığı, fark etme, arama. */
    drawMark(g, x, y) {
      const top = y - this.k.height - 9;
      if (this.state === 'windup') {
        const w = Math.round(12 * Math.min(1, this.st / this.k.windup));
        g.fillStyle = '#000'; g.fillRect(x - 7, top + 3, 14, 4);
        g.fillStyle = '#e0454f'; g.fillRect(x - 6, top + 4, w, 2);
      } else if (this.markT > 0 && this.mark) {
        HK.Font.draw(g, this.mark, x + 1, top, { align: 'center', color: this.mark === '!' ? '#e0454f' : '#d4ac3a' });
      }
    }

    /** Gözler karanlıkta da seçilir. */
    drawEyes(g, camX, camY) {
      if (this.dead || this.state === 'hidden') return;
      const x = Math.round(this.x - camX), y = Math.round(this.y - camY);
      if (x < -20 || y < -10 || x > HK.W + 20 || y > HK.H + 30) return;
      if (!HK.World.lineClear(HK.G.player.x, HK.G.player.y, this.x, this.y)) return;
      this.drawMark(g, x, y);
      if (this.kind === 'known' || this.kind === 'grief') return;
      if (this.kind === 'shadow') { g.fillStyle = this.alerted ? '#e8e3d4' : '#6a6872'; g.fillRect(x - 2, y - 19, 1, 1); g.fillRect(x + 1, y - 19, 1, 1); }
      else if (this.kind === 'crawler') { g.fillStyle = '#c4343c'; const s = this.face > 0 ? 1 : -1; g.fillRect(x + s * 5, y - 6, 1, 1); g.fillRect(x + s * 7, y - 6, 1, 1); }
      else if (this.kind === 'listener' && this.state !== 'idle') { g.fillStyle = '#c4343c'; g.fillRect(x - 1, y - 17, 2, 2); }
    }
  };
  HK.ENEMY_KINDS = KINDS;
})(window.HK);
