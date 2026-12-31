# SEANS 47

**Herkes gitti. Ama biri hâlâ burada.**

**[▶ Tarayıcıda oyna](https://hassikomen.github.io/seans-47/)**

Tarayıcıda çalışan, kuş bakışı, piksel sanatlı bir psikolojik korku oyunu. HTML5 Canvas, JavaScript ve Web Audio API ile yazıldı; kütüphane, sunucu, internet ya da derleme adımı gerektirmez.

## Nasıl açılır

`index.html` dosyasına çift tıkla (Google Chrome ile). Hepsi bu.

Ses, tarayıcı kuralları gereği ilk tıklama ya da tuş basışından sonra başlar. Kulaklık önerilir.

## Kontroller

| Tuş | İşlev |
| --- | --- |
| W A S D (ya da ok tuşları) | Yürü (8 yön) |
| SHIFT | Koş (ses çıkarır, dayanıklılık harcar) |
| Fare | Nişan / fener yönü |
| Sol tık (ya da BOŞLUK) | Saldır |
| Sağ tık ya da F | Feneri odakla (çoğu yankıyı dondurur, pil harcar) |
| E | Etkileşim, konuşmayı ilerlet |
| R | Şarjör değiştir |
| Q | Sargı bezi kullan |
| 1 2 3 / fare tekeri | Silah seç |
| TAB ya da I | Envanter (eşyalar, belgeler, kasetler) |
| ESC ya da P | Duraklat |

## Telefonda oynamak

Oyun adresini telefonun tarayıcısında açın. Telefonda oyun dikey ekrana göre yerleşir. Ekranın sol yarısında parmağınızı kaydırarak yürüyün; kolu dışarı çekince koşarsınız. Sağ altta SALDIR, FENER, E, ŞARJÖR, SİLAH ve SARGI, sağ üstte ÇANTA ve duraklat düğmeleri vardır. SALDIR ya da FENER düğmesini sürükleyerek nişan alabilirsiniz; sürüklemezseniz saldırı en yakın hedefe döner.

## Kayıt

- Oyun önemli noktalarda kendiliğinden kontrol noktası yazar.
- Duraklatma menüsündeki **OYUNU KAYDET** tek bir elle kayıt yuvasına yazar.
- **DEVAM ET** en son yazılanı açar. Kayıtlar tarayıcının `localStorage` alanında durur; tarayıcı verilerini silersen onlar da silinir.

## İçerik

- Beş bağlantılı bölüm: Apartman, Boş Sokaklar, Hastane, Yeraltı Tesisi, Sinyal
- Üç son: SON HATIRA, DÖNGÜ, HİÇ KİMSE
- Dört yankı türü (takip eden, aniden atılan, yaklaşınca kaybolan, sese gelen) ve bir final varlığı
- Üç silah, 14 belge, 5 kaset, çalan telefonlar, radyo yayınları, duvar yazıları
- Şifreli kutu ve kapı, sigorta panosu, şalterler, döngüye giren koridor, frekans eşleştirme
- Ayarlar: genel ses, müzik, ses efektleri, parlaklık, ekran sarsıntısı, CRT efekti, tam ekran, zorluk (Hikâye / Normal / Kâbus), yön ipucu
- Yankılar görür, duyar, iz kaybedince son gördükleri yeri arar; baş üstü işaretleri (! ? ve saldırı çubuğu) niyetlerini gösterir
- Her bölümde saklı bir sarı kurdele, gizli bir geçit ve 10 başarım

## Klasör yapısı

```
seans-47/
  index.html
  css/style.css
  js/
    main.js      oyun döngüsü, bölüm yükleme, çizim
    engine.js    girdi, ekran ölçekleme, kamera, zamanlayıcı
    world.js     karo ızgarası, çarpışma, görüş hattı, yol bulma
    levels.js    beş bölümün yerleşimi ve olayları
    story.js     kaset, belge ve replik metinleri
    player.js  enemies.js  combat.js
    dialogue.js  inventory.js  puzzles.js  endings.js
    ui.js  save.js  audio.js
    font.js      Türkçe 5×7 bit eşlem yazı tipi
    sprites.js  props.js  tiles.js  lighting.js  effects.js
  assets/        (boş: aşağıya bak)
  tests/
```

`assets/` altındaki klasörler bilerek boştur: bütün çizimler, yazı tipi, sesler ve müzik çalışma sırasında kodla üretilir.

Jenerikteki "Gece Vardiyası Atölyesi" uydurma bir addır; `js/ui.js` içinden değiştirebilirsin.

## Testler

Node.js 22 ya da üstü ve kurulu Chrome/Edge yeterlidir. Chrome başka bir yerdeyse `CHROME_PATH` ortam değişkenini ayarla.

```
node tests/e2e.js       # beş bölümü ve üç sonu baştan sona oynar
node tests/systems.js   # hareket, çarpışma, savaş, yapay zekâ, kayıt, menü, ses, girdi
```

`e2e.js` içindeki test oyuncusu oyunu tuş basışlarıyla oynar, ama **ölümsüzdür** ve doğru yolu bilir: oyunun bitirilebildiğini kanıtlar, zorluk dengesini ölçmez.

## Bilinen eksikler

- Oyun kolu desteği yok. Telefon düzeni gerçek bir cihazda (özellikle iPhone Safari) denenmedi.
- Seslendirme yok. Konuşmalar, radyo ve telefon sesleri sentezlenmiş mırıltıdır; sözler ekranda yazar.
- Bütün sesler ve müzik sentezdir, kayıt kullanılmadı.
- Animasyonlar sade: kısa yürüme döngüleri; ölen yankılar parçacık olup dağılır, ayrı ölüm karesi yoktur.
- Zorluk ve tempo gerçek bir oyuncuyla sınanmadı.
- Otomatik testler Windows'ta başsız Chrome ile çalıştırıldı. Firefox, Safari ve Edge'de denenmedi.
- Tam ekran otomatik testte doğrulanamadı (başsız tarayıcı izin vermiyor).

---

## ⚠ Buradan sonrası SPOILER: çözümler ve son koşulları

<details>
<summary>Göstermek için tıkla</summary>

- **Bölüm 1:** Çocuk odasındaki kutunun şifresi `1711` (17 Kasım).
- **Bölüm 2:** Sigorta eczanenin arka deposunda, pano arka bahçede. Kapı şifresi `2340`.
- **Bölüm 3:** Geçiş kartı morgdaki aralık çekmecede. Şalterler: BİR ve DÖRT yukarıda.
- **Bölüm 4:** Koridor seni geri atınca başladığın yöne doğru yürü. Sunucu odasında yeşil dalgayı kırmızının üstüne oturt.
- **Bölüm 5:** Final varlığı silahla ölmez; üç röleyi vur ya da yanında E'yi basılı tut.
- **SON HATIRA:** 7 "gerçeğin parçası" belgesinden en az 5'ini oku **ve** en fazla 8 yankı öldür.
- **DÖNGÜ** ve **HİÇ KİMSE:** her zaman seçilebilir.

</details>
