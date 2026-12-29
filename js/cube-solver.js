/**
 * RubiQ - Akıllı 3x3 Katman-Katman (Layer-by-Layer) Çözücü ve Doğrulayıcı
 * Herhangi bir geçerli 3x3 küp durumunu aşamalı, açıklamalı ve garantili çözer.
 */
(function (global) {
  'use strict';

  const Core = (typeof require === 'function' && typeof window === 'undefined')
    ? require('./cube-core.js')
    : global.RubiQCore;

  /**
   * 3x3 küp durumunun fiziksel olarak çözülebilir olup olmadığını doğrular.
   */
  function validate3x3(cube) {
    if (!cube || cube.size !== 3) {
      return { valid: false, error: 'Çözücü şu anda 3×3 küp boyutunu desteklemektedir.' };
    }

    const centers = cube.getCenters();
    const centerList = Object.values(centers);
    const uniqueCenters = new Set(centerList);
    if (uniqueCenters.size !== 6) {
      return { valid: false, error: '6 merkez parçanın tamamı farklı renklerde olmalıdır.' };
    }

    // Her renkten tam 9 adet olmalı
    const counts = {};
    for (const face of ['U', 'D', 'F', 'B', 'R', 'L']) {
      const grid = cube.getFaceGrid(face);
      for (const row of grid) {
        for (const col of row) {
          counts[col] = (counts[col] || 0) + 1;
        }
      }
    }
    for (const c of centerList) {
      if (counts[c] !== 9) {
        const cname = Core.COLORS[c] ? Core.COLORS[c].name : c;
        return {
          valid: false,
          error: `${cname} renginden tam 9 adet olmalı (şu an ${counts[c] || 0} adet var).`
        };
      }
    }

    // Geçerli 12 kenar ve 8 köşe tanımları
    const C = centers;
    const edgeSpecs = [
      [C.U, C.F], [C.U, C.R], [C.U, C.B], [C.U, C.L],
      [C.D, C.F], [C.D, C.R], [C.D, C.B], [C.D, C.L],
      [C.F, C.R], [C.R, C.B], [C.B, C.L], [C.L, C.F]
    ];
    const edgeSlots = [
      { pos: [0, 1, 1], norms: ['py', 'pz'] },
      { pos: [1, 1, 0], norms: ['py', 'px'] },
      { pos: [0, 1, -1], norms: ['py', 'nz'] },
      { pos: [-1, 1, 0], norms: ['py', 'nx'] },
      { pos: [0, -1, 1], norms: ['ny', 'pz'] },
      { pos: [1, -1, 0], norms: ['ny', 'px'] },
      { pos: [0, -1, -1], norms: ['ny', 'nz'] },
      { pos: [-1, -1, 0], norms: ['ny', 'nx'] },
      { pos: [1, 0, 1], norms: ['pz', 'px'] },
      { pos: [1, 0, -1], norms: ['px', 'nz'] },
      { pos: [-1, 0, -1], norms: ['nz', 'nx'] },
      { pos: [-1, 0, 1], norms: ['nx', 'pz'] }
    ];

    const keyPair = (a, b) => [a, b].sort().join('');
    const edgeMap = new Map();
    edgeSpecs.forEach((p, idx) => edgeMap.set(keyPair(p[0], p[1]), idx));

    const seenEdges = new Set();
    const edgePerm = [];
    let edgeOriSum = 0;

    for (const slot of edgeSlots) {
      const cu = cube.getCubie(slot.pos[0], slot.pos[1], slot.pos[2]);
      const c0 = cu.s[slot.norms[0]];
      const c1 = cu.s[slot.norms[1]];
      if (c0 === c1) {
        return { valid: false, error: 'Aynı kenar parçasında iki aynı renk olamaz.' };
      }
      const id = edgeMap.get(keyPair(c0, c1));
      if (id === undefined) {
        return { valid: false, error: 'Geçersiz bir kenar renk çifti tespit edildi (karşılıklı merkez renkleri aynı parçada olamaz).' };
      }
      if (seenEdges.has(id)) {
        return { valid: false, error: 'Aynı kenar parçası birden fazla kez girilmiş.' };
      }
      seenEdges.add(id);
      edgePerm.push(id);
      // Yönelim: U/D rengi varsa slot.norms[0]'da (U/D) değilse ters; yoksa F/B rengi F/B normalinde değilse ters
      const isGood = (c0 === C.U || c0 === C.D)
        ? true
        : (c1 === C.U || c1 === C.D)
          ? false
          : (c0 === C.F || c0 === C.B);
      if (!isGood) edgeOriSum++;
    }

    if (edgeOriSum % 2 !== 0) {
      return { valid: false, error: 'Kenar yönelim hatası: Fiziksel küpünüzde tek bir kenar parçası ters takılmış olabilir.' };
    }

    // 8 Köşe kontrolü
    const cornerSpecs = [
      [C.U, C.F, C.R], [C.U, C.B, C.R], [C.U, C.B, C.L], [C.U, C.F, C.L],
      [C.D, C.F, C.R], [C.D, C.B, C.R], [C.D, C.B, C.L], [C.D, C.F, C.L]
    ];
    // Not: norm sırası [U/D, diğer1, diğer2]
    const cornerSlots = [
      { pos: [1, 1, 1], norms: ['py', 'pz', 'px'], twistDir: 1 },
      { pos: [1, 1, -1], norms: ['py', 'px', 'nz'], twistDir: 1 },
      { pos: [-1, 1, -1], norms: ['py', 'nz', 'nx'], twistDir: 1 },
      { pos: [-1, 1, 1], norms: ['py', 'nx', 'pz'], twistDir: 1 },
      { pos: [1, -1, 1], norms: ['ny', 'px', 'pz'], twistDir: 1 },
      { pos: [1, -1, -1], norms: ['ny', 'nz', 'px'], twistDir: 1 },
      { pos: [-1, -1, -1], norms: ['ny', 'nx', 'nz'], twistDir: 1 },
      { pos: [-1, -1, 1], norms: ['ny', 'pz', 'nx'], twistDir: 1 }
    ];

    const keyTriple = (a, b, c) => [a, b, c].sort().join('');
    const cornerMap = new Map();
    cornerSpecs.forEach((p, idx) => cornerMap.set(keyTriple(p[0], p[1], p[2]), idx));

    const seenCorners = new Set();
    const cornerPerm = [];
    let cornerOriSum = 0;

    for (const slot of cornerSlots) {
      const cu = cube.getCubie(slot.pos[0], slot.pos[1], slot.pos[2]);
      const cols = slot.norms.map(n => cu.s[n]);
      if (new Set(cols).size !== 3) {
        return { valid: false, error: 'Aynı köşe parçasında tekrarlanan renk olamaz.' };
      }
      const id = cornerMap.get(keyTriple(cols[0], cols[1], cols[2]));
      if (id === undefined) {
        return { valid: false, error: 'Geçersiz bir köşe renk kombinasyonu tespit edildi.' };
      }
      if (seenCorners.has(id)) {
        return { valid: false, error: 'Aynı köşe parçası birden fazla kez girilmiş.' };
      }
      seenCorners.add(id);
      cornerPerm.push(id);
      const udIdx = cols.findIndex(c => c === C.U || c === C.D);
      cornerOriSum += udIdx;
    }

    if (cornerOriSum % 3 !== 0) {
      return { valid: false, error: 'Köşe yönelim hatası: Fiziksel küpünüzde bir köşe parçası kendi ekseninde döndürülmüş olabilir.' };
    }

    // Permütasyon paritesi kontrolü
    const inversions = (arr) => {
      let inv = 0;
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          if (arr[i] > arr[j]) inv++;
        }
      }
      return inv % 2;
    };

    if (inversions(edgePerm) !== inversions(cornerPerm)) {
      return { valid: false, error: 'Parite hatası: İki parça yer değiştirmiş gibi görünüyor. Lütfen boyadığınız renkleri tekrar kontrol edin.' };
    }

    return { valid: true, error: null };
  }

  /**
   * Yardımcı: y eksenine göre hamleyi n kere saat yönünde döndürür (0=F, 1=R, 2=B, 3=L)
   */
  const ROT_Y_CW = [
    { U: 'U', D: 'D', F: 'F', R: 'R', B: 'B', L: 'L' }, // 0: Ön = F
    { U: 'U', D: 'D', F: 'R', R: 'B', B: 'L', L: 'F' }, // 1: Ön = R
    { U: 'U', D: 'D', F: 'B', R: 'L', B: 'F', L: 'R' }, // 2: Ön = B
    { U: 'U', D: 'D', F: 'L', R: 'F', B: 'R', L: 'B' }  // 3: Ön = L
  ];

  function mapAlg(alg, rotIdx) {
    const r = ((rotIdx % 4) + 4) % 4;
    const table = ROT_Y_CW[r];
    return Core.parseMoves(alg).map(tok => {
      const p = Core.parseMove(tok);
      const mapped = table[p.base] || p.base;
      return mapped + (p.wide ? 'w' : '') + p.mod;
    });
  }

  /**
   * Ana 3x3 Çözücü Fonksiyonu
   */
  function solve3x3(sourceCube) {
    const validation = validate3x3(sourceCube);
    if (!validation.valid) {
      return { ok: false, error: validation.error, stages: [], moves: [] };
    }

    const cube = sourceCube.clone();
    if (cube.isSolved()) {
      return { ok: true, alreadySolved: true, error: null, stages: [], moves: [] };
    }

    const C = cube.getCenters();
    const dName = (Core.COLORS[C.D] && Core.COLORS[C.D].name) || 'Alt';
    const uName = (Core.COLORS[C.U] && Core.COLORS[C.U].name) || 'Üst';
    const stages = [];

    const runStage = (id, title, description, fn) => {
      const stageMoves = [];
      const push = (seq) => {
        const list = Core.parseMoves(seq);
        for (const m of list) {
          cube.move(m);
          stageMoves.push(m);
        }
      };
      fn(push);
      const clean = Core.simplifyMoves(stageMoves);
      if (clean.length > 0) {
        stages.push({ id, title, description, moves: clean });
      }
    };

    const facePos = [
      { idx: 0, face: 'F', color: C.F, x: 0, z: 1, norm: 'pz' },
      { idx: 1, face: 'R', color: C.R, x: 1, z: 0, norm: 'px' },
      { idx: 2, face: 'B', color: C.B, x: 0, z: -1, norm: 'nz' },
      { idx: 3, face: 'L', color: C.L, x: -1, z: 0, norm: 'nx' }
    ];

    const findEdge = (c1, c2) => {
      for (const cu of cube.cubies) {
        const keys = Object.keys(cu.s);
        if (keys.length !== 2) continue;
        const vals = keys.map(k => cu.s[k]);
        if (vals.includes(c1) && vals.includes(c2)) {
          const n1 = keys.find(k => cu.s[k] === c1);
          const n2 = keys.find(k => cu.s[k] === c2);
          return { cu, n1, n2 };
        }
      }
      return null;
    };

    const findCorner = (c1, c2, c3) => {
      for (const cu of cube.cubies) {
        const keys = Object.keys(cu.s);
        if (keys.length !== 3) continue;
        const vals = keys.map(k => cu.s[k]);
        if (vals.includes(c1) && vals.includes(c2) && vals.includes(c3)) {
          const n1 = keys.find(k => cu.s[k] === c1);
          const n2 = keys.find(k => cu.s[k] === c2);
          const n3 = keys.find(k => cu.s[k] === c3);
          return { cu, n1, n2, n3 };
        }
      }
      return null;
    };

    // Bir kenarı U katmanından hangi yüzün üstünde olduğuna göre rotIdx döndürür
    const getUpperFaceIdx = (cu) => {
      if (cu.z === 1 && cu.x === 0) return 0; // F
      if (cu.x === 1 && cu.z === 0) return 1; // R
      if (cu.z === -1 && cu.x === 0) return 2; // B
      if (cu.x === -1 && cu.z === 0) return 3; // L
      return -1;
    };

    // Bir parçayı (x,z) koordinatlarına göre rotIdx döndürür
    const getQuadEdgeIdx = (x, z) => {
      if (z === 1 && x === 0) return 0;
      if (x === 1 && z === 0) return 1;
      if (z === -1 && x === 0) return 2;
      if (x === -1 && z === 0) return 3;
      return -1;
    };

    // U katmanındaki bir parçayı kaynak slottan hedef slota taşımak için gereken U hamlesi
    const rotateU = (fromIdx, toIdx, push) => {
      // U (CW) -> F(0) -> L(3) -> B(2) -> R(1) -> F(0)  yani idx - 1 (mod 4)!
      // U' (CCW) -> F(0) -> R(1) -> B(2) -> L(3) -> F(0) yani idx + 1 (mod 4)!
      const diff = (fromIdx - toIdx + 4) % 4;
      if (diff === 1) push('U');
      else if (diff === 2) push('U2');
      else if (diff === 3) push("U'");
    };

    // Köşe slot indeksleri:
    // 0: (1,1) FR, 1: (1,-1) RB, 2: (-1,-1) BL, 3: (-1,1) LF
    const getCornerSlotIdx = (x, z) => {
      if (x === 1 && z === 1) return 0;
      if (x === 1 && z === -1) return 1;
      if (x === -1 && z === -1) return 2;
      if (x === -1 && z === 1) return 3;
      return -1;
    };

    const rotateUCorner = (fromIdx, toIdx, push) => {
      // U (CW): FR(0) -> LF(3) -> BL(2) -> RB(1) -> FR(0) => idx - 1 (mod 4)
      const diff = (fromIdx - toIdx + 4) % 4;
      if (diff === 1) push('U');
      else if (diff === 2) push('U2');
      else if (diff === 3) push("U'");
    };

    // ==================== AŞAMA 1: ALT ARTI (BEYAZ ARTI / CROSS) ====================
    runStage(
      'cross',
      `1. ${dName} Artı (Cross)`,
      `Alt yüzdeki 4 ${dName.toLowerCase()} kenar parçasını yan merkez renkleriyle hizalayarak artı oluştur.`,
      (push) => {
        for (const target of facePos) {
          let guard = 0;
          while (guard++ < 12) {
            const e = findEdge(C.D, target.color);
            const { cu, n1 } = e;
            // Zaten doğru yerde mi?
            if (cu.y === -1 && cu.x === target.x && cu.z === target.z && n1 === 'ny') {
              break;
            }

            if (cu.y === -1) {
              // Alt katmanda ama yanlış yerde veya ters -> U katmanına çıkar
              const q = getQuadEdgeIdx(cu.x, cu.z);
              push(mapAlg('F2', q));
            } else if (cu.y === 0) {
              // Orta katmanda -> U katmanına çıkar (diğer D kenarlarını bozmadan)
              let rIdx = 0;
              if (cu.x === 1 && cu.z === 1) rIdx = 0;      // FR
              else if (cu.x === 1 && cu.z === -1) rIdx = 1; // RB
              else if (cu.x === -1 && cu.z === -1) rIdx = 2;// BL
              else if (cu.x === -1 && cu.z === 1) rIdx = 3; // LF
              // Sağ ön kenarı yukarı al, U ile kaydır, geri yerine getir
              push(mapAlg("R U R'", rIdx));
            } else {
              // Üst katmanda (y === 1)
              const curIdx = getUpperFaceIdx(cu);
              rotateU(curIdx, target.idx, push);
              if (e.n1 === 'py') {
                // D rengi üstte -> F2 ile direkt aşağı indir!
                push(mapAlg('F2', target.idx));
              } else {
                // D rengi yanda -> F' R' F gibi yerine indir (yan komşuyu koruyarak)
                push(mapAlg("U' R' F R", target.idx));
              }
            }
          }
        }
      }
    );

    // ==================== AŞAMA 2: İLK KATMAN KÖŞELERİ ====================
    runStage(
      'f2l-corners',
      `2. ${dName} Köşeler (1. Katman)`,
      `Alt katmandaki 4 ${dName.toLowerCase()} köşe parçasını doğru renk eşleşmeleriyle yuvalarına yerleştir.`,
      (push) => {
        // Köşe yuvaları: 0=DFR, 1=DRB, 2=DBL, 3=DLF
        const targets = [
          { idx: 0, x: 1, z: 1, cA: C.F, cB: C.R },
          { idx: 1, x: 1, z: -1, cA: C.R, cB: C.B },
          { idx: 2, x: -1, z: -1, cA: C.B, cB: C.L },
          { idx: 3, x: -1, z: 1, cA: C.L, cB: C.F }
        ];

        for (const t of targets) {
          let guard = 0;
          while (guard++ < 12) {
            const co = findCorner(C.D, t.cA, t.cB);
            const { cu, n1 } = co;
            // Yerinde ve doğru yönelimde mi?
            if (cu.y === -1 && cu.x === t.x && cu.z === t.z && n1 === 'ny') {
              break;
            }
            if (cu.y === -1) {
              // Alt katmanda ama yanlış yerde veya dönük -> U katmanına çıkar
              const s = getCornerSlotIdx(cu.x, cu.z);
              push(mapAlg("R U R'", s));
            } else {
              // Üst katmanda -> hedef yuvanın tam üstüne getir
              const cur = getCornerSlotIdx(cu.x, cu.z);
              rotateUCorner(cur, t.idx, push);
              // Şimdi köşe t.idx'in sağ-ön üstünde (rotIdx = t.idx için (1,1,1))
              // D renginin yönüne göre en kısa yerleştirme algoritmasını seç
              const co2 = findCorner(C.D, t.cA, t.cB);
              const rotN = ROT_Y_CW[t.idx];
              const fNorm = Core.FACE_TO_NORMAL[rotN.F];
              const rNorm = Core.FACE_TO_NORMAL[rotN.R];
              if (co2.n1 === rNorm) {
                push(mapAlg("R U R'", t.idx));
              } else if (co2.n1 === fNorm) {
                push(mapAlg("F' U' F", t.idx));
              } else {
                // D rengi üstte (py)
                push(mapAlg("R U2 R' U' R U R'", t.idx));
              }
            }
          }
        }
      }
    );

    // ==================== AŞAMA 3: İKİNCİ KATMAN (ORTA KENARLAR) ====================
    runStage(
      'middle-edges',
      '3. İkinci Katman (Orta Kenarlar)',
      'Orta katmandaki 4 kenar parçasını sağ ve sol yerleştirme algoritmalarıyla yuvalarına oturt.',
      (push) => {
        const targets = [
          { idx: 0, x: 1, z: 1, cL: C.F, cR: C.R },
          { idx: 1, x: 1, z: -1, cL: C.R, cR: C.B },
          { idx: 2, x: -1, z: -1, cL: C.B, cR: C.L },
          { idx: 3, x: -1, z: 1, cL: C.L, cR: C.F }
        ];

        const insertRight = (rIdx) => mapAlg("U R U' R' U' F' U F", rIdx);
        const insertLeft = (rIdx) => mapAlg("U' L' U L U F U' F'", rIdx);

        for (const t of targets) {
          let guard = 0;
          while (guard++ < 10) {
            const e = findEdge(t.cL, t.cR);
            const { cu, n1 } = e;
            const normL = Core.FACE_TO_NORMAL[ROT_Y_CW[t.idx].F];
            if (cu.y === 0 && cu.x === t.x && cu.z === t.z && n1 === normL) {
              break;
            }
            if (cu.y === 0) {
              // Orta katmanda sıkışmış -> U katmanına çıkar
              let s = 0;
              if (cu.x === 1 && cu.z === 1) s = 0;
              else if (cu.x === 1 && cu.z === -1) s = 1;
              else if (cu.x === -1 && cu.z === -1) s = 2;
              else if (cu.x === -1 && cu.z === 1) s = 3;
              push(insertRight(s));
            } else {
              // Üst katmanda: üstteki renk hangi merkeze ait değilse diğer rengi kendi merkeziyle eşleştir
              const sideColor = e.n1 !== 'py' ? t.cL : t.cR;
              const topColor = e.n1 === 'py' ? t.cL : t.cR;
              const centerObj = facePos.find(fp => fp.color === sideColor);
              const curIdx = getUpperFaceIdx(cu);
              rotateU(curIdx, centerObj.idx, push);

              // Hedef sağda mı solda mı?
              const rightColor = facePos[(centerObj.idx + 1) % 4].color;
              if (topColor === rightColor) {
                push(insertRight(centerObj.idx));
              } else {
                push(insertLeft(centerObj.idx));
              }
            }
          }
        }
      }
    );

    // ==================== AŞAMA 4: ÜST ARTI (SARI ARTI / YELLOW CROSS) ====================
    runStage(
      'oll-cross',
      `4. ${uName} Artı (Üst Yüzey)`,
      `F R U R' U' F' algoritmasını kullanarak üst yüzeyde ${uName.toLowerCase()} artı oluştur.`,
      (push) => {
        const getTopCrossState = () => [
          cube.getCubie(0, 1, 1).s.py === C.U,  // F (0)
          cube.getCubie(1, 1, 0).s.py === C.U,  // R (1)
          cube.getCubie(0, 1, -1).s.py === C.U, // B (2)
          cube.getCubie(-1, 1, 0).s.py === C.U  // L (3)
        ];

        let guard = 0;
        while (guard++ < 6) {
          const s = getTopCrossState();
          const count = s.filter(Boolean).length;
          if (count === 4) break;
          if (count === 0) {
            push("F R U R' U' F'");
          } else if (count === 2) {
            if (s[0] && s[2]) {
              // Dikey çizgi (F-B) -> yatay yap
              push("U F R U R' U' F'");
            } else if (s[1] && s[3]) {
              // Yatay çizgi (L-R)
              push("F R U R' U' F'");
            } else {
              // L şekli -> B ve L'ye getir
              if (s[2] && s[3]) push("F R U R' U' F'");
              else if (s[3] && s[0]) push("U F R U R' U' F'");
              else if (s[0] && s[1]) push("U2 F R U R' U' F'");
              else if (s[1] && s[2]) push("U' F R U R' U' F'");
            }
          }
        }
      }
    );

    // ==================== AŞAMA 5: ÜST YÜZEYİ TAMAMLAMA (OLL - SUNE) ====================
    runStage(
      'oll-face',
      `5. ${uName} Yüzeyi Tamamlama (OLL)`,
      `Sune algoritmasını (R U R' U R U2 R') kullanarak tüm üst yüzeyi ${uName.toLowerCase()} yap.`,
      (push) => {
        const sune = "R U R' U R U2 R'";
        const getCornerU = () => [
          cube.getCubie(1, 1, 1).s.py === C.U,   // FR (0)
          cube.getCubie(1, 1, -1).s.py === C.U,  // RB (1)
          cube.getCubie(-1, 1, -1).s.py === C.U, // BL (2)
          cube.getCubie(-1, 1, 1).s.py === C.U   // LF (3)
        ];

        let guard = 0;
        while (guard++ < 12) {
          const u = getCornerU();
          const cnt = u.filter(Boolean).length;
          if (cnt === 4) break;

          if (cnt === 0) {
            // Ön-sol sol sticker (LF'nin nx yüzü) sarı olmalı
            while (cube.getCubie(-1, 1, 1).s.nx !== C.U) {
              push('U');
            }
            push(sune);
          } else if (cnt === 1) {
            // Balık (Sune/Antisune): sarı köşeyi ön-sol (LF, idx 3) konumuna getir
            const idx = u.indexOf(true);
            rotateUCorner(idx, 3, push);
            push(sune);
          } else {
            // 2 köşe sarı: ön-sol (LF, idx 3) ön yüzünde (pz) sarı olan konumu bul
            let found = false;
            for (let i = 0; i < 4; i++) {
              if (cube.getCubie(-1, 1, 1).s.pz === C.U) {
                found = true;
                break;
              }
              push('U');
            }
            if (!found) push(sune);
            else push(sune);
          }
        }
      }
    );

    // ==================== AŞAMA 6: ÜST KÖŞE KONUMLARI (PLL KÖŞELER) ====================
    runStage(
      'pll-corners',
      '6. Üst Köşe Konumları (PLL)',
      'Aynı renge bakan köşe çiftlerini (far/headlight) arkaya hizalayarak üst köşeleri doğru yerlerine yerleştir.',
      (push) => {
        const cornerSwap = "R' F R' B2 R F' R' B2 R2";
        const hasHeadlights = () => {
          const faces = [
            cube.getCubie(-1, 1, 1).s.pz === cube.getCubie(1, 1, 1).s.pz,   // F (0)
            cube.getCubie(1, 1, 1).s.px === cube.getCubie(1, 1, -1).s.px,   // R (1)
            cube.getCubie(1, 1, -1).s.nz === cube.getCubie(-1, 1, -1).s.nz, // B (2)
            cube.getCubie(-1, 1, -1).s.nx === cube.getCubie(-1, 1, 1).s.nx  // L (3)
          ];
          return faces;
        };

        let guard = 0;
        while (guard++ < 6) {
          const hl = hasHeadlights();
          const cnt = hl.filter(Boolean).length;
          if (cnt === 4) break;
          if (cnt === 0) {
            push(cornerSwap);
          } else {
            // Eşleşen farı arka (B, idx 2) yüzeye getir
            const idx = hl.indexOf(true);
            rotateU(idx, 2, push);
            push(cornerSwap);
          }
        }
      }
    );

    // ==================== AŞAMA 7: ÜST KENAR KONUMLARI (PLL KENARLAR) ====================
    runStage(
      'pll-edges',
      '7. Üst Kenar Konumları ve Son Hizalama',
      'Üst katmandaki son kenar parçalarını Ua/Ub permütasyonuyla çöz ve küpü tamamla.',
      (push) => {
        const uaPerm = "R U' R U R U R U' R' U' R2";
        const getSolvedBars = () => [
          cube.getCubie(0, 1, 1).s.pz === cube.getCubie(1, 1, 1).s.pz,   // F (0)
          cube.getCubie(1, 1, 0).s.px === cube.getCubie(1, 1, -1).s.px,   // R (1)
          cube.getCubie(0, 1, -1).s.nz === cube.getCubie(-1, 1, -1).s.nz, // B (2)
          cube.getCubie(-1, 1, 0).s.nx === cube.getCubie(-1, 1, 1).s.nx   // L (3)
        ];

        let guard = 0;
        while (guard++ < 6) {
          const bars = getSolvedBars();
          const cnt = bars.filter(Boolean).length;
          if (cnt === 4) break;
          if (cnt === 0) {
            push(uaPerm);
          } else {
            const idx = bars.indexOf(true);
            rotateU(idx, 2, push); // Çözülmüş kenarı arkaya (B) al
            push(uaPerm);
          }
        }

        // Son AUF (Üst katmanı merkezlerle hizala)
        let aufGuard = 0;
        while (aufGuard++ < 4 && cube.getCubie(0, 1, 1).s.pz !== C.F) {
          push('U');
        }
      }
    );

    const allMoves = stages.flatMap(st => st.moves);
    const verified = sourceCube.clone().applyMoves(allMoves).isSolved();

    if (!verified) {
      return {
        ok: false,
        error: 'Çözüm doğrulaması tamamlanamadı. Lütfen küp durumunu kontrol edip tekrar deneyin.',
        stages,
        moves: allMoves
      };
    }

    return {
      ok: true,
      alreadySolved: false,
      error: null,
      stages,
      moves: allMoves,
      moveCount: allMoves.length
    };
  }

  const RubiQSolver = {
    validate3x3,
    solve3x3
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RubiQSolver;
  }
  global.RubiQSolver = RubiQSolver;
})(typeof window !== 'undefined' ? window : globalThis);
