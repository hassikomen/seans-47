/* Oyun sistemlerini başsız Chrome'da tek tek sınar: hareket, çarpışma, savaş,
   düşman davranışları, envanter, kayıt, ayarlar, ses ve gerçek girdi olayları.
   Kullanım: node tests/systems.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp');

const ROOT = path.resolve(__dirname, '..');
const INDEX = path.join(ROOT, 'index.html');
const BOT = fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8');

/* Sayfada çalışan yardımcılar: boş bir sınama alanı kurar. */
const LAB = `
window.LAB = {
  T: HK.T,
  /* Beşinci bölümün açık zemini, düşmansız ve olaysız. */
  arena() {
    HK.newGame(); BOT.clear(); HK.UI.clear();
    HK.G.load('l5'); HK.Dialogue.clear(); HK.G.enemies.length = 0; HK.G.triggers.length = 0;
    this.put(48, 18); BOT.tick(2);
    return HK.G.player;
  },
  put(tx, ty, e) { e = e || HK.G.player; e.x = tx * HK.T + 8; e.y = ty * HK.T + 8; if (e === HK.G.player) HK.Cam.snap(e.x, e.y); },
  foe(kind, dx, dy, id) {
    const p = HK.G.player;
    const e = HK.G.spawn({ id: id || ('lab_' + kind), kind, x: p.x + dx, y: p.y + dy });
    return e;
  },
  hold(keys, frames) { BOT.release(); for (const k of keys) HK.Input.keys[k] = true; BOT.tick(frames); BOT.release(); },
  dist(e) { const p = HK.G.player; return Math.hypot(e.x - p.x, e.y - p.y); },
  arm(w, ammo) { const G = HK.G, p = G.player; G.give(w, 1, true); const W = HK.WEAPONS[w]; if (!W.melee) { G.give(W.ammo, ammo, true); p.mags[w] = W.mag; } p.equip(w); BOT.tick(20); },
  /* Oyuncu gövdesi bir duvarın ya da katı eşyanın içine gömülü mü? */
  buried(e) {
    const W = HK.World, T = HK.T, r = e.r - 0.6;
    for (let y = Math.floor((e.y - r) / T); y <= Math.floor((e.y + r) / T); y++)
      for (let x = Math.floor((e.x - r) / T); x <= Math.floor((e.x + r) / T); x++)
        if (W.solid(x, y) && Math.hypot(e.x - HK.clamp(e.x, x * T, x * T + T), e.y - HK.clamp(e.y, y * T, y * T + T)) < r) return true;
    return W.solids.some((s) => Math.hypot(e.x - HK.clamp(e.x, s.x, s.x + s.w), e.y - HK.clamp(e.y, s.y, s.y + s.h)) < r);
  },
};`;

(async () => {
  const c = await launch();
  let failed = 0, passed = 0;
  const check = (name, ok, extra = '') => {
    if (ok) passed++; else failed++;
    console.log((ok ? '  GEÇTİ  ' : '  KALDI  ') + name + (extra !== '' ? '  — ' + extra : ''));
  };
  const run = (body) => c.eval(`(() => { ${body} })()`);
  const boot = async () => { await c.goto(INDEX); await sleep(500); await c.eval(BOT); await c.eval(LAB); };
  const section = async (title, fn) => {
    console.log('\n--- ' + title + ' ---');
    try { await fn(); } catch (e) { check(title + ' bölümü çalıştı', false, String(e.message).split('\n').slice(0, 3).join(' | ')); }
  };

  await boot();
  await c.eval('localStorage.clear()');
  await boot();

  await section('Yazı tipi', async () => {
    const chars = new Set();
    for (const f of fs.readdirSync(path.join(ROOT, 'js'))) {
      const src = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
      for (const m of src.matchAll(/'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"/g)) {
        const s = (m[1] !== undefined ? m[1] : m[2]).replace(/\\n/g, ' ').replace(/\\(.)/g, '$1');
        if (s.length === 1 && '|~'.includes(s)) continue; // karo kodları, ekrana yazılmaz
        for (const ch of s) if (ch.charCodeAt(0) > 32) chars.add(ch);
      }
    }
    const missing = await c.eval(`${JSON.stringify([...chars])}.filter((ch) => !HK.Font.has(ch))`);
    check('metinlerdeki her karakter yazı tipinde var', missing.length === 0, missing.length ? 'eksik: ' + missing.join(' ') : chars.size + ' karakter');
    const tr = await c.eval(`[...'çğıİöşüÇĞÖŞÜâîû'].filter((ch) => !HK.Font.has(ch))`);
    check('Türkçe karakterlerin tamamı var', tr.length === 0, tr.join(' '));
  });

  await section('Hareket', async () => {
    const r = await run(`
      const out = {};
      const dirs = { K: ['KeyW'], G: ['KeyS'], B: ['KeyA'], D: ['KeyD'], KD: ['KeyW','KeyD'], KB: ['KeyW','KeyA'], GD: ['KeyS','KeyD'], GB: ['KeyS','KeyA'] };
      for (const [n, keys] of Object.entries(dirs)) { const p = LAB.arena(); const x = p.x, y = p.y; LAB.hold(keys, 30); out[n] = [p.x - x, p.y - y]; }
      let p = LAB.arena(); let x = p.x; LAB.hold(['KeyD'], 40); out.walk = p.x - x;
      p = LAB.arena(); x = p.x; LAB.hold(['KeyD', 'ShiftLeft'], 40); out.run = p.x - x; out.stam = p.stamina;
      BOT.tick(300); out.regen = p.stamina;
      return out;`);
    const len = (v) => Math.hypot(v[0], v[1]);
    check('8 yöne doğru hareket', r.K[1] < -10 && r.G[1] > 10 && r.B[0] < -10 && r.D[0] > 10 && r.KD[0] > 8 && r.KD[1] < -8 && r.KB[0] < -8 && r.KB[1] < -8 && r.GD[0] > 8 && r.GD[1] > 8 && r.GB[0] < -8 && r.GB[1] > 8);
    check('çapraz hız düz hızla aynı', Math.abs(len(r.KD) - len(r.D)) < 1.5, len(r.D).toFixed(1) + ' / ' + len(r.KD).toFixed(1));
    check('SHIFT ile koşma daha hızlı', r.run > r.walk * 1.3, r.walk.toFixed(0) + ' → ' + r.run.toFixed(0) + ' piksel');
    check('koşunca dayanıklılık azalıyor, sonra doluyor', r.stam < 95 && r.regen === 100, Math.round(r.stam) + ' → ' + Math.round(r.regen));
  });

  await section('Çarpışma', async () => {
    const r = await run(`
      let p = LAB.arena(); LAB.put(39, 14); LAB.hold(['KeyA'], 180);
      const wallX = p.x, wallBuried = LAB.buried(p);
      HK.newGame(); BOT.clear(); HK.UI.clear(); HK.G.load('l1'); HK.Dialogue.clear(); HK.G.enemies.length = 0;
      p = HK.G.player; LAB.put(27, 8); LAB.hold(['KeyD'], 120);
      const doorX = p.x, door = HK.G.doors.find((d) => d.id === 'l1_front'); BOT.press('KeyE', 4); BOT.clear();
      return { wallX, wallBuried, doorX, locked: !door.open };`);
    check('duvardan geçilmiyor', r.wallX > 38 * 16 && !r.wallBuried, 'x=' + r.wallX.toFixed(1));
    check('kilitli kapıdan geçilmiyor, anahtarsız açılmıyor', r.doorX < 28 * 16 && r.locked, 'x=' + r.doorX.toFixed(1));

    const fuzz = await run(`
      let bad = [], frames = 0;
      const keys = ['KeyW','KeyA','KeyS','KeyD','ShiftLeft'];
      for (const lv of ['l1','l2','l3','l4','l5']) {
        HK.newGame(); BOT.clear(); HK.UI.clear(); HK.G.load(lv); HK.Dialogue.clear();
        const G = HK.G, p = G.player;
        for (const d of G.doors) G.openDoor(d.id);
        for (let step = 0; step < 220; step++) {
          if (step % 40 === 0) { // bölümün rastgele bir noktasına ışınlan
            for (let n = 0; n < 500; n++) {
              const x = HK.randi(1, HK.World.w - 2) * 16 + 8, y = HK.randi(1, HK.World.h - 2) * 16 + 8;
              if (HK.World.passable(x >> 4, y >> 4) && HK.World.free(x, y, p.r + 1)) { p.x = x; p.y = y; HK.Cam.snap(x, y); break; }
            }
          }
          BOT.release();
          for (const k of keys) if (Math.random() < 0.3) HK.Input.keys[k] = true;
          for (let f = 0; f < 15; f++) {
            p.invuln = 9; p.hp = 100; G.transition = null;
            HK.UI.clear(); HK.Dialogue.clear(); BOT.tick(1); frames++;
            if (G.levelId !== lv) break;
            if (LAB.buried(p)) bad.push(lv + ' oyuncu ' + (p.x/16).toFixed(1) + ',' + (p.y/16).toFixed(1));
            for (const e of G.enemies) if (!e.dead && e.state !== 'hidden' && LAB.buried(e)) bad.push(lv + ' ' + e.id);
          }
          if (G.levelId !== lv) break;
        }
      }
      BOT.release();
      return { frames, bad: [...new Set(bad.map((b) => b))].slice(0, 6), n: bad.length };`);
    check('rastgele girdiyle hiçbir şey duvara gömülmüyor', fuzz.n === 0, fuzz.frames + ' kare' + (fuzz.n ? ', ' + fuzz.n + ' ihlal: ' + fuzz.bad.join('; ') : ''));
  });

  await section('Savaş', async () => {
    const r = await run(`
      const G = HK.G, out = {};
      let p = LAB.arena(); LAB.arm('pipe'); p.angle = 0;
      let e = LAB.foe('shadow', 18, 0); e.cd = 99;
      let swings = 0;
      while (!e.dead && swings < 10) { p.angle = Math.atan2(e.y - p.y, e.x - p.x); BOT.press('Space', 34); swings++; }
      out.pipe = { dead: e.dead, swings, kills: G.kills, mark: !!G.dead[e.id] };

      p = LAB.arena(); LAB.arm('pistol', 16); p.angle = 0;
      e = LAB.foe('shadow', 90, 0); e.cd = 99;
      let shots = 0;
      while (!e.dead && shots < 8) { p.angle = Math.atan2(e.y - p.y, e.x - p.x); BOT.press('Space', 22); shots++; }
      out.pistol = { dead: e.dead, shots, mag: p.mags.pistol };
      BOT.press('KeyR', 90);
      out.reload = { mag: p.mags.pistol, reserve: HK.Inventory.count('ammo_p') };
      p.mags.pistol = 0; HK.Inventory.remove('ammo_p', 999); BOT.press('Space', 30);
      out.empty = { mag: p.mags.pistol, reserve: HK.Inventory.count('ammo_p') };

      p = LAB.arena(); LAB.arm('pistol', 16); BOT.tick(20); LAB.put(42, 9);
      e = LAB.foe('shadow', 0, -80); // kuzey duvarının ardında
      const hp = e.hp; for (let i = 0; i < 3; i++) { p.angle = -Math.PI / 2; BOT.press('Space', 22); }
      out.wall = { before: hp, after: e.hp };

      p = LAB.arena(); LAB.arm('shotgun', 8); p.angle = 0;
      e = LAB.foe('listener', 40, 0); e.cd = 99;
      let blasts = 0;
      while (!e.dead && blasts < 4) { p.angle = Math.atan2(e.y - p.y, e.x - p.x); e.cd = 99; if (e.state !== 'idle') e.set('idle'); BOT.press('Space', 62); blasts++; }
      out.shotgun = { dead: e.dead, blasts, mag: p.mags.shotgun };
      BOT.press('Digit1', 2); const a = p.weapon; BOT.press('Digit3', 2);
      out.switch = [a, p.weapon];
      return out;`);
    check('demir boru düşmanı öldürüyor ve sayılıyor', r.pipe.dead && r.pipe.kills === 1 && r.pipe.mark, r.pipe.swings + ' vuruş');
    check('tabanca düşmanı öldürüyor, mermi harcıyor', r.pistol.dead && r.pistol.mag === 8 - r.pistol.shots, r.pistol.shots + ' atış');
    check('R ile şarjör yedekten doluyor', r.reload.mag === 8 && r.reload.reserve === 16 - r.pistol.shots, r.reload.mag + ' / ' + r.reload.reserve);
    check('mermisiz ateş edilmiyor', r.empty.mag === 0 && r.empty.reserve === 0);
    check('mermi duvardan geçmiyor', r.wall.after === r.wall.before);
    check('pompalı Dinleyen\'i öldürüyor', r.shotgun.dead, r.shotgun.blasts + ' atış');
    check('1-3 tuşlarıyla silah değişiyor (taşınmayan seçilmiyor)', r.switch[1] === 'shotgun', r.switch.join(' → '));
  });

  await section('Düşman davranışları', async () => {
    const r = await run(`
      const G = HK.G, out = {};
      // Gölge: görür, yaklaşır, vurur
      let p = LAB.arena(), e = LAB.foe('shadow', 90, 0);
      const d0 = LAB.dist(e); let chased = false;
      for (let i = 0; i < 300; i++) { BOT.tick(1); if (e.state === 'chase') chased = true; if (p.hp < 100) break; }
      out.shadow = { chased, closer: LAB.dist(e) < d0 - 40, hurt: p.hp < 100 };
      // duvarın ardındaki oyuncuyu görmez
      p = LAB.arena(); LAB.put(42, 9); e = LAB.foe('shadow', 0, -80); BOT.tick(90);
      out.blind = e.state;
      // Sıçrayan: gerilir ve atılır
      p = LAB.arena(); e = LAB.foe('crawler', 70, 0); const seen = new Set();
      for (let i = 0; i < 260; i++) { BOT.tick(1); seen.add(e.state); if (p.hp < 100 && e.state === 'recover') break; }
      out.crawler = { states: [...seen], hurt: p.hp < 100 };
      // Tanıdık: yaklaşınca kaybolur, arkada belirir, bakınca donar
      p = LAB.arena(); e = LAB.foe('known', 50, 0); p.angle = 0; const st = new Set();
      for (let i = 0; i < 200; i++) { BOT.tick(1); st.add(e.state); if (e.state === 'stalk') break; }
      out.known = { states: [...st] };
      if (e.state === 'stalk') {
        p.angle = Math.atan2(e.y - p.y, e.x - p.x); let x = e.x, y = e.y; BOT.tick(40);
        out.known.frozen = Math.hypot(e.x - x, e.y - y);
        p.angle += Math.PI; x = e.x; y = e.y; BOT.tick(40);
        out.known.moved = Math.hypot(e.x - x, e.y - y);
      }
      // Dinleyen: yürüyeni duymaz, koşanı ve silahı duyar
      p = LAB.arena(); e = LAB.foe('listener', 0, -84); e.wanderT = 99; e.wa = null;
      LAB.hold(['KeyD'], 30); out.listenWalk = e.state;
      LAB.hold(['KeyA', 'ShiftLeft'], 40); out.listenRun = e.state;
      p = LAB.arena(); LAB.arm('pistol', 8); e = LAB.foe('listener', 0, -120); e.wanderT = 99; e.wa = null;
      p.angle = 0; BOT.press('Space', 6); out.listenShot = e.state;
      const y0 = e.y; BOT.tick(50); out.listenCame = e.y - y0;
      // Fener odağı dondurur
      p = LAB.arena(); e = LAB.foe('shadow', 80, 0); p.angle = 0; BOT.release(); HK.Input.keys.KeyF = true; BOT.tick(30);
      const fx = e.x; BOT.tick(45); out.focus = { moved: Math.abs(e.x - fx), battery: p.battery }; BOT.release();
      // Keder: silah işlemez, mermi saçar, röleler vurulunca dağılır
      p = LAB.arena(); LAB.arm('pistol', 64); e = LAB.foe('grief', 0, -90); let shots = 0;
      p.invuln = 1e9;
      for (let i = 0; i < 400; i++) { BOT.tick(1); shots = Math.max(shots, HK.Combat.shots.length); }
      e.damage(999, 0, 0); out.grief = { alive: !e.dead, shots };
      for (let i = 0; i < 3; i++) {
        const h = G.hittables[i];
        LAB.put(h.x / 16 - 0.5, h.y / 16 + 3.5);
        for (let n = 0; n < 12 && !h.dead; n++) { p.invuln = 1e9; p.angle = Math.atan2(h.y - p.y, h.x - p.x); if (!p.mags.pistol) p.mags.pistol = 8; BOT.press('Space', 20); }
      }
      BOT.clear();
      out.relays = { flag: G.flag('relays'), boss: e.dead, door: G.doors.find((d) => d.id === 'l5_door').open };
      return out;`);
    check('Gölge: görüp kovalıyor ve saldırıyor', r.shadow.chased && r.shadow.closer && r.shadow.hurt);
    check('Gölge: duvar ardını görmüyor', r.blind === 'idle', r.blind);
    check('Sıçrayan: gerilip atılıyor, sonra toparlanıyor', ['windup', 'lunge', 'recover'].every((s) => r.crawler.states.includes(s)) && r.crawler.hurt, r.crawler.states.join('>'));
    check('Tanıdık: yaklaşınca kaybolup arkadan geliyor', ['fading', 'hidden', 'stalk'].every((s) => r.known.states.includes(s)), r.known.states.join('>'));
    check('Tanıdık: bakılınca duruyor, bakılmayınca yaklaşıyor', r.known.frozen < 1 && r.known.moved > 8, (r.known.frozen || 0).toFixed(1) + ' / ' + (r.known.moved || 0).toFixed(1));
    check('Dinleyen: yürümeyi duymuyor, koşuyu ve silahı duyuyor', r.listenWalk === 'idle' && r.listenRun === 'search' && r.listenShot === 'search', [r.listenWalk, r.listenRun, r.listenShot].join(', '));
    check('Dinleyen: sesin geldiği yere koşuyor', r.listenCame > 25, r.listenCame.toFixed(0) + ' piksel');
    check('Fener odağı Gölge\'yi donduruyor, pil harcıyor', r.focus.moved < 2 && r.focus.battery < 70, 'pil ' + Math.round(r.focus.battery));
    check('Keder silahla ölmüyor ve mermi saçıyor', r.grief.alive && r.grief.shots >= 10, r.grief.shots + ' mermi');
    check('Üç röle vurulunca Keder dağılıyor, kapı açılıyor', r.relays.flag && r.relays.boss && r.relays.door);
  });

  await section('Ölüm ve kontrol noktası', async () => {
    const r = await run(`
      const G = HK.G, out = {};
      let p = LAB.arena(); LAB.put(35, 19); G.checkpoint(); const cx = p.x;
      LAB.put(48, 18); p.hp = 1; LAB.foe('shadow', 20, 0);
      for (let i = 0; i < 300 && !p.dead; i++) BOT.tick(1);
      out.dead = p.dead; BOT.tick(110); out.screen = HK.UI.top() && HK.UI.top().name;
      BOT.tick(80); BOT.press('Enter', 4); BOT.clear();
      p = G.player;
      out.back = { hp: p.hp, x: p.x, cx, dead: p.dead, deaths: G.deaths, level: G.levelId };
      // patron alanında ölünce patron geri gelmeli
      HK.newGame(); BOT.clear(); HK.UI.clear(); G.load('l5'); HK.Dialogue.clear();
      p = G.player; LAB.put(40, 19); BOT.tick(4); BOT.clear();
      out.boss1 = G.enemies.some((e) => e.kind === 'grief');
      p.invuln = 0; p.hp = 1; p.damage(10, 0); BOT.tick(200); BOT.press('Enter', 4); BOT.clear();
      out.boss2 = G.enemies.some((e) => e.kind === 'grief' && !e.dead);
      // morg çekmecesinden çıkan yankılar yeniden yüklemede kaybolmamalı
      HK.newGame(); BOT.clear(); HK.UI.clear(); G.load('l3'); HK.Dialogue.clear();
      p = G.player; p.invuln = 1e9; LAB.put(14, 35); BOT.tick(2); BOT.press('KeyE', 4); BOT.clear();
      out.morg1 = G.enemies.filter((e) => e.id.startsWith('l3_morg')).length;
      p.invuln = 0; p.hp = 1; p.damage(10, 0); BOT.tick(200); BOT.press('Enter', 4); BOT.clear();
      out.morg2 = G.enemies.filter((e) => e.id.startsWith('l3_morg')).length;
      return out;`);
    check('can bitince ölüm ekranı açılıyor', r.dead && r.screen === 'death', r.screen);
    check('son kontrol noktasından devam ediliyor', !r.back.dead && r.back.hp >= 35 && Math.abs(r.back.x - r.back.cx) < 2 && r.back.level === 'l5', 'can ' + r.back.hp);
    check('ölüm sayısı korunuyor', r.back.deaths === 1, String(r.back.deaths));
    check('patron alanında ölünce patron geri geliyor', r.boss1 && r.boss2, r.boss1 + ' / ' + r.boss2);
    check('çekmeceden çıkan yankılar yeniden yüklemede duruyor', r.morg1 === 2 && r.morg2 === 2, r.morg1 + ' / ' + r.morg2);
  });

  await section('Envanter', async () => {
    const r = await run(`
      const G = HK.G, out = {};
      let p = LAB.arena(); G.give('medkit', 2, true); LAB.arm('pipe'); LAB.arm('pistol', 8); G.docs.push('d_note'); G.tapes.push('t1');
      p.hp = 30; BOT.press('KeyQ', 4); out.q = { hp: p.hp, n: HK.Inventory.count('medkit') };
      BOT.press('Tab', 4); out.open = HK.UI.top() && HK.UI.top().name;
      p.hp = 30; const ids = Object.keys(G.items).filter((id) => HK.ITEMS[id]);
      for (let i = 0; i < ids.indexOf('medkit'); i++) BOT.press('ArrowDown');
      BOT.press('Enter', 4); out.use = { hp: p.hp, n: HK.Inventory.count('medkit') };
      BOT.press('ArrowRight'); BOT.press('Enter', 4); out.doc = HK.UI.top().name; BOT.tick(30); BOT.press('Escape', 4);
      BOT.press('ArrowRight'); BOT.press('Enter', 4); out.tape = HK.UI.top().name; BOT.tick(30); BOT.press('Escape', 4);
      BOT.press('Escape', 4); out.closed = !HK.UI.top();
      return out;`);
    check('Q ile sargı kullanılıyor', r.q.hp === 75 && r.q.n === 1, 'can ' + r.q.hp);
    check('TAB envanteri açıp ESC kapatıyor', r.open === 'inventory' && r.closed);
    check('envanterden sargı kullanılıyor', r.use.hp === 75 && r.use.n === 0, 'can ' + r.use.hp);
    check('envanterden belge okunuyor, kaset dinleniyor', r.doc === 'doc' && r.tape === 'tape', r.doc + ', ' + r.tape);
  });

  await section('Kaydetme ve yükleme', async () => {
    const saved = await run(`
      const G = HK.G;
      HK.newGame(); BOT.clear(); BOT.godmode();
      BOT.use('t1'); BOT.use('l1_pipe'); BOT.use('d_note'); BOT.use('l1_box'); BOT.walkTo(24, 8);
      HK.UI.pause(); for (let i = 0; i < 3; i++) BOT.press('ArrowDown'); BOT.press('Enter', 4);
      const manual = !!HK.Save.read('manual');
      HK.UI.clear();
      const d = HK.Save.read('manual') || {};
      return { manual, x: d.x, y: d.y, items: d.items, docs: d.docs, tapes: d.tapes, level: d.level };`);
    check('duraklatma menüsünden OYUNU KAYDET yazıyor', saved.manual && saved.level === 'l1');
    await c.eval('HK.manual = true; HK.Save.keys && localStorage.removeItem(HK.Save.keys.check)');
    await boot();
    const r = await run(`
      BOT.press('Space', 30);
      const menu = HK.UI.top().menu; const sel = menu.items[menu.sel].label;
      BOT.press('Enter', 30);
      const G = HK.G, p = G.player;
      return { sel, level: G.levelId, x: p.x, y: p.y, items: G.items, docs: G.docs, tapes: G.tapes, weapon: p.weapon,
        pipe: G.ents.some((e) => e.id === 'l1_pipe'), door: G.doors.find((d) => d.id === 'l1_bed').open };`);
    check('sayfa yenilenince menüde DEVAM ET seçili', r.sel === 'DEVAM ET', r.sel);
    check('bölüm ve konum geri geliyor', r.level === 'l1' && Math.abs(r.x - saved.x) < 2 && Math.abs(r.y - saved.y) < 2);
    check('eşyalar, belgeler, kasetler, silah geri geliyor', JSON.stringify(r.items) === JSON.stringify(saved.items) && r.docs.join() === saved.docs.join() && r.tapes.join() === saved.tapes.join() && r.weapon === 'pipe', Object.keys(r.items).join(', '));
    check('alınan eşya geri gelmiyor, açılan kapı açık', !r.pipe && r.door);
    const chk = await run(`
      HK.toMenu(); HK.Save.clear(); HK.newGame(); BOT.clear();
      const a = HK.Save.read('check'); return { level: a && a.level };`);
    check('yeni oyunda otomatik kontrol noktası yazılıyor', chk.level === 'l1');
  });

  await section('Menü ve ayarlar', async () => {
    const r = await run(`
      HK.toMenu(); const out = {};
      const menu = () => HK.UI.top().menu;
      out.items = menu().items.map((i) => i.label);
      const go = (label) => { const m = menu(); m.sel = m.items.findIndex((i) => (typeof i.label === 'function' ? i.label() : i.label) === label); BOT.press('Enter', 4); };
      go('YENİ OYUN'); out.confirm = HK.UI.top().name; BOT.press('Escape', 4);
      go('JENERİK'); out.credits = HK.UI.top().name; BOT.tick(20); BOT.press('Escape', 4);
      go('AYARLAR'); out.settings = menu().items.map((i) => i.label);
      const S = HK.Settings.data;
      const row = (label) => { menu().sel = out.settings.indexOf(label); };
      for (const [label, key] of [['Genel ses', 'master'], ['Müzik', 'music'], ['Ses efektleri', 'sfx'], ['Parlaklık', 'bright']]) {
        row(label); const v = S[key]; BOT.press('ArrowLeft', 2); out[key] = [v, S[key]];
      }
      row('Ekran sarsıntısı'); BOT.press('Enter', 2); HK.Cam.shakeAmt = 0; HK.Cam.shake(5); out.shake = [S.shake, HK.Cam.shakeAmt];
      row('CRT efekti'); BOT.press('Enter', 2); out.crt = [S.crt, document.body.classList.contains('crt')];
      BOT.press('Escape', 4); out.back = HK.UI.top().name;
      return out;`);
    check('ana menü: YENİ OYUN, DEVAM ET, AYARLAR, BAŞARIMLAR, JENERİK', r.items.join() === 'YENİ OYUN,DEVAM ET,AYARLAR,BAŞARIMLAR,JENERİK', r.items.join(', '));
    check('kayıt varken yeni oyun onay istiyor', r.confirm === 'choice');
    check('jenerik açılıyor', r.credits === 'credits');
    check('ayarlarda istenen seçeneklerin hepsi var', ['Genel ses', 'Müzik', 'Ses efektleri', 'Ekran sarsıntısı', 'CRT efekti', 'Tam ekran'].every((n) => r.settings.includes(n)), r.settings.join(', '));
    check('ses ve parlaklık kaydırıcıları çalışıyor', ['master', 'music', 'sfx', 'bright'].every((k) => r[k][1] < r[k][0]));
    check('sarsıntı kapatılınca kamera sarsılmıyor', r.shake[0] === false && r.shake[1] === 0);
    check('CRT kapatılınca efekt kalkıyor', r.crt[0] === false && r.crt[1] === false);
    await boot();
    const kept = await c.eval('({ s: HK.Settings.data, crt: document.body.classList.contains("crt") })');
    check('ayarlar sayfa yenilenince korunuyor', kept.s.crt === false && kept.s.shake === false && kept.crt === false && kept.s.sfx === r.sfx[1]);
    await c.eval('localStorage.clear()');
    await boot();
  });

  await section('Ses', async () => {
    const level = async (ms = 900) => { let max = 0; for (let t = 0; t < ms; t += 60) { max = Math.max(max, await c.eval('HK.Audio.level()')); await sleep(60); } return max; };
    check('oyuncu dokunmadan ses başlamıyor', await c.eval('HK.Audio.state !== "running"'), await c.eval('String(HK.Audio.state)'));
    await c.eval('HK.manual = false');
    await c.key('Space'); await sleep(2200); await c.key('Space'); await sleep(900);
    check('ilk tuştan sonra ses motoru çalışıyor', await c.eval('HK.Audio.state === "running"'));
    const menuLvl = await level();
    check('menüde ortam sesi duyuluyor', menuLvl > 0.003, 'RMS ' + menuLvl.toFixed(3));
    const names = ['shot', 'shotgun', 'swing', 'hit', 'clank', 'thud', 'hurt', 'reload', 'empty', 'pickup', 'heal', 'door', 'doorShut', 'locked', 'unlock', 'step', 'key', 'ok', 'deny', 'switch', 'power', 'spark', 'paper', 'tape', 'static', 'glitch', 'growl', 'screech', 'whisper', 'vanish', 'die', 'sting', 'heart', 'thunder', 'horn', 'brake', 'knock', 'ui', 'uiOk', 'drip', 'farStep', 'creak'];
    const bad = await c.eval(`${JSON.stringify(names)}.filter((n) => { try { HK.Audio.play(n, 0.2, { surface: 'wet' }); return !HK.Audio.played[n]; } catch (e) { return true; } })`);
    check(names.length + ' ses efekti çalıyor', bad.length === 0, bad.join(', '));
    const profiles = await c.eval(`(() => { const out = []; for (const n of ['menu','apartment','streets','hospital','facility','signal','ending','silence']) { try { HK.Audio.ambience(n); if (HK.Audio.current !== n) out.push(n); } catch (e) { out.push(n + ': ' + e.message); } } HK.Audio.voice('self'); HK.Audio.lullaby(0.1); HK.Audio.ringPhone(0, 0); HK.Audio.update(0.1); HK.Audio.stopPhone(); return out; })()`);
    check('bölüm ortamları, telefon, ses mırıltısı, ninni çalışıyor', profiles.length === 0, profiles.join(', '));
    await c.eval('HK.Audio.ambience("streets")'); await sleep(2500);
    const full = await level();
    await c.eval('HK.Settings.data.master = 0; HK.Settings.apply()'); await sleep(600);
    const mute = await level(500);
    check('genel ses sıfırlanınca susuyor', full > 0.003 && mute < 0.0015, full.toFixed(3) + ' → ' + mute.toFixed(4));
    await c.eval('HK.Settings.data.master = 0.8; HK.Settings.apply()');
  });

  await section('Gerçek klavye ve fare olayları', async () => {
    await c.eval('localStorage.clear()');
    await boot();
    await c.eval('HK.manual = false');
    await c.key('Space'); await sleep(1200);
    if (await c.eval('HK.UI.top().name === "boot"')) { await c.key('Space'); await sleep(900); }
    check('tuşla açılış ekranından menüye', await c.eval('HK.UI.top().name === "menu"'), await c.eval('HK.UI.top().name'));
    await c.key('Enter'); await sleep(1500);
    check('ENTER ile yeni oyun', await c.eval('HK.G.playing && HK.G.levelId === "l1"'));
    for (let i = 0; i < 12 && (await c.eval('HK.Dialogue.busy')); i++) { await c.key('KeyE'); await sleep(250); }
    check('E ile konuşma ilerliyor', !(await c.eval('HK.Dialogue.busy')));
    const x0 = await c.eval('HK.G.player.x');
    await c.keyDown('KeyD'); await sleep(600); await c.keyUp('KeyD'); await sleep(100);
    const x1 = await c.eval('HK.G.player.x');
    check('D basılı tutulunca yürüyor', x1 - x0 > 15, (x1 - x0).toFixed(0) + ' piksel');
    const rect = await c.eval('(() => { const r = document.querySelector("canvas").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()');
    const at = (gx, gy) => [rect.x + (gx / 480) * rect.w, rect.y + (gy / 270) * rect.h];
    const aim = async (dx, dy) => {
      const p = await c.eval('({ x: HK.G.player.x - HK.Cam.x, y: HK.G.player.y - 8 - HK.Cam.y })');
      const [mx, my] = at(p.x + dx, p.y + dy);
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mx, y: my }); await sleep(120);
      return c.eval('HK.G.player.angle');
    };
    const right = await aim(60, 0), down = await aim(0, 60);
    check('fareyle nişan alınıyor', Math.abs(right) < 0.4 && Math.abs(down - Math.PI / 2) < 0.4, right.toFixed(2) + ', ' + down.toFixed(2));
    await c.eval('HK.G.give("pipe", 1, true); HK.G.player.equip("pipe")');
    const [cx, cy] = at(300, 135);
    await c.mouse('mousePressed', cx, cy); await sleep(80);
    const swung = await c.eval('HK.G.player.cd > 0 || HK.G.player.swingT > 0');
    await c.mouse('mouseReleased', cx, cy);
    check('sol tık saldırıyor', swung);
    await c.mouse('mousePressed', cx, cy, 'right'); await sleep(200);
    const focus = await c.eval('HK.G.player.focus');
    await c.mouse('mouseReleased', cx, cy, 'right');
    check('sağ tık feneri odaklıyor', focus);
    await c.key('Escape'); await sleep(200);
    check('ESC duraklatıyor', await c.eval('!!HK.UI.top() && HK.UI.top().name === "pause"'));
    await c.key('Escape'); await sleep(200);
    check('ESC devam ettiriyor', await c.eval('!HK.UI.top()'));
  });

  await section('Yankı farkındalığı, zorluk ve keşif', async () => {
    await boot();
    const r = await run(`HK.newGame(); BOT.clear(); HK.UI.clear(); HK.G.load('l2'); HK.Dialogue.clear(); const G = HK.G, p = G.player; G.triggers.length = 0;
      const e = G.enemies.find((q) => q.id === 'l2_sh1'); G.enemies.splice(0, G.enemies.length, e);
      p.x = e.x + 60; p.y = e.y; p.invuln = 99; BOT.tick(40); const seen = { state: e.state, mark: e.mark };
      p.x = 4 * 16; p.y = 9 * 16; const states = new Set(); for (let i = 0; i < 900; i++) { BOT.tick(1); states.add(e.state); }
      const after = e.state; HK.Combat.noise(e.x + 40, e.y, 200);
      return { seen, states: [...states], after, heard: e.state, rings: HK.Combat.rings.length };`);
    check('yankı görünce kovalıyor ve işaret veriyor', r.seen.state === 'chase' && r.seen.mark === '!', r.seen.state);
    check('izini kaybedince arıyor, sonra vazgeçiyor', r.states.includes('seek') && r.after === 'idle', r.states.join('>'));
    check('gürültüye bakmaya gidiyor, halka çiziliyor', r.heard === 'seek' && r.rings > 0);
    const d = await run(`HK.newGame(); HK.UI.clear(); const p = HK.G.player, out = []; for (const k of [0, 1, 2]) { HK.Settings.data.diff = k; p.hp = 100; p.invuln = 0; p.damage(20, 0); out.push(100 - p.hp); } HK.Settings.data.diff = 1; return out;`);
    check('zorluk alınan hasarı ölçekliyor', d[0] < d[1] && d[1] < d[2], d.join(' / '));
    const rib = await run(`return HK.LEVEL_ORDER.map((lv) => { HK.newGame(); HK.UI.clear(); HK.G.load(lv); HK.Dialogue.clear(); for (const d of HK.G.doors) HK.G.openDoor(d.id); const e = HK.G.ents.find((x) => x.id === 'ribbon_' + lv); try { BOT.path((x, y) => HK.dist(x, y, e.x, e.y) < 14); return true; } catch (err) { return false; } });`);
    check('beş sarı kurdeleye de yürünebiliyor', rib.every(Boolean), rib.join(','));
    const a = await run(`localStorage.clear(); HK.Meta.data.ach = {}; HK.newGame(); HK.UI.clear(); const G = HK.G; for (const l of HK.LEVEL_ORDER) G.flags['ribbon_' + l] = 1; G.flags.ribbon_l1 = 0; const e = G.ents.find((x) => x.id === 'ribbon_l1'); e.run(G, e); return Object.keys(HK.Meta.data.ach);`);
    check('kurdele başarımları açılıyor', a.includes('ribbon1') && a.includes('ribbons'), a.join(', '));
  });

  await section('Performans', async () => {
    for (const lv of ['l1', 'l2', 'l3', 'l4', 'l5']) {
      await c.eval(`HK.manual = false; HK.newGame(); HK.UI.clear(); HK.G.load('${lv}'); HK.Dialogue.clear(); HK.G.player.invuln = 1e9; HK.stats.worst = 0;`);
      await c.keyDown('KeyD'); await sleep(1700); await c.keyUp('KeyD'); await sleep(900);
      const s = await c.eval('({ fps: HK.stats.fps, ms: HK.stats.ms, worst: HK.stats.worst })');
      check(lv + ' kare hızı', s.fps >= 55 && s.ms < 12, s.fps + ' FPS, kare ' + s.ms.toFixed(2) + ' ms, en kötü ' + s.worst.toFixed(0) + ' ms');
    }
  });

  const errs = c.errors.concat(await c.eval('HK.stats.errors').catch(() => []));
  console.log('');
  check('konsol hatası yok', errs.length === 0, errs.slice(0, 5).join(' || '));
  console.log('\n' + passed + ' geçti, ' + failed + ' kaldı');
  await c.close();
  process.exit(failed ? 1 : 0);
})();
