/* ==========================================================================
   SEANS 47 — touch.js
   Telefon ve tablet: sanal kol, dokunmatik düğmeler, otomatik nişan ve
   tuş adlarının dokunmatik karşılıkları. Klavye/fare davranışını değiştirmez.
   ========================================================================== */
(function (HK) {
  const Touch = (HK.Touch = { on: false, aim: null, attacking: false });
  const RADIUS = 46;
  let layer, stick, knob, btnBox, back, joy = null, look = null;

  /* ---- Metinler ------------------------------------------------------- */
  const WORDS = [
    ['WASD ile yürü. Fare ile bak.', 'Ekranın solunda parmağını kaydırarak yürü.'],
    ['yanında E\'ye bas', 'yanında E düğmesine dokun'],
    ['SOL TIK ile savur', 'SALDIR düğmesiyle savur'],
    ['SAĞ TIK (ya da F)', 'FENER düğmesini basılı tut'],
    ['SAĞ TIKI basılı tut', 'FENER düğmesini basılı tut'],
    ['R: şarjör, 1-2: silah değiştir.', 'Sağda: ŞARJÖR ve SİLAH düğmeleri.'],
    [' [3]', ''],
    ['E\'yi basılı tut', 'E düğmesini basılı tut'],
    ['[ESC] geri', 'GERİ: kapat'],
    ['[ESC]', '[GERİ]'],
    ['A/D seç · E çevir', 'Şaltere dokun'],
    ['A/D sekme · W/S seç · E kullan', 'Dokunarak seç ve kullan'],
    ['BOŞLUK: hızlandır · ', ''],
    ['←/→ değiştir', 'Dokunarak değiştir'],
    ['[E] devam', 'Dokun: devam'],
    ['[E] kapat', 'Dokun: kapat'],
    ['[E] jenerik', 'Dokun: jenerik'],
    ['[E] tamamını oku', 'Dokun: tamamını oku'],
    ['[E] yeniden dinle', 'Dokun: yeniden dinle'],
    ['Başlamak için tıkla ya da bir tuşa bas', 'Başlamak için dokun'],
    ['W/S · FARE · ENTER', 'DOKUN'],
  ];
  const say = (Touch.text = (s) => {
    if (!Touch.on || typeof s !== 'string') return s;
    for (const [a, b] of WORDS) if (s.includes(a)) s = s.split(a).join(b);
    return s;
  });
  function wrapText() {
    const F = HK.Font, D = HK.Dialogue;
    const draw = F.draw, width = F.width, wrap = F.wrap, talk = D.say, sub = D.sub;
    F.draw = function (g, text, ...rest) { return draw.call(this, g, say(text), ...rest); };
    F.width = function (text, ...rest) { return width.call(this, say(text), ...rest); };
    F.wrap = function (text, ...rest) { return wrap.call(this, say(text), ...rest); };
    D.say = function (lines, cb) { return talk.call(this, lines.map(([who, t]) => [who, say(t)]), cb); };
    D.sub = function (who, t) { return sub.call(this, who, say(t)); };
  }

  /* ---- Nişan ---------------------------------------------------------- */
  /** Oyuncunun bakacağı açı; null ise yürüyüş yönü geçerlidir. */
  Touch.angle = (p) => {
    if (!Touch.on) return null;
    if (Touch.aim !== null) return Touch.aim;
    if (!Touch.attacking) return null;
    const w = HK.WEAPONS[p.weapon];
    let best = null, bd = !w ? 0 : w.melee ? 46 : 210;
    for (const t of HK.Combat.targets()) {
      const d = HK.dist(p.x, p.y, t.x, t.y);
      if (d < bd && HK.World.lineClear(p.x, p.y, t.x, t.y)) { bd = d; best = t; }
    }
    return best ? Math.atan2(best.y - p.y, best.x - p.x) : null;
  };

  /* ---- Katman --------------------------------------------------------- */
  const inGame = () => HK.G.playing && !HK.UI.top() && !HK.Dialogue.busy && !!HK.G.player && !HK.G.player.dead && !HK.G.transition;
  const BACK_ON = new Set(['settings', 'credits', 'keypad', 'switches', 'frequency', 'inventory', 'doc', 'tape', 'choice', 'pause', 'achievements']);

  const el = (cls, parent, text) => {
    const e = document.createElement('div');
    e.className = cls;
    if (text) e.textContent = text;
    parent.appendChild(e);
    return e;
  };

  function button(id, label, parent, down, up) {
    const b = el('tbtn', parent, label);
    b.id = 't-' + id;
    let pid = null, x0 = 0, y0 = 0;
    const end = (e) => {
      if (e.pointerId !== pid) return;
      pid = null; b.classList.remove('on'); up && up();
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (pid !== null) return;
      pid = e.pointerId; x0 = e.clientX; y0 = e.clientY;
      try { b.setPointerCapture(pid); } catch (err) { /* sentetik olay */ }
      b.classList.add('on'); down && down();
    });
    b.addEventListener('pointermove', (e) => {
      // saldırı ve fener düğmesi sürüklenirse o yöne nişan alınır
      if (e.pointerId !== pid || !b.dataset.aim) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.hypot(dx, dy) > 14) Touch.aim = Math.atan2(dy, dx);
    });
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
    return b;
  }

  function release() {
    const I = HK.Input;
    joy = null; look = null; Touch.aim = null; Touch.attacking = false;
    for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'KeyF', 'KeyE']) I.keys[k] = false;
    if (stick) stick.style.display = 'none';
  }

  function moveStick(e) {
    const I = HK.Input, dx = e.clientX - joy.x, dy = e.clientY - joy.y, len = Math.hypot(dx, dy);
    const nx = len ? dx / len : 0, ny = len ? dy / len : 0, live = len > 11;
    I.keys.KeyA = live && nx < -0.38; I.keys.KeyD = live && nx > 0.38;
    I.keys.KeyW = live && ny < -0.38; I.keys.KeyS = live && ny > 0.38;
    I.keys.ShiftLeft = len > RADIUS * 1.45; // kolu dışarı çekince koşar
    const c = Math.min(len, RADIUS);
    knob.style.transform = `translate(${nx * c}px, ${ny * c}px)`;
    stick.classList.toggle('run', I.keys.ShiftLeft);
  }

  /** Menü ve konuşmalarda dokunuş, fare tıklaması gibi davranır. */
  function tap(e) {
    const m = HK.Input.mouse, r = HK.Display.screen.getBoundingClientRect();
    m.x = HK.clamp(((e.clientX - r.left) / r.width) * HK.W, 0, HK.W - 1);
    m.y = HK.clamp(((e.clientY - r.top) / r.height) * HK.H, 0, HK.H - 1);
    m.moved = true; m.hit = true;
  }

  function build() {
    layer = el('', document.body); layer.id = 'touch';
    stick = el('stick', layer); knob = el('knob', stick);
    btnBox = el('buttons', layer);
    const I = HK.Input;
    const hit = (code) => () => { I.hits[code] = true; };
    const atk = button('attack', 'SALDIR', btnBox, () => { Touch.attacking = true; I.hits.Space = true; }, () => { Touch.attacking = false; Touch.aim = null; });
    const lamp = button('lamp', 'FENER', btnBox, () => { I.keys.KeyF = true; }, () => { I.keys.KeyF = false; Touch.aim = null; });
    atk.dataset.aim = lamp.dataset.aim = '1';
    button('use', 'E', btnBox, () => { I.keys.KeyE = true; I.hits.KeyE = true; }, () => { I.keys.KeyE = false; });
    button('reload', 'ŞARJÖR', btnBox, hit('KeyR'));
    button('weapon', 'SİLAH', btnBox, () => { I.mouse.wheel = 1; });
    button('heal', 'SARGI', btnBox, hit('KeyQ'));
    button('pause', 'II', layer, hit('Escape'));
    button('bag', 'ÇANTA', layer, hit('Tab'));
    back = button('back', 'GERİ', layer, hit('Escape'));

    layer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!inGame()) return tap(e);
      try { layer.setPointerCapture(e.pointerId); } catch (err) { /* sentetik olay */ }
      if (e.clientX < innerWidth * 0.5) {
        if (joy) return;
        joy = { id: e.pointerId, x: e.clientX, y: e.clientY };
        stick.style.display = 'block'; stick.style.left = joy.x + 'px'; stick.style.top = joy.y + 'px';
        moveStick(e);
      } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    layer.addEventListener('pointermove', (e) => {
      if (joy && e.pointerId === joy.id) moveStick(e);
      else if (look && e.pointerId === look.id) {
        const dx = e.clientX - look.x, dy = e.clientY - look.y;
        if (Math.hypot(dx, dy) > 14) Touch.aim = Math.atan2(dy, dx);
      }
    });
    const end = (e) => {
      if (joy && e.pointerId === joy.id) {
        joy = null; stick.style.display = 'none';
        for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) I.keys[k] = false;
      }
      if (look && e.pointerId === look.id) { look = null; Touch.aim = null; }
    };
    layer.addEventListener('pointerup', end);
    layer.addEventListener('pointercancel', end);
    // tarayıcının kaydırma, büyütme ve taklit fare olaylarını kapat; sesi hareket içinde aç
    layer.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    layer.addEventListener('touchend', (e) => { e.preventDefault(); HK.onGesture && HK.onGesture(); }, { passive: false });
    layer.addEventListener('pointerup', () => HK.onGesture && HK.onGesture());
  }

  let shown = '';
  function refresh() {
    requestAnimationFrame(refresh);
    const play = inGame(), top = HK.UI.top();
    const hasBack = !!top && BACK_ON.has(top.name);
    const key = [play, hasBack].join();
    // silahlık her karede: melee basılı tutulunca tekrar vurur
    const p = HK.G.player;
    if (Touch.attacking && play && p && HK.WEAPONS[p.weapon] && HK.WEAPONS[p.weapon].melee) HK.Input.hits.Space = true;
    if (key === shown) return;
    shown = key;
    if (!play) release();
    layer.classList.toggle('play', play);
    back.style.display = hasBack ? 'flex' : 'none';
  }

  /** Çentik ve ana ekran çizgisi payları (CSS pikseli). */
  Touch.safe = () => {
    const probe = el('safe', document.body), cs = getComputedStyle(probe);
    const out = { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
    probe.remove();
    return out;
  };

  Touch.enable = () => {
    if (Touch.on) return;
    Touch.on = true;
    document.body.classList.add('touch');
    for (const t of Object.values(HK.TAPES)) t.lines = t.lines.map(say);
    for (const i of Object.values(HK.ITEMS)) i.desc = say(i.desc);
    wrapText();
    build();
    HK.Display.resize();
    refresh();
  };

  /** main.js açılışta çağırır. */
  Touch.init = () => {
    const coarse = matchMedia('(pointer: coarse)').matches;
    if (coarse || /[?&]touch=1/.test(location.search)) Touch.enable();
    else addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') Touch.enable(); });
    addEventListener('touchend', () => HK.onGesture && HK.onGesture());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { HK.Input.releaseAll(); release(); HK.onBlur && HK.onBlur(); }
      else if (HK.Audio.ready) HK.Audio.init();
    });
  };
})(window.HK);
