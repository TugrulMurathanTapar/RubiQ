# RubiQ — 3D Zeka Küpü Platformu

**RubiQ**, tamamen tarayıcıda (client-side) çalışan, **hiçbir backend veya API anahtarı gerektirmeyen**, harici CDN bağımlılığı bulunmayan, %100 **Türkçe** bir 3D Rubik Küp simülatörü, adım adım çözücü, WCA zamanlayıcı ve etkileşimli öğrenme rehberidir.

## ✨ Özellikler

- **3D Küp Simülatörü (`2×2`, `3×3`, `4×4`)**
  - Donanım hızlandırmalı, akıcı 3D katman döndürme animasyonları
  - Akıllı mod: Etiketten sürükleyerek doğrudan yüz çevirme, boş alandan sürükleyerek kamerayı döndürme
  - 4 görsel stil: **Klasik**, **Stickerless (Mat)**, **Karbon Fiber**, **Pastel**
  - Geri Al / Yinele, özel algoritma girişi, dilim hamleleri (`M`, `E`, `S`), merkez harfleri ve klavye kısayolları
  - Küp çözüldüğünde sesli ve konfeti kutlamalı geri bildirim
- **Akıllı 3×3 Çözücü & Renk Boyama Editörü**
  - Kendi fiziksel küpünün renklerini 2D açılım üzerinde boya
  - Otomatik geçerlilik ve parite kontrolü (ters kenar, dönük köşe, eksik renk uyarıları)
  - 7 aşamalı Türkçe açıklamalı **adım adım çözüm** ve canlı 3D oynatıcı
- **WCA Hız Küpü Zamanlayıcısı**
  - `Space` tuşuna basılı tut → kırmızı (hazırlanıyor) → yeşil (hazır) → bırak ve başla!
  - İsteğe bağlı **15 saniye İnceleme (Inspection)** süresi (8sn / 12sn sesli uyarılarıyla)
  - Otomatik `Son`, `En İyi (PB)`, `Ao5`, `Ao12`, `Ortalama` hesaplamaları ve SVG performans grafiği
  - `+2`, `DNF`, silme, JSON dışa/içe aktarma ve `localStorage` kalıcılığı
- **Türkçe Rehber & CFOP Algoritma Kütüphanesi**
  - 7 adımlı başlangıç rehberi, interaktif notasyon kartları, F2L / 2-Look OLL / 2-Look PLL kütüphanesi ve terimler sözlüğü
  - Favoriler, arama/filtreleme ve her kartta canlı **3D Önizleme** oynatıcısı
- **Çevrimdışı Satranç Botu (Yeni Yan Sekme)**
  - Tam FIDE kurallı motor: rok, geçerken alma (en passant), terfi, şah mat, pat, 50 hamle, 3 kez tekrar ve yetersiz materyal kontrolü
  - Zorluk seviyeleri: **Kolay (~700 Elo)**, **Orta (~1800 Elo)**, **Zor (Maksimum Güç / 2700 Hedef)**
  - Oyun öncesi **Beyaz / Siyah / Rastgele** taraf seçimi
  - Canlı değerlendirme çubuğu, ipucu, geri al, PGN kopyala, alınan taşlar, sürükle-bırak ve 3 tahta teması
  - Sıfır API: PeSTO + PVS + Null-Move + LMR + Quiescence + Transposition Table + Açılış Kitabı (`chess-worker.js` ile arka planda)
- **Açık / Koyu Tema** ve **Web Audio API** ile sentezlenmiş mekanik ses efektleri

## 📁 Dosya Yapısı

```text
RubiQ/
├── index.html          # Ana sayfa (SPA)
├── .nojekyll           # GitHub Pages Jekyll devre dışı bırakıcı
├── README.md           # Proje dokümantasyonu
├── assets/
│   └── favicon.svg     # RubiQ 3D küp logosu / favicon
├── css/
│   └── style.css       # Koyu/açık tema, glassmorphism, responsive ve 3D stiller
└── js/
    ├── cube-core.js    # 2x2 / 3x3 / 4x4 matematiksel küp motoru ve karıştırıcı
    ├── cube-solver.js  # Gerçek 3x3 katman-katman çözücü ve parite doğrulayıcı
    ├── cube-3d.js      # CSS 3D görüntüleyici, orbit kamera ve animasyon motoru
    ├── sound.js        # Web Audio API mekanik ses efektleri
    ├── data.js         # Türkçe rehber, notasyon ve CFOP algoritma verileri
    ├── timer.js        # WCA zamanlayıcı, istatistik ve SVG grafik modülü
    ├── painter.js      # 2D renk boyama editörü
    ├── chess-engine.js # Tam FIDE kurallı çevrimdışı satranç motoru
    ├── chess-ai.js     # PeSTO + PVS + TT + Açılış Kitabı çok seviyeli satranç yapay zekası
    ├── chess-worker.js # Satranç botu arka plan Web Worker'ı
    ├── chess-ui.js     # SVG satranç taşları, tahta ve etkileşim yöneticisi
    └── app.js          # Uygulama koordinatörü
```

## 🚀 GitHub Pages (`github.io`) Üzerinde Yayınlama

Bu klasördeki tüm dosyalar doğrudan GitHub Pages üzerinde çalışacak şekilde **göreli yollarla (`./`)** hazırlanmıştır ve hiçbir derleme (build) adımı gerektirmez.

1. GitHub'da yeni bir depo oluştur (ör. `RubiQ` veya kullanıcı siten için `kullaniciadi.github.io`).
2. Masaüstündeki **`RubiQ` klasörünün içindeki tüm dosya ve klasörleri** (`index.html`, `.nojekyll`, `assets/`, `css/`, `js/`, `README.md`) deponun kök dizinine yükle.
3. Depoda **Settings → Pages** bölümüne git.
4. **Source** altında **Deploy from a branch** seç, branch olarak **`main`**, klasör olarak **`/ (root)`** seçip **Save** butonuna tıkla.
5. 1–2 dakika içinde siten yayında olur:
   - `https://kullaniciadi.github.io/RubiQ/` (proje deposu ise)
   - `https://kullaniciadi.github.io/` (`kullaniciadi.github.io` deposu ise)

## 💡 Yerel Olarak Açma

Hiçbir sunucu kurulumu gerekmez; `index.html` dosyasına çift tıklayarak herhangi bir modern tarayıcıda doğrudan çalıştırabilirsin.

## Lisans

Kişisel ve eğitim amaçlı serbestçe kullanılabilir ve geliştirilebilir.
