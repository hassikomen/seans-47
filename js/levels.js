'use strict';
/* ==========================================================================
   SEANS 47 — levels.js
   Beş bölümün yerleşimi, etkileşimleri ve olayları.
   Koordinatlar karo cinsindendir (1 karo = 16 piksel).

   Her kilit ve etkileşim, ihtiyacını (need) ve verdiğini (gives) veri olarak
   bildirir; tests/ klasöründeki doğrulayıcı bölümlerin bitirilebilir
   olduğunu bu bilgiden denetler.
   ========================================================================== */
(function (HK) {
  const T = HK.T;

  class Builder {
    constructor(w, h, fill = ' ') {
      this.w = w; this.h = h;
      this.grid = new Array(w * h).fill(fill);
      this.props = []; this.doors = []; this.ents = []; this.enemies = [];
      this.lights = []; this.triggers = []; this.writings = []; this.exits = []; this.emitters = [];
      this.spawnAt = [2 * T, 2 * T];
    }
    set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.grid[y * this.w + x] = c; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
    room(x, y, w, h, floor, wall = '#') { this.rect(x, y, w, h, wall); this.rect(x + 1, y + 1, w - 2, h - 2, floor); }
    spawn(x, y) { this.spawnAt = [x * T + 8, y * T + 8]; }
    prop(name, x, y, o = {}) {
      const def = HK.Props[name];
      const p = Object.assign({ name, x: Math.round(x * T), y: Math.round(y * T), solid: def.solid, flat: def.flat }, o);
      this.props.push(p);
      return p;
    }
    door(id, x, y, o = {}) {
      const n = o.size || 1, tiles = [];
      for (let i = 0; i < n; i++) tiles.push(o.v ? [x, y + i] : [x + i, y]);
      const under = o.floor || '.';
      for (const [tx, ty] of tiles) this.set(tx, ty, under);
      this.doors.push(Object.assign({ id, x, y, tiles, v: !!o.v }, o));
    }
    ent(kind, id, x, y, o) {
      const e = Object.assign({ kind, id, x: x * T + 8, y: y * T + 8 }, o);
      this.ents.push(e);
      return e;
    }
    use(id, x, y, o) { return this.ent('use', id, x, y, o); }
    item(id, x, y, item, n = 1, o = {}) { return this.ent('item', id, x, y, Object.assign({ item, n, gives: { items: [item] } }, o)); }
    doc(docId, x, y, o = {}) { return this.ent('doc', docId, x, y, Object.assign({ doc: docId, prop: 'paper' }, o)); }
    tape(tapeId, x, y, o = {}) { return this.ent('tape', tapeId, x, y, Object.assign({ tape: tapeId, prop: 'cassette' }, o)); }
    enemy(id, kind, x, y, o = {}) { this.enemies.push(Object.assign({ id, kind, x: x * T + 8, y: y * T + 8 }, o)); }
    light(x, y, r, o = {}) { const l = Object.assign({ x: x * T + 8, y: y * T + 8, r, intensity: 0.85, shadows: true }, o); this.lights.push(l); return l; }
    trigger(id, x, y, w, h, o) { this.triggers.push(Object.assign({ id, x: x * T, y: y * T, w: w * T, h: h * T, once: true }, o)); }
    checkpoint(id, x, y, w, h) { this.trigger('cp_' + id, x, y, w, h, { run: (G) => G.checkpoint() }); }
    text(x, y, text, color = '#77202a', o = {}) { this.writings.push(Object.assign({ x: x * T + 8, y: y * T + 8, text, color }, o)); }
    exit(x, y, w, h, to) { this.exits.push({ x: x * T, y: y * T, w: w * T, h: h * T, to }); }
    smoke(x, y) { this.emitters.push({ x: x * T + 8, y: y * T + 8, t: 0 }); }
  }
  HK.Builder = Builder;

  /* Sık kullanılan "bak" etkileşimi: kısa bir iç ses. */
  const look = (lines, extra) => (G) => { if (extra) extra(G); G.say(lines); };

  const LV = (HK.LEVELS = {});

  /* Gizli koleksiyon: her bölümde Ela'nın bir kurdelesi. */
  const RIBBONS = {
    l1: ['Annem saçımı bağlarken hep aynı şarkıyı mırıldanırdı.'],
    l2: ['Karşıdan karşıya geçerken önce sola bak, derdi annem. Baktım.'],
    l3: ['Hastanede herkes fısıldıyor. Annem hiç fısıldamaz.'],
    l4: ['Annemin işi insanlara unutturmak. Beni unutturmasın.'],
    l5: ['Seni affetmek zorunda değilim. Ama adımı hatırla.'],
  };
  const ribbon = (B, lv, x, y) => B.use('ribbon_' + lv, x, y, {
    prompt: 'Sarı kurdeleyi al', prop: 'yellowRibbon', reach: 18,
    visible: (G) => !G.flag('ribbon_' + lv),
    run: (G) => {
      G.set('ribbon_' + lv);
      HK.Audio.play('pickup'); HK.Audio.lullaby(0.07, 0.26);
      const n = Object.keys(RIBBONS).filter((k) => G.flag('ribbon_' + k)).length;
      HK.UI.toast('Sarı kurdele: ' + n + ' / 5');
      G.sub('ela', '"' + RIBBONS[lv][0] + '"');
      HK.unlock('ribbon1');
      if (n === 5) HK.unlock('ribbons');
    },
  });

  /* ======================================================================
     BÖLÜM 1 — APARTMAN
     ====================================================================== */
  LV.l1 = {
    id: 'l1', chapter: 'BÖLÜM 1', name: 'APARTMAN', theme: 'apartment', audio: 'apartment',
    ambient: 0.9, rain: 0, fog: 0, next: 'l2',
    objectives: [
      ['Kasetçaları bul ve kaseti dinle.', (G) => G.hasTape('t1'), () => [19.6, 6.4]],
      ['Daireden çıkmanın yolunu bul.', (G) => G.has('homekey'), () => [11.6, 24]],
      ['Dış kapıdan çık, merdivenden aşağı in.', () => false, (G) => (G.player.x < 28 * T ? [28, 8] : G.player.y < 24 * T ? [31, 24] : [41, 26.5])],
    ],
    intro(G) {
      G.say([
        ['you', '...Neredeyim?'],
        ['you', 'Başımın içi uğulduyor. Adım... Adım neydi?'],
        ['none', 'WASD ile yürü. Fare ile bak. Bir şeyi incelemek için yanında E\'ye bas.'],
      ]);
    },
    build(B) {
      B.room(2, 2, 12, 10, '.');    // yatak odası
      B.room(13, 2, 16, 12, '.');   // salon
      B.room(2, 11, 7, 7, ',');     // banyo
      B.room(13, 13, 12, 9, ',');   // mutfak
      B.room(2, 18, 12, 10, ';');   // çocuk odası
      B.room(28, 2, 7, 23, ',');    // koridor
      B.room(34, 3, 10, 9, '.');    // 4D
      B.room(28, 24, 16, 6, ',');   // merdiven
      B.door('l1_bed', 13, 6, { v: true });
      B.door('l1_bath', 5, 11, { floor: ',' });
      B.door('l1_kit', 18, 13, { floor: ',' });
      B.door('l1_ela', 13, 20, { v: true });
      B.door('l1_front', 28, 8, { v: true, lock: { item: 'homekey' }, msg: 'Kilitli. Anahtar deliğinin çevresi tırnak izleriyle dolu.', heavy: true });
      B.door('l1_stair', 31, 24, { floor: ',', heavy: true });
      B.door('l1_4d', 34, 7, { v: true, lock: { flag: 'never' }, msg: 'İçeride biri nefes alıyor. Kapı açılmıyor.' });
      B.spawn(6, 5);

      /* yatak odası */
      B.prop('bed', 3, 3);
      B.prop('desk', 9, 3);
      B.prop('wardrobe', 11, 3);
      B.prop('chair', 9, 5);
      B.prop('rug', 6, 7);
      B.light(5, 3, 72, { color: '#c8893a', flicker: 'soft' });
      B.use('l1_photo', 9.6, 4.2, {
        prompt: 'Fotoğrafa bak', once: true, gives: { items: ['photo'] },
        run: (G) => {
          G.give('photo', 1);
          G.say([
            ['none', 'Salıncakta sarı yağmurluklu bir kız. Arkasında gülen bir kadın.'],
            ['you', 'Bu benim evim. Demek ki... bunlar benim ailem.'],
            ['you', 'Peki ben neden hiçbir fotoğrafta yokum?'],
          ]);
        },
      });
      B.text(6.4, 2.35, '//// //// //// //// //// //// //// //// //// /', '#8a867a', { wall: true });

      /* salon */
      B.prop('rug', 17, 7);
      B.prop('table', 19, 6);
      B.prop('sofa', 15, 10);
      B.prop('tv', 23, 3);
      B.prop('shelf', 25, 3);
      B.prop('plant', 26, 11);
      B.prop('chairFallen', 22, 10);
      B.prop('debris', 16, 4);
      B.prop('table', 14.4, 3);
      B.prop('phone', 15, 3.2, { bias: 20 });
      B.light(23, 4.2, 66, { color: '#6f9ab0', flicker: 'tv' });
      B.tape('t1', 19.6, 6.4, { solidBase: true, bias: 16, prompt: 'Kasetçaları al', onTake: (G) => { G.give('player_tape', 1, true); } });
      B.use('l1_tv', 23.2, 4, {
        prompt: 'Televizyona bak',
        run: (G) => {
          HK.Audio.play('static');
          G.say([['none', 'Karlı ekranda bir siluet: bir sedye, sedyede yatan biri, başında bir kadın. Görüntü kayboluyor.']]);
        },
      });
      B.use('l1_phone', 15.1, 3.6, {
        prompt: (G) => (G.flag('l1_ring') && !G.flag('l1_answered') ? 'Telefonu aç' : 'Telefona bak'),
        run: (G) => {
          if (G.flag('l1_ring') && !G.flag('l1_answered')) {
            G.set('l1_answered'); HK.Audio.stopPhone(); HK.Audio.play('static');
            G.say([
              ['woman', 'Canım... uyandın mı?'],
              ['you', 'Kimsiniz? Herkes nerede?'],
              ['woman', 'Dışarı çıkma. Yağmur yağıyor. Sarı yağmurluğunu giymeden çıkma.'],
              ['you', 'Ben... o benim yağmurluğum değil.'],
              ['woman', '...Henüz değil.'],
            ]);
          } else G.say([['none', 'Ahizede uğultu. Çok uzaktan düzenli bir ses geliyor: bip... bip... bip...']]);
        },
      });

      /* mutfak */
      B.prop('counter', 14, 14);
      B.prop('counter', 16, 14);
      B.prop('fridge', 22, 14);
      B.prop('table', 18, 17);
      B.prop('chair', 17, 17);
      B.prop('chairFallen', 20, 19);
      B.light(19, 16, 92, { color: '#b9b08a', flicker: 'broken' });
      B.doc('d_note', 22, 15.1, { prompt: 'Buzdolabındaki notu oku', bias: 8 });
      B.doc('d_calendar', 20.4, 13.9, { prompt: 'Takvime bak' });

      /* banyo */
      B.prop('bathtub', 3, 12);
      B.prop('sink', 6.5, 12);
      B.prop('mirror', 6.5, 11.2);
      B.light(5, 13, 74, { color: '#7fa0a8', flicker: 'broken' });
      B.item('l1_pipe', 3.2, 15.4, 'pipe', 1, {
        prompt: 'Kopmuş duş borusunu al',
        after: (G) => G.sub('none', 'Demir Boru: SOL TIK ile savur.'),
      });
      B.doc('d_pills', 7, 15, { prompt: 'Reçeteyi oku' });
      B.use('l1_mirror', 6.6, 12.6, {
        prompt: 'Aynaya bak',
        run: (G) => {
          if (!G.flag('mirror')) { G.set('mirror'); HK.Audio.play('sting'); HK.FX.glitch(0.8); HK.Cam.shake(3); }
          G.say([
            ['none', 'Aynadaki adam, sen başını çevirdikten bir an sonra çeviriyor.'],
            ['you', 'Otuzlarında. Tıraşsız. Bu yüzü tanımıyorum.'],
          ]);
        },
      });

      /* çocuk odası */
      B.prop('bed', 3, 19);
      B.prop('shelf', 8, 19);
      B.prop('desk', 10.6, 23.6);
      B.prop('rug', 5, 22);
      B.prop('table', 3, 25);
      B.prop('boxes', 8, 25);
      B.prop('yellowRibbon', 7, 23);
      B.light(4, 25, 70, { color: '#d4ac3a', flicker: 'soft' });
      B.light(11, 24, 40, { color: '#8a94b0' });
      B.item('l1_music', 3.8, 25.4, 'musicbox', 1, {
        prompt: 'Müzik kutusunu al', prop: 'musicbox', bias: 16,
        after: (G) => {
          HK.Audio.lullaby(0.2);
          G.say([['ela', '"...uyu da büyü..."'], ['you', 'Bu ezgiyi biliyorum. Sözlerini bilmiyorum.']]);
        },
      });
      B.use('l1_drawing', 6, 19, {
        prompt: 'Resme bak', prop: 'drawing', drawY: -10,
        run: look([['none', 'Pastel boyayla bir salıncak, bir kadın, bir kız. Altında: "BEN VE ANNEM".'], ['none', 'Resimde başka kimse yok.']]),
      });
      B.use('l1_box', 11.6, 24, {
        prompt: (G) => (G.has('homekey') || G.flag('boxopen') ? 'Boş kutu' : 'Kilitli kutu (4 hane)'), prop: 'lockbox', bias: 20,
        gives: { items: ['homekey'], flags: ['boxopen'] },
        run: (G) => {
          if (G.flag('boxopen')) return G.say([['none', 'Kutu boş.']]);
          if (!G.flag('boxhint')) { G.set('boxhint'); G.sub('none', 'Kapağa tırnakla kazınmış: "GÜN · AY — unutamadığın gün."'); }
          HK.Puzzles.keypad('GÜN · AY', '1711', () => {
            G.set('boxopen'); G.give('homekey', 1); HK.Audio.play('unlock');
            G.say([['none', 'Kutunun içinde bir daire anahtarı. Anahtarlıkta küçük, sarı bir yağmurluk.']]);
          });
        },
      });

      /* koridor */
      B.prop('chairFallen', 30, 18);
      B.prop('debris', 31, 4);
      B.prop('bloodstain', 30, 12.4);
      B.prop('boxes', 29, 3);
      B.prop('handprint', 33, 6.4);
      B.light(31, 5, 92, { color: '#9fb4b0', flicker: 'broken' });
      B.light(31, 15, 88, { color: '#9fb4b0', flicker: 'broken' });
      B.light(31, 22, 70, { color: '#9fb4b0', flicker: 'soft', intensity: 0.6 });
      B.use('l1_plate', 29, 9.3, {
        prompt: 'Kapıdaki levhayı oku',
        run: look([['none', 'Pirinç levha: "D. ARAS".'], ['you', 'Adımı okuyunca bir şey hissetmem gerekmez mi?']]),
      });
      B.use('l1_knock', 33, 7, {
        prompt: '4D: kapıyı dinle', once: true,
        run: (G) => {
          HK.Audio.play('knock');
          G.say([['none', 'Kapının arkasından üç vuruş.'], ['woman', '"Daha bitmedi. Henüz açma."']]);
        },
      });
      B.enemy('l1_known', 'known', 31, 16);
      B.text(31, 12, 'SENİ TANIYORLAR', '#77202a');

      /* merdiven */
      B.prop('rubble', 34, 25);
      B.prop('barrel', 29, 27);
      B.smoke(29.2, 26.4);
      B.enemy('l1_shadow', 'shadow', 37, 27);
      B.light(41, 26, 80, { color: '#c4343c', flicker: 'alarm' });
      B.text(36, 26, 'AŞAĞIDA YAĞMUR VAR', '#8a867a');

      B.trigger('l1_ringt', 24, 4, 4, 9, {
        need: { item: 'homekey' },
        run: (G) => { if (!G.flag('l1_answered')) { G.set('l1_ring'); HK.Audio.ringPhone(15 * T, 3 * T); G.sub('none', 'Telefon çalıyor.'); } },
      });
      B.trigger('l1_leave', 29, 3, 5, 20, {
        run: (G) => {
          HK.Audio.stopPhone();
          G.checkpoint();
          G.sub('none', 'Fenerini gözlerine tut: SAĞ TIK (ya da F). Vurmak zorunda değilsin.');
        },
      });
      ribbon(B, 'l1', 12, 26);
      B.exit(40, 25, 3, 4, 'l2');
    },
  };

  /* ======================================================================
     BÖLÜM 2 — BOŞ SOKAKLAR
     ====================================================================== */
  LV.l2 = {
    id: 'l2', chapter: 'BÖLÜM 2', name: 'BOŞ SOKAKLAR', theme: 'streets', audio: 'streets',
    ambient: 0.86, rain: 1, fog: 1, next: 'l3',
    objectives: [
      ['Kuzeydoğudaki hastane kapısına ulaş.', (G) => G.flag('saw_gate') || G.flag('power'), () => [62, 7]],
      ['Kapıda elektrik yok. Bir sigorta bul.', (G) => G.has('fuse') || G.flag('power'), () => [9.4, 39.6]],
      ['Sigortayı arka bahçedeki panoya tak.', (G) => G.flag('power'), () => [39, 34]],
      ['Kapının şifresini bul: saat kaçtı?', (G) => G.flag('gate'), () => [58, 7]],
      ['Hastaneye gir.', () => false, () => [62, 2]],
    ],
    intro(G) {
      G.say([
        ['you', 'Sokak boş. Arabalar kapıları açık bırakılmış.'],
        ['you', 'Sanki herkes aynı anda, cümlesinin ortasında gitmiş.'],
      ]);
    },
    build(B) {
      B.rect(0, 0, 72, 46, 'B');
      B.rect(1, 8, 70, 4, 's');
      B.rect(1, 12, 70, 8, '_');
      B.rect(1, 15, 70, 1, '-');
      B.rect(1, 20, 70, 3, 's');
      B.rect(33, 12, 4, 8, '=');
      B.rect(59, 1, 6, 19, '_');
      B.rect(61, 1, 1, 11, '|');
      B.rect(57, 1, 2, 7, 's');
      B.rect(65, 1, 2, 7, 's');
      B.rect(57, 6, 10, 1, 'F');
      B.room(8, 23, 14, 11, ',');   // eczane
      B.room(8, 33, 14, 9, ',');    // eczane deposu
      B.room(42, 23, 16, 12, '.');  // bakkal
      B.rect(25, 23, 4, 18, 's');   // ara sokak
      B.rect(29, 32, 12, 10, 'g');  // arka bahçe
      B.rect(35, 32, 6, 1, 'F');
      B.rect(14, 16, 4, 2, '~'); B.rect(46, 13, 5, 2, '~'); B.rect(26, 36, 2, 3, '~'); B.rect(5, 12, 3, 2, '~'); B.rect(62, 9, 2, 3, '~');
      B.rect(10, 23, 3, 1, 'G'); B.rect(17, 23, 3, 1, 'G'); B.rect(44, 23, 3, 1, 'G'); B.rect(51, 23, 4, 1, 'G');
      // gizli geçit: kaldırımdan karanlığa açılan dar aralık ve unutulmuş bir oda
      B.rect(4, 23, 1, 6, 's');
      B.room(1, 28, 7, 8, ',');
      B.set(4, 28, 's');
      B.text(4, 30.2, 'BURAYI HATIRLIYOR MUSUN', '#8a867a');
      B.prop('boxes', 2, 33); B.prop('chairFallen', 5, 32.4);
      B.light(4.5, 33, 40, { color: '#d4ac3a', flicker: 'soft', intensity: 0.55 });
      B.item('l2_secret_med', 2.2, 30.2, 'medkit');
      B.item('l2_secret_ammo', 6, 34, 'ammo_p', 8);
      ribbon(B, 'l2', 4, 34);
      B.door('l2_pharm', 14, 23, { floor: ',' });
      B.door('l2_back', 15, 33, { floor: ',' });
      B.door('l2_shop', 48, 23, { floor: '.' });
      B.door('l2_gate', 59, 6, { size: 6, floor: '_', fence: true, seeThrough: true, heavy: true, lock: { flag: 'gate' }, msg: 'Demir kapı kapalı. Yanında bir tuş paneli var.' });
      B.spawn(4, 9);

      B.prop('doorframe', 3.3, 7.6, { solid: false });
      /* sokak lambaları: elektrik gelene kadar çoğu ölü */
      for (const [x, y, broken] of [[9, 11, 1], [23, 11, 0], [31, 20.4, 1], [42, 11, 0], [50, 20.4, 0], [15, 20.4, 0], [66, 9, 1]]) {
        B.prop(broken ? 'lampBroken' : 'lamp', x, y);
        if (broken) B.light(x + 0.6, y + 0.4, 52, { color: '#d4ac3a', flicker: 'broken', intensity: 0.6 });
        else B.light(x, y + 0.2, 100, { color: '#d4ac3a', flicker: 'soft', if: (G) => G.flag('power') });
      }
      B.light(23, 11.2, 58, { color: '#d4ac3a', flicker: 'broken', if: (G) => !G.flag('power') });
      B.light(4, 8, 66, { color: '#9fb4b0', flicker: 'broken' });

      B.prop('carRed', 9, 16);
      B.prop('car', 23, 12);
      B.prop('carWreck', 29, 14);
      B.prop('car', 43, 17);
      B.prop('car', 52, 12);
      B.light(29.4, 15, 46, { color: '#c4343c', flicker: 'alarm', shadows: false });
      B.smoke(32.5, 14);
      B.prop('barrier', 56, 13); B.prop('barrier', 56, 18);
      B.prop('bench', 11, 9);
      B.prop('trash', 16, 10);
      B.prop('hydrant', 45, 10);
      B.prop('rubble', 39, 21);
      B.prop('tree', 53, 8);
      B.prop('tree', 68, 20);
      B.prop('glass', 28, 17); B.prop('glass', 34, 14);
      B.prop('debris', 20, 20);

      /* telefon kulübeleri */
      B.prop('booth', 18, 8);
      B.prop('booth', 54, 20.3);
      B.light(18.3, 9.4, 40, { color: '#c4545c', flicker: 'soft', intensity: 0.6 });
      B.light(54.3, 21.6, 40, { color: '#c4545c', flicker: 'soft', intensity: 0.6 });
      B.use('l2_booth1', 18.2, 9.4, {
        prompt: (G) => (G.flag('ring1') && !G.flag('phone1') ? 'Çalan telefonu aç' : 'Telefona bak'),
        run: (G) => {
          if (!G.flag('phone1')) {
            G.set('phone1'); HK.Audio.stopPhone(); HK.Audio.play('static');
            G.say([
              ['woman', 'Ela? Ela, neredesin annecim? Yağmur başladı.'],
              ['you', 'Yanlış numara.'],
              ['woman', 'Sesin neden öyle? Üşüttün mü?'],
              ['you', 'Hanımefendi, ben... ben erkeğim.'],
              ['woman', 'Öyle deme. Bir daha öyle deme.'],
            ]);
          } else G.say([['phone', 'Aradığınız kişi şu anda... siz.']]);
        },
      });
      B.use('l2_booth2', 54.2, 21.7, {
        prompt: (G) => (G.flag('ring2') && !G.flag('phone2') ? 'Çalan telefonu aç' : 'Telefona bak'),
        run: (G) => {
          if (!G.flag('phone2')) {
            G.set('phone2'); HK.Audio.stopPhone(); HK.Audio.play('static');
            G.say([
              ['self', 'Kapıda sana bir sayı soracaklar.'],
              ['self', 'Sayı değil aslında. Bir saat.'],
              ['self', 'Durmuş saate bak. Takvime bak. Zaten biliyorsun.'],
              ['self', 'Biliyorsun, çünkü oradaydın.'],
            ]);
          } else G.say([['phone', 'Hat meşgul. Karşıdaki de sensin.']]);
        },
      });
      B.doc('d_selfnote', 19.8, 9.6, { prompt: 'Yerdeki notu oku' });

      B.prop('booth_kiosk', 37, 8);
      B.doc('d_news', 40.2, 9.6, { prompt: 'Gazete küpürünü oku' });
      B.doc('d_poster', 27, 8, { prompt: 'Kayıp ilanını oku' });

      /* yaya geçidi: kaza yeri */
      B.prop('yellowRibbon', 35, 11.3);
      B.prop('yellowRibbon', 34.4, 11.7);
      B.prop('bloodstain', 34.2, 16);
      B.prop('drag', 35, 12.5);
      B.light(34.8, 11, 42, { color: '#d4ac3a', flicker: 'soft' });
      B.tape('t2', 31.4, 16.6, { prompt: 'Kazalı arabadaki kaseti al' });
      B.use('l2_memorial', 35, 11.4, {
        prompt: 'Kurdelelere bak',
        run: (G) => {
          if (!G.flag('memorial')) {
            G.set('memorial');
            HK.Audio.play('brake'); HK.FX.whiteAmt = 0.9; HK.FX.glitch(0.9); HK.Cam.shake(7);
            G.say([['ela', '"Anne?"'], ['you', 'Ellerim... ellerim direksiyonu tutar gibi kasıldı.']]);
          } else G.say([['none', 'Sarı kurdeleler, sönmüş mumlar. Kartta: "Seni bekliyorum. — Annen".']]);
        },
      });
      B.trigger('l2_ela', 22, 8, 2, 15, {
        run: (G) => {
          G.ghost(29.5, 17, 27, 27, 46);
          HK.Audio.lullaby(0.06, 0.3);
          G.say([['you', 'Orada biri var! Küçük bir kız... sarı yağmurluklu.']]);
        },
      });
      B.trigger('l2_radio', 12, 8, 2, 15, {
        run: (G) => {
          HK.Audio.play('static');
          const n = new Date();
          const hm = String(n.getHours()).padStart(2, '0') + '.' + String(n.getMinutes()).padStart(2, '0');
          G.sub('radio', 'Saat ' + hm + '. Evet, senin saatin. Ekrana bakan sen. Uyumadın mı hâlâ?');
          G.sub('radio', 'Yağış bir süre daha devam edecek. Aradığınız kişi bulunamayacak.');
        },
      });
      B.trigger('l2_ring1', 6, 8, 3, 12, { run: (G) => { if (!G.flag('phone1')) { G.set('ring1'); HK.Audio.ringPhone(18 * T, 9 * T); } } });
      B.trigger('l2_ringoff', 30, 8, 2, 15, { run: () => HK.Audio.stopPhone() });
      B.trigger('l2_ring2', 45, 8, 2, 15, { run: (G) => { if (!G.flag('phone2')) { G.set('ring2'); HK.Audio.ringPhone(54 * T, 21 * T); } } });
      B.checkpoint('l2mid', 38, 8, 2, 15);

      /* eczane */
      B.prop('counter', 10, 27); B.prop('counter', 12, 27); B.prop('counter', 17, 27);
      B.prop('cabinet', 9, 24); B.prop('cabinet', 19.5, 24);
      B.prop('shelf', 18, 30); B.prop('debris', 12, 30); B.prop('glass', 16, 25);
      B.light(15, 28, 84, { color: '#7fa89c', flicker: 'broken' });
      B.item('l2_med1', 10, 25.6, 'medkit');
      B.item('l2_med2', 19, 32, 'medkit');
      B.prop('shelf', 9, 34); B.prop('shelf', 18, 34); B.prop('boxes', 12, 38); B.prop('boxes', 17, 39);
      B.light(10, 39.5, 36, { color: '#d4ac3a', flicker: 'soft', intensity: 0.5 });
      B.item('l2_fuse', 9.4, 39.6, 'fuse', 1, { prompt: 'Sigortayı al', after: (G) => G.sub('none', 'Ana sigorta. Arka bahçede bir pano olmalı.') });
      B.item('l2_ammo_b', 20, 36, 'ammo_p', 8);
      B.enemy('l2_crawl1', 'crawler', 18, 37);
      B.text(15, 31, 'UYURSAN UNUTURSUN', '#77202a');

      /* bakkal */
      B.prop('counter', 44, 28); B.prop('counter', 46, 28);
      B.prop('shelf', 43, 24); B.prop('shelf', 49, 27); B.prop('shelf', 53, 27); B.prop('shelf', 49, 31); B.prop('shelf', 53, 31);
      B.prop('boxes', 55, 24);
      B.prop('glass', 50, 25);
      B.light(45, 27, 62, { color: '#d4ac3a', flicker: 'soft', intensity: 0.7 });
      B.light(54, 30, 70, { color: '#7fa0a8', flicker: 'broken' });
      B.item('l2_pistol', 45, 29.6, 'pistol', 1, {
        prompt: 'Tezgâh altındaki tabancayı al',
        after: (G) => { G.give('ammo_p', 8, true); G.player.mags.pistol = 8; G.player.equip('pistol'); G.sub('none', 'Silah sesi uzaktan duyulur. R: şarjör, 1-2: silah değiştir.'); },
      });
      B.item('l2_ammo_s', 56, 33, 'ammo_p', 8);
      B.item('l2_med3', 43, 33, 'medkit');
      B.use('l2_clock', 50.4, 24, {
        prompt: 'Duvar saatine bak', prop: 'clock', drawY: -9,
        run: look([['none', 'Saat 23.40\'ta durmuş. Saniye kolu aynı yerde, ileri gidemeden titriyor.']]),
      });
      B.enemy('l2_listen1', 'listener', 52, 30);
      B.text(48, 21, 'KÖRDÜR. YÜRÜ. KOŞMA.', '#8a867a');

      /* ara sokak ve bahçe */
      B.prop('trash', 25, 25); B.prop('boxes', 27, 30); B.prop('rubble', 25, 39);
      B.prop('barrel', 30, 40); B.smoke(30.3, 39);
      B.prop('tree', 33, 33); B.prop('generator', 36.5, 39);
      B.prop('fusebox', 39, 33.4);
      B.light(26, 27, 64, { color: '#9fb4b0', flicker: 'broken' });
      B.light(30, 40, 56, { color: '#c86a2a', flicker: 'soft' });
      B.light(39, 34, 30, { color: '#c4343c', flicker: 'alarm', intensity: 0.7 });
      B.text(26.4, 32, '46 KEZ YÜRÜDÜN', '#77202a');
      B.use('l2_fusebox', 39, 34.2, {
        prompt: (G) => (G.flag('power') ? 'Pano çalışıyor' : G.has('fuse') ? 'Sigortayı tak' : 'Sigorta panosu'),
        need: { item: 'fuse' }, gives: { flags: ['power'] },
        run: (G) => {
          if (G.flag('power')) return;
          if (!G.has('fuse')) return G.say([['none', 'Yuvalardan biri boş. Bir sigorta eksik.']]);
          G.take('fuse'); G.set('power');
          HK.Audio.play('power'); HK.FX.whiteAmt = 0.3; HK.Cam.shake(4);
          G.sub('none', 'Sokak lambaları bir bir yanıyor. Bir şeyler de uyanıyor.');
          G.spawnLate();
          G.checkpoint();
        },
      });

      /* hastane kapısı */
      B.prop('keypad', 58.4, 6.9, { bias: 8 });
      B.use('l2_keypad', 58, 7, {
        prompt: (G) => (G.flag('gate') ? 'Kapı açık' : 'Tuş paneli'),
        need: { flag: 'power' }, gives: { flags: ['gate'] },
        run: (G) => {
          if (G.flag('gate')) return;
          if (!G.flag('power')) { G.set('saw_gate'); return G.say([['none', 'Panel ölü. Elektrik yok. Kablolar ara sokağa doğru uzanıyor.']]); }
          HK.Puzzles.keypad('SAAT KAÇTI?', '2340', () => {
            G.set('gate'); G.openDoor('l2_gate'); HK.Audio.play('power');
            G.sub('radio', '23.40. Kaydedildi. Teşekkür ederiz.');
          });
        },
      });
      B.trigger('l2_gatesee', 55, 7, 12, 5, { gives: { flags: ['saw_gate'] }, run: (G) => G.set('saw_gate') });
      B.text(56.4, 9.8, 'SAAT KAÇTI?', '#8a867a');
      B.text(10, 11, 'ONLARI VURMA', '#77202a');
      B.light(62, 2, 90, { color: '#a9c0b2', flicker: 'soft' });

      B.enemy('l2_sh1', 'shadow', 20, 17);
      B.enemy('l2_sh2', 'shadow', 46, 18);
      B.enemy('l2_kn1', 'known', 50, 10);
      B.enemy('l2_kn2', 'known', 27, 35);
      B.enemy('l2_sh3', 'shadow', 34, 38);
      B.enemy('l2_cr2', 'crawler', 63, 17, { late: 'power' });
      B.enemy('l2_sh4', 'shadow', 56, 9, { late: 'power' });
      B.enemy('l2_sh5', 'shadow', 12, 14, { late: 'power' });
      B.exit(59, 1, 6, 3, 'l3');
    },
  };

  /* ======================================================================
     BÖLÜM 3 — HASTANE
     ====================================================================== */
  const spawnMorgue = (G) => {
    G.spawn({ id: 'l3_morg1', kind: 'crawler', x: 6 * T, y: 40 * T });
    G.spawn({ id: 'l3_morg2', kind: 'shadow', x: 10 * T, y: 36 * T });
  };

  LV.l3 = {
    onLoad(G) { if (G.flag('drawer')) spawnMorgue(G); },
    id: 'l3', chapter: 'BÖLÜM 3', name: 'HASTANE', theme: 'hospital', audio: 'hospital',
    ambient: 0.9, rain: 0, fog: 0.35, next: 'l4',
    objectives: [
      ['Arşiv kanadı kilitli. Geçiş kartını ara: morg güneybatıda.', (G) => G.has('keycard'), () => [14.4, 34.2]],
      ['Arşivde kendi dosyanı bul.', (G) => G.hasDoc('d_file'), () => [46.6, 18.3]],
      ['Asansöre güç ver: hemşire odasındaki şalterler.', (G) => G.flag('lift'), () => [32.2, 15.3]],
      ['Asansörle aşağı in.', () => false, () => [34, 6]],
    ],
    intro(G) {
      G.say([
        ['you', 'Bu koku... Dezenfektan ve ıslak asfalt.'],
        ['you', 'Burayı biliyorum. Ayaklarım yolu benden iyi biliyor.'],
      ]);
    },
    build(B) {
      B.room(3, 23, 54, 10, '.');    // ana koridor
      B.room(22, 32, 16, 12, '.');   // lobi
      B.room(3, 9, 14, 15, ',');     // koğuş A
      B.room(16, 9, 14, 15, ',');    // koğuş B
      B.room(29, 14, 11, 10, ';');   // hemşire odası
      B.room(39, 4, 18, 20, ',');    // arşiv
      B.room(3, 32, 16, 12, ',');    // morg
      B.room(29, 4, 11, 11, ':');    // asansör
      B.door('l3_lobby', 29, 32, { size: 2 });
      B.door('l3_wardA', 9, 23, { size: 2, floor: ',' });
      B.door('l3_wardB', 22, 23, { size: 2, floor: ',' });
      B.door('l3_nurse', 34, 23, { floor: ';' });
      B.door('l3_rec', 47, 23, { size: 2, floor: ',', heavy: true, lock: { item: 'keycard' }, msg: 'ARŞİV. Kart okuyucunun ışığı kırmızı.' });
      B.door('l3_morgue', 10, 32, { size: 2, floor: ',', heavy: true });
      B.door('l3_lift', 34, 14, { size: 2, floor: ':', heavy: true, lock: { flag: 'lift' }, msg: 'Asansör kapısı. Pano karanlık; güç yok.' });
      B.spawn(29, 40);

      /* lobi */
      B.prop('doorframe', 28.6, 41.2, { solid: false });
      B.prop('counter', 24, 35); B.prop('counter', 26, 35);
      B.prop('bench', 33, 38); B.prop('bench', 33, 40); B.prop('bench', 24, 40);
      B.prop('wheelchair', 35, 34);
      B.prop('plant', 23, 33); B.prop('plant', 36, 33);
      B.prop('tv', 33, 33);
      B.prop('drag', 30, 33.4);
      B.prop('debris', 26, 38);
      B.light(33, 34, 60, { color: '#6f9ab0', flicker: 'tv' });
      B.light(27, 37, 100, { color: '#b9c8b8', flicker: 'broken' });
      B.text(29.5, 36.6, 'ZİYARET SAATİ: HİÇ', '#8a867a');
      B.use('l3_tv', 33.1, 33.9, {
        prompt: 'Ekrana bak',
        run: (G) => {
          HK.Audio.play('static'); HK.FX.glitch(0.5);
          G.say([['none', 'Güvenlik kamerası görüntüsü: boş lobi. Sen yoksun. Senin durduğun yerde bir sedye var.']]);
        },
      });

      /* koridor */
      for (const x of [8, 18, 28, 39, 50]) B.light(x, 26, 84, { color: '#b9c8b8', flicker: x % 3 ? 'broken' : 'soft', intensity: x % 3 ? 0.85 : 0.55 });
      B.prop('gurney', 14, 24); B.prop('wheelchair', 43, 29); B.prop('iv', 41, 24.4);
      B.prop('cabinet', 4, 24); B.prop('bench', 17, 30.4); B.prop('bench', 37, 30.4);
      B.prop('bloodstain', 26, 27); B.prop('drag', 10, 26.6); B.prop('handprint', 20, 30);
      B.prop('glass', 46, 27);
      B.text(18, 28.4, 'ANNE NEREDESİN', '#77202a');
      B.text(43, 27.6, 'BU SENİN EL YAZIN DEĞİL', '#8a867a');
      B.enemy('l3_sh1', 'shadow', 11, 28);
      B.enemy('l3_kn1', 'known', 24, 28);
      B.enemy('l3_sh2', 'shadow', 46, 27);
      B.enemy('l3_cr1', 'crawler', 53, 28);
      B.checkpoint('l3hall', 27, 27, 6, 5);

      /* koğuş A */
      for (const [x, y] of [[4, 10], [4, 16], [13.4, 10], [13.4, 16]]) B.prop('hbed', x, y);
      B.prop('curtain', 4, 14.4); B.prop('curtain', 12.8, 19.4);
      B.prop('iv', 6, 10.6); B.prop('iv', 12, 17);
      B.light(9, 14, 92, { color: '#8fa89c', flicker: 'broken' });
      B.doc('d_court', 14, 21, { prompt: 'Perdenin arkasındaki kâğıdı oku' });
      B.item('l3_med1', 4, 21, 'medkit');
      B.item('l3_ammo1', 15, 22, 'ammo_p', 8);
      B.enemy('l3_kn2', 'known', 9, 13);
      B.enemy('l3_sh3', 'shadow', 7, 19);
      B.text(9.5, 17, 'SIRA SENDE DEĞİL', '#77202a');

      /* koğuş B */
      for (const [x, y] of [[17, 10], [17, 16], [26.4, 10]]) B.prop('hbed', x, y);
      B.prop('hbedBlood', 26.4, 16);
      B.prop('curtain', 17, 14.4); B.prop('curtain', 25, 14.4);
      B.prop('cabinet', 22, 10); B.prop('iv', 25.4, 16.4); B.prop('wheelchair', 20, 20);
      B.light(22.5, 12, 62, { color: '#b9c8b8', flicker: 'soft', intensity: 0.7 });
      B.light(26, 19, 46, { color: '#c4545c', flicker: 'alarm' });
      B.doc('d_nurse', 22.4, 11.8, { prompt: 'Hemşire notunu oku' });
      B.item('l3_ammo2', 28, 22, 'ammo_p', 8);
      B.enemy('l3_cr2', 'crawler', 22, 15);
      B.use('l3_bed3', 26.2, 18.6, {
        prompt: '3 numaralı yatağa bak', gives: { flags: ['bed3'] },
        run: (G) => {
          if (!G.flag('bed3')) {
            G.set('bed3'); HK.FX.whiteAmt = 0.8; HK.FX.glitch(0.7); HK.Audio.lullaby(0.14, 0.42);
            G.say([
              ['none', 'Yatak başlığında: "HASTA 3 — K.S." Bileklik yerleri aşınmış.'],
              ['deniz', '"...uyu da büyü, ninni..."'],
              ['you', 'Biri başımda bunu söylüyordu. Sesi titriyordu. Nefretten mi, ağlamaktan mı bilemedim.'],
            ]);
          } else G.say([['none', 'Yastıkta bir baş izi. Ölçüsü sana tam uyuyor.']]);
        },
      });

      /* hemşire odası */
      B.prop('desk', 30, 17); B.prop('desk', 36, 17); B.prop('chair', 31, 19);
      B.prop('cabinet', 30, 15); B.prop('files', 38, 15); B.prop('files', 37, 15);
      B.prop('phone', 30.3, 17.4, { bias: 16 });
      B.prop('switchPanel', 32.2, 14.6);
      B.light(34, 19, 80, { color: '#d4ac3a', flicker: 'soft', intensity: 0.75 });
      B.item('l3_med2', 38, 22, 'medkit');
      B.use('l3_switch', 32.2, 15.3, {
        prompt: (G) => (G.flag('lift') ? 'Şalterler düzgün' : 'Asansör şalterleri'), gives: { flags: ['lift'] },
        run: (G) => {
          if (G.flag('lift')) return;
          HK.Puzzles.switches('ASANSÖR PANOSU', [true, false, false, true], () => {
            G.set('lift'); G.openDoor('l3_lift'); G.sub('none', 'Koridorun sonunda bir motor inledi. Asansör kapısı açıldı.');
            G.checkpoint();
          });
        },
      });
      B.use('l3_phone', 30.5, 18.3, {
        prompt: (G) => (G.flag('ring3') && !G.flag('phone3') ? 'Çalan telefonu aç' : 'Telefona bak'),
        run: (G) => {
          if (!G.flag('phone3')) {
            G.set('phone3'); HK.Audio.stopPhone();
            G.say([
              ['deniz', 'Buraya kadar gelmemeliydin.'],
              ['you', 'Siz kimsiniz?'],
              ['deniz', 'Sen benim kızımı arıyorsun, değil mi?'],
              ['you', 'Bilmiyorum... Evet. Sanırım evet. Onu bulmam gerek. İçim parçalanıyor.'],
              ['deniz', 'Güzel.'],
              ['deniz', 'Aramaya devam et.'],
            ]);
          } else G.say([['phone', 'Uzun bir nefes. Sonra: "Kayıt, seans kırk yedi."']]);
        },
      });
      B.trigger('l3_ringt', 29, 24, 12, 8, { run: (G) => { if (!G.flag('phone3')) { G.set('ring3'); HK.Audio.ringPhone(31 * T, 18 * T); } } });

      /* arşiv */
      for (const y of [6, 11]) for (const x of [41, 43, 45, 50, 52, 54]) B.prop('files', x, y);
      B.prop('shelf', 40, 17); B.prop('shelf', 52, 16); B.prop('desk', 46, 17); B.prop('boxes', 54, 20); B.prop('chairFallen', 49, 20);
      B.light(47, 18, 68, { color: '#d4ac3a', flicker: 'soft' });
      B.light(48, 8, 84, { color: '#8fa89c', flicker: 'broken' });
      B.doc('d_file', 46.6, 18.3, { prompt: 'Masadaki dosyayı oku', bias: 8 });
      B.doc('d_personnel', 55, 8, { prompt: 'Personel kaydını oku' });
      B.tape('t3', 42, 20.6, { prompt: 'Kaseti al' });
      B.item('l3_ammo3', 55, 22, 'ammo_p', 8);
      B.item('l3_med3', 40, 5, 'medkit');
      B.enemy('l3_li1', 'listener', 49, 14);
      B.enemy('l3_kn3', 'known', 52, 9);
      B.trigger('l3_recin', 41, 18, 14, 4, { run: (G) => G.checkpoint() });

      /* morg */
      B.prop('morgue', 4, 33); B.prop('morgue', 13, 33);
      B.prop('gurney', 6, 37); B.prop('gurney', 14.6, 38); B.prop('hbedBlood', 4, 39.6);
      B.prop('bloodstain', 11, 38); B.prop('drag', 12.4, 34.6);
      B.light(8, 38, 76, { color: '#7f9ab0', flicker: 'broken' });
      B.light(14.5, 34.6, 42, { color: '#a9c0b2', flicker: 'soft' });
      B.item('l3_ammo4', 17, 42, 'ammo_p', 8);
      B.use('l3_drawer', 14.4, 34.2, {
        prompt: (G) => (G.has('keycard') ? 'Boş çekmece' : 'Aralık çekmeceyi aç'), gives: { items: ['keycard'] },
        run: (G) => {
          if (G.has('keycard') || G.flag('drawer')) return G.say([['none', 'Çekmecede yalnızca soğuk var.']]);
          G.set('drawer'); G.give('keycard', 1); HK.Audio.play('sting'); HK.Cam.shake(4);
          G.say([['none', 'Çekmecede ceset yok. Katlanmış beyaz bir önlük ve kırmızı bir geçiş kartı.'], ['none', 'Arkanda metal bir şey açıldı.']]);
          spawnMorgue(G);
          G.checkpoint();
        },
      });
      B.text(10, 41, 'O HÂLÂ NEFES ALIYORDU', '#77202a');

      ribbon(B, 'l3', 17, 38);
      B.exit(31, 5, 7, 4, 'l4');
      B.light(34, 7, 64, { color: '#c4545c', flicker: 'soft' });
    },
  };

  /* ======================================================================
     BÖLÜM 4 — YERALTI TESİSİ
     ====================================================================== */
  LV.l4 = {
    id: 'l4', chapter: 'BÖLÜM 4', name: 'YERALTI TESİSİ', theme: 'facility', audio: 'facility',
    ambient: 0.9, rain: 0, fog: 0.3, next: 'l5',
    objectives: [
      ['Koridorun sonuna ulaş.', (G) => G.flag('loop_ok'), () => [42, 20]],
      ['Sinyal kilidini çöz. (Sunucu odası, kuzey)', (G) => G.flag('freq'), () => [51.6, 2.8]],
      ['Sinyale yürü. (Doğudaki ağır kapı)', () => false, () => [70, 25]],
    ],
    intro(G) {
      G.say([
        ['radio', 'Seans kırk yedi. Denek derin katmana indi.'],
        ['you', 'Denek mi?'],
      ]);
    },
    build(B) {
      B.room(2, 16, 9, 9, ':');      // varış
      B.room(10, 18, 34, 5, '.');    // döngü koridoru
      B.room(43, 8, 20, 24, '.');    // ana laboratuvar
      B.room(44, 0, 16, 9, ',');     // sunucu odası
      B.room(44, 31, 12, 9, ':');    // silahlık
      B.room(62, 9, 11, 11, ';');    // ofis
      B.room(62, 21, 11, 10, ':');   // sinyal kapısı
      B.door('l4_in', 10, 20, { floor: ':' });
      B.door('l4_loop', 43, 20, { v: true, heavy: true, lock: { flag: 'loop_ok' }, msg: 'Kapıya yaklaşamıyorsun. Koridor seni geri alıyor.' });
      B.door('l4_server', 51, 8, { size: 2 });
      B.door('l4_arm', 49, 31, { size: 2, floor: ':', heavy: true });
      B.door('l4_off', 62, 13, { v: true, size: 2, floor: ';' });
      B.door('l4_final', 62, 24, { v: true, size: 2, floor: ':', heavy: true, lock: { flag: 'freq' }, msg: 'SİNYAL KAPISI. "Frekans eşleşmesi bekleniyor."' });
      B.spawn(4, 20);

      B.prop('pipes', 3, 16.6);
      B.prop('boxes', 3, 22);
      B.light(6, 19, 90, { color: '#c4545c', flicker: 'alarm' });

      /* döngü koridoru: her 7 karoda bir tekrar eder */
      for (let x = 14; x <= 40; x += 7) {
        B.prop('pipes', x - 1, 18.35, { solid: false });
        B.prop('cable', x - 2, 21);
        B.light(x, 20, 70, { color: '#9fb4c0', flicker: 'soft', intensity: 0.75 });
      }
      B.trigger('l4_wrap', 34, 19, 2, 3, {
        once: false,
        run: (G) => {
          if (G.flag('loop_ok')) return;
          G.teleportBy(-14 * T, 0);
          G.loopCount = (G.loopCount || 0) + 1;
          HK.FX.glitch(0.8); HK.FX.staticAmt = 0.45; HK.Audio.play('glitch', 0.8);
          if (G.loopCount === 1) G.sub('you', 'Aynı borular. Aynı lamba. Az önce buradan geçtim.');
          else if (G.loopCount === 2) G.sub('radio', 'İlerlemek için bazen geri dönmek gerekir.');
          else G.sub('self', 'Geriye yürü. Unutmak istediğin yöne.');
        },
      });
      B.trigger('l4_back', 11, 19, 3, 3, {
        once: false, gives: { flags: ['loop_ok'] },
        run: (G) => {
          if (G.flag('loop_ok') || !G.loopCount) return;
          G.set('loop_ok'); HK.Audio.play('unlock'); HK.Audio.play('door');
          G.openDoor('l4_loop');
          G.sub('none', 'Uzakta, koridorun doğu ucunda bir kapı açıldı.');
          G.checkpoint();
        },
      });

      /* laboratuvar */
      for (const x of [46, 49, 56]) B.prop('tank', x, 10);
      B.prop('tankBroken', 53, 10);
      for (const x of [46, 49]) B.prop('tank', x, 27);
      B.prop('tankBroken', 54, 27);
      B.prop('operating', 52, 17);
      B.prop('cable', 49, 19); B.prop('cable', 54, 18); B.prop('bloodstain', 52, 22); B.prop('glass', 53, 12.4);
      B.prop('terminal', 58, 18);
      B.prop('server', 59.5, 23); B.prop('server', 59.5, 26);
      B.prop('speaker', 44.4, 9.6); B.prop('speaker', 60.4, 28);
      B.prop('generator', 45, 23);
      B.smoke(46, 23);
      B.light(52.5, 18, 76, { color: '#c9d0d6', flicker: 'soft' });
      B.light(47, 11.6, 60, { color: '#4a9a7a', flicker: 'soft' });
      B.light(55, 11.6, 60, { color: '#4a9a7a', flicker: 'broken' });
      B.light(48, 28.6, 60, { color: '#4a9a7a', flicker: 'soft' });
      B.light(55, 28.6, 56, { color: '#c4545c', flicker: 'alarm' });
      B.light(58.4, 19.6, 44, { color: '#3f9a5a', flicker: 'soft' });
      B.text(51, 23.6, 'SEANS 47', '#c9c4b4');
      B.doc('d_log', 58.4, 19.4, { prompt: 'Terminaldeki günlüğü oku', prop: null });
      B.use('l4_glass', 60, 10, {
        prompt: 'Gözlem camından bak', prop: 'mirror', drawY: -12, gives: { flags: ['saw_self'] },
        run: (G) => {
          if (!G.flag('saw_self')) { HK.Audio.play('sting'); HK.FX.glitch(1); HK.FX.whiteAmt = 0.5; HK.Cam.shake(5); }
          G.set('saw_self');
          G.say([
            ['none', 'Camın ardında bir sedye. Elektrotlar. Uyuyan bir adam. Gözleri kapaklarının altında koşuyor.'],
            ['you', 'Aynadaki yüz.'],
            ['you', 'O benim. Ben oradayım. O zaman burada yürüyen kim?'],
          ]);
        },
      });
      B.item('l4_ammo1', 45, 16, 'ammo_p', 8);
      B.item('l4_med1', 61, 30, 'medkit');
      B.enemy('l4_sh1', 'shadow', 48, 15);
      B.enemy('l4_sh2', 'shadow', 57, 24);
      B.enemy('l4_kn1', 'known', 47, 25);
      B.enemy('l4_li1', 'listener', 55, 14);
      B.enemy('l4_cr1', 'crawler', 58, 29);
      B.trigger('l4_labin', 44, 18, 3, 5, { run: (G) => G.checkpoint() });

      /* sunucu odası */
      for (const x of [45, 47, 55, 57]) { B.prop('server', x, 1); B.prop('server', x, 5); }
      B.prop('terminal', 51, 1.4);
      B.light(51.6, 3, 70, { color: '#3f9a5a', flicker: 'soft' });
      B.light(47, 4, 40, { color: '#c4545c', flicker: 'broken' });
      B.text(51.5, 5.6, 'SİNYAL KİLİDİ', '#8a867a');
      B.use('l4_freq', 51.6, 2.8, {
        prompt: (G) => (G.flag('freq') ? 'Sinyal kilitli' : 'Frekans konsolu'), gives: { flags: ['freq'] },
        run: (G) => {
          if (G.flag('freq')) return;
          HK.Puzzles.frequency(() => {
            G.set('freq'); G.openDoor('l4_final'); HK.Audio.play('power'); HK.Cam.shake(5);
            G.sub('radio', 'Eşleşme tamam. Denek kendini almaya gidiyor.');
            G.checkpoint();
          });
        },
      });
      B.enemy('l4_li2', 'listener', 48, 6);
      B.item('l4_ammo2', 58, 7, 'ammo_p', 8);
      B.item('l4_med2', 45, 3.6, 'medkit');

      /* silahlık */
      B.prop('boxes', 45, 32); B.prop('boxes', 53, 32); B.prop('shelf', 45, 36.6); B.prop('table', 49, 36);
      B.light(50, 36, 70, { color: '#d4ac3a', flicker: 'broken' });
      B.item('l4_shotgun', 50, 37.4, 'shotgun', 1, {
        prompt: 'Pompalıyı al',
        after: (G) => { G.give('ammo_s', 8, true); G.player.mags.shotgun = 4; G.player.equip('shotgun'); G.sub('none', 'Pompalı: her şeyi uyandırır. [3]'); },
      });
      B.item('l4_shells1', 46, 34.6, 'ammo_s', 4);
      B.item('l4_shells2', 54, 36, 'ammo_s', 4);
      B.item('l4_med3', 54, 38, 'medkit');
      B.enemy('l4_cr2', 'crawler', 46, 38);
      ribbon(B, 'l4', 45, 38);

      /* ofis */
      B.prop('desk', 65, 12); B.prop('chair', 66, 14); B.prop('shelf', 68, 10); B.prop('shelf', 70, 10);
      B.prop('files', 63, 17); B.prop('desk', 69, 16); B.prop('plant', 71, 18);
      B.light(66, 13, 72, { color: '#d4ac3a', flicker: 'soft' });
      B.light(70, 17, 44, { color: '#c4545c', flicker: 'soft' });
      B.doc('d_report', 65.8, 13.3, { prompt: 'Proje raporunu oku', bias: 8 });
      B.doc('d_diary', 69.8, 17.3, { prompt: 'Defteri oku', bias: 8 });
      B.tape('t4', 63.4, 10.6, { prompt: 'Kaseti al' });
      B.item('l4_ammo3', 71, 11, 'ammo_p', 8);
      B.enemy('l4_sh3', 'shadow', 68, 14);

      /* sinyal kapısı */
      B.prop('speaker', 64, 22); B.prop('speaker', 64, 28); B.prop('doorframe', 69.6, 24, { solid: false });
      B.light(70, 26, 100, { color: '#e8e3d4', flicker: 'soft' });
      B.text(66, 26, 'KİMSE', '#c9c4b4');
      B.exit(69, 24, 3, 3, 'l5');
    },
  };

  /* ======================================================================
     BÖLÜM 5 — SİNYAL
     ====================================================================== */
  const relayDown = (G, i) => {
    if (G.flag('relay' + i)) return;
    G.set('relay' + i);
    G.relaysDown = (G.relaysDown || 0) + 1;
    HK.Audio.play('spark'); HK.Audio.play('static'); HK.FX.glitch(0.7); HK.Cam.shake(5);
    G.killRelay(i);
    if (G.relaysDown >= 3) {
      G.set('relays');
      HK.unlock('relays');
      const boss = G.enemies.find((e) => e.kind === 'grief');
      if (boss && !boss.dead) boss.dissolve();
      HK.Combat.shots.length = 0;
      G.openDoor('l5_door');
      G.say([
        ['deniz', 'Ela...'],
        ['deniz', 'Özür dilerim annecim. Seni ona da taşıtmaya çalıştım.'],
        ['none', 'Vericiler sustu. Kuzeydeki kapı açıldı.'],
      ]);
      G.checkpoint();
    } else G.sub('deniz', G.relaysDown === 1 ? 'Yapma. Susarsa onu kim hatırlayacak?' : 'Ben onu hatırlayan tek kişi kalmak istemiyorum!');
  };

  const spawnBoss = (G) => G.spawn({ id: 'l5_boss', kind: 'grief', x: 49 * T, y: 13 * T, noKill: true });

  LV.l5 = {
    onLoad(G) { if (G.flag('arena') && !G.flag('relays')) spawnBoss(G); },
    id: 'l5', chapter: 'BÖLÜM 5', name: 'SİNYAL', theme: 'signal', audio: 'signal',
    ambient: 0.82, rain: 0, fog: 0.55, next: null,
    objectives: [
      ['Hatıraların içinden yürü.', (G) => G.flag('arena'), () => [40, 19]],
      ['Vericinin üç rölesini sustur.', (G) => G.flag('relays'), (G) => [[40, 10], [55, 10], [47, 26]].find((r, i) => !G.flag('relay' + i))],
      ['Karar ver.', () => false, () => [48, 2.5]],
    ],
    intro(G) {
      G.say([
        ['none', 'Yer yok. Gök yok. Yalnızca hatırlanan şeylerin zemini.'],
        ['radio', 'Bunu sen de duyuyorsun, değil mi? Evet. Sen. Ekranın karşısındaki.'],
        ['radio', 'Sonunda ne seçeceğini kaydediyoruz.'],
      ]);
    },
    build(B) {
      B.rect(0, 0, 62, 44, 'V');
      B.rect(3, 30, 10, 9, '.');
      B.rect(13, 34, 7, 3, 'o');
      B.rect(20, 30, 10, 10, '_');
      B.rect(23, 30, 4, 10, '=');
      B.rect(23, 24, 4, 6, 'o');
      B.rect(20, 16, 11, 8, 'o');
      B.rect(31, 18, 7, 3, 'o');
      B.rect(38, 8, 20, 22, 'o');
      B.rect(40, 0, 16, 5, 'o');
      B.rect(46, 5, 3, 2, 'o');
      B.rect(38, 7, 20, 1, '#');
      B.door('l5_door', 46, 7, { size: 3, floor: 'o', heavy: true, lock: { flag: 'relays' }, msg: 'Kapının üstünde üç kırmızı ışık yanıyor.' });
      B.spawn(8, 35);

      /* birinci hatıra: daire */
      B.prop('bed', 4, 31); B.prop('tv', 10, 31); B.prop('rug', 6, 34);
      B.light(6, 33, 90, { color: '#c8893a', flicker: 'soft' });
      B.use('l5_mem1', 5.4, 33.8, {
        prompt: 'Yatağa dokun',
        run: look([['none', 'Burada kırk yedi kez uyandın. Her seferinde ilk sorduğun şey aynıydı: "Kızım nerede?"'], ['you', 'Benim kızım hiç olmadı.']]),
      });

      /* ikinci hatıra: o gece */
      B.prop('carWreck', 20.2, 37);
      B.prop('yellowRibbon', 24.4, 33);
      B.prop('bloodstain', 23.6, 33.8);
      B.light(21, 38.4, 80, { color: '#e8e3d4', flicker: 'soft' });
      B.light(24.8, 33, 56, { color: '#d4ac3a', flicker: 'soft' });
      B.doc('d_letter', 28, 31.6, { prompt: 'Islak mektubu oku' });
      B.use('l5_mem2', 24.6, 33.2, {
        prompt: 'Sarı yağmurluğa bak',
        run: (G) => {
          if (!G.flag('mem2')) { G.set('mem2'); HK.Audio.play('brake'); HK.FX.whiteAmt = 0.8; HK.Cam.shake(6); }
          G.say([['none', 'Asfaltın üstünde küçük, sarı bir yağmurluk. İçi boş.'], ['you', 'Telefonum ışıdı. Bir saniye baktım. Bir saniye.']]);
        },
      });
      B.enemy('l5_sh1', 'shadow', 27, 36);
      ribbon(B, 'l5', 3, 37);

      /* üçüncü hatıra: hastane */
      B.prop('hbed', 21, 17); B.prop('iv', 23, 17.4); B.prop('cabinet', 28, 16.6);
      B.light(22.5, 19, 76, { color: '#8fa89c', flicker: 'broken' });
      B.use('l5_mem3', 21.8, 20, {
        prompt: 'Sedyeye dokun',
        run: look([['deniz', '"Uyu. Uyandığında onu seveceksin. Sonra onu kaybettiğini hatırlayacaksın."'], ['deniz', '"Her seferinde. Ben nasıl her sabah hatırlıyorsam."']]),
      });
      B.enemy('l5_kn1', 'known', 28, 20);
      B.enemy('l5_cr1', 'crawler', 34, 19);
      B.item('l5_med0', 30, 16, 'medkit');
      B.checkpoint('l5a', 31, 18, 2, 3);

      /* arena */
      const relays = [[40, 10], [55, 10], [47, 26]];
      relays.forEach(([x, y], i) => {
        B.prop('relay', x, y, { id: 'relayProp' + i });
        B.light(x + 0.1, y - 1.2, 66, { color: '#c4343c', flicker: 'alarm', if: (G) => !G.flag('relay' + i) });
        B.use('l5_relay' + i, x + 0.2, y + 0.9, {
          prompt: 'Kabloyu sök (E\'yi basılı tut)', hold: 1.6, relay: i, gives: { flags: ['relays'] },
          visible: (G) => !G.flag('relay' + i),
          run: (G) => relayDown(G, i),
        });
      });
      for (const [x, y] of [[43, 15], [52, 15], [43, 22], [52, 22]]) B.prop('pedestal', x, y);
      B.light(48, 18, 130, { color: '#8a8a9a', intensity: 0.55 });
      B.item('l5_med1', 39, 28, 'medkit');
      B.item('l5_med2', 57, 28, 'medkit');
      B.item('l5_ammo1', 39, 9, 'ammo_p', 16);
      B.item('l5_ammo2', 57, 9, 'ammo_s', 8);
      B.item('l5_ammo3', 57, 19, 'ammo_p', 16);
      B.trigger('l5_arena', 39, 12, 3, 16, {
        gives: { flags: ['arena'] },
        run: (G) => {
          G.set('arena');
          if (G.flag('relays')) return;
          spawnBoss(G);
          HK.Audio.play('sting'); HK.Audio.play('screech'); HK.Cam.shake(8); HK.FX.glitch(1);
          G.say([
            ['deniz', 'Hayır. Onu geri alamazsın.'],
            ['deniz', 'Kızım bir gecede gitti. Sen kırk yedi gecede bile gitmeyeceksin.'],
            ['none', 'O silahla ölmez. Üç röleyi sustur: vur ya da yanında E\'yi basılı tut.' + (G.has('musicbox') ? ' Cebindeki müzik kutusu titriyor.' : '')],
          ]);
          G.checkpoint();
        },
      });

      /* karar odası */
      B.prop('console', 46.5, 0.8);
      B.prop('speaker', 41, 0.4); B.prop('speaker', 54, 0.4);
      B.light(48, 2.6, 110, { color: '#e8e3d4', flicker: 'soft' });
      B.tape('t5', 43, 3, { prompt: 'Son kaseti al' });
      B.use('l5_twin', 52, 2.6, {
        prompt: 'Kendine bak', sprite: 'twin',
        run: (G) => G.say([
          ['self', 'Selam.'],
          ['self', 'Ben Kerem. Ya da ondan kalan.'],
          ['self', 'Sana kızmıyorum. Sen bir annenin acısısın, bir katilin bedeninde.'],
          ['self', 'Konsolun başında sen duracaksın. Hangimizin kalacağını sen söyle.'],
        ]),
      });
      B.use('l5_console', 47.8, 2.4, {
        prompt: 'Sinyal konsolu', reach: 22, gives: { flags: ['ending'] },
        run: (G) => G.finalChoice(),
      });
    },
  };

  HK.LEVEL_ORDER = ['l1', 'l2', 'l3', 'l4', 'l5'];

  /** Bölümü kurar (oyundan ve testlerden çağrılır). */
  HK.buildLevel = function (id) {
    const def = LV[id];
    const sizes = { l1: [46, 31], l2: [72, 46], l3: [60, 46], l4: [74, 41], l5: [62, 44] };
    const B = new Builder(...sizes[id]);
    def.build(B);
    return B;
  };
})(window.HK);
