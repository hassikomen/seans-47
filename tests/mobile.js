/* Telefon boyutunda, yalnızca gerçek dokunma olaylarıyla oynar.
   Kullanım: node tests/mobile.js [ekran görüntüsü klasörü] */
'use strict';
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2];
const PHONES = [
  { name: 'android', w: 412, h: 915, dpr: 2.6, ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' },
  { name: 'iphone', w: 390, h: 844, dpr: 3, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' },
];

(async () => {
  let failed = 0;
  const check = (name, ok, extra = '') => { if (!ok) failed++; console.log((ok ? '  GEÇTİ  ' : '  KALDI  ') + name + (extra !== '' ? '  — ' + extra : '')); };

  for (const ph of PHONES) {
    console.log('\n--- ' + ph.name + ' boyutu ' + ph.w + '×' + ph.h + ' ---');
    const c = await launch({ width: ph.w, height: ph.h });
    const size = async (w, h) => c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: ph.dpr, mobile: true, screenOrientation: { type: w > h ? 'landscapePrimary' : 'portraitPrimary', angle: w > h ? 90 : 0 } });
    await size(ph.w, ph.h);
    await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await c.send('Emulation.setUserAgentOverride', { userAgent: ph.ua });
    const shot = async (n) => { if (OUT) await c.shot(path.join(OUT, ph.name + '_' + n + '.png')); };

    const pts = new Map();
    const touch = async (type) => c.send('Input.dispatchTouchEvent', { type, touchPoints: [...pts].map(([id, p]) => ({ id, x: p[0], y: p[1] })) });
    const down = async (id, x, y) => { pts.set(id, [x, y]); await touch('touchStart'); };
    const move = async (id, x, y) => { pts.set(id, [x, y]); await touch('touchMove'); };
    const up = async (id) => { pts.delete(id); await touch(pts.size ? 'touchMove' : 'touchEnd'); };
    const tapAt = async (x, y, hold = 90) => { await down(9, x, y); await sleep(hold); await up(9); await sleep(120); };
    const rect = (sel) => c.eval(`(() => { const e = document.querySelector('${sel}'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.x, t: r.y, w: r.width, h: r.height, vis: getComputedStyle(e).display !== 'none' && r.width > 0 }; })()`);
    const tapBtn = async (id, hold) => { const r = await rect('#t-' + id); if (!r.vis) throw new Error('düğme görünmüyor: ' + id); await tapAt(r.x, r.y, hold); };
    const tapGame = async (gx, gy) => { const r = await rect('#screen'); const d = await c.eval('({ w: HK.W, h: HK.H, oy: HK.UI.top() && !HK.UI.top().full ? HK.oy : 0 })'); await tapAt(r.l + (gx / d.w) * r.w, r.t + ((gy + d.oy) / d.h) * r.h); };
    const menuTap = async (label) => {
      const p = await c.eval(`(() => { const m = HK.UI.top().menu; const i = m.items.findIndex((x) => x.label === ${JSON.stringify(label)}); const r = m.rect(i); return [r[0] + r[2] / 2, r[1] + r[3] / 2]; })()`);
      await tapGame(p[0], p[1]); await sleep(300);
    };
    const skip = async () => { for (let i = 0; i < 25 && (await c.eval('HK.Dialogue.busy')); i++) { await tapAt(ph.w / 2, ph.h * 0.6); await sleep(200); } };
    const top = () => c.eval('HK.UI.top() ? HK.UI.top().name : ""');

    try {
      await c.goto(path.join(ROOT, 'index.html'));
      await c.eval('localStorage.clear()');
      await c.goto(path.join(ROOT, 'index.html'));
      await sleep(900);
      check('dokunmatik kip kendiliğinden açılıyor', await c.eval('HK.Touch.on && !!document.querySelector("#touch")'));
      check('ses dokunmadan başlamıyor', await c.eval('HK.Audio.state !== "running"'));
      await shot('01_acilis');
      await tapAt(ph.w / 2, ph.h / 2); await sleep(900);
      if ((await top()) === 'boot') { await tapAt(ph.w / 2, ph.h / 2); await sleep(900); } // yavaş açılışta ilk dokunuş erken kalabilir
      check('dokununca menü açılıyor', (await top()) === 'menu', await top());
      check('dokunuşla ses başlıyor', await c.eval('HK.Audio.state === "running"'), await c.eval('String(HK.Audio.state)'));
      await shot('02_menu');
      await menuTap('YENİ OYUN'); await sleep(1500);
      check('YENİ OYUN dokunuşla başlıyor', await c.eval('HK.G.playing && HK.G.levelId === "l1"'));
      await shot('03_konusma');
      await skip();
      check('konuşma dokunuşla ilerliyor', !(await c.eval('HK.Dialogue.busy')));

      // sanal kolla kasete kadar yürü
      await c.eval(fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8') + '; HK.manual = false;');
      const way = await c.eval('(() => { const e = BOT.ent("t1"); return BOT.path((x, y) => Math.hypot(x - e.x, y - e.y) < 17); })()');
      const jx = 110, jy = ph.h - 100;
      await down(1, jx, jy);
      let shotWalk = false;
      for (let n = 1; n < way.length; n++) {
        const [tx, ty] = way[n];
        for (let i = 0; i < 40; i++) {
          const s = await c.eval('({ x: HK.G.player.x, y: HK.G.player.y, door: !!(HK.G.target && HK.G.target.tiles && !HK.G.target.open) })');
          if (Math.hypot(tx - s.x, ty - s.y) < 6) break;
          if (s.door) await tapBtn('use');
          const a = Math.atan2(ty - s.y, tx - s.x);
          await move(1, jx + Math.cos(a) * 40, jy + Math.sin(a) * 40);
          await sleep(25);
        }
        if (!shotWalk && n > way.length / 2) { shotWalk = true; await shot('04_yurume'); }
      }
      await up(1); await sleep(300);
      check('sanal kolla yürüyüp kapıdan geçiliyor', await c.eval('HK.G.target && HK.G.target.id === "t1"'), await c.eval('HK.G.target ? HK.G.target.id : "hedef yok"'));
      await tapBtn('use'); await sleep(900);
      check('E düğmesiyle kaset alınıyor', (await top()) === 'tape', await top());
      await shot('05_kaset');
      for (let i = 0; i < 30 && (await top()) === 'tape'; i++) { await tapAt(ph.w / 2, ph.h * 0.55); await sleep(350); }
      check('kaset dokunuşla bitiyor', (await top()) === '');
      await skip();

      // savaş: boru ve tabanca, otomatik nişan
      await c.eval('{ HK.G.enemies.length = 0; const p = HK.G.player; HK.G.give("pipe", 1, true); p.equip("pipe"); p.invuln = 0; window.E = HK.G.spawn({ id: "m1", kind: "shadow", x: p.x - 22, y: p.y }); E.cd = 99; p.angle = 0; }');
      await sleep(250);
      await tapBtn('attack', 1700);
      check('SALDIR basılı tutulunca en yakın yankıya vuruyor', await c.eval('E.dead'));
      await c.eval('{ const p = HK.G.player; HK.G.give("pistol", 1, true); HK.G.give("ammo_p", 16, true); p.mags.pistol = 8; window.E = HK.G.spawn({ id: "m2", kind: "shadow", x: p.x + 60, y: p.y }); E.cd = 99; }');
      await tapBtn('weapon'); await sleep(350);
      check('SİLAH düğmesi silah değiştiriyor', await c.eval('HK.G.player.weapon === "pistol"'), await c.eval('HK.G.player.weapon'));
      await shot('06_savas');
      for (let i = 0; i < 6 && !(await c.eval('E.dead')); i++) { await tapBtn('attack'); await sleep(300); }
      check('tabanca otomatik nişanla vuruyor', await c.eval('E.dead'), await c.eval('"can " + E.hp + ", mermi " + HK.G.player.mags.pistol'));
      await tapBtn('reload'); await sleep(1600);
      check('ŞARJÖR düğmesi dolduruyor', await c.eval('HK.G.player.mags.pistol === 8'));

      // yürürken aynı anda fener: iki parmak
      await skip();
      const x0 = await c.eval('HK.G.player.x');
      await down(1, jx, jy); await move(1, jx - 40, jy);
      const lamp = await rect('#t-lamp');
      await down(2, lamp.x, lamp.y); await move(2, lamp.x, lamp.y - 40); await sleep(500);
      const two = await c.eval('({ f: HK.G.player.focus, a: HK.G.player.angle, x: HK.G.player.x })');
      await shot('07_fener');
      await up(2); await up(1); await sleep(200);
      check('iki parmak: yürürken fener odaklanıp yukarı çevriliyor', two.f && Math.abs(two.a + Math.PI / 2) < 0.3 && two.x < x0 - 5, 'açı ' + two.a.toFixed(2));
      check('parmak kalkınca duruyor', await c.eval('!HK.Input.keys.KeyA && !HK.Input.keys.KeyF'));
      await c.eval('HK.G.player.hp = 40; HK.G.give("medkit", 1, true)');
      await tapBtn('heal'); await sleep(300);
      check('SARGI düğmesi iyileştiriyor', await c.eval('HK.G.player.hp === 85'));

      await tapBtn('bag'); await sleep(300);
      check('ÇANTA envanteri açıyor', (await top()) === 'inventory');
      await shot('08_envanter');
      await tapBtn('back'); await sleep(300);
      check('GERİ envanteri kapatıyor', (await top()) === '');
      await tapBtn('pause'); await sleep(300);
      check('duraklat düğmesi çalışıyor', (await top()) === 'pause');
      await shot('09_duraklat');
      await menuTap('AYARLAR');
      check('ayarlar dokunuşla açılıyor', (await top()) === 'settings');
      await shot('10_ayarlar');
      await tapBtn('back'); await sleep(250);
      await menuTap('OYUNU KAYDET');
      check('dokunuşla kayıt', await c.eval('!!HK.Save.read("manual")'));
      await menuTap('DEVAM ET');
      check('oyuna dönülüyor', (await top()) === '');

      await c.eval('HK.Puzzles.keypad("GÜN · AY", "1711", () => { window.SOLVED = true; })'); await sleep(300);
      for (const d of [1, 7, 1, 1]) { const i = d - 1; await tapGame((await c.eval('HK.W')) / 2 - 58 + (i % 3) * 40 + 18, 92 + Math.floor(i / 3) * 30 + 13); }
      await sleep(1200);
      check('tuş takımı dokunuşla çözülüyor', await c.eval('window.SOLVED === true'));

      // dikey düzen: oyun tüm ekranı kaplar
      const fit = await rect('#screen'), dim = await c.eval('({ w: HK.W, h: HK.H, pad: HK.pad })');
      check('dikeyde görüntü ekranı dolduruyor', dim.w === 270 && fit.w >= ph.w - 2 && fit.h >= ph.h - 4 && fit.h <= ph.h + 1, dim.w + '×' + dim.h + ' → ' + Math.round(fit.w) + '×' + Math.round(fit.h));
      const atk = await rect('#t-attack'), heal = await rect('#t-heal'), limit = ((dim.h - dim.pad) / dim.h) * fit.h;
      check('düğmeler gösterge alanının altında', atk.t > limit && heal.t > limit, Math.round(limit) + ' < ' + Math.round(heal.t));
      const seen = await c.eval('(HK.G.player.y - HK.Cam.y)');
      check('oyuncu düğmelerin üstünde kalıyor', seen > 40 && seen < dim.h - dim.pad - 20, Math.round(seen) + ' / ' + (dim.h - dim.pad));

      // diğer ekranların görüntüsü
      await c.eval("HK.Dialogue.readDoc(Object.keys(HK.DOCS)[0])"); await sleep(400); await shot('11_belge');
      await tapAt(ph.w / 2, ph.h / 2); await sleep(300); await tapAt(ph.w / 2, ph.h / 2); await sleep(300);
      check('belge dokunuşla kapanıyor', (await top()) === '', await top());
      await c.eval("HK.Puzzles.choice('Ne yapacaksın? Bu seçim her şeyi değiştirecek.', [{ label: 'HATIRLA', desc: 'Gerçeği kabul et ve onunla yaşa', run: () => {} }, { label: 'UNUT', desc: 'Kaseti başa sar, her şeye yeniden başla', run: () => {} }, { label: 'SİL', desc: 'Kendini kayıtlardan tamamen çıkar', locked: 'Henüz hazır değilsin.', run: () => {} }])"); await sleep(400); await shot('12_secim');
      await c.eval('HK.UI.pop()');
      await skip(); await sleep(600); if (!(await rect('#t-pause')).vis) console.log('    durum', await c.eval('JSON.stringify([HK.UI.top() && HK.UI.top().name, HK.Dialogue.busy, HK.G.player.dead, !!HK.G.transition, HK.G.playing])')); await tapBtn('pause'); await sleep(300); await menuTap('ANA MENÜ'); await sleep(600);
      check('ana menüye dönülüyor', (await top()) === 'menu', await top());
      await menuTap('JENERİK'); await sleep(1500); await shot('13_jenerik'); await tapBtn('back'); await sleep(400);
      check('jenerikten geri dönülüyor', (await top()) === 'menu', await top());
      await menuTap('DEVAM ET'); await sleep(1500); await skip();
      check('DEVAM ET kaydı açıyor', await c.eval('HK.G.playing'));

      // yatay ve tekrar dikey
      await size(ph.h, ph.w); await sleep(600);
      check('yataya çevirince geniş düzen', await c.eval('HK.W === 480 && HK.H === 270 && HK.pad === 0'));
      await shot('14_yatay');
      await size(ph.w, ph.h); await sleep(600);
      check('dikeye dönünce yine dikey düzen', await c.eval('HK.W === 270 && HK.pad > 0'));

      // yavaş işlemci benzetimiyle kare hızı
      await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      for (const lv of ['l2', 'l4']) {
        await c.eval(`HK.G.load('${lv}'); HK.Dialogue.clear(); HK.G.player.invuln = 1e9;`);
        await down(1, jx, jy); await move(1, jx + 40, jy); await sleep(2600); await up(1);
        const s = await c.eval('({ fps: HK.stats.fps, ms: HK.stats.ms })');
        check(lv + ' kare hızı (işlemci 4 kat yavaşlatılmış)', s.fps >= 30, s.fps + ' FPS, kare ' + s.ms.toFixed(1) + ' ms');
      }
      await c.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await c.eval("HK.UI.clear(); HK.Ending.play('hatira')"); await sleep(2500); await shot('15_son');
    } catch (e) {
      check('akış tamamlandı', false, String(e.message).split('\n')[0]);
      await shot('hata');
    }
    const errs = c.errors.concat(await c.eval('HK.stats.errors').catch(() => []));
    check('konsol hatası yok', errs.length === 0, errs.slice(0, 4).join(' || '));
    await c.close();
  }
  console.log('\n' + (failed ? failed + ' denetim KALDI' : 'Tüm denetimler geçti'));
  process.exit(failed ? 1 : 0);
})();
