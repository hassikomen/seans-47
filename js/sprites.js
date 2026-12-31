'use strict';
/* ==========================================================================
   SEANS 47 — sprites.js
   Elle yazılmış piksel sanatı: oyuncu (8 yön), yankılar, Ela, Dr. Aras, Keder.
   ========================================================================== */
(function (HK) {
  const PAL = (HK.PAL = {
    K: '#07070a', k: '#15141a', d: '#2a2830', g: '#4a4750', G: '#77737a', w: '#b9b4a6', W: '#e8e3d4',
    s: '#b39884', S: '#866d60', h: '#221a17', H: '#3b2d25', r: '#53131a', R: '#86222a',
    y: '#9d7b22', Y: '#d4ac3a', c: '#232b39', C: '#333f54', b: '#495873', p: '#191b22', P: '#2b2f3b',
    e: '#7f978e', E: '#a9c0b2', m: '#3a2b22', M: '#5a4330',
  });

  /** Dize sanatından tuval üretir. '.' ve ' ' şeffaftır. */
  function art(rows, pal = PAL) {
    const w = Math.max(...rows.map((r) => r.length));
    const c = HK.canvas(w, rows.length);
    rows.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) {
        const col = pal[r[x]];
        if (col) { c.g.fillStyle = col; c.g.fillRect(x, y, 1, 1); }
      }
    });
    return c;
  }
  /** Opak piksellerin çevresine 1 piksellik koyu hat ekler. */
  function outline(src, color = '#050507') {
    const c = HK.canvas(src.width + 2, src.height + 2);
    const sil = tint(src, color);
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) c.g.drawImage(sil, dx, dy);
    c.g.drawImage(src, 1, 1);
    return c;
  }
  function tint(src, color) {
    const c = HK.canvas(src.width, src.height);
    c.g.drawImage(src, 0, 0);
    c.g.globalCompositeOperation = 'source-in';
    c.g.fillStyle = color;
    c.g.fillRect(0, 0, src.width, src.height);
    return c;
  }
  function flip(src) {
    const c = HK.canvas(src.width, src.height);
    c.g.translate(src.width, 0);
    c.g.scale(-1, 1);
    c.g.drawImage(src, 0, 0);
    return c;
  }
  HK.Art = { art, outline, tint, flip };

  /* ---- Oyuncu ----------------------------------------------------------- */
  const HEAD = {
    S: ['..hhhh..', '.hHHhhh.', 'hHhhhhhh', 'hhsssshh', 'hsKssKsh', '.ssssss.', '.SssssS.', '..SSSS..'],
    SE: ['..hhhh..', '.hhHHhh.', 'hhhHhhhh', 'hhhsssss', 'hhssKsKs', '.hssssss', '..ssssS.', '...SSS..'],
    E: ['..hhhh..', '.hhHHhh.', 'hhHhhhhh', 'hhhhhsss', 'hhhhssKs', '.hhSssss', '..hssss.', '...SSS..'],
    NE: ['..hhhh..', '.hhHHhh.', 'hhHHhhhh', 'hhhhhhhs', 'hhhhhhss', '.hhhhhSs', '..hhhhS.', '...SSS..'],
    N: ['..hhhh..', '.hHHhhh.', 'hHHhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.', '..SSSS..'],
  };
  const TORSO = {
    S: ['..RRRRRR..', '.bRRRRRRc.', 'bCCbRRcccc', 'CCCcrRcccc', 'CCCccrcccc', 'CCCcKKcccc', '.CCcccccc.', '.CCcKKccc.'],
    SE: ['..RRRRRR..', '.bCRRRRRc.', 'bCCCbRRccc', 'CCCCccrRcc', 'CCCcccKrcc', '.CCcccKccc', '.CCccccKc.', '.CCcccccc.'],
    E: ['..RRRRR.', '.bRRRRRr', '.bCCcrR.', '.CCcccr.', '.CCcccc.', '.CCcccc.', '.CCcccc.', '.CCccccc'],
    NE: ['..RRRRRR..', '.bCCRRRRc.', 'bCCCCCcccc', 'CCCCKccccc', 'CCCCKccccc', '.CCCKcccc.', '.CCCKcccc.', '.CCCccccc.'],
    N: ['..RRRRRR..', '.bCRRRRcc.', 'bCCCrRcccc', 'CCCCcrcccc', 'CCCCcKcccc', 'CCCCcKcccc', '.CCCcKccc.', '.CCCcKccc.'],
  };
  const LEGS_F = [
    ['.ppPPpp.', '.pp..pp.', '.pp..pp.', '.pp..pp.', '.KK..KK.'],
    ['.ppPPpp.', '.pp..pp.', '.pp..KK.', '.PP.....', '.KK.....'],
    ['.ppPPpp.', '..pppp..', '..pppp..', '..pp.p..', '..KK.K..'],
    ['.ppPPpp.', '.pp..pp.', '.KK..pp.', '.....PP.', '.....KK.'],
    ['.ppPPpp.', '..pppp..', '..pppp..', '..p.pp..', '..K.KK..'],
  ];
  const LEGS_S = [
    ['..pppp..', '..ppPp..', '..pp.p..', '..pp.p..', '..KKKKK.'],
    ['..pppp..', '.pp.PPp.', '.pp..PP.', 'pp....PP', 'KK....KK'],
    ['..pppp..', '..pppP..', '...ppP..', '...pp...', '...KKK..'],
    ['..pppp..', '.PP.ppp.', '.PP..pp.', 'PP....pp', 'KK....KK'],
    ['..pppp..', '..Pppp..', '...Ppp..', '...pp...', '...KKK..'],
  ];
  // frame 0 = dur, 1..4 = yürüyüş döngüsü
  const player = (HK.Sprites = {}).player = {};
  for (const view of ['S', 'SE', 'E', 'NE', 'N']) {
    player[view] = [];
    for (let f = 0; f < 5; f++) {
      const c = HK.canvas(14, 23);
      const legs = view === 'S' || view === 'N' ? LEGS_F[f] : LEGS_S[f];
      const bob = f === 2 || f === 4 ? -1 : 0;
      c.g.drawImage(art(legs), 3, 17);
      const t = art(TORSO[view]);
      c.g.drawImage(t, Math.floor((14 - t.width) / 2), 9 + bob);
      c.g.drawImage(art(HEAD[view]), 3, 1 + bob);
      player[view][f] = outline(c);
    }
  }
  for (const [from, to] of [['SE', 'SW'], ['E', 'W'], ['NE', 'NW']]) player[to] = player[from].map(flip);
  const VIEWS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  HK.Sprites.viewFor = (angle) => VIEWS[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];

  /* ---- Yankılar ---------------------------------------------------------- */
  function frames(list, pal) {
    const right = list.map((r) => outline(art(r, pal)));
    return { right, left: right.map(flip), white: right.map((c) => tint(c, '#f4efe0')), whiteL: right.map((c) => flip(tint(c, '#f4efe0'))) };
  }

  const shadowTop = ['....KKKK....', '...KkkkkK...', '...KkkkkK...', '...KWkkWK...', '...KkkkkK...', '....KkkK....',
    '..KKkkkkKK..', '.KkkdkkdkkK.', '.Kk.kkkk.kK.', '.Kk.kdkk.kK.', '.Kk.kkkk.kK.', '.k..kkkk..k.', '.k..kkdk..k.', '.k..kkkk..k.'];
  HK.Sprites.shadow = frames([
    shadowTop.concat(['....kk.kk...', '....kk.kk...', '....kk.kk...', '...kk...kk..', '...kk...kk..', '...KK...KK..']),
    shadowTop.concat(['....kkkk....', '....kk.kk...', '...kk..kk...', '...kk...kk..', '..kk....kk..', '..KK....KK..']),
    shadowTop.concat(['....kk.kk...', '....kkkk....', '....kkkk....', '....kkk.....', '....kkk.....', '....KKKK....']),
    shadowTop.concat(['....kkkk....', '...kk.kk....', '...kk..kk...', '..kk....kk..', '..kk....kk..', '..KK....KK..']),
  ]);

  const crawlTop = ['....kkkkkk........', '..kkgggggGkk......', '.kgggGGGGgggk.....', 'kggGGgggggggkkkk..', 'kgggggggggkggggk..',
    'kgg.kgggk..kgRgRk.', 'kg..kgg.....kgggk.', 'kg.kgg......kWrWk.'];
  HK.Sprites.crawler = frames([
    crawlTop.concat(['kk.kg.......krrk..', '..kg.kg....kg.kk..', '.kg...kg..kg......', '.G....G...G.......']),
    crawlTop.concat(['kk.kg.......krrk..', '.kg..kg....kgkk...', '.kg..kg...kg......', '..G..G....G.......']),
    crawlTop.concat(['kkkg........krrk..', '.kg.kg.....kg.kk..', 'kg...kg.....kg....', 'G.....G......G....']),
    crawlTop.concat(['kk.kg.......krrk..', '..kgkg.....kgkk...', '..kgkg....kg......', '...GG.....G.......']),
  ]);

  const knownTop = ['....hhhh....', '...hhhhhh...', '...hGgGgh...', '...hgGgGh...', '...hwGgwh...', '....wwww....', '..wwwwwwww..',
    '.wwGwwwwGww.', '.ww.wwww.ww.', '.ww.wwww.ww.', '.ww.wGww.ww.', '.s..wwww..s.', '....wwww....', '...wwwwww...', '...wwGwww...', '..wwwwwwww..'];
  HK.Sprites.known = frames([
    knownTop.concat(['..wwwwwwww..', '...s....s...', '...s....s...', '...K....K...']),
    knownTop.concat(['.wwwwwwwww..', '...s....s...', '..s.....s...', '..K.....K...']),
    knownTop.concat(['..wwwwwwww..', '....s..s....', '....s..s....', '....K..K....']),
    knownTop.concat(['..wwwwwwwww.', '...s....s...', '...s.....s..', '...K.....K..']),
  ]);

  const hornTop = ['....gggggg....', '..ggGGGGGGgg..', '.gGGggggggGGg.', '.gGggkkkkggGg.', 'gGggkkKKkkggGg', 'gGggkKrrKkggGg',
    'gGggkkKKkkggGg', '.gGggkkkkggGg.', '.gGGggggggGGg.', '..ggGGGGGGgg..', '....gggggg....', '......kk......', '....kddddk....',
    '...kddddddk...', '..kd.dddd.dk..', '..kd.dddd.dk..', '.kd..dddd..dk.'];
  HK.Sprites.listener = frames([
    hornTop.concat(['.d...dd.dd..d.', '....dd...dd...', '....dd...dd...', '...kk.....kk..']),
    hornTop.concat(['.d...dddd...d.', '....dd..dd....', '...dd....dd...', '..kk......kk..']),
    hornTop.concat(['.d...dd.dd..d.', '.....dd.dd....', '.....dd.dd....', '.....kk.kk....']),
    hornTop.concat(['.d...dddd...d.', '....dd..dd....', '....dd....dd..', '....kk.....kk.']),
  ]);

  /* ---- Ela ve Dr. Aras -------------------------------------------------- */
  const elaTop = ['....yyyy....', '...yYYYYy...', '..yYssssYy..', '..yYsKsKYy..', '..yYssssYy..', '...yYSSYy...', '..yYYYYYYy..',
    '.yYYyYYyYYy.', '.sy.YYYY.ys.', '....YyYY....', '...yYYYYy...', '...yyyyyy...'];
  HK.Sprites.ela = frames([
    elaTop.concat(['....p..p....', '....R..R....']),
    elaTop.concat(['...p....p...', '...R....R...']),
  ]);
  const docTop = ['....hhhh....', '...hhhhhh...', '..hhsssshh..', '..hhKssKhh..', '..hhssssh...', '..hh.ss.h...', '..WWWrrWWW..',
    '.WWwWrrWwWW.', '.Ww.WddW.wW.', '.Ww.WddW.wW.', '.Ww.WddW.wW.', '.s..WddW..s.', '....WwwW....', '....WwwW....'];
  HK.Sprites.doctor = frames([docTop.concat(['....pp.pp...', '....pp.pp...', '....pp.pp...', '....KK.KK...'])]);

  /* ---- Keder (son bölüm varlığı) — her karede yeniden çizilir ----------- */
  HK.Sprites.drawGrief = function (g, x, y, t, flash, weak) {
    const body = flash ? '#e8e3d4' : '#06060a';
    g.fillStyle = flash ? '#86222a' : '#4a3f5a';
    for (let i = -1; i < 46; i++) {
      const k = Math.max(0, i) / 46;
      const half = 5.5 + k * k * 15 + Math.sin(t * 2.3 + i * 0.35) * (1 + k * 3) + (HK.hash(i, Math.floor(t * 14)) < 0.12 ? 3 : 0);
      const off = Math.sin(t * 1.4 + i * 0.12) * (2 - k * 2);
      g.fillRect(Math.round(x - half + off), Math.round(y - 46 + i), Math.round(half * 2), 1);
    }
    g.fillStyle = body;
    for (let i = 0; i < 46; i++) {
      const k = i / 46;
      const half = 4 + k * k * 15 + Math.sin(t * 2.3 + i * 0.35) * (1 + k * 3);
      const off = Math.sin(t * 1.4 + i * 0.12) * (2 - k * 2);
      g.fillRect(Math.round(x - half + off), Math.round(y - 46 + i), Math.round(half * 2), 1);
    }
    // uzun kollar
    g.fillStyle = flash ? '#fff' : '#6a5a7a';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 30; i++) {
        const k = i / 30;
        const ax = x + side * (7 + Math.sin(t * 2 + side) * 6 * k + k * 14);
        const ay = y - 34 + k * 30 + Math.sin(t * 3 + i * 0.2 + side) * 2;
        g.fillRect(Math.round(ax), Math.round(ay), 2, 2);
      }
      g.fillStyle = '#b9b4a6';
      const hx = x + side * (21 + Math.sin(t * 2 + side) * 6);
      for (let f = 0; f < 3; f++) g.fillRect(Math.round(hx + side * f * 2 - side * 2), Math.round(y - 4 + (f % 2)), 1, 4);
      g.fillStyle = flash ? '#fff' : '#6a5a7a';
    }
    // maske yüz
    const my = Math.round(y - 41 + Math.sin(t * 1.7) * 1.5);
    g.fillStyle = '#c9c4b4';
    g.fillRect(Math.round(x - 4), my, 8, 9);
    g.fillRect(Math.round(x - 3), my + 9, 6, 2);
    g.fillStyle = '#08080b';
    g.fillRect(Math.round(x - 3), my + 3, 2, 2);
    g.fillRect(Math.round(x + 1), my + 3, 2, 2);
    g.fillRect(Math.round(x - 1), my + 8, 2, 1);
    g.fillStyle = weak ? '#d4ac3a' : '#86222a';
    const tear = Math.floor(t * 9) % 7;
    g.fillRect(Math.round(x - 3), my + 5, 1, 2 + tear);
    g.fillRect(Math.round(x + 2), my + 5, 1, 2 + ((tear + 3) % 7));
  };
})(window.HK);
