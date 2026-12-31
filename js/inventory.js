'use strict';
/* ==========================================================================
   SEANS 47 — inventory.js
   Eşya sayımı ve envanter ekranı (eşyalar, belgeler, kasetler).
   ========================================================================== */
(function (HK) {
  let W, H;
  HK.onSize(() => ({ W, H } = HK));
  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  const ICONS = {
    cassette: (g) => { R(g, '#4a4750', 1, 4, 14, 9); R(g, '#c9c4b4', 4, 6, 8, 3); R(g, '#07070a', 5, 7, 1, 1); R(g, '#07070a', 10, 7, 1, 1); },
    pipe: (g) => { for (let i = 0; i < 12; i++) R(g, '#77737a', 2 + i, 12 - i, 2, 2); R(g, '#4a4750', 1, 11, 3, 4); },
    pistol: (g) => { R(g, '#77737a', 2, 4, 12, 4); R(g, '#4a4750', 2, 7, 5, 7); R(g, '#07070a', 7, 8, 3, 2); },
    shotgun: (g) => { R(g, '#77737a', 4, 5, 12, 2); R(g, '#4a4750', 4, 8, 10, 2); R(g, '#5a3426', 0, 6, 5, 5); },
    ammo: (g) => { for (let i = 0; i < 3; i++) { R(g, '#d4ac3a', 3 + i * 4, 6, 3, 7); R(g, '#b39884', 3 + i * 4, 3, 3, 3); } },
    shell: (g) => { for (let i = 0; i < 3; i++) { R(g, '#86222a', 2 + i * 5, 3, 4, 8); R(g, '#d4ac3a', 2 + i * 5, 11, 4, 3); } },
    med: (g) => { R(g, '#c9c4b4', 2, 3, 12, 11); R(g, '#86222a', 7, 5, 2, 7); R(g, '#86222a', 4, 7, 8, 3); },
    key: (g) => { R(g, '#d4ac3a', 2, 5, 5, 5); R(g, '#07070a', 4, 7, 1, 1); R(g, '#d4ac3a', 7, 7, 7, 1); R(g, '#d4ac3a', 11, 8, 1, 3); R(g, '#d4ac3a', 13, 8, 1, 2); },
    fuse: (g) => { R(g, '#c9c4b4', 6, 3, 4, 10); R(g, '#9d7b22', 6, 1, 4, 3); R(g, '#9d7b22', 6, 12, 4, 3); R(g, '#86222a', 7, 6, 2, 4); },
    card: (g) => { R(g, '#86222a', 2, 4, 12, 9); R(g, '#c9c4b4', 3, 6, 4, 4); R(g, '#07070a', 8, 7, 5, 1); R(g, '#07070a', 8, 9, 4, 1); },
    box: (g) => { R(g, '#5a3426', 2, 7, 12, 7); R(g, '#d4ac3a', 3, 8, 10, 1); R(g, '#d4ac3a', 7, 2, 2, 5); R(g, '#d4ac3a', 6, 3, 1, 1); },
    photo: (g) => { R(g, '#e8e3d4', 2, 2, 12, 13); R(g, '#1c2529', 3, 3, 10, 9); R(g, '#d4ac3a', 6, 6, 3, 5); R(g, '#b39884', 7, 5, 2, 2); },
  };
  const iconCache = {};
  HK.icon = (name) => {
    let c = iconCache[name];
    if (!c) { c = iconCache[name] = HK.canvas(16, 16); ICONS[name](c.g); }
    return c;
  };

  const Inv = (HK.Inventory = {
    count(id) { return HK.G.items[id] || 0; },
    has(id) { return Inv.count(id) > 0; },
    add(id, n = 1) { HK.G.items[id] = Inv.count(id) + n; },
    remove(id, n = 1) {
      const left = Inv.count(id) - n;
      if (left > 0) HK.G.items[id] = left; else delete HK.G.items[id];
    },

    open() {
      const F = HK.Font, TABS = ['EŞYALAR', 'BELGELER', 'KASETLER'];
      let tab = 0, sel = 0, msg = '', msgT = 0;
      const list = () => {
        if (tab === 0) return Object.keys(HK.G.items).filter((id) => HK.ITEMS[id]);
        return tab === 1 ? HK.G.docs : HK.G.tapes;
      };
      // yerleşim: yatayda liste ve ayrıntı yan yana, dikeyde alt alta
      const lay = () => (W < 400
        ? { x: 6, lw: 258, rows: 9, hx: 8, rx: W - 8, px: 6, py: 186, pw: 258, ph: 170, msg: 362, foot: 378 }
        : { x: 40, lw: 170, rows: 13, hx: 40, rx: W - 40, px: 222, py: 62, pw: 218, ph: 166, msg: 236, foot: 252 });
      const rowAt = (mx, my) => { const L = lay(); return mx >= L.x && mx < L.x + L.lw && my >= 62 && my < 62 + 13 * L.rows ? Math.floor((my - 62) / 13) : -1; };
      const top = () => { const n = lay().rows; return HK.clamp(sel - n + 1, 0, Math.max(0, list().length - n)); };
      const use = () => {
        const id = list()[sel];
        if (!id) return;
        if (tab === 1) return HK.Dialogue.readDoc(id);
        if (tab === 2) return HK.Dialogue.playTape(id);
        if (id === 'medkit') { msg = HK.G.player.heal() ? 'Yarayı sardın.' : 'Yaralı değilsin.'; msgT = 2; }
        else if (id === 'musicbox') { HK.Audio.lullaby(0.22); msg = 'Ninni çalıyor. Ellerin sözlerini bilmiyor.'; msgT = 3; }
        else if (id === 'pipe' || id === 'pistol' || id === 'shotgun') { HK.G.player.equip(id); msg = HK.ITEMS[id].name + ' elinde.'; msgT = 2; }
        else if (id === 'player_tape') { tab = 2; sel = 0; }
      };
      HK.UI.push({
        name: 'inventory', pausesGame: true,
        update(dt) {
          const I = HK.Input, m = I.mouse;
          msgT -= dt;
          if (I.pressed('Escape', 'Tab', 'KeyI')) { HK.Audio.play('ui'); return HK.UI.pop(); }
          if (I.pressed('ArrowLeft', 'KeyA')) { tab = (tab + 2) % 3; sel = 0; HK.Audio.play('ui'); }
          if (I.pressed('ArrowRight', 'KeyD')) { tab = (tab + 1) % 3; sel = 0; HK.Audio.play('ui'); }
          const n = list().length;
          if (I.pressed('ArrowUp', 'KeyW') || m.wheel < 0) { sel = Math.max(0, sel - 1); HK.Audio.play('ui'); }
          if (I.pressed('ArrowDown', 'KeyS') || m.wheel > 0) { sel = Math.min(Math.max(0, n - 1), sel + 1); HK.Audio.play('ui'); }
          sel = Math.min(sel, Math.max(0, n - 1));
          const r = rowAt(m.x, m.y);
          if (m.moved && r >= 0 && r + top() < n) sel = r + top();
          if (m.hit) {
            const tx = lay().x;
            TABS.forEach((_, i) => { if (m.x >= tx + i * 88 && m.x < tx + 82 + i * 88 && m.y >= 36 && m.y < 52) { tab = i; sel = 0; HK.Audio.play('uiOk'); } });
            if (r >= 0 && r + top() < n) { sel = r + top(); use(); }
            if (m.x > lay().rx - 70 && m.y > lay().foot - 16) HK.UI.pop();
          }
          if (I.pressed('Enter', 'KeyE', 'Space')) use();
        },
        draw(g) {
          const L = lay(), ix = L.px + 8, iw = L.pw - 18;
          g.fillStyle = 'rgba(2,2,4,0.93)'; g.fillRect(0, -HK.oy, W, H);
          F.draw(g, 'ENVANTER', L.hx, 14, { scale: 2, color: '#e8e3d4' });
          F.draw(g, 'Hatırlanan: ' + HK.G.docs.filter((d) => HK.DOCS[d].key).length + ' parça', L.rx, 20, { color: '#77737a', align: 'right' });
          TABS.forEach((name, i) => {
            HK.UI.panel(g, L.x + i * 88, 36, 82, 16, i === tab);
            F.draw(g, name, L.x + 41 + i * 88, 41, { align: 'center', color: i === tab ? '#e8e3d4' : '#77737a' });
          });
          const items = list(), t0 = top();
          if (!items.length) F.draw(g, '— boş —', L.x + 6, 66, { color: '#77737a' });
          items.slice(t0, t0 + L.rows).forEach((id, i) => {
            const y = 62 + i * 13, on = i + t0 === sel;
            if (on) { g.fillStyle = '#2a1418'; g.fillRect(L.x, y - 1, L.lw, 13); }
            let label = tab === 0 ? HK.ITEMS[id].name : tab === 1 ? HK.DOCS[id].title : HK.TAPES[id].title;
            if (tab === 0 && HK.ITEMS[id].stack) label += ' ×' + Inv.count(id);
            F.draw(g, label, L.x + 6, y + 2, { color: on ? '#e8e3d4' : '#a9a498' });
          });
          HK.UI.panel(g, L.px, L.py, L.pw, L.ph);
          const id = items[sel];
          if (id) {
            if (tab === 0) {
              g.drawImage(HK.icon(HK.ITEMS[id].icon), ix, L.py + 8, 48, 48);
              F.wrap(HK.ITEMS[id].name, iw - 54).forEach((r, i) => F.draw(g, r, ix + 56, L.py + 20 + i * 12, { color: '#d4ac3a' }));
              F.wrap(HK.ITEMS[id].desc, iw).forEach((r, i) => F.draw(g, r, ix, L.py + 66 + i * 12));
            } else if (tab === 1) {
              F.draw(g, HK.DOCS[id].title, ix, L.py + 10, { color: '#d4ac3a' });
              F.wrap(HK.DOCS[id].text, iw).slice(0, 10).forEach((r, i) => F.draw(g, r, ix, L.py + 28 + i * 12, { color: '#a9a498' }));
              F.draw(g, '[E] tamamını oku', ix, L.py + L.ph - 14, { color: '#77737a' });
            } else {
              F.draw(g, HK.TAPES[id].title, ix, L.py + 10, { color: '#d4ac3a' });
              F.draw(g, '[E] yeniden dinle', ix, L.py + L.ph - 14, { color: '#77737a' });
              g.drawImage(HK.icon('cassette'), L.px + L.pw / 2 - 32, L.py + 48, 64, 64);
            }
          }
          if (msgT > 0) F.draw(g, msg, W / 2, L.msg, { align: 'center', color: '#a9c0b2' });
          F.draw(g, 'A/D sekme · W/S seç · E kullan', L.hx, L.foot, { color: '#77737a' });
          F.draw(g, '[ESC] geri', L.rx, L.foot + (W < 400 ? 12 : 0), { color: '#77737a', align: 'right' });
        },
      });
    },
  });
})(window.HK);
