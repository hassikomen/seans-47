'use strict';
/* ==========================================================================
   SEANS 47 — endings.js
   Üç son: SON HATIRA, DÖNGÜ, HİÇ KİMSE.
   ========================================================================== */
(function (HK) {
  const W = 480, H = 270; // sahneler bu boyuta göre çizilir
  let stage = null;
  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const sprite = (g, img, x, y, s = 3) => g.drawImage(img, Math.round(x - (img.width * s) / 2), Math.round(y - img.height * s), img.width * s, img.height * s);
  const rain = (g, t, n, a) => {
    g.globalAlpha = a; g.fillStyle = '#8496a8';
    for (let i = 0; i < n; i++) {
      const x = (HK.hash(i, 3) * (W + 60) - t * 40) % (W + 60), y = (HK.hash(i, 7) * H + t * (260 + HK.hash(i, 9) * 120)) % H;
      g.fillRect(Math.round(x < 0 ? x + W + 60 : x), Math.round(y), 1, 5);
    }
    g.globalAlpha = 1;
  };

  /* ---- Sahneler --------------------------------------------------------- */
  const SCENES = {
    black(g) { R(g, '#020203', 0, 0, W, H); },
    night(g, t) {
      R(g, '#05070b', 0, 0, W, H);
      R(g, '#0c0e12', 0, 150, W, 60);
      for (let i = 0; i < 6; i++) R(g, '#77756c', 196, 154 + i * 9, 88, 4);
      const k = Math.min(1, t / 9), s = 1 + k * 1.6;
      g.globalAlpha = 0.1;
      g.fillStyle = '#e8e3d4';
      for (const hx of [70 + k * 40, 130 + k * 60]) for (let i = 0; i < 90; i++) g.fillRect(Math.round(hx + i * 3), Math.round(172 - i * 0.55 - 2), 3, Math.round(4 + i * 1.1));
      g.globalAlpha = 1;
      for (const hx of [70 + k * 40, 130 + k * 60]) { R(g, '#fff', hx - 4 * s, 170 - 3 * s, 8 * s, 6 * s); R(g, '#d8d2b0', hx - 6 * s, 170 - s, 12 * s, 2 * s); }
      sprite(g, HK.Sprites.ela.right[(t * 2 | 0) % 2], 300 - k * 30, 190, 3);
      rain(g, t, 220, 0.4);
    },
    stay(g, t) {
      R(g, '#05070b', 0, 0, W, H);
      R(g, '#0c0e12', 0, 150, W, 60);
      g.globalAlpha = 0.09; g.fillStyle = '#d4ac3a';
      for (let i = 0; i < 130; i++) g.fillRect(Math.round(W / 2 - i), 40 + i, i * 2, 1);
      g.globalAlpha = 1;
      sprite(g, HK.Sprites.ela.right[0], 228, 190, 3);
      const man = HK.Sprites.player.W[0];
      g.drawImage(man, 0, 0, man.width, 17, 250, 142, man.width * 3, 17 * 3);
      rain(g, t, 160, 0.28);
    },
    room(g, t) {
      R(g, '#8d968f', 0, 0, W, 170); R(g, '#565f59', 0, 170, W, 100);
      for (let x = 0; x < W; x += 24) R(g, '#7b847d', x, 100, 1, 70);
      R(g, '#77808a', 130, 170, 170, 16); R(g, '#444c55', 140, 186, 8, 30); R(g, '#444c55', 282, 186, 8, 30);
      R(g, '#c9c6b8', 140, 158, 150, 14);
      R(g, '#b39884', 146, 146, 20, 16); R(g, '#221a17', 142, 142, 14, 12); R(g, '#8fa097', 168, 154, 116, 12);
      R(g, '#07070a', 156, 151, 3, 2);
      sprite(g, HK.Sprites.doctor.right[0], 350, 218, 4);
      R(g, '#24282c', 60, 90, 54, 40); R(g, '#06140c', 64, 94, 46, 28);
      g.fillStyle = '#5fb474';
      for (let x = 0; x < 44; x++) g.fillRect(65 + x, Math.round(108 - Math.max(0, Math.sin((x + t * 24) * 0.28) - 0.82) * 55), 1, 2);
    },
    city(g, t) {
      const k = Math.min(1, t / 10);
      R(g, '#1b2230', 0, 0, W, H); R(g, '#3a3a48', 0, 90, W, 40); R(g, '#6a5448', 0, 130, W, 40);
      let n = 0;
      for (let x = 0; x < W; x += 54) {
        const h = 70 + HK.hash(x, 1) * 90;
        R(g, '#0b0c10', x, 210 - h, 50, h);
        for (let wy = 216 - h; wy < 198; wy += 12) for (let wx = x + 5; wx < x + 44; wx += 10) {
          n++;
          if (HK.hash(n, 4) < k * 0.6) R(g, '#d4ac3a', wx, wy, 4, 6); else R(g, '#171a22', wx, wy, 4, 6);
        }
      }
      R(g, '#15161a', 0, 210, W, 60);
      for (let i = 0; i < 26 * k; i++) {
        const dir = i % 2 ? 1 : -1, x = ((HK.hash(i, 8) * W + t * dir * (8 + HK.hash(i, 9) * 14)) % W + W) % W;
        const sheet = [HK.Sprites.known, HK.Sprites.shadow, HK.Sprites.player.E][i % 3];
        const img = sheet === HK.Sprites.player.E ? sheet[1 + ((t * 6 + i | 0) % 4)] : (dir > 0 ? sheet.right : sheet.left)[(t * 5 + i | 0) % 4];
        sprite(g, img, x, 232 + HK.hash(i, 10) * 34, 1);
      }
    },
    loop(g, t) {
      R(g, '#0a0807', 0, 0, W, H); R(g, '#1d1612', 0, 190, W, 80);
      R(g, '#3a3430', 60, 150, 150, 46); R(g, '#8d877a', 66, 146, 138, 20); R(g, '#b9b4a6', 72, 138, 40, 14);
      const up = Math.min(1, Math.max(0, (t - 2) / 3));
      const img = up > 0.5 ? HK.Sprites.player.S[0] : HK.Sprites.player.W[0];
      sprite(g, img, 140, 162 + up * 40, 3);
      R(g, '#4a382a', 300, 176, 90, 8); R(g, '#2a1f18', 308, 184, 6, 26); R(g, '#2a1f18', 376, 184, 6, 26);
      g.drawImage(HK.propImage('cassette'), 326, 158, 42, 27);
      g.fillStyle = '#8a867a';
      const marks = 46 + (t > 4 ? 1 : 0) + (HK.Meta.data.loops > 1 ? HK.Meta.data.loops - 1 : 0);
      for (let i = 0; i < Math.min(marks, 70); i++) {
        const col = i % 5, grp = Math.floor(i / 5);
        const x = 80 + (grp % 10) * 34, y = 30 + Math.floor(grp / 10) * 24;
        if (col < 4) g.fillRect(x + col * 5, y, 2, 16); else for (let k = 0; k < 22; k++) g.fillRect(x - 3 + k, y + 13 - Math.round(k * 0.5), 2, 2);
      }
    },
    empty(g, t) {
      SCENES.room(g, 0);
      R(g, '#8d968f', 322, 100, 70, 70); R(g, '#565f59', 322, 170, 70, 52);
      g.globalAlpha = Math.min(0.75, t / 8); R(g, '#6a6c70', 0, 0, W, H); g.globalAlpha = 1;
      R(g, '#07070a', 155, 150, 4, 3); R(g, '#e8e3d4', 156, 150, 1, 1);
    },
  };

  const ENDINGS = {
    hatira: {
      title: 'SON HATIRA', num: 1, color: '#d4ac3a',
      pages: [
        ['black', 'Konsoldaki düğmeye basıyorsun. "HATIRLA."'],
        ['night', '17 Kasım. 23.40. Yağmur. Telefonun ışıyor. Bu kez gözlerini kaçırmıyorsun; baktığını, görmediğini, hepsini hatırlıyorsun.'],
        ['night', 'Değiştiremezsin. Fren her seferinde aynı yerde tutmuyor.'],
        ['stay', 'Ama bu kez gaza basmıyorsun. Hatırada bile olsa inip yanına diz çöküyorsun. On bir dakika boyunca elini tutuyorsun.'],
        ['room', '"Adın ne?" diye soruyor Dr. Aras.\n"Kerem Soylu," diyorsun. "Kızınızın adı Ela\'ydı. Onu ben öldürdüm."'],
        ['room', 'Uzun süre kimse konuşmuyor. Sonra kadın elini makineden çekiyor. Affetmiyor. Yalnızca... duruyor.'],
        ['city', 'Dışarıda yağmur dinmiş. Kaldırımlar dolu. Hiç gitmemişlerdi. Yalnızca göremiyordun.'],
        ['city', 'Herkes buradaydı.'],
      ],
    },
    dongu: {
      title: 'DÖNGÜ', num: 2, color: '#c4545c',
      pages: [
        ['black', '"TEKRARLA." Parmağın düğmede uzun süre kalıyor. Bir çocuğu aramayı bırakmak, onu ikinci kez kaybetmek gibi geliyor.'],
        ['room', '"Teşekkür ederim," diye fısıldıyor bir kadın. Ağlıyor. "Yalnız aramak çok zordu."'],
        ['loop', 'Uyanıyorsun. Terk edilmiş bir daire. Başının içi uğulduyor.'],
        ['loop', 'Yanında eski bir kasetçalar. Duvarda bir çizik fazla.'],
        ['loop', '"Eğer bunu dinliyorsan..." Kaset bir an takılıyor. "...yine mi?"'],
      ],
    },
    hickimse: {
      title: 'HİÇ KİMSE', num: 3, color: '#c9c4b4',
      pages: [
        ['black', '"SUS." Verici inliyor, sonra bütün frekanslar aynı anda kesiliyor.'],
        ['black', 'Önce annenin yüzü gidiyor. Sonra kızınki. Sonra balkondaki çay, ilk maaş, adın.'],
        ['empty', 'Adam gözlerini açıyor. Nabzı normal. Refleksleri yerinde.'],
        ['empty', '"Adın ne?"\nAdam soruyu anlıyor. Cevabı arayacağı bir yer bulamıyor.'],
        ['city', 'Dışarıda binlerce insan var. Hiçbiri onu tanımıyor. O da hiçbirini.'],
        ['black', 'Kaset hâlâ dönüyor. Üstünde hiçbir ses yok.'],
        ['black', 'Sen de gidebilirsin artık.'],
      ],
    },
  };

  HK.Ending = {
    ENDINGS,
    play(kind) {
      const E = ENDINGS[kind], G = HK.G;
      const stats = {
        time: G.playTime, kills: G.kills,
        truth: G.docs.filter((d) => HK.DOCS[d].key).length,
        docs: G.docs.length, deaths: G.deaths,
      };
      HK.Meta.data.endings[kind] = true;
      if (kind === 'dongu') HK.Meta.data.loops++;
      HK.Meta.save();
      HK.Save.clear();
      const ribbons = HK.LEVEL_ORDER.filter((l) => G.flags['ribbon_' + l]).length;
      // beş kurdeleyi de bulan, sonun ardından küçük bir sayfa daha görür
      const pages = ribbons === 5
        ? E.pages.concat([['black', 'Cebinde beş sarı kurdele. Her birinde aynı küçük el yazısı: "Ela. Yedi yaşında. Salıncağı, sütü ve annesini severdi."\nBir kayıt, bir insanı tek bir geceden ibaret bırakmasın diye.']])
        : E.pages;
      G.playing = false;
      G.ending = kind;
      HK.UI.clear(); HK.Dialogue.clear(); HK.Audio.stopPhone(); HK.FX.clear();
      HK.Audio.tension = 0;
      HK.Audio.ambience(kind === 'hickimse' ? 'silence' : 'ending');
      if (kind === 'hatira') HK.Audio.lullaby(0.16, 0.42);
      let i = 0, t = 0, st = 0, shown = 0, card = false, scene = E.pages[0][0];
      const extra = [kind];
      if (!stats.kills) extra.push('merhamet');
      if (HK.Settings.data.diff === 2) extra.push('kabus');
      HK.UI.push({
        name: 'ending', pausesGame: true, opaque: true, kind,
        get page() { return i; },
        get card() { return card; },
        update(dt) {
          const I = HK.Input;
          t += dt; st += dt;
          if (card) {
            if (t > 1.2 && (I.pressed('KeyE', 'Enter', 'Space', 'Escape') || I.mouse.hit)) { HK.UI.pop(); HK.UI.credits(() => HK.toMenu()); }
            return;
          }
          const text = pages[i][1];
          const before = shown | 0;
          shown = Math.min(text.length, shown + dt * 36);
          if ((shown | 0) > before && (shown | 0) % 4 === 0) HK.Audio.voice(text[before] === '"' ? 'deniz' : 'radio');
          if ((I.pressed('KeyE', 'Enter', 'Space') || I.mouse.hit) && t > 0.3) {
            if (shown < text.length) shown = text.length;
            else if (++i >= pages.length) { card = true; t = 0; HK.Audio.play('sting'); if (kind !== 'hickimse') HK.Audio.lullaby(0.14); extra.forEach(HK.unlock); }
            else {
              t = 0; shown = 0;
              if (pages[i][0] !== scene) { scene = pages[i][0]; st = 0; HK.FX.staticAmt = 0.7; HK.Audio.play('static', 0.6); if (scene === 'stay') HK.Audio.lullaby(0.15, 0.4); if (kind === 'hatira' && i === 2) HK.Audio.play('brake'); }
              else if (kind === 'hatira' && i === 2) HK.Audio.play('brake');
            }
          }
        },
        draw(g) {
          if (card) {
            const W = HK.W, narrow = W < 400;
            R(g, '#020203', 0, -HK.oy, W, HK.H);
            const F = HK.Font;
            F.draw(g, 'SON ' + E.num + ' / 3', W / 2, 40, { align: 'center', color: '#77737a' });
            F.draw(g, E.title, W / 2, 62, { scale: 4, align: 'center', color: E.color });
            const m = Math.floor(stats.time / 60), s = String(Math.floor(stats.time % 60)).padStart(2, '0');
            [['Süre', m + ':' + s], ['Silinen yankı', String(stats.kills)], ['Gerçeğin parçaları', stats.truth + ' / ' + HK.KEY_DOCS.length],
              ['Okunan belge', stats.docs + ' / ' + Object.keys(HK.DOCS).length], ['Kesilen seans', String(stats.deaths)],
              ['Görülen sonlar', Object.keys(HK.Meta.data.endings).length + ' / 3'], ['Sarı kurdele', ribbons + ' / 5']].forEach(([k, v], j) => {
              F.draw(g, k, narrow ? 40 : 150, 118 + j * 15, { color: '#8a867a' });
              F.draw(g, v, narrow ? 230 : 330, 118 + j * 15, { align: 'right', color: '#e8e3d4' });
            });
            if (t > 1.2) F.draw(g, '[E] jenerik', W / 2, 244, { align: 'center', color: '#77737a' });
            HK.UI.drawToast(g);
            return;
          }
          const W = HK.W, narrow = W < 400;
          if (narrow) {
            // dikeyde sahne küçültülür, yazı altına gelir
            if (!stage) stage = HK.canvas(480, 270);
            SCENES[scene](stage.g, st);
            R(g, '#020203', 0, -HK.oy, W, HK.H);
            g.drawImage(stage, 0, 0, W, 152);
          } else SCENES[scene](g, st);
          const rows = HK.Font.wrap(pages[i][1], narrow ? W - 20 : 420);
          const h = rows.length * 13 + 14;
          const H = narrow ? 164 + h + 8 : 270;
          if (!narrow) R(g, 'rgba(2,2,3,0.86)', 0, H - h - 8, W, h + 8);
          let left = shown | 0;
          rows.forEach((r, j) => {
            HK.Font.draw(g, r.slice(0, Math.max(0, left)), W / 2 - HK.Font.width(r) / 2, H - h + j * 13, { color: '#e8e3d4' });
            left -= r.length + 1;
          });
          if (shown >= pages[i][1].length && (performance.now() / 450 | 0) % 2) HK.Font.draw(g, '▶', W - 18, H - 16, { color: '#86222a' });
        },
      });
    },
  };
})(window.HK);
