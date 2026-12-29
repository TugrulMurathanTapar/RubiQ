/**
 * RubiQ - Türkçe Rehber, Notasyon, CFOP (F2L / 2-Look OLL / 2-Look PLL) Veri Bankası
 */
(function (global) {
  'use strict';

  const NOTATIONS = [
    { symbol: 'R', title: 'Sağ Yüz (Saat Yönü)', desc: 'Sağ katmanı dışarıdan bakıldığında saat yönünde 90° (yukarı) çevirir.', move: 'R' },
    { symbol: "R'", title: 'Sağ Yüz (Ters)', desc: 'Sağ katmanı saat yönünün tersine 90° (aşağı) çevirir.', move: "R'" },
    { symbol: 'L', title: 'Sol Yüz (Saat Yönü)', desc: 'Sol katmanı dışarıdan bakıldığında saat yönünde 90° (aşağı) çevirir.', move: 'L' },
    { symbol: 'U', title: 'Üst Yüz (Saat Yönü)', desc: 'Üst katmanı yukarıdan bakıldığında saat yönünde 90° (sola doğru) çevirir.', move: 'U' },
    { symbol: 'D', title: 'Alt Yüz (Saat Yönü)', desc: 'Alt katmanı alttan bakıldığında saat yönünde 90° (sağa doğru) çevirir.', move: 'D' },
    { symbol: 'F', title: 'Ön Yüz (Saat Yönü)', desc: 'Bize bakan ön yüzü saat yönünde 90° çevirir.', move: 'F' },
    { symbol: 'B', title: 'Arka Yüz (Saat Yönü)', desc: 'Arka yüzü arkadan bakıldığında saat yönünde 90° çevirir.', move: 'B' },
    { symbol: 'U2', title: 'Çift Hamle (180°)', desc: 'Sonundaki "2" harfi, o katmanın 180° (yarım tur) çevrileceğini gösterir.', move: 'U2' },
    { symbol: 'M', title: 'Orta Dikey Dilim', desc: 'Sol ve sağ katman arasındaki orta dilimi L yönünde (aşağı) çevirir.', move: 'M' },
    { symbol: 'E', title: 'Orta Yatay Dilim', desc: 'Üst ve alt katman arasındaki orta dilimi D yönünde çevirir.', move: 'E' },
    { symbol: 'S', title: 'Orta Ön Dilim', desc: 'Ön ve arka katman arasındaki orta dilimi F yönünde çevirir.', move: 'S' },
    { symbol: 'y', title: 'Küp Döndürme (y)', desc: 'Tüm küpü U yönünde yatay olarak döndürür (parça sırası değişmez).', move: 'y' }
  ];

  const BEGINNER_STEPS = [
    {
      step: 1,
      title: 'Beyaz Artı (Cross)',
      summary: 'Alt yüzeyde (beyaz merkez etrafında) 4 beyaz kenar parçasını yan merkez renkleriyle birebir eşleşecek şekilde yerleştir.',
      tips: [
        'Küpü çözerken beyaz merkezi hep altta (D), sarı merkezi hep üstte (U) tutmak hızını artırır.',
        'Sadece beyaz artı yapmak yetmez; her beyaz kenarın yan rengi (yeşil, kırmızı, mavi, turuncu) kendi merkez rengiyle aynı hizada olmalıdır.',
        'Önce beyaz kenarları sarı merkezin etrafında toplayıp ("Papatya / Daisy" tekniği), renkleri eşleştirip 180° aşağı indirebilirsin.'
      ],
      alg: "F2",
      algLabel: 'Hizalanan kenarı aşağı indir'
    },
    {
      step: 2,
      title: 'İlk Katman: Beyaz Köşeler',
      summary: 'Beyaz artıyı koruyarak 4 köşe parçasını alt katmandaki doğru yuvalarına oturt.',
      tips: [
        'Hedef köşeyi üst katmanda, gireceği yuvanın tam üstüne getir.',
        'En ünlü temel hareket olan "Sexy Move" (R U R\' U\') ile beyaz yüz aşağı bakana kadar tekrarlayarak köşeyi yerine yerleştirebilirsin.',
        'Köşe altta ama yanlış yerdeyse, aynı hamleyle üst katmana çıkarıp doğru yuvaya taşı.'
      ],
      alg: "R U R' U'",
      algLabel: 'Temel Tetik (Sexy Move)'
    },
    {
      step: 3,
      title: 'İkinci Katman (Orta Kenarlar)',
      summary: 'Üzerinde sarı renk bulunmayan 4 kenar parçasını orta katmana yerleştir.',
      tips: [
        'Üst katmandaki sarısız bir kenarın ön rengini kendi merkez rengiyle eşleştirerek ters bir "T" oluştur.',
        'Üstündeki renk sağdaki merkeze aitse sağ yerleştirme, soldaki merkeze aitse sol yerleştirme algoritmasını uygula.',
        'Eğer bir parça orta katmanda ters veya yanlış yerdeyse, herhangi bir sarı kenarı o yuvaya sokarak parçayı dışarı çıkar.'
      ],
      alg: "U R U' R' U' F' U F",
      algLabel: 'Sağa Yerleştirme'
    },
    {
      step: 4,
      title: 'Sarı Artı (Üst Yüzey)',
      summary: 'Üst yüzeydeki 4 kenarın sarı yüzünü yukarı çevirerek artı oluştur.',
      tips: [
        'Üstte 3 farklı şekil görebilirsin: Nokta, L şekli veya Yatay Çizgi.',
        'L şeklindeyken kollar sol-arkaya (saat 9 yönü), çizgideyken yatay (soldan sağa) bakmalıdır.',
        'Tek bir algoritma (F R U R\' U\' F\') sırasıyla Nokta → L → Çizgi → Artı dönüşümünü sağlar.'
      ],
      alg: "F R U R' U' F'",
      algLabel: 'Sarı Artı Algoritması'
    },
    {
      step: 5,
      title: 'Sarı Yüzeyi Tamamlama (OLL)',
      summary: 'Üst katmandaki 4 köşenin de sarı yüzünü yukarı çevirerek tüm üst yüzü sarı yap.',
      tips: [
        'Klasik "Sune" (R U R\' U R U2 R\') algoritması tek başına tüm durumları çözer.',
        'Sadece 1 köşe sarıysa (Balık şekli) onu ön-sol alt köşeye al ve Sune uygula.',
        'Hiç sarı köşe yoksa sol tarafta sarı bakan köşeyi ön-sola al; 2 köşe sarıysa ön yüzde sarı bakanı ön-sola al.'
      ],
      alg: "R U R' U R U2 R'",
      algLabel: 'Sune Algoritması'
    },
    {
      step: 6,
      title: 'Üst Köşeleri Hizalama (PLL Köşeler)',
      summary: 'Sarı yüzeyi bozmadan 4 köşeyi kendi renk köşelerine taşı.',
      tips: [
        'Bir yüzde iki köşenin aynı renge baktığını ("far / headlight") bul ve o yüzü arkaya (B) çevir.',
        'Hiçbir yüzde far yoksa algoritmayı herhangi bir yönden bir kez uygula; mutlaka oluşacaktır.',
        'Uyguladıktan sonra 4 yüzde de köşe çiftleri eşleşir.'
      ],
      alg: "R' F R' B2 R F' R' B2 R2",
      algLabel: 'Köşe Değiştirme'
    },
    {
      step: 7,
      title: 'Üst Kenarları Çözme (Final!)',
      summary: 'Son adımda üst katmandaki kalan 3 kenar parçasını döndürerek küpü tamamen çöz.',
      tips: [
        'Tamamen çözülmüş bir yan yüz varsa onu arkaya (B) al ve Ua algoritmasını uygula.',
        'Tek seferde çözülmezse bir kez daha uygula (3\'lü döngü yönüne göre 1 veya 2 kez gerekir).',
        'Hiçbir yüz tam değilse algoritmayı bir kez uygula, 1 tam yüz oluşacaktır.'
      ],
      alg: "R U' R U R U R U' R' U' R2",
      algLabel: 'Ua Permütasyonu (Son Adım)'
    }
  ];

  // Her algoritmada setup: preview için tersi uygulanır -> kullanıcı oynatınca çözülmüş / hedef durumu görür
  const ALGORITHMS = [
    // F2L
    {
      id: 'f2l-1',
      category: 'F2L',
      name: 'Sağ Temel Yerleştirme',
      difficulty: 'Kolay',
      alg: "R U R'",
      desc: 'Köşe ve kenar ayrılmışken en hızlı sağ yuva girişidir.',
      tags: ['temel', 'sağ', 'tetik']
    },
    {
      id: 'f2l-2',
      category: 'F2L',
      name: 'Ön Temel Yerleştirme',
      difficulty: 'Kolay',
      alg: "F' U' F",
      desc: 'Ön yüzeyden sağ-ön yuvaya temiz ve kısa çift girişi.',
      tags: ['temel', 'ön']
    },
    {
      id: 'f2l-3',
      category: 'F2L',
      name: 'Sağ Orta Kenar (Başlangıç)',
      difficulty: 'Kolay',
      alg: "U R U' R' U' F' U F",
      desc: 'Üstteki kenar parçasını sağ-ön yuvaya yerleştirir.',
      tags: ['kenar', 'sağ']
    },
    {
      id: 'f2l-4',
      category: 'F2L',
      name: 'Sol Orta Kenar (Başlangıç)',
      difficulty: 'Kolay',
      alg: "U' L' U L U F U' F'",
      desc: 'Üstteki kenar parçasını sol-ön yuvaya yerleştirir.',
      tags: ['kenar', 'sol']
    },

    // 2-Look OLL
    {
      id: 'oll-line',
      category: 'OLL',
      name: 'OLL Artı (Çizgi)',
      difficulty: 'Kolay',
      alg: "F R U R' U' F'",
      desc: 'Yatay çizgi şeklindeki sarı kenarları tam sarı artıya dönüştürür.',
      tags: ['artı', 'çizgi', '2-look']
    },
    {
      id: 'oll-l',
      category: 'OLL',
      name: 'OLL Artı (L Şekli)',
      difficulty: 'Kolay',
      alg: "f R U R' U' f'",
      desc: 'Ön-sağdaki L şeklini tek hamlede sarı artıya çevirir (f = Fw).',
      tags: ['artı', 'L', '2-look']
    },
    {
      id: 'oll-sune',
      category: 'OLL',
      name: 'Sune (OLL 27)',
      difficulty: 'Kolay',
      alg: "R U R' U R U2 R'",
      desc: 'Hız küpünün en temel ve en önemli sarı köşe döndürme algoritması.',
      tags: ['sune', 'balık', '2-look']
    },
    {
      id: 'oll-antisune',
      category: 'OLL',
      name: 'Antisune (OLL 26)',
      difficulty: 'Kolay',
      alg: "R U2 R' U' R U' R'",
      desc: 'Sune algoritmasının ayna tersi; arka-sağ sarı köşe durumu.',
      tags: ['antisune', 'balık', '2-look']
    },
    {
      id: 'oll-h',
      category: 'OLL',
      name: 'H / Çift Far (OLL 21)',
      difficulty: 'Orta',
      alg: "R U2 R' U' R U R' U' R U' R'",
      desc: 'İkişer köşenin karşılıklı dışarı baktığı H durumunu çözer.',
      tags: ['H', '2-look']
    },
    {
      id: 'oll-pi',
      category: 'OLL',
      name: 'Pi / Bruno (OLL 22)',
      difficulty: 'Orta',
      alg: "R U2 R2 U' R2 U' R2 U2 R",
      desc: 'Sol tarafta 2 far, sağda dışa bakan 2 sarı köşe durumu.',
      tags: ['pi', '2-look']
    },
    {
      id: 'oll-t',
      category: 'OLL',
      name: 'T / Chameleon (OLL 24)',
      difficulty: 'Orta',
      alg: "r U R' U' r' F R F'",
      desc: 'Sağda 2 sarı köşe, solda zıt bakan 2 köşe (r = Rw).',
      tags: ['T', '2-look']
    },
    {
      id: 'oll-u',
      category: 'OLL',
      name: 'U / Headlights (OLL 23)',
      difficulty: 'Orta',
      alg: "R2 D R' U2 R D' R' U2 R'",
      desc: 'Ön yüzde iki sarı far, arkada tamamlanmış 2 sarı köşe.',
      tags: ['U', 'far', '2-look']
    },
    {
      id: 'oll-l-corner',
      category: 'OLL',
      name: 'L / Bowtie (OLL 25)',
      difficulty: 'Orta',
      alg: "F' r U R' U' r' F R",
      desc: 'Çapraz 2 köşenin sarı olduğu papyon şekli.',
      tags: ['papyon', '2-look']
    },

    // 2-Look PLL
    {
      id: 'pll-ua',
      category: 'PLL',
      name: 'Ua Permütasyonu',
      difficulty: 'Kolay',
      alg: "R U' R U R U R U' R' U' R2",
      desc: 'Arkada tam bar varken kalan 3 kenarı saat yönünün tersine çevirir.',
      tags: ['kenar', '3-lü', '2-look']
    },
    {
      id: 'pll-ub',
      category: 'PLL',
      name: 'Ub Permütasyonu',
      difficulty: 'Kolay',
      alg: "R2 U R U R' U' R' U' R' U R'",
      desc: 'Arkada tam bar varken kalan 3 kenarı saat yönünde çevirir.',
      tags: ['kenar', '3-lü', '2-look']
    },
    {
      id: 'pll-h',
      category: 'PLL',
      name: 'H Permütasyonu',
      difficulty: 'Kolay',
      alg: "M2 U M2 U2 M2 U M2",
      desc: 'Karşılıklı iki çift kenar parçasını birbiriyle değiştirir (çok hızlı!).',
      tags: ['kenar', 'M', '2-look']
    },
    {
      id: 'pll-z',
      category: 'PLL',
      name: 'Z Permütasyonu',
      difficulty: 'Orta',
      alg: "M' U M2 U M2 U M' U2 M2",
      desc: 'Komşu iki çift kenar parçasını çapraz şekilde değiştirir.',
      tags: ['kenar', 'M', '2-look']
    },
    {
      id: 'pll-t',
      category: 'PLL',
      name: 'T Permütasyonu',
      difficulty: 'Orta',
      alg: "R U R' U' R' F R2 U' R' U' R U R' F'",
      desc: 'Hız küpünün en sevilen PLL algoritması! İki komşu köşe ve iki karşılıklı kenar değiştirir.',
      tags: ['köşe', 'kenar', 'popüler']
    },
    {
      id: 'pll-y',
      category: 'PLL',
      name: 'Y Permütasyonu',
      difficulty: 'İleri',
      alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
      desc: 'Far olmayan (çapraz) köşe değişimlerinde kullanılan çok akıcı algoritma.',
      tags: ['köşe', 'çapraz', '2-look']
    },
    {
      id: 'pll-aa',
      category: 'PLL',
      name: 'Köşe Swap (Başlangıç)',
      difficulty: 'Kolay',
      alg: "R' F R' B2 R F' R' B2 R2",
      desc: 'Başlangıç metodunda üst köşeleri eşlemek için kullanılan güvenilir algoritma.',
      tags: ['köşe', 'başlangıç']
    }
  ];

  const GLOSSARY = [
    { term: 'Scramble (Karıştırma)', def: 'WCA standartlarına uygun, rastgele üretilmiş standart hamle dizisi.' },
    { term: 'Ao5 (5\'li Ortalama)', def: 'Son 5 çözümün en hızlı ve en yavaş olanını çıkarıp kalan 3 sürenin ortalamasını alma.' },
    { term: 'Ao12 (12\'li Ortalama)', def: 'Son 12 çözümün en iyi ve en kötü olanını çıkarıp kalan 10 sürenin ortalaması.' },
    { term: 'PB (Personal Best)', def: 'Kişisel rekor; şimdiye kadar yaptığın en hızlı tek çözüm süresi.' },
    { term: 'DNF (Did Not Finish)', def: 'Çözümün tamamlanamadığını veya kural ihlali nedeniyle geçersiz sayıldığını belirtir.' },
    { term: '+2 Ceza', def: 'Süre bitiminde küp 1 hamleden fazla dönük kalmışsa süreye 2 saniye eklenir.' },
    { term: 'İnceleme (Inspection)', def: 'WCA yarışmalarında küpe başlamadan önce verilen 15 saniyelik planlama süresi.' },
    { term: 'CFOP', def: 'Dünyadaki hız küpçülerinin en yaygın kullandığı 4 aşamalı yöntem: Cross, F2L, OLL, PLL.' }
  ];

  global.RubiQData = {
    NOTATIONS,
    BEGINNER_STEPS,
    ALGORITHMS,
    GLOSSARY
  };
})(window);
