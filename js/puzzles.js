'use strict';
/* ==========================================================================
   SEANS 47 — puzzles.js
   Bulmaca ekranları: tuş takımı, şalter panosu, frekans ayarı, seçim.
   ========================================================================== */
(function (HK) {
  let W, H;
  HK.onSize(() => ({ W, H } = HK));
  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const inside = (m, x, y, w, h) => m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;
  const veil = (g) => R(g, 'rgba(2,2,4,0.88)', 0, -HK.oy, W, H);
  const shift = () => (W < 400 ? (W - 480) / 2 : 0); // 480'e göre çizilen pano ortalanır

  const P = (HK.Puzzles = {
    keypad(title, code, onSolve) {
      let entry = '', flash = 0, bad = false, sel = 4;
      const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'SİL', '0', 'GİR'];
      const cell = (i) => [W / 2 - 58 + (i % 3) * 40, 92 + Math.floor(i / 3) * 30, 36, 26];
      const press = (k) => {
        if (flash > 0) return;
        if (k === 'SİL') { entry = entry.slice(0, -1); HK.Audio.play('key', 0.7); return; }
        if (k === 'GİR') return submit();
        if (entry.length >= code.length) return;
        entry += k; HK.Audio.play('key');
        if (entry.length === code.length) submit();
      };
      const submit = () => {
        if (entry === code) { flash = 0.6; bad = false; HK.Audio.play('ok'); }
        else { flash = 0.6; bad = true; HK.Audio.play('deny'); }
      };
      HK.UI.push({
        name: 'keypad', pausesGame: true, puzzle: { code },
        update(dt) {
          const I = HK.Input, m = I.mouse;
          if (flash > 0) {
            flash -= dt;
            if (flash <= 0) { if (bad) entry = ''; else { HK.UI.pop(); onSolve(); } }
            return;
          }
          if (I.pressed('Escape')) return HK.UI.pop();
          for (const ch of I.typed) if (ch >= '0' && ch <= '9') press(ch);
          if (I.pressed('Backspace')) press('SİL');
          if (I.pressed('Enter')) press('GİR');
          if (I.pressed('ArrowLeft')) sel = (sel + 11) % 12;
          if (I.pressed('ArrowRight')) sel = (sel + 1) % 12;
          if (I.pressed('ArrowUp')) sel = (sel + 9) % 12;
          if (I.pressed('ArrowDown')) sel = (sel + 3) % 12;
          if (I.pressed('Space', 'KeyE')) press(KEYS[sel]);
          KEYS.forEach((k, i) => { if (inside(m, ...cell(i))) { if (m.moved) sel = i; if (m.hit) press(k); } });
        },
        draw(g) {
          veil(g);
          HK.UI.panel(g, W / 2 - 80, 24, 160, 208);
          HK.Font.draw(g, title, W / 2, 34, { align: 'center', color: '#e8e3d4' });
          R(g, '#06100a', W / 2 - 58, 50, 116, 30);
          const col = flash > 0 ? (bad ? '#c4343c' : '#8fe0a0') : '#5fb474';
          let s = '';
          for (let i = 0; i < code.length; i++) s += (entry[i] || '_') + ' ';
          HK.Font.draw(g, s.trim(), W / 2, 60, { align: 'center', color: col, scale: 2 });
          KEYS.forEach((k, i) => {
            const [x, y, w, h] = cell(i);
            HK.UI.panel(g, x, y, w, h, i === sel);
            HK.Font.draw(g, k, x + w / 2, y + 10, { align: 'center', color: i === sel ? '#e8e3d4' : '#8a867a' });
          });
          HK.Font.draw(g, '[ESC] vazgeç', W / 2, 248, { align: 'center', color: '#77737a' });
        },
      });
    },

    switches(title, target, onSolve) {
      const state = [false, false, false, false];
      let sel = 0, done = 0;
      const NAMES = ['BİR', 'İKİ', 'ÜÇ', 'DÖRT'];
      const flip = (i) => {
        if (done) return;
        state[i] = !state[i]; HK.Audio.play('switch');
        if (state.every((v, j) => v === target[j])) { done = 0.9; HK.Audio.play('power'); }
      };
      HK.UI.push({
        name: 'switches', pausesGame: true, puzzle: { target, state },
        update(dt) {
          const I = HK.Input, m = I.mouse;
          if (done) { done -= dt; if (done <= 0) { HK.UI.pop(); onSolve(); } return; }
          if (I.pressed('Escape')) return HK.UI.pop();
          if (I.pressed('ArrowLeft', 'KeyA')) sel = (sel + 3) % 4;
          if (I.pressed('ArrowRight', 'KeyD')) sel = (sel + 1) % 4;
          if (I.pressed('Space', 'Enter', 'KeyE', 'KeyW', 'KeyS', 'ArrowUp', 'ArrowDown')) flip(sel);
          for (let i = 0; i < 4; i++) {
            if (I.pressed('Digit' + (i + 1))) flip(i);
            if (inside(m, W / 2 - 108 + i * 56, 80, 48, 100)) { if (m.moved) sel = i; if (m.hit) flip(i); }
          }
        },
        draw(g) {
          veil(g);
          HK.UI.panel(g, W / 2 - 126, 36, 252, 190);
          HK.Font.draw(g, title, W / 2, 48, { align: 'center', color: '#e8e3d4' });
          for (let i = 0; i < 4; i++) {
            const x = W / 2 - 108 + i * 56;
            HK.UI.panel(g, x, 80, 48, 100, i === sel);
            R(g, '#07070a', x + 20, 92, 8, 56);
            const hy = state[i] ? 90 : 134;
            R(g, '#b9b4a6', x + 14, hy, 20, 14); R(g, '#77737a', x + 14, hy + 10, 20, 4);
            R(g, state[i] ? '#d4ac3a' : '#3a2a10', x + 20, 156, 8, 6);
            HK.Font.draw(g, NAMES[i], x + 24, 168, { align: 'center', color: '#8a867a' });
          }
          HK.Font.draw(g, done ? 'Asansöre güç geldi.' : 'A/D seç · E çevir · [ESC] vazgeç', W / 2, 204, { align: 'center', color: done ? '#8fe0a0' : '#77737a' });
        },
      });
    },

    /** Üç kadranla dalga biçimini hedefe oturtma. */
    frequency(onSolve) {
      const target = [7, 4, 2], val = [2, 8, 6];
      const NAMES = ['FREKANS', 'GENLİK', 'FAZ'];
      let sel = 0, t = 0, done = 0;
      const wave = (v, x) => Math.sin(x * (0.025 + v[0] * 0.011) + v[2] * 0.62) * (5 + v[1] * 3.2);
      const turn = (i, d) => {
        if (done) return;
        val[i] = (val[i] + d + 10) % 10; HK.Audio.play('key', 0.8);
        if (val.every((v, j) => v === target[j])) { done = 1.4; HK.Audio.play('ok'); HK.Audio.play('static', 0.7); }
      };
      HK.UI.push({
        name: 'frequency', pausesGame: true, puzzle: { target, val },
        update(dt) {
          const I = HK.Input, m = I.mouse;
          t += dt;
          if (done) { done -= dt; if (done <= 0) { HK.UI.pop(); onSolve(); } return; }
          if (I.pressed('Escape')) return HK.UI.pop();
          if (I.pressed('ArrowUp', 'KeyW')) sel = (sel + 2) % 3;
          if (I.pressed('ArrowDown', 'KeyS')) sel = (sel + 1) % 3;
          if (I.pressed('ArrowLeft', 'KeyA')) turn(sel, -1);
          if (I.pressed('ArrowRight', 'KeyD')) turn(sel, 1);
          for (let i = 0; i < 3; i++) {
            const y = 160 + i * 22;
            const mx = m.x - shift();
            if (inside({ x: mx, y: m.y }, 120, y, 240, 18)) {
              if (m.moved) sel = i;
              if (m.hit) turn(i, mx < 240 ? -1 : 1);
              if (m.wheel) turn(i, -m.wheel);
            }
          }
        },
        draw(g) {
          veil(g);
          g.translate(shift(), 0);
          HK.UI.panel(g, W < 400 ? 106 : 100, 16, W < 400 ? 268 : 280, 220);
          HK.Font.draw(g, 'SİNYAL EŞLEŞTİRME', 240, 26, { align: 'center', color: '#e8e3d4' });
          R(g, '#04100a', 116, 42, 248, 100);
          g.fillStyle = '#0d2a18';
          for (let x = 116; x < 364; x += 31) g.fillRect(x, 42, 1, 100);
          for (let y = 42; y < 142; y += 25) g.fillRect(116, y, 248, 1);
          for (let x = 0; x < 246; x++) {
            R(g, '#7a2a30', 117 + x, Math.round(92 + wave(target, x + t * 30)), 1, 2);
            R(g, done ? '#e8e3d4' : '#6fd08a', 117 + x, Math.round(92 + wave(val, x + t * 30)), 1, 2);
          }
          for (let i = 0; i < 3; i++) {
            const y = 160 + i * 22;
            HK.UI.panel(g, 120, y, 240, 18, i === sel);
            HK.Font.draw(g, NAMES[i], 128, y + 6, { color: i === sel ? '#e8e3d4' : '#8a867a' });
            HK.Font.draw(g, '←', 216, y + 6); HK.Font.draw(g, '→', 342, y + 6);
            for (let k = 0; k < 10; k++) R(g, k <= val[i] ? '#d4ac3a' : '#2a2830', 230 + k * 11, y + 5, 8, 8);
          }
          HK.Font.wrap(done ? 'SİNYAL KİLİTLENDİ' : 'Yeşil çizgiyi kırmızının üstüne oturt · [ESC] vazgeç', W < 400 ? 250 : 420).forEach((r, i) => HK.Font.draw(g, r, 240, 248 + i * 12, { align: 'center', color: done ? '#8fe0a0' : '#77737a' }));
        },
      });
    },

    /** options: [{label, desc, locked?: metin, run}] */
    choice(title, options, opts = {}) {
      let sel = 0, t = 0, denied = '';
      const y0 = opts.y || 92;
      const tall = () => (W < 400 ? 48 : 34);
      const box = (i) => { const bw = Math.min(300, W - 12); return [(W - bw) / 2, y0 + i * (tall() + 6), bw, tall()]; };
      const pick = (i) => {
        const o = options[i];
        if (o.locked) { HK.Audio.play('deny'); denied = o.locked; return; }
        HK.Audio.play('uiOk'); HK.UI.pop(); o.run();
      };
      HK.UI.push({
        name: 'choice', pausesGame: true, options,
        update(dt) {
          const I = HK.Input, m = I.mouse;
          t += dt;
          if (opts.cancel && I.pressed('Escape')) return HK.UI.pop();
          if (I.pressed('ArrowUp', 'KeyW')) { sel = (sel + options.length - 1) % options.length; HK.Audio.play('ui'); denied = ''; }
          if (I.pressed('ArrowDown', 'KeyS')) { sel = (sel + 1) % options.length; HK.Audio.play('ui'); denied = ''; }
          for (let i = 0; i < options.length; i++) if (inside(m, ...box(i))) {
            if (m.moved && sel !== i) { sel = i; denied = ''; }
            if (m.hit && t > 0.4) return pick(i);
          }
          if (t > 0.4 && I.pressed('Enter', 'KeyE', 'Space')) pick(sel);
        },
        draw(g) {
          veil(g);
          HK.Font.wrap(title, Math.min(400, W - 16)).forEach((r, i) => HK.Font.draw(g, r, W / 2, 34 + i * 14, { align: 'center', color: '#e8e3d4' }));
          options.forEach((o, i) => {
            const [x, y, w, h] = box(i);
            HK.UI.panel(g, x, y, w, h, i === sel);
            HK.Font.draw(g, o.locked ? o.label + '  (kilitli)' : o.label, W / 2, y + 7, { align: 'center', color: o.locked ? '#4a4750' : i === sel ? '#d4ac3a' : '#c9c4b4' });
            HK.Font.wrap(o.desc, w - 12).forEach((r, j) => HK.Font.draw(g, r, W / 2, y + 21 + j * 12, { align: 'center', color: o.locked ? '#3a3840' : '#77737a' }));
          });
          if (denied) HK.Font.wrap(denied, Math.min(420, W - 16)).forEach((r, i) => HK.Font.draw(g, r, W / 2, y0 + options.length * (tall() + 6) + 10 + i * 12, { align: 'center', color: '#c4545c' }));
        },
      });
    },
  });
  void P;
})(window.HK);
