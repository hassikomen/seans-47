/* Oyunu başsız Chrome'da baştan sona oynar: beş bölüm ve üç son.
   Kullanım: node tests/e2e.js [ekran görüntüsü klasörü] */
'use strict';
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp');

const ROOT = path.resolve(__dirname, '..');
const BOT = fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8');

(async () => {
  const c = await launch();
  let failed = 0;
  const check = (name, ok, extra = '') => { if (!ok) failed++; console.log((ok ? '  GEÇTİ  ' : '  KALDI  ') + name + (extra ? '  — ' + extra : '')); };
  try {
    await c.goto(path.join(ROOT, 'index.html'));
    await sleep(600);
    await c.eval('localStorage.clear()');
    await c.eval(BOT);
    for (const kind of ['hatira', 'dongu', 'hickimse']) {
      console.log('\n--- Baştan sona oynanış: ' + kind + ' ---');
      await c.eval('HK.UI.clear(); HK.newGame(); BOT.log.length = 0; BOT.clear(); BOT.godmode();');
      for (const level of ['l1', 'l2', 'l3', 'l4', 'l5']) {
        const before = await c.eval('BOT.frames');
        try {
          const at = await c.eval('HK.G.levelId');
          if (at !== level) throw new Error('beklenen bölüm ' + level + ', bulunan ' + at);
          await c.eval(`BOT.godmode(); BOT.chapters.${level}()`);
          const secs = Math.round(((await c.eval('BOT.frames')) - before) / 60);
          check(level + ' tamamlandı', true, 'bot süresi ' + secs + ' sn');
          if (kind === 'hatira' && level === 'l5') {
            const miss = await c.eval('BOT.unreachable()');
            check('l5 tüm nesneler erişilebilir', miss.length === 0, miss.join(', '));
          }
        } catch (e) {
          check(level + ' tamamlandı', false, String(e.message).split('\n')[0]);
          if (process.argv[2]) { await c.eval('HK.render(1/60)'); await c.shot(path.join(process.argv[2], 'fail_' + level + '.png')); }
          throw e;
        }
      }
      const info = await c.eval('({ docs: HK.G.docs.filter((d) => HK.DOCS[d].key).length, kills: HK.G.kills, tapes: HK.G.tapes.length })');
      const res = await c.eval(`BOT.ending('${kind}')`);
      check('son "' + kind + '" izlendi ve menüye dönüldü', !!res.meta && res.meta.endings[kind] === true,
        'sayfa ' + res.pages + ', gerçek parçası ' + info.docs + '/7, kaset ' + info.tapes + '/5, silinen yankı ' + info.kills);
      if (kind === 'dongu') check('döngü sayacı arttı', res.meta.loops === 1);
      const saved = await c.eval('!!HK.Save.latest()');
      check('son sonrası kayıt temizlendi', !saved);
    }

    console.log('\n--- Kilitli son koşulları ---');
    const locks = await c.eval(`(() => {
      const open = () => { HK.G.finalChoice(); const o = HK.UI.top().options.find((x) => x.id === 'hatira'); HK.UI.clear(); return o.locked || null; };
      HK.newGame(); BOT.clear(); HK.UI.clear();
      const few = open();
      HK.G.docs.push('d_news', 'd_file', 'd_court', 'd_log', 'd_report');
      const enough = open();
      HK.G.kills = HK.KILL_LIMIT + 1;
      const violent = open();
      HK.toMenu();
      return { few, enough, violent };
    })()`);
    check('eksik belgeyle HATIRLA kilitli', !!locks.few, locks.few || '');
    check('yeterli belgeyle açık', locks.enough === null);
    check('çok fazla öldürmede kilitli', !!locks.violent);
  } catch (e) {
    console.log('  DURDU  ' + String(e.message).split('\n').slice(0, 3).join(' | '));
    failed++;
  }
  const errs = c.errors.concat(await c.eval('HK.stats.errors').catch(() => []));
  check('konsol hatası yok', errs.length === 0, errs.slice(0, 5).join(' || '));
  console.log('\n' + (failed ? failed + ' denetim KALDI' : 'Tüm denetimler geçti'));
  await c.close();
  process.exit(failed ? 1 : 0);
})();
