'use strict';
/* ==========================================================================
   SEANS 47 — save.js
   localStorage üzerinde ayarlar, kontrol noktası, elle kayıt ve kalıcı
   "meta" bilgisi (kaç döngü, görülen sonlar).
   ========================================================================== */
(function (HK) {
  const K = { settings: 'hickimse.settings.v1', check: 'hickimse.checkpoint.v1', manual: 'hickimse.save.v1', meta: 'hickimse.meta.v1' };

  const store = {
    get(key) {
      try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch (e) { return null; }
    },
    set(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
    },
    del(key) { try { localStorage.removeItem(key); } catch (e) { /* depolama kapalı */ } },
  };

  const DEFAULTS = { master: 0.8, music: 0.7, sfx: 0.8, shake: true, crt: true, bright: 0.5, diff: 1, hint: true };
  /* zorluk: alınan hasar ve yankı hızı çarpanları */
  HK.DIFFICULTY = [{ name: 'HİKÂYE', dmg: 0.55, speed: 0.86 }, { name: 'NORMAL', dmg: 1, speed: 1 }, { name: 'KÂBUS', dmg: 1.5, speed: 1.14 }];
  HK.Settings = {
    data: Object.assign({}, DEFAULTS, store.get(K.settings) || {}),
    get difficulty() { return HK.DIFFICULTY[this.data.diff] || HK.DIFFICULTY[1]; },
    save() { store.set(K.settings, this.data); },
    apply() {
      document.body.classList.toggle('crt', this.data.crt);
      HK.Audio.applyVolumes();
    },
  };

  const valid = (d) => !!d && d.v === 1 && typeof d.level === 'string' && !!d.items && !!d.flags;

  HK.Save = {
    keys: K,
    snapshot() {
      const G = HK.G, p = G.player;
      return {
        v: 1, when: Date.now(), level: G.levelId, x: Math.round(p.x), y: Math.round(p.y),
        hp: Math.max(1, Math.round(p.hp)), stamina: Math.round(p.stamina), battery: Math.round(p.battery),
        weapon: p.weapon, mags: Object.assign({}, p.mags), angle: p.angle,
        items: Object.assign({}, G.items), docs: G.docs.slice(), tapes: G.tapes.slice(),
        flags: Object.assign({}, G.flags), taken: Object.assign({}, G.taken), dead: Object.assign({}, G.dead),
        kills: G.kills, playTime: Math.round(G.playTime), deaths: G.deaths,
      };
    },
    checkpoint() { return store.set(K.check, this.snapshot()); },
    manual() { return store.set(K.manual, this.snapshot()); },
    read(slot) { const d = store.get(K[slot]); return valid(d) ? d : null; },
    /** En son yazılan kayıt. */
    latest() {
      const a = this.read('check'), b = this.read('manual');
      if (a && b) return a.when > b.when ? a : b;
      return a || b;
    },
    clear() { store.del(K.check); store.del(K.manual); },
  };

  HK.Meta = {
    data: Object.assign({ loops: 0, endings: {}, runs: 0, ach: {} }, store.get(K.meta) || {}),
    save() { store.set(K.meta, this.data); },
  };

  /* Başarımlar kayıtlar silinse de kalır. secret: açılana kadar adı görünmez. */
  HK.ACHIEVEMENTS = {
    tape: { name: 'Kendi Sesin', desc: 'İlk kaseti dinle.' },
    ribbon1: { name: 'Sarı İz', desc: 'İlk sarı kurdeleyi bul.' },
    ribbons: { name: 'Beş Düğüm', desc: 'Beş sarı kurdelenin tamamını bul.' },
    docs: { name: 'Arşivci', desc: 'Bir oyunda bütün belgeleri oku.' },
    relays: { name: 'Sessizlik', desc: 'Vericiyi sustur.' },
    hatira: { name: 'Son Hatıra', desc: 'O geceyi hatırla.', secret: true },
    dongu: { name: 'Döngü', desc: 'Aramaya devam et.', secret: true },
    hickimse: { name: 'Hiç Kimse', desc: 'İkiniz de gidin.', secret: true },
    merhamet: { name: 'Kimseyi Silme', desc: 'Hiçbir yankıyı yok etmeden bir sona ulaş.', secret: true },
    kabus: { name: 'Uykusuz', desc: 'Kâbus zorluğunda bir sona ulaş.' },
  };
  HK.unlock = (id) => {
    const a = HK.ACHIEVEMENTS[id];
    if (!a || HK.Meta.data.ach[id]) return;
    HK.Meta.data.ach[id] = 1;
    HK.Meta.save();
    HK.UI.toast('★ Başarım: ' + a.name, 3);
  };
})(window.HK);
