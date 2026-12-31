'use strict';
/* ==========================================================================
   SEANS 47 — tiles.js
   Karo özellikleri ve bölüm temalarına göre zemin/duvar boyaması.
   Zemin ve duvarlar bölüm açılırken tek bir tuvale bir kez çizilir.
   ========================================================================== */
(function (HK) {
  const T = HK.T;
  //            katı   opak   dışarı  yüzey
  const mk = (solid, opaque, outdoor, surface) => ({ solid, opaque, outdoor, surface });
  HK.TILES = {
    ' ': mk(true, true, false, 'soft'),
    '#': mk(true, true, false, 'soft'),
    '.': mk(false, false, false, 'wood'),
    ',': mk(false, false, false, 'stone'),
    ';': mk(false, false, false, 'soft'),
    ':': mk(false, false, false, 'metal'),
    's': mk(false, false, true, 'stone'),
    '_': mk(false, false, true, 'wet'),
    '-': mk(false, false, true, 'wet'),
    '|': mk(false, false, true, 'wet'),
    '=': mk(false, false, true, 'wet'),
    '~': mk(false, false, true, 'wet'),
    'g': mk(false, false, true, 'soft'),
    'B': mk(true, true, false, 'stone'),
    'F': mk(true, false, true, 'metal'),
    'G': mk(true, false, false, 'stone'),
    'o': mk(false, false, false, 'stone'),
    'V': mk(true, false, false, 'soft'),
  };

  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function speck(g, x, y, tx, ty, color, n, salt) {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      g.fillRect(x + ((HK.hash(tx, ty, salt + i) * T) | 0), y + ((HK.hash(ty, tx, salt + i + 50) * T) | 0), 1, 1);
    }
  }
  const pickShade = (arr, tx, ty, s = 0) => arr[(HK.hash(tx, ty, s) * arr.length) | 0];

  /* ---- Zeminler --------------------------------------------------------- */
  const floors = {
    wood(g, x, y, tx, ty, pal) {
      for (let r = 0; r < 4; r++) {
        const row = ty * 4 + r, off = (HK.hash(row, 0, 2) * 48) | 0;
        for (let i = 0; i < T; i++) {
          const plank = Math.floor((tx * T + i + off) / 48);
          R(g, pickShade(pal, plank, row, 3), x + i, y + r * 4, 1, 4);
          if ((tx * T + i + off) % 48 === 0) R(g, '#140f0c', x + i, y + r * 4, 1, 4);
        }
        R(g, '#17110d', x, y + r * 4 + 3, T, 1);
      }
      speck(g, x, y, tx, ty, '#1b140f', 4, 10);
      speck(g, x, y, tx, ty, '#46362a', 2, 20);
    },
    slab(g, x, y, tx, ty, base, line, dirt) {
      R(g, pickShade(base, tx >> 1, ty >> 1, 4), x, y, T, T);
      if (tx % 2 === 0) R(g, line, x, y, 1, T);
      if (ty % 2 === 0) R(g, line, x, y, T, 1);
      speck(g, x, y, tx, ty, dirt[0], 9, 30);
      speck(g, x, y, tx, ty, dirt[1], 4, 40);
    },
    checker(g, x, y, tx, ty, a, b, grime) {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        R(g, (i + j + tx * 2 + ty * 2) % 2 ? a : b, x + i * 8, y + j * 8, 8, 8);
      }
      speck(g, x, y, tx, ty, grime, 7, 60);
      if (HK.hash(tx, ty, 71) < 0.08) { R(g, grime, x + 3, y + 5, 7, 1); R(g, grime, x + 9, y + 6, 4, 1); R(g, grime, x + 12, y + 7, 1, 4); }
      if (HK.hash(tx, ty, 72) < 0.035) speck(g, x, y, tx, ty, '#3a1a1a', 24, 80);
    },
    asphalt(g, x, y, tx, ty) {
      R(g, '#1b1d21', x, y, T, T);
      speck(g, x, y, tx, ty, '#25282d', 16, 1);
      speck(g, x, y, tx, ty, '#121316', 14, 2);
      speck(g, x, y, tx, ty, '#3a3e45', 2, 3);
      if (HK.hash(tx, ty, 5) < 0.06) { let cx = x + 2, cy = y + 3; for (let i = 0; i < 12; i++) { R(g, '#0c0d0f', cx, cy, 1, 1); cx += 1; cy += HK.hash(tx + i, ty, 6) > 0.5 ? 1 : 0; } }
    },
    grate(g, x, y) {
      R(g, '#0b0d10', x, y, T, T);
      for (let i = 0; i < T; i += 4) { R(g, '#2c323a', x + i, y, 2, T); R(g, '#454e58', x, y + i, T, 1); }
      R(g, '#1a1e23', x, y, T, 1); R(g, '#1a1e23', x, y, 1, T);
    },
    carpet(g, x, y, tx, ty, base, a, b) {
      R(g, base, x, y, T, T);
      speck(g, x, y, tx, ty, a, 22, 7);
      speck(g, x, y, tx, ty, b, 12, 9);
    },
    puddle(g, x, y, tx, ty, isWater) {
      floors.asphalt(g, x, y, tx, ty);
      const n = (dx, dy) => isWater(tx + dx, ty + dy);
      const x0 = n(-1, 0) ? 0 : 3, x1 = n(1, 0) ? T : T - 3, y0 = n(0, -1) ? 0 : 3, y1 = n(0, 1) ? T : T - 4;
      R(g, '#10161f', x + x0, y + y0, x1 - x0, y1 - y0);
      R(g, '#10161f', x + x0 + 2, y + y0 - 1, x1 - x0 - 4, y1 - y0 + 2);
      R(g, '#2b3747', x + x0 + 2, y + y0 + 2, 4, 1);
      R(g, '#1e2734', x + 6, y + 10, 6, 1);
    },
  };

  /** Temalar: her karo karakteri için boyama. */
  const THEMES = {
    apartment: {
      '.': (g, x, y, tx, ty) => floors.wood(g, x, y, tx, ty, ['#33271e', '#2e231b', '#382b21', '#2a2019']),
      ',': (g, x, y, tx, ty) => floors.checker(g, x, y, tx, ty, '#54564f', '#3d3f3a', '#2a2b26'),
      ';': (g, x, y, tx, ty) => floors.carpet(g, x, y, tx, ty, '#2a1c20', '#3a272c', '#1c1316'),
      wall: { top: '#17131a', edge: '#3a3038', face: '#463c36', face2: '#3b322d', trim: '#1f1813', kind: 'paper' },
    },
    streets: {
      's': (g, x, y, tx, ty) => floors.slab(g, x, y, tx, ty, ['#32333a', '#2d2e34', '#36373d'], '#1c1d21', ['#24252a', '#45464e']),
      '.': (g, x, y, tx, ty) => floors.wood(g, x, y, tx, ty, ['#2c2620', '#27211c', '#312a23']),
      ',': (g, x, y, tx, ty) => floors.checker(g, x, y, tx, ty, '#4a4b46', '#35362f', '#22231f'),
      '_': floors.asphalt,
      '-': (g, x, y, tx, ty) => { floors.asphalt(g, x, y, tx, ty); if (tx % 3 !== 2) { R(g, '#7a6a32', x, y + 7, T, 2); speck(g, x, y + 7 - 7, tx, ty, '#1b1d21', 8, 90); } },
      '|': (g, x, y, tx, ty) => { floors.asphalt(g, x, y, tx, ty); if (ty % 3 !== 2) { R(g, '#7a6a32', x + 7, y, 2, T); speck(g, x, y, tx, ty, '#1b1d21', 8, 90); } },
      '=': (g, x, y, tx, ty) => { floors.asphalt(g, x, y, tx, ty); R(g, '#77756c', x + 1, y + 2, T - 2, 5); R(g, '#77756c', x + 1, y + 10, T - 2, 5); speck(g, x, y, tx, ty, '#1b1d21', 18, 91); },
      '~': (g, x, y, tx, ty, w) => floors.puddle(g, x, y, tx, ty, (a, b) => w.char(a, b) === '~'),
      'g': (g, x, y, tx, ty) => { R(g, '#1a1d16', x, y, T, T); speck(g, x, y, tx, ty, '#2e3222', 20, 3); speck(g, x, y, tx, ty, '#0f110c', 14, 4); speck(g, x, y, tx, ty, '#4a4628', 3, 5); },
      wall: { top: '#14151a', edge: '#383a42', face: '#3d2a28', face2: '#332321', trim: '#17100f', kind: 'brick' },
    },
    hospital: {
      '.': (g, x, y, tx, ty) => floors.checker(g, x, y, tx, ty, '#59655e', '#49544e', '#2f3833'),
      ',': (g, x, y, tx, ty) => floors.slab(g, x, y, tx, ty, ['#3a4440', '#36403c'], '#222a27', ['#2a322f', '#4b5752']),
      ';': (g, x, y, tx, ty) => floors.carpet(g, x, y, tx, ty, '#28332f', '#344039', '#1d2522'),
      wall: { top: '#121816', edge: '#46544d', face: '#7a877f', face2: '#4d655a', trim: '#26312c', kind: 'tile' },
    },
    facility: {
      '.': (g, x, y, tx, ty) => floors.slab(g, x, y, tx, ty, ['#252a31', '#22272e', '#282e35'], '#12151a', ['#1b1f25', '#333b44']),
      ',': (g, x, y, tx, ty) => floors.checker(g, x, y, tx, ty, '#2c3038', '#23262d', '#171a1f'),
      ':': floors.grate,
      ';': (g, x, y, tx, ty) => floors.carpet(g, x, y, tx, ty, '#2a1418', '#391b20', '#1c0d10'),
      wall: { top: '#0c0e12', edge: '#414a55', face: '#39414b', face2: '#2b323b', trim: '#15181d', kind: 'panel' },
    },
    signal: {
      'o': (g, x, y, tx, ty) => {
        R(g, '#0d0d11', x, y, T, T);
        if (tx % 3 === 0) R(g, '#25252d', x, y, 1, T);
        if (ty % 3 === 0) R(g, '#25252d', x, y, T, 1);
        speck(g, x, y, tx, ty, '#3b3b45', 3, 8);
        speck(g, x, y, tx, ty, '#000', 9, 12);
      },
      '.': (g, x, y, tx, ty) => floors.wood(g, x, y, tx, ty, ['#33271e', '#2e231b', '#382b21']),
      '_': floors.asphalt,
      '=': (g, x, y, tx, ty) => { floors.asphalt(g, x, y, tx, ty); R(g, '#a9a79c', x + 1, y + 2, T - 2, 5); R(g, '#a9a79c', x + 1, y + 10, T - 2, 5); speck(g, x, y, tx, ty, '#1b1d21', 18, 91); },
      wall: { top: '#050507', edge: '#8a867a', face: '#141419', face2: '#0e0e12', trim: '#050507', kind: 'static' },
    },
  };
  HK.THEMES = THEMES;

  /* ---- Duvarlar --------------------------------------------------------- */
  const isWallish = (w, x, y) => { const c = w.char(x, y); return c === '#' || c === ' ' || c === 'B' || c === 'G'; };

  function wall(g, x, y, tx, ty, w, style, c) {
    const below = !isWallish(w, tx, ty + 1) && w.char(tx, ty + 1) !== 'V';
    R(g, style.top, x, y, T, T);
    speck(g, x, y, tx, ty, '#000', 5, 100);
    // üst yüzün zemine bakan kenarları
    if (!isWallish(w, tx - 1, ty)) R(g, style.edge, x, y, 2, T);
    if (!isWallish(w, tx + 1, ty)) R(g, style.edge, x + T - 2, y, 2, T);
    if (!isWallish(w, tx, ty - 1)) R(g, style.edge, x, y, T, 2);
    if (!below) return;
    const fy = y + 4;
    const facade = c === 'B';
    R(g, style.edge, x, fy - 1, T, 1);
    R(g, style.face, x, fy, T, 12);
    if (style.kind === 'paper') {
      for (let i = 1; i < T; i += 4) R(g, style.face2, x + i, fy, 2, 9);
      R(g, style.trim, x, fy + 9, T, 3);
      if (HK.hash(tx, ty, 3) < 0.18) { R(g, '#2f2a22', x + 4, fy + 1, 5, 6); speck(g, x, fy - 3, tx, ty, '#5b5142', 6, 4); }
    } else if (style.kind === 'brick') {
      for (let r = 0; r < 4; r++) {
        R(g, style.trim, x, fy + r * 3 + 2, T, 1);
        for (let i = (r % 2) * 4; i < T; i += 8) R(g, style.trim, x + i, fy + r * 3, 1, 2);
      }
      speck(g, x, fy - 2, tx, ty, style.face2, 14, 5);
    } else if (style.kind === 'tile') {
      R(g, style.face2, x, fy + 5, T, 7);
      for (let i = 0; i < T; i += 5) R(g, style.trim, x + i, fy + 5, 1, 7);
      R(g, style.trim, x, fy + 4, T, 1); R(g, style.trim, x, fy + 10, T, 2);
      if (HK.hash(tx, ty, 6) < 0.14) R(g, '#4a2226', x + 3 + ((HK.hash(tx, ty, 7) * 9) | 0), fy + 2, 2, 8);
    } else if (style.kind === 'panel') {
      R(g, style.face2, x, fy + 6, T, 6); R(g, style.trim, x, fy, 1, 12); R(g, style.trim, x, fy + 10, T, 2);
      R(g, '#5a646f', x + 3, fy + 2, 1, 1); R(g, '#5a646f', x + T - 4, fy + 2, 1, 1);
      if (HK.hash(tx, ty, 9) < 0.12) { R(g, '#07070a', x + 4, fy + 4, 8, 4); for (let i = 0; i < 4; i++) R(g, '#3a424c', x + 5 + i * 2, fy + 5, 1, 2); }
    } else {
      speck(g, x, fy - 2, tx, ty, '#5a5a66', 12, 11);
      speck(g, x, fy - 2, tx, ty, '#c9c4b4', 2, 12);
    }
    R(g, '#000', x, y + T - 1, T, 1);
    if (facade) {
      // bina cephesi: karanlık pencereler, bazıları soluk sarı
      if (tx % 3 === 1) {
        R(g, '#07070a', x + 3, fy + 1, 10, 9);
        const lit = HK.hash(tx, ty, 15) < 0.12;
        R(g, lit ? '#6a5520' : '#141c24', x + 4, fy + 2, 8, 7);
        R(g, '#07070a', x + 7, fy + 2, 1, 7);
        if (HK.hash(tx, ty, 16) < 0.25) { R(g, '#3a2b22', x + 3, fy + 4, 10, 2); R(g, '#3a2b22', x + 4, fy + 7, 9, 1); }
      }
    }
  }

  /** Bütün bölümü tek tuvale boyar. */
  HK.paintLevel = function (world, themeName) {
    const theme = THEMES[themeName];
    const c = HK.canvas(world.w * T, world.h * T);
    const g = c.g;
    R(g, '#020203', 0, 0, c.width, c.height);
    for (let ty = 0; ty < world.h; ty++) for (let tx = 0; tx < world.w; tx++) {
      const ch = world.char(tx, ty), x = tx * T, y = ty * T;
      if (ch === ' ' || ch === 'V') continue;
      if (ch === '#' || ch === 'B') { wall(g, x, y, tx, ty, world, theme.wall, ch); continue; }
      if (ch === 'F' || ch === 'G') {
        const under = (theme.s || theme[','] || theme['.']);
        under(g, x, y, tx, ty, world);
        if (ch === 'F') {
          R(g, '#07070a', x, y + 2, T, 1); R(g, '#565a63', x, y + 1, T, 1);
          for (let i = 2; i < T; i += 5) { R(g, '#07070a', x + i + 1, y, 1, 14); R(g, '#4a4e57', x + i, y, 1, 13); }
          R(g, '#565a63', x, y + 10, T, 1);
        } else {
          R(g, '#07070a', x, y, T, T); R(g, '#1c2a30', x + 1, y + 1, T - 2, T - 3); R(g, '#3b525a', x + 3, y + 2, 1, 7); R(g, '#2b3d44', x + 5, y + 2, 1, 4);
        }
        continue;
      }
      const paint = theme[ch] || theme['.'] || theme.o;
      paint(g, x, y, tx, ty, world);
    }
    // duvar diplerine gölge
    for (let ty = 1; ty < world.h; ty++) for (let tx = 0; tx < world.w; tx++) {
      const ch = world.char(tx, ty), info = HK.TILES[ch];
      if (info.solid) continue;
      const x = tx * T, y = ty * T;
      if (isWallish(world, tx, ty - 1)) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y, T, 3); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, y + 3, T, 3); }
      if (isWallish(world, tx - 1, ty)) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y, 3, T); }
      if (isWallish(world, tx + 1, ty)) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + T - 3, y, 3, T); }
    }
    return c;
  };
})(window.HK);
