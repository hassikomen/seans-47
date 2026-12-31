'use strict';
/* ==========================================================================
   SEANS 47 — story.js
   Kasetler, belgeler, eşyalar ve telefon/radyo konuşmaları.

   SENARYONUN GERÇEĞİ (SPOILER):
   17 Kasım 2038, 23.40. Kerem Soylu yağmurda 7 yaşındaki Ela Aras'a çarptı,
   kaçtı, on bir dakika sonra geri döndü. Suçuna dayanamayınca o geceyi
   sildirmek için Yankı Programı'na başvurdu. Programı yürüten Dr. Deniz Aras,
   Ela'nın annesiydi. Geceyi silmek yerine Kerem'in üzerine kendi anılarını
   yazmaya başladı. Oyuncunun yürüdüğü şehir Kerem'in zihnidir; "yankılar"
   onun silinmemek için direnen hatıralarıdır. Bu 47. seanstır.
   ========================================================================== */
(function (HK) {
  /* who: kimin sesi (mırıltı tınısı ve renk), t: metin */
  HK.VOICES = {
    self: { name: 'KENDİ SESİN', color: '#d4ac3a', voice: 'self' },
    you: { name: 'SEN', color: '#c9c4b4', voice: 'self' },
    radio: { name: 'RADYO', color: '#a9c0b2', voice: 'radio' },
    phone: { name: 'TELEFON', color: '#a9c0b2', voice: 'phone' },
    woman: { name: 'KADIN SESİ', color: '#e0a0a0', voice: 'deniz' },
    deniz: { name: 'DR. DENİZ ARAS', color: '#e0a0a0', voice: 'deniz' },
    ela: { name: 'ÇOCUK SESİ', color: '#d4ac3a', voice: 'ela' },
    echo: { name: 'YANKI', color: '#8e8a9a', voice: 'echo' },
    none: { name: '', color: '#b9b4a6', voice: 'narrator' },
  };

  HK.TAPES = {
    t1: {
      title: 'KASET 1 — "Henüz"',
      lines: [
        'Eğer bunu dinliyorsan... henüz beni öldürmemişsin demektir.',
        'Sesi tanıdın. Çünkü senin sesin. Daha doğrusu, sesimiz.',
        'Kapının üstünde bir isim yazıyor. O isim senin değil.',
        'Sokakta gördüklerin canavar değil. Onları vurma, vurmak zorunda değilsen.',
        'Her biri, benden geriye kalan son şeyler.',
        'Fenerin gözlerini kamaştırır. SAĞ TIKI basılı tut ve yürü git.',
        'Çünkü hatırladığın her şey... sana verildi.',
      ],
    },
    t2: {
      title: 'KASET 2 — "Yağmur"',
      lines: [
        'Yağmur durmuyor, değil mi? O gece de durmamıştı.',
        'Hangi gece olduğunu sorma. Henüz taşıyamazsın.',
        'Telefon çalarsa aç. Ama karşındaki sesi tanıdığını sanma.',
        'Sana "canım" diyecek. Sana söylemiyor.',
        'Sarı yağmurluklu kızı görürsen... peşinden koşma.',
        'Ben bir kere koştum. Yetişemedim. Hiç yetişemeyeceğim.',
      ],
    },
    t3: {
      title: 'KASET 3 — "Form"',
      lines: [
        'Formu imzaladım. "Tek bir geceyi silin," dedim. "Gerisi kalsın."',
        'Doktor hanım gülümsedi. Gülümsemesi gözlerine ulaşmadı.',
        'Adımı okuyunca kalemi elinden düştü.',
        'Sonra bana bir bardak su verdi ve "Hiç merak etmeyin," dedi.',
        '"Hiçbir şeyi unutmayacaksınız."',
      ],
    },
    t4: {
      title: 'KASET 4 — "On Bir Dakika"',
      lines: [
        'On bir dakika.',
        'Frene bastım. Aynaya baktım. Sonra gaza bastım.',
        'On bir dakika sürdüm. Radyoda bir şarkı vardı, sözlerini hâlâ biliyorum.',
        'Sonra döndüm. Geç kalmıştım.',
        'Bunu bir annenin anısıyla değil, direksiyondaki ellerimle hatırlıyorum.',
        'Demek hâlâ buradayım.',
      ],
    },
    t5: {
      title: 'KASET 5 — "Sinyal"',
      lines: [
        'Buraya kadar geldiysen artık ikimizi de biliyorsun.',
        'Seçeceğin şeyi ben seçemem. Ben sadece bir kaset kaydıyım.',
        'Onu haklı bulabilirsin. Bazı geceler ben de haklı buluyorum.',
        'Ama bir insanın cezası, başka bir insan olmak olmamalı.',
        'Hangimiz kalırsa kalsın... kızın adını unutma.',
      ],
    },
  };

  /* key: true olan belgeler "gerçeğin parçası" sayılır ve SON HATIRA için gerekir. */
  HK.DOCS = {
    d_note: {
      title: 'Buzdolabı Notu', style: 'note', prop: 'paper',
      text: 'Ela,\n\nSütünü iç. Akşam yine geç kalacağım, laboratuvarda işim var. Kapıyı kimseye açma. Sarı yağmurluğun kurudu, askıda.\n\nSeni çok seviyorum.\n— Annen',
    },
    d_calendar: {
      title: 'Duvar Takvimi', style: 'note', prop: 'paper',
      text: 'KASIM 2038\n\nAyın 17\'si kırmızı kalemle, kâğıt yırtılana kadar daire içine alınmış.\n\nAltında titrek bir el yazısı:\n"23.40"\n\nSonraki günlerin hiçbiri işaretlenmemiş. Takvimin yaprağı bir daha hiç çevrilmemiş.',
    },
    d_pills: {
      title: 'Reçete', style: 'form', prop: 'paper',
      text: 'HASTA: D. ARAS\nTEŞHİS: Uzamış yas tepkisi, uykusuzluk\nİLAÇ: Uyku düzenleyici, gece 1 tablet\n\nHekim notu: Hasta ilacı reddediyor. "Uyursam unuturum," diyor.',
    },
    d_news: {
      title: 'Gazete Küpürü', style: 'news', key: true, prop: 'paper',
      text: 'LİMAN CADDESİ\'NDE ÇARPIP KAÇTI\n\n17 Kasım gecesi şiddetli yağışta karşıdan karşıya geçen 7 yaşındaki E.A. hayatını kaybetti.\n\nKamera kayıtlarına göre sürücü K.S. (34) olay yerinden ayrıldı, 11 dakika sonra geri dönerek ambulans çağırdı.\n\nDoktorlar, çocuğun o dakikalarda hâlâ hayatta olduğunu belirtti.',
    },
    d_poster: {
      title: 'Kayıp İlanı', style: 'note', prop: 'paper',
      text: 'KAYIP\n\nSARI YAĞMURLUKLU KIZ ÇOCUĞU\n7 yaşında. En son Liman Caddesi\'nde görüldü.\nGören varsa lütfen arasın.\n\nAltına başka bir kalemle, bastıra bastıra yazılmış:\n\nBULAMAYACAKSIN.\nHER SEFERİNDE ARIYORSUN.',
    },
    d_selfnote: {
      title: 'Cebinden Çıkmayan Not', style: 'note', prop: 'paper',
      text: 'Bunu yine bulacaksın.\n\nEl yazısına bak. Sonra telefon kulübesindeki camda kendi parmağınla bir şey yaz.\n\nAynı değil, değil mi? Elin başka yazıyor. Aklın başka hatırlıyor.\n\n(46. kez bırakıyorum.)',
    },
    d_file: {
      title: 'Hasta Dosyası No: 047', style: 'form', key: true, prop: 'paper',
      text: 'YANKI PROGRAMI — KABUL FORMU\n\nHASTA: K.S. (34), erkek. Gece vardiyasında depo işçisi.\nTALEP: Tek bir olaya ait anının silinmesi.\nHASTA BEYANI: "O geceyi hatırladıkça nefes alamıyorum."\nSORUMLU HEKİM: Dr. D. Aras\n\nİmza: titrek, ama okunaklı. Ne yazdığını okuyunca elin kendiliğinden aynı kıvrımı çiziyor.',
    },
    d_personnel: {
      title: 'Personel Kaydı', style: 'form', key: true, prop: 'paper',
      text: 'AD SOYAD: Dr. Deniz ARAS\nCİNSİYET: Kadın\nBİRİM: Bellek Araştırmaları\nMEDENİ DURUM: Bekâr. Bir çocuk: Ela (7).\n\nEK (18.11.2038): Aile vefatı nedeniyle izin.\nEK (02.03.2039): İzin süresi dolmadan göreve döndü. Kendi isteğiyle gece seanslarını üstlendi.',
    },
    d_nurse: {
      title: 'Hemşire Notu', style: 'note', prop: 'paper',
      text: 'Gece vardiyasına:\n\nAsansör panosu yine attı. Şalterleri şu düzende bırakın:\n\nBİR yukarı, İKİ aşağı,\nÜÇ aşağı, DÖRT yukarı.\n\nBir de... Doktor hanım geceleri 3 numaralı hastanın başında ninni söylüyor. Hasta erkek, otuzlarında. Neden çocuk ninnisi söylediğini soramadım.',
    },
    d_court: {
      title: 'Mahkeme Kararı', style: 'form', key: true, prop: 'paper',
      text: 'KARAR NO: 2039/114\n\nSanık Kerem SOYLU\'nun taksirle ölüme neden olma suçundan 2 yıl hapis cezasına, sanığın duyduğu pişmanlık ve olay yerine geri dönmesi gözetilerek cezanın ERTELENMESİNE...\n\nKenarda, mavi mürekkeple:\n"Erteledikleri şey benim kızım."',
    },
    d_report: {
      title: 'Proje Raporu: SİNYAL', style: 'report', key: true, prop: 'paper',
      text: 'YÖNTEM: Silme veya yazma öncesinde deneğin tanıdığı bütün yüzler bastırılır.\n\nYAN ETKİ: Denek, boş bir şehirde uyandığını algılar. "Herkes gitmiş."\n\nDirenen anılar, denek tarafından yabancı ve tehditkâr varlıklar olarak görülür. Deneğin onları kendi eliyle yok etmesi, yazma işlemini belirgin biçimde HIZLANDIRIR.',
    },
    d_log: {
      title: 'Seans Günlüğü', style: 'report', key: true, prop: 'paper',
      text: 'SEANS 12: Denek "Ela" adını ilk kez kendiliğinden söyledi.\n\nSEANS 31: Denek kendini anne sanıyor. Sesi aynı kaldı; bunu fark etmiyor.\n\nSEANS 46: Denek gerçeği öğrendiğinde çöktü. Baştan.\n\nSEANS 47: Devam ediyor.',
    },
    d_diary: {
      title: 'Deniz\'in Defteri', style: 'note', key: true, prop: 'paper',
      text: 'Bu gece elim titredi.\n\nOna acıdığım için değil. Uykusunda "Özür dilerim" dediği için. Benim sesimle değil, kendi sesiyle.\n\nElim sildirme tuşunun üstünde kaldı.\n\nEla olsa onu affeder miydi?\nEla herkesi affederdi.\nBen Ela değilim.',
    },
    d_letter: {
      title: 'Kerem\'in Mektubu', style: 'note', prop: 'paper',
      text: 'Annem,\n\nBir programa yazıldım. Bittiğinde o geceyi hatırlamayacakmışım. Sevinmem gerekiyor ama içimde bir şey itiraz ediyor.\n\nBen unutursam, onu orada kimin yalnız bıraktığını kim bilecek?\n\nYarın sabah yine de gideceğim. Affet.\n— Kerem',
    },
  };
  HK.KEY_DOCS = Object.keys(HK.DOCS).filter((k) => HK.DOCS[k].key);
  /* SON HATIRA koşulları */
  HK.TRUTH_NEEDED = 5;
  HK.KILL_LIMIT = 8;

  HK.ITEMS = {
    player_tape: { name: 'Kasetçalar', desc: 'Eski, sarı düğmeli. İçinde sürekli bir şey var.', icon: 'cassette' },
    pipe: { name: 'Demir Boru', desc: 'Yakın dövüş silahı. Sessiz sayılır. [1]', icon: 'pipe' },
    pistol: { name: 'Tabanca', desc: 'Sekizlik şarjör. Sesi uzaktan duyulur. [2]', icon: 'pistol' },
    shotgun: { name: 'Pompalı Tüfek', desc: 'Dört fişek alır. Her şeyi uyandırır. [3]', icon: 'shotgun' },
    ammo_p: { name: 'Tabanca Mermisi', desc: 'Yedek tabanca mermisi.', icon: 'ammo', stack: true },
    ammo_s: { name: 'Fişek', desc: 'Pompalı tüfek için.', icon: 'shell', stack: true },
    medkit: { name: 'Sargı Bezi', desc: 'Canın bir kısmını geri verir. [Q]', icon: 'med', stack: true },
    homekey: { name: 'Daire Anahtarı', desc: 'Anahtarlıkta küçük, plastik bir sarı yağmurluk.', icon: 'key' },
    fuse: { name: 'Sigorta', desc: 'Sokak panosuna uyar.', icon: 'fuse' },
    keycard: { name: 'Kırmızı Kart', desc: 'Arşiv kanadının geçiş kartı. Fotoğrafı kazınmış.', icon: 'card' },
    musicbox: { name: 'Müzik Kutusu', desc: 'Kurunca bir ninni çalar. Birinin uyuması için. [Envanterden çal]', icon: 'box' },
    photo: { name: 'Fotoğraf', desc: 'Salıncakta sarı yağmurluklu bir kız. Arkasında bir kadın gülüyor. Sen fotoğrafta yoksun.', icon: 'photo' },
  };

  /* Yankı silindiğinde geride kalan son cümle: Kerem'den kopan bir hatıra. */
  HK.LOST_MEMORIES = [
    '...annem sarma sarardı...', '...ilk maaşımla bisiklet...', '...deniz kokusu, temmuz...', '...babamın saati...',
    '...ilkokulda üçüncü sıra...', '...askerden mektup...', '...gülüşünü unutma...', '...balkonda demli çay...',
    '...Zeynep, bekle...', '...kedinin adı Duman\'dı...', '...kardeşimin düğünü...', '...adım... adım neydi...',
    '...kar yağdığı sabah...', '...ustamın elleri...', '...eve dönüş yolu...', '...bir şarkı vardı...',
    '...kırmızı bisiklet zili...', '...annemin sesi...',
  ];
  /* Yankıların canlıyken fısıldadıkları. */
  HK.ECHO_LINES = {
    shadow: ['Kerem?', 'Nereye gidiyorsun?', 'Bu sen değilsin.', 'Geri dön.'],
    crawler: ['FREN!', 'DİKKAT ET!', 'ÖNÜNE BAK!'],
    known: ['Beni tanımadın mı?', 'Oğlum...', 'Aramadın hiç.', 'Yüzüme bak.', 'Ben buradaydım.'],
    listener: ['...duyuyor musun...', '...o ses...', '...çarpma sesi...'],
  };
})(window.HK);
