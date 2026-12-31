'use strict';
/* ==========================================================================
   SEANS 47 — dialogue.js
   Konuşma kutusu, altyazı, kaset dinleme ve belge okuma ekranları.
   ========================================================================== */
(function (HK) {
  let W, H;
  HK.onSize(() => ({ W, H } = HK));
  const F = () => HK.Font;
  const CPS = 46;

  const D = (HK.Dialogue = {
    queue: [],          // oyunu durduran konuşma
    subs: [],           // oyun akarken altyazı
    shown: 0, hold: 0, subShown: 0, subHold: 0,
    onDone: null,
    get busy() { return this.queue.length > 0; },

    /** lines: [[kim, metin], ...] — oyuncu E / tıklama ile ilerletir. */
    say(lines, onDone) {
      const was = this.queue.length;
      for (const [who, text] of lines) this.queue.push({ who, text });
      if (onDone) {
        const prev = this.onDone;
        this.onDone = prev ? () => { prev(); onDone(); } : onDone;
      }
      if (!was) { this.shown = 0; this.hold = 0; }
    },
    /** Akışı kesmeyen altyazı. */
    sub(who, text) {
      if (this.subs.some((s) => s.text === text)) return;
      if (!this.subs.length) { this.subShown = 0; this.subHold = 0; }
      this.subs.push({ who, text });
      if (this.subs.length > 3) this.subs.splice(1, 1);
    },
    clear() { this.queue.length = 0; this.subs.length = 0; this.onDone = null; this.shown = 0; this.subShown = 0; },

    type(line, shown, dt) {
      const before = Math.floor(shown);
      shown = Math.min(line.text.length, shown + dt * CPS);
      const after = Math.floor(shown);
      if (after > before && after % 3 === 0 && /[^\s.,…]/.test(line.text[after - 1])) HK.Audio.voice(HK.VOICES[line.who].voice);
      return shown;
    },
    update(dt) {
      const I = HK.Input;
      if (this.queue.length) {
        const line = this.queue[0];
        this.shown = this.type(line, this.shown, dt);
        this.hold += dt;
        if ((I.pressed('KeyE', 'Space', 'Enter') || I.mouse.hit) && this.hold > 0.18) {
          if (this.shown < line.text.length) this.shown = line.text.length;
          else {
            this.queue.shift(); this.shown = 0; this.hold = 0;
            if (!this.queue.length && this.onDone) { const f = this.onDone; this.onDone = null; f(); }
          }
          I.flush();
        }
      } else if (this.subs.length) {
        const line = this.subs[0];
        this.subShown = this.type(line, this.subShown, dt);
        if (this.subShown >= line.text.length) {
          this.subHold += dt;
          if (this.subHold > 1.7 + line.text.length * 0.035) { this.subs.shift(); this.subShown = 0; this.subHold = 0; }
        }
      }
    },
    draw(g) {
      if (this.queue.length) {
        const line = this.queue[0], v = HK.VOICES[line.who];
        const narrow = W < 400, x = narrow ? 6 : 42, pw = W - x * 2;
        const rows = F().wrap(line.text, pw - 24);
        const h = Math.max(46, 24 + rows.length * 12);
        const y = H - HK.pad - h - (narrow ? 78 : 40);
        HK.UI.panel(g, x, y, pw, h);
        if (v.name) F().draw(g, v.name, x + 10, y + 7, { color: v.color });
        let left = Math.floor(this.shown);
        rows.forEach((r, i) => {
          F().draw(g, r.slice(0, Math.max(0, left)), x + 10, y + (v.name ? 21 : 12) + i * 12, { color: '#e8e3d4' });
          left -= r.length + 1;
        });
        if (this.shown >= line.text.length && (performance.now() / 400 | 0) % 2) F().draw(g, '▶', x + pw - 16, y + h - 12, { color: '#86222a' });
      } else if (this.subs.length) {
        const line = this.subs[0], v = HK.VOICES[line.who];
        const text = (v.name ? v.name + ': ' : '') + line.text;
        const rows = F().wrap(text, Math.min(340, W - 16));
        const pre = v.name ? v.name.length + 2 : 0;
        let left = pre + Math.floor(this.subShown);
        let y = H - HK.pad - (W < 400 ? 84 : 50) - rows.length * 12;
        for (const r of rows) {
          const wpx = F().width(r);
          g.fillStyle = 'rgba(3,3,5,0.72)';
          g.fillRect(Math.round(W / 2 - wpx / 2) - 4, y - 3, wpx + 8, 13);
          F().draw(g, r.slice(0, Math.max(0, left)), Math.round(W / 2 - wpx / 2), y, { color: v.color });
          left -= r.length + 1;
          y += 13;
        }
      }
    },

    /* ---- Kaset ekranı --------------------------------------------------- */
    playTape(id, onDone) {
      const tape = HK.TAPES[id];
      let i = 0, shown = 0, t = 0, wait = 0;
      HK.Audio.play('tape');
      HK.UI.push({
        name: 'tape', pausesGame: true,
        update(dt) {
          const I = HK.Input;
          t += dt; wait += dt;
          const line = { who: 'self', text: tape.lines[i] };
          shown = D.type(line, shown, dt * 0.62);
          if (I.pressed('Escape')) return close();
          if ((I.pressed('KeyE', 'Space', 'Enter') || I.mouse.hit) && wait > 0.25) {
            if (shown < line.text.length) shown = line.text.length;
            else if (i < tape.lines.length - 1) { i++; shown = 0; wait = 0; } else close();
          }
          function close() {
            HK.Audio.play('tape'); HK.UI.pop(); if (onDone) onDone();
          }
        },
        draw(g) {
          g.fillStyle = 'rgba(2,2,4,0.9)'; g.fillRect(0, -HK.oy, W, H);
          const cx = W / 2, cy = 88;
          g.fillStyle = '#07070a'; g.fillRect(cx - 92, cy - 52, 184, 104);
          g.fillStyle = '#3a3840'; g.fillRect(cx - 90, cy - 50, 180, 100);
          g.fillStyle = '#c9c4b4'; g.fillRect(cx - 78, cy - 42, 156, 58);
          g.fillStyle = '#86222a'; g.fillRect(cx - 78, cy - 42, 156, 8);
          F().draw(g, tape.title, cx, cy - 29, { color: '#15141a', align: 'center', shadow: null });
          g.fillStyle = '#15141a'; g.fillRect(cx - 52, cy - 14, 104, 26);
          const prog = (i + shown / tape.lines[i].length) / tape.lines.length;
          for (const [rx, rr] of [[cx - 33, 11 - prog * 5], [cx + 33, 6 + prog * 5]]) {
            g.fillStyle = '#3a2b22';
            for (let y = -12; y <= 12; y++) { const s = Math.round(Math.sqrt(Math.max(0, rr * rr - y * y))); if (s) g.fillRect(Math.round(rx - s), cy - 1 + y, s * 2, 1); }
            g.fillStyle = '#e8e3d4';
            for (let k = 0; k < 6; k++) { const a = t * 3 + (k * Math.PI) / 3; g.fillRect(Math.round(rx + Math.cos(a) * 4), Math.round(cy - 1 + Math.sin(a) * 4), 2, 2); }
            g.fillRect(rx - 1, cy - 2, 2, 2);
          }
          g.fillStyle = '#2a2830'; g.fillRect(cx - 60, cy + 24, 120, 26);
          for (let k = 0; k < 40; k++) {
            const amp = shown < tape.lines[i].length ? Math.random() * 9 + 1 : 1;
            g.fillStyle = '#d4ac3a'; g.fillRect(cx - 58 + k * 3, Math.round(cy + 37 - amp), 2, Math.round(amp * 2));
          }
          const narrow = W < 400;
          const rows = F().wrap(tape.lines[i], Math.min(390, W - 16));
          let left = Math.floor(shown);
          rows.forEach((r, j) => {
            F().draw(g, r.slice(0, Math.max(0, left)), cx - F().width(r) / 2, 172 + j * 14, { color: '#e8e3d4' });
            left -= r.length + 1;
          });
          F().draw(g, (i + 1) + ' / ' + tape.lines.length, cx, narrow ? 286 : 232, { color: '#4a4750', align: 'center' });
          F().draw(g, '[E] devam     [ESC] kaseti durdur', cx, narrow ? 304 : 250, { color: '#77737a', align: 'center' });
        },
      });
    },

    /* ---- Belge ekranı --------------------------------------------------- */
    readDoc(id, onDone) {
      const doc = HK.DOCS[id];
      const DW = Math.min(308, W - 12);
      const rows = F().wrap(doc.text, DW - 38);
      const VIS = W < 400 ? 22 : 15;
      let scroll = 0, t = 0;
      HK.Audio.play('paper');
      HK.UI.push({
        name: 'doc', pausesGame: true,
        update(dt) {
          const I = HK.Input; t += dt;
          const max = Math.max(0, rows.length - VIS);
          if (I.pressed('ArrowDown', 'KeyS') || I.mouse.wheel > 0) scroll = Math.min(max, scroll + 2);
          if (I.pressed('ArrowUp', 'KeyW') || I.mouse.wheel < 0) scroll = Math.max(0, scroll - 2);
          if (t > 0.25 && (I.pressed('KeyE', 'Escape', 'Enter', 'Space') || I.mouse.hit)) {
            if (scroll < max && !I.pressed('Escape')) { scroll = Math.min(max, scroll + VIS - 2); return; }
            HK.Audio.play('paper'); HK.UI.pop(); if (onDone) onDone();
          }
        },
        draw(g) {
          g.fillStyle = 'rgba(2,2,4,0.86)'; g.fillRect(0, -HK.oy, W, H);
          const w = DW, x = Math.round((W - w) / 2), h = 52 + VIS * 12, y = VIS > 15 ? -20 : 18;
          const news = doc.style === 'news', report = doc.style === 'report';
          const paper = news ? '#b4ad97' : report ? '#aeb4ac' : '#c9c1a8';
          g.fillStyle = '#000'; g.fillRect(x + 4, y + 4, w, h);
          g.fillStyle = paper; g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(60,45,25,0.18)';
          for (let i = 0; i < 260; i++) g.fillRect(x + ((HK.hash(i, 1, 4) * w) | 0), y + ((HK.hash(i, 2, 4) * h) | 0), 1 + (i % 3 === 0), 1);
          g.fillStyle = 'rgba(83,19,26,0.16)'; g.fillRect(x + w - 64, y + h - 46, 40, 22);
          F().draw(g, doc.title, x + 18, y + 14, { color: report ? '#1d2a26' : '#53131a', shadow: null });
          g.fillStyle = '#53131a'; g.fillRect(x + 18, y + 25, w - 36, 1);
          rows.slice(scroll, scroll + VIS).forEach((r, i) => F().draw(g, r, x + 18, y + 32 + i * 12, { color: '#1b1716', shadow: null }));
          if (scroll + VIS < rows.length) F().draw(g, '↓', x + w - 16, y + h - 16, { color: '#53131a', shadow: null });
          if (doc.key) F().draw(g, '● gerçeğin bir parçası', x + w - 16, W < 400 ? y + 4 : y + 14, { color: '#86222a', shadow: null, align: 'right' });
          F().draw(g, '[E] kapat', W / 2, y + h + 6, { color: '#77737a', align: 'center' });
        },
      });
    },
  });
})(window.HK);
