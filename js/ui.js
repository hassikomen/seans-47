'use strict';
/* ==========================================================================
   SEANS 47 — ui.js
   Ekran yığını, menüler, ayarlar, jenerik, ölüm ekranı ve oyun içi gösterge.
   ========================================================================== */
(function (HK) {
  let W, H;
  HK.onSize(() => ({ W, H } = HK));
  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const F = () => HK.Font;
  const inside = (m, x, y, w, h) => m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;

  const UI = (HK.UI = {
    stack: [],
    toastText: '', toastT: 0,
    push(s) { this.stack.push(s); HK.Input.flush(); if (s.enter) s.enter(); return s; },
    pop() { const s = this.stack.pop(); HK.Input.flush(); return s; },
    clear() { this.stack.length = 0; HK.Input.flush(); },
    top() { return this.stack[this.stack.length - 1] || null; },
    get pausesGame() { return this.stack.some((s) => s.pausesGame); },
    toast(text, secs = 2.6) { this.toastText = text; this.toastT = secs; },
    update(dt) {
      this.toastT -= dt;
      const s = this.top();
      if (s && s.update) {
        const m = HK.Input.mouse, dy = s.full ? 0 : HK.oy;
        m.y -= dy; s.update(dt); m.y += dy;
      }
    },
    draw(g) {
      // en üstteki "tam ekran" katmanından itibaren çiz
      let from = 0;
      for (let i = this.stack.length - 1; i >= 0; i--) if (this.stack[i].opaque) { from = i; break; }
      for (let i = from; i < this.stack.length; i++) {
        const s = this.stack[i];
        g.save();
        if (!s.full) g.translate(0, HK.oy);
        s.draw(g);
        g.restore();
      }
    },
    drawToast(g, top = 0) {
      if (this.toastT <= 0) return;
      const w = F().width(this.toastText);
      g.globalAlpha = Math.min(1, this.toastT * 2);
      R(g, 'rgba(4,4,6,0.85)', Math.round(W / 2 - w / 2) - 8, 40 + top, w + 16, 18);
      F().draw(g, this.toastText, W / 2, 46 + top, { align: 'center', color: '#d4ac3a' });
      g.globalAlpha = 1;
    },
    panel(g, x, y, w, h, hot) {
      R(g, '#000', x + 2, y + 2, w, h);
      R(g, hot ? '#86222a' : '#3a3840', x, y, w, h);
      R(g, hot ? '#1c1014' : '#0d0d11', x + 1, y + 1, w - 2, h - 2);
      R(g, hot ? '#c4545c' : '#55525c', x, y, 3, 1); R(g, hot ? '#c4545c' : '#55525c', x, y, 1, 3);
      R(g, hot ? '#c4545c' : '#55525c', x + w - 3, y + h - 1, 3, 1); R(g, hot ? '#c4545c' : '#55525c', x + w - 1, y + h - 3, 1, 3);
    },

    /* ---- Dikey menü bileşeni -------------------------------------------- */
    menu(items, px, py, step = 18, width = 200) {
      const at = (v) => (typeof v === 'function' ? v() : v);
      let x = at(px), y = at(py);
      return {
        sel: items.findIndex((i) => !i.disabled || !i.disabled()),
        items,
        rect(i) { x = at(px); y = at(py); return [x - width / 2, y + i * step - 5, width, step - 1]; },
        move(d) {
          for (let n = 0; n < items.length; n++) {
            this.sel = (this.sel + d + items.length) % items.length;
            const it = items[this.sel];
            if (!it.disabled || !it.disabled()) break;
          }
          HK.Audio.play('ui');
        },
        update() {
          const I = HK.Input, m = I.mouse;
          if (I.pressed('ArrowUp', 'KeyW')) this.move(-1);
          if (I.pressed('ArrowDown', 'KeyS', 'Tab')) this.move(1);
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            if (it.disabled && it.disabled()) continue;
            if (!inside(m, ...this.rect(i))) continue;
            if (m.moved && this.sel !== i) { this.sel = i; HK.Audio.play('ui'); }
            if (m.hit) {
              this.sel = i;
              if (it.slider) { const bx = x + 8; if (m.x >= bx - 6) it.slider.set(HK.clamp(Math.round(((m.x - bx) / 80) * 10) / 10, 0, 1)); } else { HK.Audio.play('uiOk'); it.run(); }
              return;
            }
          }
          const cur = items[this.sel];
          if (!cur) return;
          const dir = (I.pressed('ArrowRight', 'KeyD') ? 1 : 0) - (I.pressed('ArrowLeft', 'KeyA') ? 1 : 0);
          if (dir) {
            if (cur.choice) { cur.choice.step(dir); HK.Audio.play('ui'); }
            else if (cur.slider) { cur.slider.set(HK.clamp(Math.round((cur.slider.get() + dir * 0.1) * 10) / 10, 0, 1)); HK.Audio.play('ui'); }
            else if (cur.toggle) { HK.Audio.play('uiOk'); cur.run(); }
          }
          if (I.pressed('Enter', 'Space', 'KeyE') && !cur.slider) { HK.Audio.play('uiOk'); cur.run(); }
        },
        draw(g) {
          x = at(px); y = at(py);
          items.forEach((it, i) => {
            const yy = y + i * step, on = i === this.sel, off = it.disabled && it.disabled();
            const label = typeof it.label === 'function' ? it.label() : it.label;
            const color = off ? '#55515c' : on ? '#e8e3d4' : '#8a867a';
            if (on) {
              const [rx, ry, rw, rh] = this.rect(i);
              R(g, 'rgba(94,21,25,0.42)', rx, ry, rw, rh);
              R(g, '#86222a', rx, ry, 2, rh);
            }
            if (it.slider || it.toggle || it.choice) {
              F().draw(g, label, x - width / 2 + 10, yy, { color });
              if (it.choice) F().draw(g, it.choice.label(), x + 48, yy, { align: 'center', color: on ? '#d4ac3a' : '#a9a498' });
              else if (it.slider) {
                const v = it.slider.get();
                for (let k = 0; k < 10; k++) R(g, k < Math.round(v * 10) ? (on ? '#d4ac3a' : '#8a7130') : '#2a2830', x + 8 + k * 8, yy, 6, 7);
              } else {
                const v = it.toggle();
                F().draw(g, v ? 'AÇIK' : 'KAPALI', x + 48, yy, { align: 'center', color: v ? '#a9c0b2' : '#77737a' });
              }
            } else F().draw(g, (on ? '▶ ' : '') + label + (on ? '  ' : ''), x, yy, { align: 'center', color });
          });
        },
      };
    },

    /* ---- Ayarlar -------------------------------------------------------- */
    settings() {
      const S = HK.Settings;
      const slider = (key) => ({ get: () => S.data[key], set: (v) => { S.data[key] = v; S.apply(); S.save(); if (key === 'sfx' || key === 'master') HK.Audio.play('pickup'); } });
      const toggle = (key) => () => { S.data[key] = !S.data[key]; S.apply(); S.save(); if (key === 'shake' && S.data.shake) HK.Cam.shake(4); };
      const diff = { label: () => S.difficulty.name, step: (d) => { S.data.diff = (S.data.diff + d + 3) % 3; S.save(); } };
      const menu = UI.menu([
        { label: 'Genel ses', slider: slider('master') },
        { label: 'Müzik', slider: slider('music') },
        { label: 'Ses efektleri', slider: slider('sfx') },
        { label: 'Parlaklık', slider: slider('bright') },
        { label: 'Ekran sarsıntısı', toggle: () => S.data.shake, run: toggle('shake') },
        { label: 'CRT efekti', toggle: () => S.data.crt, run: toggle('crt') },
        { label: 'Tam ekran', toggle: () => !!document.fullscreenElement, run: () => HK.Display.toggleFullscreen() },
        { label: 'Zorluk', choice: diff, run: () => diff.step(1) },
        { label: 'Yön ipucu', toggle: () => S.data.hint, run: toggle('hint') },
        { label: 'GERİ', run: () => UI.pop() },
      ], () => W / 2, 60, 18, 240);
      UI.push({
        name: 'settings', pausesGame: true, menu,
        update() { if (HK.Input.pressed('Escape')) { HK.Audio.play('ui'); return UI.pop(); } menu.update(); },
        draw(g) {
          R(g, 'rgba(2,2,4,0.93)', 0, -HK.oy, W, H);
          F().draw(g, 'AYARLAR', W / 2, 30, { scale: 3, align: 'center', color: '#e8e3d4' });
          menu.draw(g);
          F().draw(g, '←/→ değiştir · [ESC] geri', W / 2, 244, { align: 'center', color: '#77737a' });
        },
      });
    },

    /* ---- Başarımlar ----------------------------------------------------- */
    achievements() {
      const list = Object.entries(HK.ACHIEVEMENTS), got = HK.Meta.data.ach;
      let t = 0;
      UI.push({
        name: 'achievements', pausesGame: true,
        update(dt) {
          const I = HK.Input; t += dt;
          if (t > 0.2 && (I.pressed('Escape', 'Enter', 'KeyE', 'Space') || I.mouse.hit)) { HK.Audio.play('ui'); UI.pop(); }
        },
        draw(g) {
          R(g, 'rgba(2,2,4,0.95)', 0, -HK.oy, W, H);
          const narrow = W < 400, x = narrow ? 14 : 70, step = narrow ? 30 : 19;
          F().draw(g, 'BAŞARIMLAR', W / 2, narrow ? -30 : 16, { scale: 2, align: 'center', color: '#e8e3d4' });
          F().draw(g, list.filter(([id]) => got[id]).length + ' / ' + list.length, W / 2, narrow ? -10 : 36, { align: 'center', color: '#77737a' });
          list.forEach(([id, a], i) => {
            const y = (narrow ? 8 : 52) + i * step, on = !!got[id];
            F().draw(g, (on ? '★ ' : '· ') + (on || !a.secret ? a.name : '? ? ?'), x, y, { color: on ? '#d4ac3a' : '#8a867a' });
            F().draw(g, on || !a.secret ? a.desc : 'Gizli.', narrow ? x + 12 : x + 130, narrow ? y + 12 : y, { color: on ? '#c9c4b4' : '#66626e' });
          });
          F().draw(g, '[ESC] geri', W / 2, narrow ? 320 : 252, { align: 'center', color: '#77737a' });
        },
      });
    },

    /* ---- Jenerik -------------------------------------------------------- */
    credits(onClose) {
      const lines = [
        ['SEANS 47', '#e8e3d4', 3], ['Herkes gitti. Ama biri hâlâ burada.', '#86222a', 1], [''], [''],
        ['SENARYO VE OYUN TASARIMI', '#d4ac3a'], ['Gece Vardiyası Atölyesi'], [''],
        ['PROGRAMLAMA', '#d4ac3a'], ['HTML5 Canvas · JavaScript · bağımlılık yok'], [''],
        ['PİKSEL SANATI', '#d4ac3a'], ['Tamamı kodla, bu oyun için çizildi'], ['Türkçe 5×7 yazı tipi dahil'], [''],
        ['SES VE MÜZİK', '#d4ac3a'], ['Web Audio API ile anlık üretim'], ['"Ela\'nın Ninnisi"'], [''],
        ['YAPAY ZEKÂ DESTEĞİ', '#d4ac3a'], ['Claude (Anthropic) ile geliştirildi'], [''], [''],
        ['Bu oyundaki kişi, kurum ve olaylar kurgudur.', '#77737a'], [''],
        ['Geceleri araç kullanırken telefonuna bakma.', '#c9c4b4'], [''], [''],
        ['Adı Ela\'ydı.', '#d4ac3a'],
      ];
      let y = H - 20;
      const total = lines.reduce((a, l) => a + (l[2] ? l[2] * 14 : 14), 0);
      UI.push({
        name: 'credits', pausesGame: true, opaque: true, full: true,
        update(dt) {
          const I = HK.Input;
          y -= dt * (I.down('Space', 'KeyS', 'ArrowDown') || I.mouse.down ? 90 : 22);
          if (I.pressed('Escape', 'Enter') || y < -total - (W < 400 ? 160 : 0) + 40) { UI.pop(); if (onClose) onClose(); }
        },
        draw(g) {
          R(g, '#030305', 0, 0, W, H);
          let yy = y;
          for (const [t, c, s] of lines) {
            const size = s > 1 && F().width(t, s) > W - 12 ? s - 1 : s || 1;
            for (const row of F().wrap(t, W - 12, size)) {
              if (yy > -40 && yy < H + 20) F().draw(g, row, W / 2, yy, { align: 'center', color: c || '#a9a498', scale: size });
              yy += s ? s * 14 : 14;
            }
          }
          R(g, '#030305', 0, H - 20, W, 20);
          F().draw(g, 'BOŞLUK: hızlandır · [ESC] geri', W / 2, H - 13, { align: 'center', color: '#77737a' });
        },
      });
    },

    /* ---- Ana menü ------------------------------------------------------- */
    mainMenu() {
      UI.clear();
      let t = 0;
      const has = () => !!HK.Save.latest();
      const newGame = () => {
        const go = () => { UI.clear(); HK.newGame(); };
        if (has()) {
          HK.Puzzles.choice('Kayıtlı bir oyun var. Yeni oyun başlatırsan silinecek.', [
            { label: 'VAZGEÇ', desc: 'Menüye dön', run: () => {} },
            { label: 'SİL VE BAŞLA', desc: 'Her şeyi baştan yaşa', run: go },
          ], { cancel: true, y: 110 });
        } else go();
      };
      const menu = UI.menu([
        { label: 'YENİ OYUN', run: newGame },
        { label: 'DEVAM ET', disabled: () => !has(), run: () => { const d = HK.Save.latest(); if (d) { UI.clear(); HK.continueGame(d); } } },
        { label: 'AYARLAR', run: () => UI.settings() },
        { label: 'BAŞARIMLAR', run: () => UI.achievements() },
        { label: 'JENERİK', run: () => UI.credits() },
      ], () => W / 2, () => 158 + HK.oy, W < 400 ? 24 : 17, 150);
      if (has()) menu.sel = 1;
      const drops = Array.from({ length: 150 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 220 + Math.random() * 160 }));
      const greet = HK.Meta.data.loops > 0 ? 'Yine sen.  (Döngü: ' + HK.Meta.data.loops + ')' : has() ? 'Geri döndün.' : '';
      let backdrop = buildMenuBackdrop();
      UI.push({
        name: 'menu', pausesGame: true, opaque: true, full: true, menu,
        update(dt) {
          t += dt;
          for (const d of drops) { d.y += d.s * dt; d.x -= d.s * dt * 0.12; if (d.y > H) { d.y = -6; d.x = Math.random() * (W + 30); } }
          if (Math.random() < dt * 0.05) HK.FX.lightning();
          if (Math.random() < dt * 0.25) HK.FX.glitch(0.14);
          menu.update();
        },
        draw(g) {
          if (backdrop.width !== W || backdrop.height !== H) backdrop = buildMenuBackdrop();
          g.drawImage(backdrop, 0, 0);
          const dx = W - 480, dy = H - 270;
          g.save(); g.translate(dx, dy);
          // tek aydınlık pencere ve içindeki siluet
          const fl = HK.Light.flicker('broken', t * 0.6, 4);
          R(g, fl > 0.5 ? '#8a6f28' : '#2a2312', 424, 144, 16, 20);
          R(g, '#0b0a08', 429, 150, 6, 14); R(g, '#0b0a08', 430, 146, 4, 4);
          R(g, '#07070a', 431, 144, 1, 20); R(g, '#07070a', 424, 153, 16, 1);
          g.restore(); g.save(); g.translate(0, dy);
          // sokak lambası
          const l = HK.Light.flicker('broken', t, 11);
          g.globalAlpha = 0.1 * l;
          g.fillStyle = '#d4ac3a';
          for (let i = 0; i < 90; i++) g.fillRect(Math.round(66 - i * 0.45), 150 + i, Math.round(6 + i * 0.9), 1);
          g.globalAlpha = 1;
          R(g, l > 0.5 ? '#d4ac3a' : '#3a2e10', 64, 148, 10, 3);
          g.restore();
          g.fillStyle = '#7d8ea0'; g.globalAlpha = 0.3;
          for (const d of drops) g.fillRect(Math.round(d.x), Math.round(d.y), 1, 5);
          g.globalAlpha = 1;
          HK.FX.fog(g, t * 4, 0, 0.8);
          // başlık
          const title = 'SEANS 47';
          const jit = Math.random() < 0.035;
          const tx = W / 2;
          const big = W < 400 ? 5 : 6, o = HK.oy;
          if (jit) F().draw(g, title, tx + 3, 62 + o, { scale: big, align: 'center', color: '#5e1519', shadow: null });
          F().draw(g, title, tx - (jit ? 2 : 0), 60 + o, { scale: big, align: 'center', color: '#e8e3d4', shadow: '#2a0b0e' });
          if (jit) for (let i = 0; i < 4; i++) { const sy = o + 50 + Math.random() * 66, sx = (W - 250) / 2; g.drawImage(HK.Display.view, sx, sy, 250, 3, sx + HK.rand(-9, 9), sy, 250, 3); }
          F().draw(g, 'Herkes gitti. Ama biri hâlâ burada.', W / 2, 128 + o, { align: 'center', color: '#c4545c' });
          menu.draw(g);
          if (greet) F().draw(g, greet, W / 2, H - 28, { align: 'center', color: '#77737a', alpha: 0.6 + Math.sin(t * 2) * 0.3 });
          F().draw(g, 'W/S · FARE · ENTER', 8, H - 14, { color: '#66626e' });
          F().draw(g, '2039', W - 8, H - 14, { color: '#66626e', align: 'right' });
        },
      });
    },

    /* ---- Duraklatma ----------------------------------------------------- */
    pause() {
      const menu = UI.menu([
        { label: 'DEVAM ET', run: () => UI.pop() },
        { label: 'ENVANTER', run: () => HK.Inventory.open() },
        { label: 'AYARLAR', run: () => UI.settings() },
        { label: 'OYUNU KAYDET', run: () => { UI.toast(HK.Save.manual() ? 'Oyun kaydedildi.' : 'Kaydedilemedi: tarayıcı depolaması kapalı.'); } },
        { label: 'ANA MENÜ', run: () => { HK.toMenu(); } },
      ], () => (W < 400 ? W / 2 : 112), () => (W < 400 ? 34 : 92), 21, 150);
      UI.push({
        name: 'pause', pausesGame: true, menu,
        update() { if (HK.Input.pressed('Escape', 'KeyP')) { HK.Audio.play('ui'); return UI.pop(); } menu.update(); },
        draw(g) {
          const narrow = W < 400, px = narrow ? W / 2 - 107 : 232, py = narrow ? 150 : 40;
          R(g, 'rgba(2,2,4,0.86)', 0, -HK.oy, W, H);
          F().draw(g, 'DURAKLATILDI', narrow ? W / 2 : 112, narrow ? -6 : 48, { scale: 2, align: 'center', color: '#e8e3d4' });
          menu.draw(g);
          UI.panel(g, px, py, 214, 184);
          F().draw(g, 'KONTROLLER', px + 12, py + 10, { color: '#d4ac3a' });
          (HK.Touch && HK.Touch.on ? [['SOL YARI', 'Yürü'], ['KOLU ÇEK', 'Koş'], ['SALDIR', 'Vur (sürükle: nişan)'], ['FENER', 'Odakla (sürükle)'], ['SAĞ YARI', 'Sürükle: bak'], ['E', 'Etkileşim'], ['ŞARJÖR', 'Doldur'], ['SARGI', 'İyileş'], ['SİLAH', 'Değiştir'], ['ÇANTA', 'Envanter'], ['II', 'Duraklat']] : [['W A S D', 'Yürü'], ['SHIFT', 'Koş (ses çıkarır)'], ['FARE', 'Nişan'], ['SOL TIK', 'Saldır'], ['SAĞ TIK / F', 'Feneri odakla'], ['E', 'Etkileşim'], ['R', 'Şarjör değiştir'], ['Q', 'Sargı kullan'], ['1 2 3 / teker', 'Silah seç'], ['TAB / I', 'Envanter'], ['ESC / P', 'Duraklat']]).forEach(([k, v], i) => {
            F().draw(g, k, px + 12, py + 26 + i * 14, { color: '#c9c4b4' });
            F().draw(g, v, px + 98, py + 26 + i * 14, { color: '#77737a' });
          });
          UI.drawToast(g);
        },
      });
    },

    /* ---- Ölüm ----------------------------------------------------------- */
    death() {
      let t = 0;
      const menu = UI.menu([
        { label: 'SON KONTROL NOKTASINDAN', run: () => { const d = HK.Save.read('check') || HK.Save.latest(); UI.clear(); const deaths = HK.G.deaths; if (d) HK.continueGame(d); else HK.newGame(); HK.G.deaths = deaths; } },
        { label: 'ANA MENÜ', run: () => HK.toMenu() },
      ], () => W / 2, 170, 26, 230);
      const say = HK.pick(['"Baştan alıyoruz canım." — bir kadın sesi', '"Daha değil." — kendi sesin', '"Uyandığında yine arayacaksın."', '"Seans kesildi. Nabız normale dönüyor."']);
      UI.push({
        name: 'death', pausesGame: true, menu,
        update(dt) { t += dt; if (t > 1) menu.update(); },
        draw(g) {
          g.globalAlpha = Math.min(0.94, t); R(g, '#0a0204', 0, -HK.oy, W, H); g.globalAlpha = 1;
          F().draw(g, 'SEANS KESİLDİ', W / 2, 70, { scale: W < 400 ? 3 : 4, align: 'center', color: '#86222a' });
          F().wrap(say, W - 20).forEach((r, i) => F().draw(g, r, W / 2, 122 + i * 13, { align: 'center', color: '#a9a498' }));
          if (t > 1) menu.draw(g);
        },
      });
    },

    /* ---- Oyun içi gösterge ---------------------------------------------- */
    hud(g) {
      const G = HK.G, p = G.player;
      const narrow = W < 400, base = H - HK.pad;
      const bar = (y, label, v, color, warn) => {
        F().draw(g, label, 8, y, { color: warn && (performance.now() / 260 | 0) % 2 ? '#c4545c' : '#8a867a' });
        R(g, '#000', 89, y - 1, 82, 8);
        R(g, '#1a191f', 90, y, 80, 6);
        const w = Math.round(HK.clamp(v / 100, 0, 1) * 80);
        R(g, color, 90, y, w, 6);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        for (let i = 7; i < w; i += 8) g.fillRect(90 + i, y, 1, 6);
      };
      R(g, 'rgba(3,3,5,0.66)', 4, base - 36, 172, 32);
      bar(base - 32, 'CAN', p.hp, '#86222a', p.hp < 30);
      bar(base - 22, 'DAYANIKLILIK', p.stamina, p.exhausted ? '#55525c' : '#b9b4a6');
      bar(base - 12, 'PİL', p.battery, '#9d7b22');

      // silah ve mühimmat (dokunmatikte ortada: sağ alt düğmelerin yeri)
      const right = narrow ? W : HK.Touch && HK.Touch.on ? W / 2 + 92 : W;
      const low = narrow ? base - 36 : base; // dikeyde silah kutusu can çubuklarının üstünde
      R(g, 'rgba(3,3,5,0.66)', right - 112, low - 36, 108, 32);
      const w = HK.WEAPONS[p.weapon];
      if (w) {
        g.drawImage(HK.icon(HK.ITEMS[p.weapon].icon), right - 108, low - 30);
        F().draw(g, w.name, right - 88, low - 31, { color: '#8a867a' });
        if (w.melee) F().draw(g, '—', right - 88, low - 17, { color: '#c9c4b4' });
        else F().draw(g, p.reloadT > 0 ? 'dolduruyor…' : p.mags[p.weapon] + ' / ' + HK.Inventory.count(w.ammo), right - 88, low - 17, { color: p.mags[p.weapon] ? '#e8e3d4' : '#c4545c' });
      } else F().draw(g, 'Silah yok', right - 58, low - 24, { align: 'center', color: '#55525c' });
      const med = HK.Inventory.count('medkit');
      if (med) { g.drawImage(HK.icon('med'), right - 132, low - 22); F().draw(g, String(med), right - 135, low - 17, { align: 'right', color: '#a9a498' }); }

      // aktif görev
      const obj = G.objective();
      if (obj) {
        const rows = F().wrap(obj, 196);
        const y0 = HK.top + 4;
        R(g, 'rgba(3,3,5,0.66)', 4, y0, 206, 16 + rows.length * 12);
        R(g, '#86222a', 4, y0, 2, 16 + rows.length * 12);
        F().draw(g, 'GÖREV', 11, y0 + 5, { color: G.objFlash > 0 && (G.objFlash * 6 | 0) % 2 ? '#e8e3d4' : '#d4ac3a' });
        rows.forEach((r, i) => F().draw(g, r, 11, y0 + 17 + i * 12, { color: '#c9c4b4' }));
      }
      UI.drawToast(g, narrow ? HK.top + 24 : 0);
    },
    crosshair(g) {
      const m = HK.Input.mouse, x = Math.round(m.x), y = Math.round(m.y);
      const inGame = !UI.top() && !HK.Dialogue.busy && HK.Input.usedMouse;
      if (inGame) {
        g.fillStyle = '#000'; g.fillRect(x - 5, y - 1, 4, 3); g.fillRect(x + 2, y - 1, 4, 3); g.fillRect(x - 1, y - 5, 3, 4); g.fillRect(x - 1, y + 2, 3, 4);
        g.fillStyle = '#e8e3d4'; g.fillRect(x - 4, y, 3, 1); g.fillRect(x + 2, y, 3, 1); g.fillRect(x, y - 4, 1, 3); g.fillRect(x, y + 2, 1, 3);
      } else if (UI.top() && HK.Input.usedMouse) {
        g.fillStyle = '#000';
        for (let i = 0; i < 9; i++) g.fillRect(x, y + i, Math.max(2, Math.min(i + 2, 11 - i)), 1);
        g.fillStyle = '#e8e3d4';
        for (let i = 1; i < 7; i++) g.fillRect(x + 1, y + i, Math.max(1, Math.min(i - 0, 7 - i)), 1);
      }
    },
  });

  function buildMenuBackdrop() {
    const c = HK.canvas(W, H), g = c.g;
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b0d12'); sky.addColorStop(1, '#030304');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const r = HK.rng(2039);
    const dx = W - 480, dy = H - 270;
    // uzak ve yakın şehir silueti
    for (const [base, col, minH, maxH, win] of [[176 + dy, '#0c0e13', 30, 100, 0.012], [214 + dy, '#07080b', 40, 120, 0.006]]) {
      let x = -10;
      while (x < W) {
        const bw = 26 + Math.floor(r() * 50), bh = minH + Math.floor(r() * (maxH - minH));
        R(g, col, x, base - bh, bw, H - base + bh);
        if (r() < 0.6) R(g, col, x + 4 + Math.floor(r() * 10), base - bh - 8, 2, 8);
        for (let wy = base - bh + 6; wy < base - 6; wy += 10) for (let wx = x + 4; wx < x + bw - 5; wx += 8) {
          R(g, r() < win * 6 ? '#3d3418' : '#11141a', wx, wy, 3, 5);
        }
        x += bw + Math.floor(r() * 6);
      }
    }
    g.save(); g.translate(dx, dy);
    R(g, '#07080b', 402, 108, 62, 108);
    for (let wy = 116; wy < 200; wy += 28) for (let wx = 402; wx < 460; wx += 22) R(g, '#0f1218', wx, wy, 14, 18);
    g.restore();
    R(g, '#030304', 0, 236 + dy, W, H - 236 - dy);
    R(g, '#101216', 0, 236 + dy, W, 1);
    g.translate(0, dy);
    R(g, '#000', 68, 148, 3, 92); R(g, '#000', 62, 144, 14, 5);
    return c;
  }
})(window.HK);
