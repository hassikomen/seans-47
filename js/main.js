'use strict';
/* ==========================================================================
   SEANS 47 — main.js
   Oyun durumu, bölüm yükleme, güncelleme döngüsü ve çizim.
   ========================================================================== */
(function (HK) {
  const { T } = HK;
  let W, H;
  HK.onSize(() => ({ W, H } = HK));
  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  const fresh = () => ({
    playing: false, levelId: null, level: null, flags: {}, items: {}, docs: [], tapes: [], taken: {}, dead: {},
    kills: 0, playTime: 0, deaths: 0, player: null, enemies: [], ents: [], hittables: [], triggers: [], lights: [],
    props: [], doors: [], emitters: [], ghosts: [], exits: [], flow: null, flowT: 0, hitStop: 0, objFlash: 0,
    titleT: 0, transition: null, deathT: 0, target: null, holdT: 0, relaysDown: 0, loopCount: 0, stuckT: 0, hauntT: 45, lastObj: null, ending: null,
  });

  const G = (HK.G = fresh());

  Object.assign(G, {
    has: (id) => HK.Inventory.has(id),
    flag: (f) => !!G.flags[f],
    set(f) { G.flags[f] = 1; },
    take(id, n = 1) { HK.Inventory.remove(id, n); },
    give(id, n = 1, silent) {
      HK.Inventory.add(id, n);
      if (!silent) {
        const it = HK.ITEMS[id];
        HK.UI.toast('Alındı: ' + it.name + (it.stack && n > 1 ? ' ×' + n : ''));
        HK.Audio.play('pickup');
      }
      if (HK.WEAPONS[id] && G.player && !G.player.weapon) G.player.equip(id);
    },
    hasDoc: (id) => G.docs.includes(id),
    hasTape: (id) => G.tapes.includes(id),
    say: (lines, cb) => HK.Dialogue.say(lines, cb),
    sub: (who, text) => HK.Dialogue.sub(who, text),
    objective() {
      if (!G.level) return '';
      const o = G.level.objectives.find(([, done]) => !done(G));
      return o ? o[0] : '';
    },
    checkpoint() {
      if (!G.player || G.player.dead) return;
      if (HK.Save.checkpoint()) HK.UI.toast('◦ Kayıt noktası ◦', 1.6);
    },

    /* ---- Varlıklar ------------------------------------------------------ */
    spawn(def) {
      if (G.dead[def.id] || G.enemies.some((e) => e.id === def.id)) return null;
      const e = new HK.Enemy(def.id, def.kind, def.x, def.y, def);
      HK.World.resolve(e);
      G.enemies.push(e);
      return e;
    },
    spawnLate() {
      for (const d of G.lateEnemies) if (G.flag(d.late)) G.spawn(d);
    },
    openDoor(id) {
      const d = G.doors.find((x) => x.id === id);
      if (!d || d.open) return;
      d.open = true; G.flags['door_' + id] = 1;
      HK.World.version++;
      HK.Audio.at('door', d.cx, d.cy, 0.9);
      if (d.heavy) HK.Cam.shake(1.5);
    },
    killRelay(i) {
      const h = G.hittables[i];
      if (h) h.dead = true;
      const p = G.props.find((q) => q.id === 'relayProp' + i);
      if (p) { p.name = 'relayDead'; HK.FX.burst(p.x + 10, p.y - 20, '#d4ac3a', 40, 120, 0.7, { lit: true }); }
    },
    teleportBy(dx, dy) {
      G.player.x += dx; G.player.y += dy;
      HK.Cam.fx += dx; HK.Cam.fy += dy; HK.Cam.apply(0);
    },
    /** Yalnızca görüntü: yürüyüp kaybolan figür. */
    ghost(x0, y0, x1, y1, speed, sheet = 'ela') {
      G.ghosts.push({ x: x0 * T, y: y0 * T, tx: x1 * T, ty: y1 * T, speed, sheet, t: 0, a: 1 });
    },
    onKill(e) {
      G.dead[e.id] = 1;
      if (e.opts.noKill) return;
      G.kills++;
      // silinen yankıyla birlikte Kerem'den bir hatıra gider
      HK.FX.words(e.x, e.y - 24, HK.LOST_MEMORIES[(G.kills - 1) % HK.LOST_MEMORIES.length], '#e8e3d4', 4.2);
      paintStain(e.x, e.y);
      if (G.kills === 1) G.sub('none', 'Ölürken bir şey söyledi. O sözü bir yerden tanıyor gibiydin. Artık değil.');
      if (G.kills === HK.KILL_LIMIT) G.sub('self', 'Yeter. Her vurduğunda benden bir şey eksiliyor.');
    },
    onDeath() { G.deaths++; G.deathT = 1.3; HK.Audio.play('sting'); HK.FX.glitch(1); },
    onMusicBox() {
      const boss = G.enemies.find((e) => e.kind === 'grief' && !e.dead);
      if (boss) { boss.set('idle'); boss.stunUntil = 5; G.sub('deniz', '...Bu onun şarkısı.'); }
    },
    finalChoice() {
      const truth = G.docs.filter((d) => HK.DOCS[d].key).length;
      let locked = null;
      if (truth < HK.TRUTH_NEEDED) locked = 'Neyi hatırlayacağını bilmiyorsun. Gerçeğin parçaları eksik: ' + truth + ' / ' + HK.TRUTH_NEEDED + '.';
      else if (G.kills > HK.KILL_LIMIT) locked = 'Onu fazla susturdun. Geriye hatırlayacak kadar Kerem kalmadı. (Silinen yankı: ' + G.kills + ', sınır: ' + HK.KILL_LIMIT + ')';
      HK.Puzzles.choice('Üç düğme. Hangisi kalacak?', [
        { id: 'hatira', label: 'HATIRLA', desc: 'O geceyi, kendi ellerinle yaptığın gibi', locked, run: () => HK.Ending.play('hatira') },
        { id: 'dongu', label: 'TEKRARLA', desc: 'Ela\'yı aramaya devam et', run: () => HK.Ending.play('dongu') },
        { id: 'hickimse', label: 'SUS', desc: 'Vericiyi kapat. İkiniz de gidin', run: () => HK.Ending.play('hickimse') },
      ], { cancel: true, y: 80 });
    },

    /* ---- Bölüm yükleme -------------------------------------------------- */
    load(id, pos) {
      const def = HK.LEVELS[id], B = HK.buildLevel(id), Wd = HK.World;
      G.levelId = id; G.level = def;
      HK.Dialogue.clear(); HK.Combat.clear(); HK.FX.clear(); HK.Audio.stopPhone(); HK.Script.clear();
      Wd.load(B.w, B.h, B.grid);

      if (id === 'l1' && HK.Meta.data.loops > 0) B.text(20, 9, 'YİNE Mİ SEN?', '#86222a');

      G.doors = B.doors.map((d) => {
        const xs = d.tiles.map((t) => t[0]), ys = d.tiles.map((t) => t[1]);
        const door = Object.assign({}, d, { open: !!G.flags['door_' + d.id] });
        door.rx = Math.min(...xs) * T; door.ry = Math.min(...ys) * T;
        door.rw = (Math.max(...xs) + 1) * T - door.rx; door.rh = (Math.max(...ys) + 1) * T - door.ry;
        door.cx = door.rx + door.rw / 2; door.cy = door.ry + door.rh / 2;
        Wd.addDoor(door);
        return door;
      });

      G.props = [];
      G.floor = HK.paintLevel(Wd, def.theme);
      for (const p of B.props) {
        const d = HK.Props[p.name];
        if (p.flat) { G.floor.g.drawImage(HK.propImage(p.name), p.x, p.y); continue; }
        G.props.push(p);
        if (p.solid) Wd.solids.push({ x: p.x + 1, y: p.y + 1, w: d.fw - 2, h: d.fh - 2, low: p.name === 'relay' });
      }
      Wd.rebuildBlocked();
      for (const w of B.writings) HK.Font.draw(G.floor.g, w.text, w.x, w.y - 3, { color: w.color, align: 'center', alpha: 0.82, shadow: 'rgba(0,0,0,0.6)' });

      G.lights = B.lights; G.emitters = B.emitters; G.exits = B.exits; G.ghosts = [];
      G.triggers = B.triggers.map((t) => Object.assign({ inside: false }, t));
      G.ents = B.ents.filter((e) => !G.taken[e.id] || e.kind !== 'item' && e.kind !== 'tape');

      G.relaysDown = 0; G.hittables = [];
      for (const e of G.ents) if (e.relay !== undefined) {
        const i = e.relay, down = G.flag('relay' + i);
        const prop = G.props.find((q) => q.id === 'relayProp' + i);
        if (down) { G.relaysDown++; prop.name = 'relayDead'; }
        const h = { x: prop.x + 10, y: prop.y + 10, hitR: 11, hp: 90, dead: down, targetable: true };
        h.damage = (dmg) => {
          if (h.dead) return;
          h.hp -= dmg; HK.FX.sparks(h.x, h.y - 18, Math.random() * HK.TAU); HK.Audio.play('spark', 0.6);
          if (h.hp <= 0) e.run(G, e);
        };
        G.hittables[i] = h;
      }

      G.enemies = []; G.lateEnemies = [];
      for (const d of B.enemies) {
        if (d.late) G.lateEnemies.push(d);
        if (!d.late || G.flag(d.late)) G.spawn(d);
      }

      if (def.onLoad) def.onLoad(G);

      const at = pos || { x: B.spawnAt[0], y: B.spawnAt[1] };
      G.player.x = at.x; G.player.y = at.y; G.player.kx = G.player.ky = 0;
      HK.Cam.snap(at.x, at.y);
      G.flow = null; G.flowT = 0; G.transition = null; G.target = null; G.deathT = 0; G.loopCount = 0; G.hauntT = HK.rand(30, 60);
      G.titleT = 3.4; G.lastObj = G.objective(); G.stuckT = 0;
      HK.Audio.ambience(def.audio);
      HK.Audio.tension = 0;
    },
  });

  function paintStain(x, y) {
    const g = G.floor.g;
    g.fillStyle = 'rgba(6,6,9,0.8)';
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * HK.TAU, d = Math.random() * Math.random() * 13;
      g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.6), 2, 2);
    }
  }

  /* ---- Oyun akışı ------------------------------------------------------- */
  function reset() {
    HK.UI.clear(); HK.Dialogue.clear(); HK.Combat.clear(); HK.FX.clear(); HK.Audio.stopPhone();
    Object.assign(G, fresh());
  }
  HK.newGame = function () {
    reset();
    HK.Save.clear();
    HK.Meta.data.runs++; HK.Meta.save();
    G.playing = true;
    G.player = new HK.Player(0, 0);
    G.load('l1');
    HK.FX.blackout(); HK.FX.fadeIn(0.45);
    HK.Audio.play('glitch', 0.6);
    G.level.intro(G);
    if (HK.Meta.data.loops > 0) G.say([['you', 'Bunu... daha önce yaşadım mı?']]);
    G.checkpoint();
  };
  HK.continueGame = function (data) {
    reset();
    G.playing = true;
    Object.assign(G, {
      flags: Object.assign({}, data.flags), items: Object.assign({}, data.items), docs: data.docs.slice(), tapes: data.tapes.slice(),
      taken: Object.assign({}, data.taken), dead: Object.assign({}, data.dead), kills: data.kills, playTime: data.playTime, deaths: data.deaths,
    });
    const p = (G.player = new HK.Player(data.x, data.y));
    Object.assign(p, { hp: Math.max(35, data.hp), stamina: data.stamina, battery: data.battery, weapon: data.weapon, angle: data.angle || 0 });
    p.mags = Object.assign({ pistol: 0, shotgun: 0 }, data.mags);
    G.load(data.level, { x: data.x, y: data.y });
    p.invuln = 1.5;
    HK.FX.blackout(); HK.FX.fadeIn(1);
  };
  HK.toMenu = function () {
    reset();
    HK.Audio.tension = 0;
    HK.Audio.ambience('menu');
    HK.UI.mainMenu();
    HK.FX.fade = 1; HK.FX.fadeIn(1.4);
  };

  function goLevel(to) {
    G.transition = { to, t: 0 };
    HK.FX.fadeOut(1.6);
    HK.Audio.play('door'); HK.Audio.play('static', 0.6);
  }

  /* ---- Etkileşim -------------------------------------------------------- */
  const rectDist = (x, y, rx, ry, rw, rh) => Math.hypot(x - HK.clamp(x, rx, rx + rw), y - HK.clamp(y, ry, ry + rh));
  function findTarget() {
    const p = G.player;
    let best = null, bd = 1e9;
    for (const e of G.ents) {
      if (e.visible && !e.visible(G)) continue;
      if (e.kind === 'use' && e.once && G.taken[e.id]) continue;
      const d = HK.dist(p.x, p.y, e.x, e.y);
      const reach = e.reach || 21;
      if (d < reach && d < bd) { best = e; bd = d; }
    }
    for (const d of G.doors) {
      if (d.open) continue;
      const dd = rectDist(p.x, p.y, d.rx, d.ry, d.rw, d.rh);
      if (dd < 11 && dd + 2 < bd) { best = d; bd = dd + 2; }
    }
    return best;
  }
  function promptFor(t) {
    if (t.tiles) return t.lock && !canOpen(t) ? 'Kapıyı yokla' : 'Kapıyı aç';
    if (t.prompt) return typeof t.prompt === 'function' ? t.prompt(G) : t.prompt;
    if (t.kind === 'item') return HK.ITEMS[t.item].name + ' al';
    if (t.kind === 'doc') return 'Oku';
    if (t.kind === 'tape') return 'Kaseti al';
    return 'İncele';
  }
  const canOpen = (d) => !d.lock || (d.lock.item ? G.has(d.lock.item) : G.flag(d.lock.flag));

  function interact(t) {
    if (t.tiles) {
      if (!canOpen(t)) { HK.Audio.play('locked'); G.sub('none', t.msg || 'Kilitli.'); return; }
      if (t.lock && t.lock.item) HK.Audio.play('unlock');
      G.openDoor(t.id);
      if (t.id === 'l1_front') G.checkpoint();
      return;
    }
    if (t.kind === 'item') {
      G.taken[t.id] = 1;
      G.ents.splice(G.ents.indexOf(t), 1);
      G.give(t.item, t.n);
      if (t.after) t.after(G);
    } else if (t.kind === 'doc') {
      if (!G.hasDoc(t.doc)) { G.docs.push(t.doc); G.taken[t.id] = 1; }
      if (G.docs.length >= Object.keys(HK.DOCS).length) HK.unlock('docs');
      HK.Dialogue.readDoc(t.doc);
    } else if (t.kind === 'tape') {
      if (!G.hasTape(t.tape)) G.tapes.push(t.tape);
      HK.unlock('tape');
      G.taken[t.id] = 1;
      G.ents.splice(G.ents.indexOf(t), 1);
      if (t.onTake) t.onTake(G);
      HK.Dialogue.playTape(t.tape, () => G.checkpoint());
    } else {
      if (t.once) G.taken[t.id] = 1;
      t.run(G, t);
    }
  }

  /* ---- Güncelleme ------------------------------------------------------- */
  function update(dt) {
    const I = HK.Input, p = G.player;
    if (I.pressed('Escape', 'KeyP') && !p.dead) { HK.Audio.play('uiOk'); HK.UI.pause(); return; }
    if (I.pressed('Tab', 'KeyI') && !p.dead) { HK.Audio.play('uiOk'); HK.Inventory.open(); return; }
    G.titleT -= dt;
    G.objFlash = Math.max(0, G.objFlash - dt);

    if (G.transition) {
      G.transition.t += dt;
      if (HK.FX.fade >= 1 && G.transition.t > 0.7) {
        const to = G.transition.to;
        G.load(to);
        HK.FX.blackout(); HK.FX.fadeIn(0.8);
        G.level.intro(G);
        G.checkpoint();
      }
      return;
    }
    if (G.deathT > 0) {
      G.deathT -= dt;
      HK.FX.updateWorld(dt);
      if (G.deathT <= 0) HK.UI.death();
      return;
    }
    if (p.dead) return;
    if (G.hitStop > 0) { G.hitStop -= dt; return; }
    G.playTime += dt;

    const talking = HK.Dialogue.busy;
    HK.Dialogue.update(dt);
    if (HK.UI.top()) return;
    const free = !talking && !HK.Dialogue.busy;
    p.update(dt, free);

    if (free) {
      // etkileşim
      const t = findTarget();
      if (t !== G.target) G.holdT = 0;
      G.target = t;
      if (t && t.hold) {
        if (I.down('KeyE')) {
          G.holdT += dt;
          if (Math.random() < dt * 20) HK.FX.sparks(t.x, t.y - 16, Math.random() * HK.TAU);
          if (G.holdT >= t.hold) { G.holdT = 0; t.run(G, t); }
        } else G.holdT = Math.max(0, G.holdT - dt * 2);
      } else if (t && I.pressed('KeyE')) { interact(t); I.flush(); }

      // düşmanlar
      G.flowT -= dt;
      if (G.flowT <= 0 || !G.flow) { G.flowT = 0.22; G.flow = HK.World.flow(Math.floor(p.x / T), Math.floor(p.y / T), G.flow); }
      for (const e of G.enemies) {
        if (e.stunUntil > 0) { e.stunUntil -= dt; e.t += dt; continue; }
        e.update(dt, G);
      }
      // üst üste binmesinler
      for (let i = 0; i < G.enemies.length; i++) {
        const a = G.enemies[i];
        if (a.dead || a.state === 'hidden') continue;
        for (let j = i + 1; j < G.enemies.length; j++) {
          const b = G.enemies[j];
          if (b.dead || b.state === 'hidden') continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
          if (d > 0 && d < min) {
            const push = (min - d) / 2, ux = dx / d, uy = dy / d;
            HK.World.move(a, -ux * push, -uy * push); HK.World.move(b, ux * push, uy * push);
          }
        }
      }
      HK.Combat.update(dt);
    }

    // tetikleyiciler
    for (const t of G.triggers) {
      const inside = p.x >= t.x && p.x < t.x + t.w && p.y >= t.y && p.y < t.y + t.h;
      if (inside && !t.inside && !(t.once && G.taken[t.id])) {
        const need = t.need;
        if (!need || (need.item ? G.has(need.item) : G.flag(need.flag))) {
          if (t.once) G.taken[t.id] = 1;
          t.run(G, t);
        } else { continue; }
      }
      t.inside = inside;
    }
    for (const e of G.exits) if (p.x >= e.x && p.x < e.x + e.w && p.y >= e.y && p.y < e.y + e.h) { goLevel(e.to); break; }

    // ortam ayrıntıları
    for (const em of G.emitters) { em.t -= dt; if (em.t <= 0) { em.t = 0.16; if (HK.Cam.sees(em.x, em.y)) HK.FX.smoke(em.x, em.y); } }
    for (let i = G.ghosts.length - 1; i >= 0; i--) {
      const gh = G.ghosts[i];
      gh.t += dt;
      const d = HK.dist(gh.x, gh.y, gh.tx, gh.ty);
      if (d > 2) { gh.x += ((gh.tx - gh.x) / d) * gh.speed * dt; gh.y += ((gh.ty - gh.y) / d) * gh.speed * dt; }
      else gh.a -= dt * 2;
      if (HK.dist(gh.x, gh.y, p.x, p.y) < 40) gh.a -= dt * 4;
      if (gh.a <= 0) { HK.Audio.at('vanish', gh.x, gh.y, 0.7); G.ghosts.splice(i, 1); }
    }
    haunt(dt);

    // gerilim
    let near = 0;
    for (const e of G.enemies) if (e.alerted && HK.dist(e.x, e.y, p.x, p.y) < 170) near += e.kind === 'grief' ? 2 : 0.6;
    HK.Audio.tension = HK.damp(HK.Audio.tension, Math.min(1, near), 2.5, dt);

    const obj = G.objective();
    if (obj !== G.lastObj) { G.lastObj = obj; G.objFlash = 2.2; G.stuckT = 0; }
    else G.stuckT += dt;

    HK.FX.updateWorld(dt);
    HK.Cam.follow(p.x + (I.usedMouse ? (I.mouse.x - W / 2) * 0.2 : 0), p.y - 8 + (I.usedMouse ? (I.mouse.y - H / 2) * 0.2 : 0), dt, 7);
  }

  /** Seyrek, zararsız tuhaflıklar. */
  function haunt(dt) {
    if (G.levelId === 'l1' || G.levelId === 'l5' || HK.Audio.tension > 0.1 || HK.Dialogue.busy) return;
    G.hauntT -= dt;
    if (G.hauntT > 0) return;
    G.hauntT = HK.rand(45, 80);
    const p = G.player, kind = HK.randi(0, 2);
    if (kind === 0) {
      // karanlığın kenarında bir figür
      const a = p.angle + HK.rand(-0.35, 0.35), x = p.x + Math.cos(a) * 130, y = p.y + Math.sin(a) * 130;
      if (HK.World.passable(Math.floor(x / T), Math.floor(y / T)) && HK.World.lineClear(p.x, p.y, x, y)) {
        G.ghost(x / T, y / T, x / T + 0.01, y / T, 1, 'shadow');
      }
    } else if (kind === 1 && !G.flag('haunt_back')) {
      G.set('haunt_back');
      G.sub('radio', 'Arkana bakma.');
      const title = document.title;
      document.title = 'Arkana bakma.';
      setTimeout(() => { document.title = title; }, 5000);
      HK.Audio.play('whisper', 0.8);
    } else {
      HK.Audio.play(HK.pick(['farStep', 'knock', 'whisper', 'creak']), 0.6);
      HK.FX.glitch(0.25);
    }
  }

  /* ---- Çizim ------------------------------------------------------------ */
  function drawDoor(g, d, cx, cy) {
    const x = d.rx - cx, y = d.ry - cy;
    if (x > W || y > H || x + d.rw < 0 || y + d.rh < -10) return;
    const locked = d.lock && !canOpen(d);
    if (d.fence) {
      if (d.open) { for (const sx of [x - 3, x + d.rw]) { R(g, '#07070a', sx, y - 14, 4, 30); R(g, '#565a63', sx + 1, y - 14, 1, 29); } return; }
      R(g, '#07070a', x, y - 8, d.rw, 2); R(g, '#565a63', x, y - 9, d.rw, 1); R(g, '#565a63', x, y + 9, d.rw, 1);
      for (let i = 1; i < d.rw; i += 6) { R(g, '#07070a', x + i + 1, y - 11, 2, 25); R(g, '#6a6e78', x + i, y - 11, 1, 24); }
      R(g, G.flag('power') ? '#d4ac3a' : '#3a1014', x + d.rw / 2 - 2, y - 2, 4, 4);
      return;
    }
    if (d.v) {
      if (d.open) { R(g, '#07070a', x + 2, y - 8, 14, 7); R(g, '#4a382a', x + 3, y - 7, 12, 4); return; }
      R(g, '#07070a', x + 3, y - 8, 10, d.rh + 10);
      R(g, d.heavy ? '#4a5258' : '#4a382a', x + 4, y - 7, 8, d.rh);
      R(g, d.heavy ? '#2b3238' : '#2a1f18', x + 4, y + d.rh - 7, 8, 8);
      R(g, locked ? '#c4343c' : '#b9b4a6', x + 6, y + d.rh / 2 - 8, 3, 3);
      return;
    }
    if (d.open) { R(g, '#07070a', x, y - 6, 4, 20); R(g, '#4a382a', x + 1, y - 5, 2, 18); return; }
    R(g, '#07070a', x, y - 8, d.rw, 24);
    R(g, d.heavy ? '#4a5258' : '#4a382a', x + 1, y - 7, d.rw - 2, 22);
    for (let i = 0; i < d.rw / T; i++) {
      R(g, d.heavy ? '#3a4248' : '#3a2b20', x + 3 + i * T, y - 4, 10, 7);
      R(g, d.heavy ? '#3a4248' : '#3a2b20', x + 3 + i * T, y + 5, 10, 8);
    }
    if (d.size > 1) R(g, '#07070a', x + d.rw / 2 - 1, y - 7, 1, 22);
    R(g, locked ? '#c4343c' : '#b9b4a6', x + d.rw - 5, y + 3, 2, 3);
    if (d.id === 'l1_front') R(g, '#d4ac3a', x + 4, y - 3, 8, 3);
  }

  function renderWorld(g, dt) {
    const cam = HK.Cam, cx = cam.x, cy = cam.y, p = G.player, t = HK.FX.time, Wd = HK.World;
    R(g, '#020203', 0, 0, W, H);
    const sx = HK.clamp(cx, 0, Math.max(0, G.floor.width - 1)), sy = HK.clamp(cy, 0, Math.max(0, G.floor.height - 1));
    const sw = Math.min(G.floor.width - sx, W - (sx - cx)), sh = Math.min(G.floor.height - sy, H - (sy - cy));
    if (sw > 0 && sh > 0) g.drawImage(G.floor, sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);

    // derinlik sıralaması
    const list = [];
    for (const d of G.doors) list.push([d.ry + (d.v ? d.rh : 14), () => drawDoor(g, d, cx, cy)]);
    for (const pr of G.props) {
      const def = HK.Props[pr.name];
      const x = pr.x + Math.round((def.fw - def.w) / 2), y = pr.y + def.fh - def.h + (pr.drawY || 0);
      if (!cam.sees(x, y, 64)) continue;
      list.push([pr.y + def.fh + (pr.bias || 0), () => g.drawImage(HK.propImage(pr.name), x - cx, y - cy)]);
    }
    for (const e of G.ents) {
      if (e.visible && !e.visible(G)) continue;
      if (!cam.sees(e.x, e.y, 40)) continue;
      if (e.sprite === 'twin') {
        list.push([e.y, () => {
          g.globalAlpha = 0.75 + Math.sin(t * 7) * 0.2;
          g.drawImage(HK.Sprites.player.S[0], e.x - cx - 8, e.y - cy - 22);
          g.globalAlpha = 1;
        }]);
        continue;
      }
      const name = e.kind === 'item' ? e.prop : e.prop;
      if (name) {
        const def = HK.Props[name];
        const solidBelow = e.solidBase || e.bias;
        list.push([e.y + (e.bias || 0), () => g.drawImage(HK.propImage(name), Math.round(e.x - def.w / 2 - cx), Math.round(e.y - def.h + 4 + (e.drawY || 0) - (solidBelow ? 3 : 0) - cy))]);
      } else if (e.kind === 'item') {
        list.push([e.y, () => g.drawImage(HK.icon(HK.ITEMS[e.item].icon), Math.round(e.x - 8 - cx), Math.round(e.y - 12 - cy))]);
      }
    }
    for (const e of G.enemies) if (!e.dead || (e.deadT < 0.6 && e.kind !== 'grief')) list.push([e.y, () => e.draw(g, cx, cy)]);
    for (const gh of G.ghosts) {
      list.push([gh.y, () => {
        const sheet = HK.Sprites[gh.sheet];
        const img = (gh.tx < gh.x ? sheet.left : sheet.right)[(gh.t * 6 | 0) % sheet.right.length];
        g.globalAlpha = HK.clamp(gh.a, 0, 1);
        g.drawImage(img, Math.round(gh.x - img.width / 2 - cx), Math.round(gh.y - img.height - cy));
        g.globalAlpha = 1;
      }]);
    }
    list.push([p.y, () => p.draw(g, cx, cy)]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of list) fn();

    HK.FX.draw(g, cx, cy, false);
    if (G.level.rain) HK.FX.rain(dt, g, cx, cy, G.level.rain);
    HK.FX.fog(g, cx, cy, G.level.fog);

    // ışık
    const lights = [];
    p.lights(t, lights);
    let seed = 0;
    for (const l of G.lights) {
      seed++;
      if (l.if && !l.if(G)) continue;
      if (!cam.sees(l.x, l.y, l.r)) continue;
      const f = HK.Light.flicker(l.flicker, t, seed);
      lights.push({ x: l.x, y: l.y, r: l.r, intensity: l.intensity * f, color: l.color, shadows: l.shadows, ref: l });
    }
    for (const l of lights) if (l.ref) { l.cache = l.ref.cache; l.cacheVersion = l.ref.cacheVersion; l.cacheX = l.ref.cacheX; l.cacheY = l.ref.cacheY; }
    for (const s of HK.Combat.shots) lights.push({ x: s.x, y: s.y - 6, r: 18, intensity: 0.8, color: '#c4545c' });
    HK.Light.render(g, lights, G.level.ambient - (HK.Settings.data.bright - 0.5) * 0.24 - 0.03 - HK.FX.lightningAmt * 0.55, cx, cy);
    for (const l of lights) if (l.ref) Object.assign(l.ref, { cache: l.cache, cacheVersion: l.cacheVersion, cacheX: l.cacheX, cacheY: l.cacheY });

    // kendi ışığı olanlar
    HK.FX.draw(g, cx, cy, true);
    for (const e of G.enemies) e.drawEyes(g, cx, cy);
    for (const e of G.ents) {
      if (e.visible && !e.visible(G)) continue;
      if (e.kind === 'use' || (e.kind === 'doc' && G.hasDoc(e.doc))) continue;
      if (!cam.sees(e.x, e.y, 0) || HK.dist(e.x, e.y, p.x, p.y) > 150 || !Wd.lineClear(p.x, p.y, e.x, e.y)) continue;
      const k = (t * 1.3 + e.x * 0.07) % 2;
      if (k < 0.5) {
        const x = Math.round(e.x - cx), y = Math.round(e.y - cy - 8), s = k < 0.25 ? 2 : 1;
        g.fillStyle = e.kind === 'item' ? '#d4ac3a' : '#e8e3d4';
        g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1);
      }
    }
    HK.Combat.draw(g, cx, cy);
    HK.FX.drawWords(g, cx, cy);
  }

  /* Yön ipucu: görev uzun süre değişmediyse ekran kenarına yakın küçük bir ok. */
  const HINT_AFTER = 40;
  function drawHint(g) {
    if (!HK.Settings.data.hint || G.stuckT < HINT_AFTER || HK.UI.top() || HK.Dialogue.busy || G.player.dead) return;
    const o = G.level.objectives.find(([, done]) => !done(G));
    const at = o && o[2] && o[2](G);
    if (!at) return;
    const dx = at[0] * T + 8 - HK.Cam.x, dy = at[1] * T + 8 - HK.Cam.y;
    if (HK.dist(at[0] * T + 8, at[1] * T + 8, G.player.x, G.player.y) < 70) return;
    const a = Math.atan2(dy - H / 2, dx - W / 2), r = Math.min(Math.min(W, H) * 0.32, Math.hypot(dx - W / 2, dy - H / 2));
    const x = W / 2 + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r;
    g.globalAlpha = 0.45 + Math.sin(HK.FX.time * 3) * 0.2;
    for (let i = 0; i < 6; i++) {
      // ok ucu: iki kanat
      for (const s of [-1, 1]) R(g, '#d4ac3a', x - Math.cos(a) * i + Math.cos(a + Math.PI / 2) * s * i * 0.8 - 1, y - Math.sin(a) * i + Math.sin(a + Math.PI / 2) * s * i * 0.8 - 1, 2, 2);
    }
    g.globalAlpha = 1;
  }

  function renderPlay(g, dt) {
    renderWorld(g, dt);
    const cam = HK.Cam, p = G.player;
    const tgt = G.target;
    if (tgt && !HK.Dialogue.busy && !p.dead && !HK.UI.top()) {
      const tx = tgt.tiles ? tgt.cx : tgt.x, ty = tgt.tiles ? tgt.ry : tgt.y;
      const label = '[E] ' + promptFor(tgt), w = HK.Font.width(label);
      const x = HK.clamp(Math.round(tx - cam.x), w / 2 + 6, W - w / 2 - 6), y = HK.clamp(Math.round(ty - cam.y) - 34, HK.top + 46, H - HK.pad - (W < 400 ? 84 : 52));
      R(g, 'rgba(3,3,5,0.82)', Math.round(x - w / 2) - 4, y - 4, w + 8, 14);
      HK.Font.draw(g, label, x, y, { align: 'center', color: '#e8e3d4' });
      if (G.holdT > 0) { R(g, '#000', x - 31, y + 12, 62, 4); R(g, '#d4ac3a', x - 30, y + 13, Math.round((60 * G.holdT) / tgt.hold), 2); }
    }
    HK.UI.hud(g);
    drawHint(g);
    if (G.titleT > 0) {
      const a = Math.min(1, G.titleT, (3.4 - G.titleT) * 2);
      R(g, 'rgba(2,2,4,' + (0.62 * a).toFixed(2) + ')', 0, 45 + HK.top + (W < 400 ? 20 : 0), W, 48);
      const big = HK.Font.width(G.level.name, 3) > W - 12 ? 2 : 3, ty = HK.top + (W < 400 ? 20 : 0);
      HK.Font.draw(g, G.level.chapter, W / 2, 52 + ty, { align: 'center', color: '#86222a', alpha: a });
      HK.Font.draw(g, G.level.name, W / 2, 66 + ty, { align: 'center', color: '#e8e3d4', scale: big, alpha: a });
    }
    HK.Dialogue.draw(g);
  }

  function render(dt) {
    const g = HK.Display.g;
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (G.playing && G.floor) renderPlay(g, dt);
    else R(g, '#020203', 0, 0, W, H);
    if (HK.FX.fade > 0) { g.globalAlpha = HK.FX.fade; R(g, '#000', 0, 0, W, H); g.globalAlpha = 1; }
    if (HK.FX.whiteAmt > 0) { g.globalAlpha = Math.min(0.85, HK.FX.whiteAmt); R(g, '#e8e3d4', 0, 0, W, H); g.globalAlpha = 1; }
    HK.UI.draw(g);
    HK.UI.crosshair(g);
    HK.Post.present();
  }

  function tick(dt) {
    HK.Audio.update(dt);
    HK.FX.update(dt);
    const wasUI = HK.UI.top();
    HK.UI.update(dt);
    if (G.playing && !wasUI && !HK.UI.top()) update(dt);
    HK.Input.endFrame();
  }

  let last = 0;
  const stats = (HK.stats = { frames: 0, ms: 0, worst: 0, fps: 0, errors: [] });
  let fpsT = 0, fpsN = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (HK.manual) { last = now; return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) || 0.016;
    fpsT += (now - last) / 1000; fpsN++; last = now;
    if (fpsT >= 1) { stats.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
    const t0 = performance.now();
    tick(dt);
    render(dt);
    const ms = performance.now() - t0;
    stats.frames++; stats.ms += (ms - stats.ms) * 0.05; stats.worst = Math.max(stats.worst, ms);
  }
  HK.tick = tick;
  HK.render = render;

  function boot() {
    const screen = document.getElementById('screen');
    HK.Display.init(screen);
    HK.initInput(screen);
    HK.Settings.apply();
    HK.onGesture = () => HK.Audio.init();
    HK.onBlur = () => { if (G.playing && !HK.UI.top() && G.player && !G.player.dead) HK.UI.pause(); };
    addEventListener('error', (e) => stats.errors.push(String(e.message)));

    HK.Audio.ambience('menu');
    if (HK.Touch) HK.Touch.init();
    let t = 0;
    HK.UI.push({
      name: 'boot', opaque: true,
      update(dt) {
        t += dt;
        const I = HK.Input;
        if (t > 0.3 && (I.mouse.hit || Object.keys(I.hits).length)) { HK.Audio.init(); HK.Audio.play('tape'); HK.toMenu(); }
      },
      draw(g) {
        R(g, '#030305', 0, -HK.oy, W, H);
        const say = (s, y, o) => HK.Font.wrap(s, W - 16).forEach((r, i) => HK.Font.draw(g, r, W / 2, y + i * 12, o));
        HK.Font.draw(g, 'SEANS 47', W / 2, 90, { scale: 3, align: 'center', color: '#e8e3d4' });
        say('Kulaklıkla, karanlık bir odada oynaman önerilir.', 128, { align: 'center', color: '#8a867a' });
        say('Ani sesler, parlamalar ve rahatsız edici temalar içerir.', 158, { align: 'center', color: '#8a867a' });
        HK.Font.draw(g, 'Başlamak için tıkla ya da bir tuşa bas', W / 2, 200, { align: 'center', color: '#c4545c', alpha: 0.55 + Math.sin(t * 3) * 0.45 });
      },
    });
    last = performance.now();
    requestAnimationFrame(frame);
  }
  boot();
})(window.HK);
