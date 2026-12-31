/* Sayfaya enjekte edilen test oyuncusu. Oyunun kendi güncelleme döngüsünü
   sabit adımla (1/60 sn) yürütür ve yalnızca tuş/fare durumu üzerinden oynar. */
(() => {
  'use strict';
  const HK = window.HK, G = HK.G, T = HK.T, I = HK.Input;
  HK.manual = true;
  const B = (window.BOT = { frames: 0, log: [] });
  const fail = (msg) => { throw new Error('BOT: ' + msg + ' [bölüm ' + G.levelId + ', konum ' + (G.player ? (G.player.x / T).toFixed(1) + ',' + (G.player.y / T).toFixed(1) : '-') + ', ekran ' + (HK.UI.top() && HK.UI.top().name) + ']'); };

  B.tick = (n = 1) => { for (let i = 0; i < n; i++) { HK.tick(1 / 60); if (++B.frames % 12 === 0) HK.render(1 / 60); } };
  B.press = (code, after = 2) => { I.hits[code] = true; B.tick(1); B.tick(after); };
  B.release = () => { for (const k in I.keys) I.keys[k] = false; I.mouse.down = false; I.mouse.right = false; };

  /** Konuşma, kaset, belge ve bulmaca ekranlarını oynayarak kapatır. */
  B.clear = (stopOnChoice = true) => {
    for (let n = 0; n < 500; n++) {
      const top = HK.UI.top();
      if (!top && !HK.Dialogue.busy) return;
      B.release();
      if (!top) { B.tick(12); B.press('Space'); continue; }
      if (top.name === 'tape') { B.tick(20); B.press('KeyE'); continue; }
      if (top.name === 'doc') { B.tick(20); B.press('Escape'); continue; }
      if (top.name === 'keypad') {
        for (const d of top.puzzle.code) { I.typed.push(d); B.tick(3); }
        B.tick(60); continue;
      }
      if (top.name === 'switches') {
        top.puzzle.target.forEach((v, i) => { if (top.puzzle.state[i] !== v) B.press('Digit' + (i + 1)); });
        B.tick(80); continue;
      }
      if (top.name === 'frequency') {
        for (let i = 0; i < 3; i++) {
          for (let k = 0; k < 12 && top.puzzle.val[i] !== top.puzzle.target[i]; k++) B.press('ArrowRight');
          B.press('ArrowDown');
        }
        B.tick(120); continue;
      }
      if (top.name === 'choice' && stopOnChoice) return;
      if (top.name === 'death') fail('beklenmeyen ölüm');
      fail('tanınmayan ekran');
    }
    fail('ekranlar kapanmadı');
  };

  const openable = (d) => d.open || !d.lock || (d.lock.item ? G.has(d.lock.item) : G.flag(d.lock.flag));
  B.walkable = (x, y) => {
    const W = HK.World;
    if (x < 0 || y < 0 || x >= W.w || y >= W.h || W.info(x, y).solid || W.blocked[y * W.w + x]) return false;
    const d = W.doorAt.get(y * W.w + x);
    return !d || openable(d);
  };
  /** Oyuncunun durabileceği noktalar üzerinde (yarım karo ızgara) en kısa yol. */
  B.path = (goal) => {
    const S = 8, W = HK.World, cols = W.w * 2, rows = W.h * 2, R = G.player.r + 0.05;
    const free = new Map();
    const ok = (i, j) => {
      if (i < 0 || j < 0 || i >= cols || j >= rows) return false;
      const key = j * cols + i;
      let v = free.get(key);
      if (v === undefined) {
        const e = { x: i * S, y: j * S, r: R };
        v = true;
        for (let ty = Math.floor((e.y - e.r) / T); ty <= Math.floor((e.y + e.r) / T) && v; ty++)
          for (let tx = Math.floor((e.x - e.r) / T); tx <= Math.floor((e.x + e.r) / T) && v; tx++) {
            const d = W.doorAt.get(ty * W.w + tx);
            const solid = W.info(tx, ty).solid || (d && !openable(d));
            if (solid && Math.hypot(e.x - HK.clamp(e.x, tx * T, tx * T + T), e.y - HK.clamp(e.y, ty * T, ty * T + T)) < e.r) v = false;
          }
        for (const s of W.solids) if (v && Math.hypot(e.x - HK.clamp(e.x, s.x, s.x + s.w), e.y - HK.clamp(e.y, s.y, s.y + s.h)) < e.r) v = false;
        free.set(key, v);
      }
      return v;
    };
    const p = G.player;
    const si = Math.round(p.x / S), sj = Math.round(p.y / S);
    const q = [[si, sj]], from = new Map([[sj * cols + si, null]]);
    for (let h = 0; h < q.length; h++) {
      const [i, j] = q[h];
      if (goal(i * S, j * S)) {
        const path = [];
        let k = j * cols + i;
        while (k !== null) { path.push([(k % cols) * S, Math.floor(k / cols) * S]); k = from.get(k); }
        return path.reverse();
      }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj, k = b * cols + a;
        if (from.has(k) || !ok(a, b)) continue;
        from.set(k, j * cols + i);
        q.push([a, b]);
      }
    }
    return null;
  };

  B.follow = (path, stopWhen) => {
    const p = G.player, level = G.levelId;
    let stuck = 0;
    for (let n = 1; n < path.length; n++) {
      const [tx, ty] = path[n];
      for (let f = 0; ; f++) {
        B.clear();
        if (G.levelId !== level || G.transition || (stopWhen && stopWhen())) { B.release(); return false; }
        const dx = tx - p.x, dy = ty - p.y;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) break;
        B.release();
        if (dx > 1) I.keys.KeyD = true; else if (dx < -1) I.keys.KeyA = true;
        if (dy > 1) I.keys.KeyS = true; else if (dy < -1) I.keys.KeyW = true;
        const t = G.target;
        if (t && t.tiles && !t.open && openable(t)) I.hits.KeyE = true;
        B.tick(1);
        if (f > 90) { stuck++; break; }
      }
      if (stuck > 6) { B.release(); fail('takıldı, hedef ' + (tx / T).toFixed(1) + ',' + (ty / T).toFixed(1)); }
    }
    B.release();
    return true;
  };

  B.walkTo = (tx, ty, stopWhen) => {
    B.clear();
    const gx = tx * T + 8, gy = ty * T + 8;
    const path = B.path((x, y) => Math.hypot(x - gx, y - gy) < 9);
    if (!path) fail('yol yok: ' + tx + ',' + ty);
    return B.follow(path, stopWhen);
  };

  B.ent = (id) => G.ents.find((e) => e.id === id);
  /** Etkileşimli nesneye yürür ve E'ye basar. */
  B.use = (id, hold) => {
    B.clear();
    const e = B.ent(id);
    if (!e) fail('nesne yok: ' + id);
    const reach = (e.reach || 21) - 3;
    const tried = [];
    for (let attempt = 0; attempt < 8; attempt++) {
      const path = B.path((x, y) => Math.hypot(x - e.x, y - e.y) < reach && !tried.some(([a, b]) => Math.hypot(x - a, y - b) < 6));
      if (!path) break;
      B.follow(path);
      B.tick(2);
      B.clear();
      if (G.target === e) {
        if (e.hold) {
          I.keys.KeyE = true;
          for (let f = 0; f < 200 && B.ent(id) && G.target === e; f++) { B.tick(1); if (HK.UI.top() || HK.Dialogue.busy) break; }
          I.keys.KeyE = false;
        } else B.press('KeyE', 4);
        B.clear();
        B.log.push(id);
        return true;
      }
      tried.push(path[path.length - 1]);
    }
    fail('etkileşim hedeflenemedi: ' + id + ' (hedef: ' + (G.target && G.target.id) + ')');
  };

  B.exit = () => {
    B.clear();
    const x = G.exits[0], from = G.levelId;
    const path = B.path((a, b) => a > x.x + 4 && a < x.x + x.w - 4 && b > x.y + 4 && b < x.y + x.h - 4);
    if (!path) fail('çıkışa yol yok');
    B.follow(path);
    for (let f = 0; f < 600 && G.levelId === from; f++) B.tick(1);
    if (G.levelId === from) fail('bölüm değişmedi');
    B.tick(30);
    B.clear();
    return G.levelId;
  };

  /** Hikâye koşusunda savaş sonucu değil ilerleme sınanır. */
  B.godmode = () => { G.player.invuln = 1e9; };

  /* ---- Bölüm senaryoları -------------------------------------------------- */
  B.chapters = {
    l1() {
      B.use('t1'); B.use('l1_photo'); B.use('l1_tv'); B.use('d_note'); B.use('d_calendar'); B.use('l1_pipe'); B.use('d_pills'); B.use('l1_mirror');
      B.use('l1_music'); B.use('l1_drawing'); B.use('l1_box');
      B.walkTo(24, 8); B.use('l1_phone');
      B.walkTo(30, 8); B.use('l1_plate'); B.use('l1_knock');
      return B.exit();
    },
    l2() {
      B.walkTo(8, 9); B.use('l2_booth1'); B.walkTo(13, 10); B.walkTo(23, 10); B.use('d_selfnote');
      B.use('d_poster'); B.use('d_news'); B.use('t2'); B.use('l2_memorial'); B.use('l2_keypad');
      B.use('l2_med1'); B.use('l2_fuse'); B.use('l2_ammo_b'); B.use('l2_med2');
      B.use('l2_pistol'); B.use('l2_clock'); B.use('l2_ammo_s'); B.use('l2_med3');
      B.walkTo(47, 10); B.use('l2_booth2');
      B.use('l2_fusebox'); B.use('l2_keypad');
      return B.exit();
    },
    l3() {
      B.use('l3_tv'); B.use('l3_drawer');
      B.use('d_court'); B.use('l3_med1'); B.use('l3_ammo1'); B.use('d_nurse'); B.use('l3_bed3'); B.use('l3_phone');
      B.use('d_personnel'); B.use('d_file'); B.use('t3'); B.use('l3_switch');
      return B.exit();
    },
    l4() {
      B.walkTo(13, 20);
      const p = G.player;
      let guard = 0;
      while ((G.loopCount || 0) < 2) { B.clear(); B.release(); I.keys.KeyD = true; B.tick(1); if (++guard > 3000) fail('döngü tetiklenmedi'); }
      B.release();
      while (!G.flag('loop_ok')) { B.clear(); B.release(); I.keys.KeyA = true; B.tick(1); if (++guard > 8000) fail('döngü kırılmadı'); }
      B.release();
      B.log.push('döngü x' + G.loopCount);
      B.walkTo(45, 20); B.use('d_log'); B.use('l4_glass');
      B.use('l4_freq');
      B.use('d_report'); B.use('d_diary'); B.use('t4');
      B.use('l4_shotgun'); B.use('l4_shells1'); B.use('l4_med3');
      void p;
      return B.exit();
    },
    l5() {
      B.use('l5_mem1'); B.use('l5_mem2'); B.use('d_letter'); B.use('l5_mem3');
      B.walkTo(36, 19); B.walkTo(41, 19); B.clear();
      for (let i = 0; i < 3; i++) if (!G.flag('relay' + i)) { B.godmode(); B.use('l5_relay' + i); }
      B.tick(60); B.clear();
      if (!G.flag('relays')) fail('röleler susmadı');
      B.use('t5'); B.use('l5_twin');
      return 'console';
    },
  };

  /** Konsola bas, seçimi yap, sonu jeneriğe kadar izle. */
  B.ending = (kind) => {
    B.use('l5_console');
    const top = HK.UI.top();
    if (!top || top.name !== 'choice') fail('seçim ekranı açılmadı');
    const idx = top.options.findIndex((o) => o.id === kind);
    const locked = top.options[idx].locked;
    if (locked) { B.press('Escape'); return { locked }; }
    B.tick(40);
    for (let i = 0; i < idx; i++) B.press('ArrowDown');
    B.press('Enter', 10);
    let pages = 0, last = -1;
    for (let n = 0; n < 300; n++) {
      const t = HK.UI.top();
      if (!t) fail('son ekranı kayboldu');
      if (t.name === 'ending') {
        if (!t.card && t.page !== last) { last = t.page; pages++; }
        B.tick(30); HK.render(1 / 60); B.press('KeyE', 4);
      } else if (t.name === 'credits') { B.tick(20); B.press('Escape', 90); }
      else if (t.name === 'menu') return { kind: G.ending || kind, pages, meta: JSON.parse(JSON.stringify(HK.Meta.data)) };
      else fail('beklenmeyen ekran');
    }
    fail('son tamamlanmadı');
  };
})();

/* Bölümdeki her eşyanın, belgenin ve çıkışın hâlâ erişilebilir olduğunu denetler. */
BOT.unreachable = () => {
  const HK = window.HK, G = HK.G, out = [];
  for (const e of G.ents) {
    if (e.visible && !e.visible(G)) continue;
    const reach = (e.reach || 21) - 1;
    if (!BOT.path((x, y) => Math.hypot(x - e.x, y - e.y) < reach)) out.push(e.id);
  }
  for (const x of G.exits) if (!BOT.path((a, b) => a >= x.x && a < x.x + x.w && b >= x.y && b < x.y + x.h)) out.push('çıkış→' + x.to);
  return out;
};
