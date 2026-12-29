/**
 * RubiQ Satranç - Yüksek Güçlü Çevrimdışı Yapay Zeka (PeSTO + PVS + TT + Açılış Kitabı)
 * Zorluk Seviyeleri:
 *   - easy   (~700 Elo)  : Hızlı, zaman zaman hata/belirsizlik yapan başlangıç seviyesi
 *   - medium (~1800 Elo) : Taktiksel, güçlü kulüp oyuncusu seviyesi
 *   - hard   (Maksimum)  : PeSTO + Quiescence + PVS + Null-Move + LMR + TT (derin arama)
 */
(function (global) {
  'use strict';

  const C = (typeof require === 'function' && typeof window === 'undefined')
    ? require('./chess-engine.js')
    : global.RubiQChess;

  const INF = 100000;
  const MATE = 90000;

  // ==================== PeSTO TAŞ DEĞERLERİ & TABLOLARI (a8..h1 sırasıyla) ====================
  const MG_VALUE = [0, 82, 337, 365, 477, 1025, 0];
  const EG_VALUE = [0, 94, 281, 297, 512, 936, 0];
  const PHASE_INC = [0, 0, 1, 1, 2, 4, 0];

  const MG_PAWN = [
     0,   0,   0,   0,   0,   0,   0,   0,
    98, 134,  61,  95,  68, 126,  34, -11,
    -6,   7,  26,  31,  65,  56,  25, -20,
   -14,  13,   6,  21,  23,  12,  17, -23,
   -27,  -2,  -5,  12,  17,   6,  10, -25,
   -26,  -4,  -4, -10,   3,   3,  33, -12,
   -35,  -1, -20, -23, -15,  24,  38, -22,
     0,   0,   0,   0,   0,   0,   0,   0
  ];
  const EG_PAWN = [
     0,   0,   0,   0,   0,   0,   0,   0,
   178, 173, 158, 134, 147, 132, 165, 187,
    94, 100,  85,  67,  56,  53,  82,  84,
    32,  24,  13,   5,  -2,   4,  17,  17,
    13,   9,  -3,  -7,  -7,  -8,   3,  -1,
     4,   7,  -6,   1,   0,  -5,  -1,  -8,
    13,   8,   8,  10,  13,   0,   2,  -7,
     0,   0,   0,   0,   0,   0,   0,   0
  ];
  const MG_KNIGHT = [
  -167, -89, -34, -49,  61, -97, -15,-107,
   -73, -41,  72,  36,  23,  62,   7, -17,
   -47,  60,  37,  65,  84, 129,  73,  44,
    -9,  17,  19,  53,  37,  69,  18,  22,
   -13,   4,  16,  13,  28,  19,  21,  -8,
   -23,  -9,  12,  10,  19,  17,  25, -16,
   -29, -53, -12,  -3,  -1,  18, -14, -19,
  -105, -21, -58, -33, -17, -28, -19, -23
  ];
  const EG_KNIGHT = [
   -58, -38, -13, -28, -31, -27, -63, -99,
   -25,  -8, -25,  -2,  -9, -25, -24, -52,
   -24, -20,  10,   9,  -1,  -9, -19, -41,
   -17,   3,  22,  22,  22,  11,   8, -18,
   -18,  -6,  16,  25,  16,  17,   4, -18,
   -23,  -3,  -1,  15,  10,  -3, -20, -22,
   -42, -20, -10,  -5,  -2, -20, -23, -44,
   -29, -51, -23, -15, -22, -18, -50, -64
  ];
  const MG_BISHOP = [
   -29,   4, -82, -37, -25, -42,   7,  -8,
   -26,  16, -18, -13,  30,  59,  18, -47,
   -16,  37,  43,  40,  35,  50,  37,  -2,
    -4,   5,  19,  50,  37,  37,   7,  -2,
    -6,  13,  13,  26,  34,  12,  10,   4,
     0,  15,  15,  15,  14,  27,  18,  10,
     4,  15,  16,   0,   7,  21,  33,   1,
   -33,  -3, -14, -21, -13, -12, -39, -21
  ];
  const EG_BISHOP = [
   -14, -21, -11,  -8,  -7,  -9, -17, -24,
    -8,  -4,   7, -12,  -3, -13,  -4, -14,
     2,  -8,   0,  -1,  -2,   6,   0,   4,
    -3,   9,  12,   9,  14,  10,   3,   2,
    -6,   3,  13,  19,   7,  10,  -3,  -9,
   -12,  -3,   8,  10,  13,   3,  -7, -15,
   -14, -18,  -7,  -1,   4,  -9, -15, -27,
   -23,  -9, -23,  -5,  -9, -16,  -5, -17
  ];
  const MG_ROOK = [
    32,  42,  32,  51,  63,   9,  31,  43,
    27,  32,  58,  62,  80,  67,  26,  44,
    -5,  19,  26,  36,  17,  45,  61,  16,
   -24, -11,   7,  26,  24,  35,  -8, -20,
   -36, -26, -12,  -1,   9,  -7,   6, -23,
   -45, -25, -16, -17,   3,   0,  -5, -33,
   -44, -16, -20,  -9,  -1,  11,  -6, -71,
   -19, -13,   1,  17,  16,   7, -37, -26
  ];
  const EG_ROOK = [
    13,  10,  18,  15,  12,  12,   8,   5,
    11,  13,  13,  11,  -3,   3,   8,   3,
     7,   7,   7,   5,   4,  -3,  -5,  -3,
     4,   3,  13,   1,   2,   1,  -1,   2,
     3,   5,   8,   4,  -5,  -6,  -8, -11,
    -4,   0,  -5,  -1,  -7, -12,  -8, -16,
    -6,  -6,   0,   2,  -9,  -9, -11,  -3,
    -9,   2,   3,  -1,  -5, -13,   4, -20
  ];
  const MG_QUEEN = [
   -28,   0,  29,  12,  59,  44,  43,  45,
   -24, -39,  -5,   1, -16,  57,  28,  54,
   -13, -17,   7,   8,  29,  56,  47,  57,
   -27, -27, -16, -16,  -1,  17,  -2,   1,
    -9, -26,  -9, -10,  -2,  -4,   3,  -3,
   -14,   2, -11,  -2,  -5,   2,  14,   5,
   -35,  -8,  11,   2,   8,  15,  -3,   1,
    -1, -18,  -9,  10, -15, -25, -31, -50
  ];
  const EG_QUEEN = [
    -9,  22,  22,  27,  27,  19,  10,  20,
   -17,  20,  32,  41,  58,  25,  30,   0,
   -20,   6,   9,  49,  47,  35,  19,   9,
     3,  22,  24,  45,  57,  40,  57,  36,
   -18,  28,  19,  47,  31,  34,  39,  23,
   -16, -27,  15,   6,   9,  17,  10,   5,
   -22, -23, -30, -16, -16, -23, -36, -32,
   -33, -28, -22, -43,  -5, -32, -20, -41
  ];
  const MG_KING = [
   -65,  23,  16, -15, -56, -34,   2,  13,
    29,  -1, -20,  -7,  -8,  -4, -38, -29,
    -9,  24,   2, -16, -20,   6,  22, -22,
   -17, -20, -12, -27, -30, -25, -14, -36,
   -49,  -1, -27, -39, -46, -44, -33, -51,
   -14, -14, -22, -46, -44, -30, -15, -27,
     1,   7,  -8, -64, -43, -16,   9,   8,
   -15,  36,  12, -54,   8, -28,  24,  14
  ];
  const EG_KING = [
   -74, -35, -18, -18, -11,  15,   4, -17,
   -12,  17,  14,  17,  17,  38,  23,  11,
    10,  17,  23,  15,  20,  45,  44,  13,
    -8,  22,  24,  27,  26,  33,  26,   3,
   -18,  -4,  21,  24,  27,  23,   9, -11,
   -19,  -3,  11,  21,  23,  16,   7,  -9,
   -27, -11,   4,  13,  14,   4,  -5, -17,
   -53, -34, -21, -11, -28, -14, -24, -43
  ];

  const MG_RAW = [null, MG_PAWN, MG_KNIGHT, MG_BISHOP, MG_ROOK, MG_QUEEN, MG_KING];
  const EG_RAW = [null, EG_PAWN, EG_KNIGHT, EG_BISHOP, EG_ROOK, EG_QUEEN, EG_KING];

  // Hızlı indekslemeli PST tabloları [pieceCode][sq] (sq: 0=a1..63=h8)
  const MG_TABLE = Array.from({ length: 16 }, () => new Int32Array(64));
  const EG_TABLE = Array.from({ length: 16 }, () => new Int32Array(64));

  for (let t = 1; t <= 6; t++) {
    for (let sq = 0; sq < 64; sq++) {
      const r = sq >> 3;
      const f = sq & 7;
      // Beyaz için a8..h1 dizisindeki satır = 7 - r
      const wIdx = (7 - r) * 8 + f;
      // Siyah için aynalama: satır = r
      const bIdx = r * 8 + f;
      MG_TABLE[C.WHITE | t][sq] = MG_VALUE[t] + MG_RAW[t][wIdx];
      EG_TABLE[C.WHITE | t][sq] = EG_VALUE[t] + EG_RAW[t][wIdx];
      MG_TABLE[C.BLACK | t][sq] = MG_VALUE[t] + MG_RAW[t][bIdx];
      EG_TABLE[C.BLACK | t][sq] = EG_VALUE[t] + EG_RAW[t][bIdx];
    }
  }

  // Geçer piyon ve açık hat bonusları
  const PASSED_BONUS_EG = [0, 10, 18, 30, 52, 85, 130, 0];
  const PASSED_BONUS_MG = [0, 5, 10, 16, 28, 50, 80, 0];

  /**
   * Hızlı PeSTO + Yapısal Değerlendirme (sıradaki oyuncu açısından centipawn)
   */
  function evaluate(pos) {
    const b = pos.board;
    let mgW = 0, egW = 0, mgB = 0, egB = 0;
    let phase = 0;
    let wb = 0, bb = 0;

    // Piyon hat sayıları (açık hat / izole / geçer piyon için)
    const wPawnFile = [0, 0, 0, 0, 0, 0, 0, 0];
    const bPawnFile = [0, 0, 0, 0, 0, 0, 0, 0];
    const wMaxRank = [-1, -1, -1, -1, -1, -1, -1, -1];
    const bMinRank = [8, 8, 8, 8, 8, 8, 8, 8];

    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p) continue;
      const t = p & 7;
      phase += PHASE_INC[t];
      if ((p & 8) === C.WHITE) {
        mgW += MG_TABLE[p][sq];
        egW += EG_TABLE[p][sq];
        if (t === C.BISHOP) wb++;
        else if (t === C.PAWN) {
          const f = sq & 7, r = sq >> 3;
          wPawnFile[f]++;
          if (r > wMaxRank[f]) wMaxRank[f] = r;
        }
      } else {
        mgB += MG_TABLE[p][sq];
        egB += EG_TABLE[p][sq];
        if (t === C.BISHOP) bb++;
        else if (t === C.PAWN) {
          const f = sq & 7, r = sq >> 3;
          bPawnFile[f]++;
          if (r < bMinRank[f]) bMinRank[f] = r;
        }
      }
    }

    // Fil çifti bonusu
    if (wb >= 2) { mgW += 28; egW += 45; }
    if (bb >= 2) { mgB += 28; egB += 45; }

    // Kale açık hat / yarı-açık hat ve geçer piyon bonusu
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p) continue;
      const t = p & 7;
      if (t !== C.ROOK && t !== C.PAWN) continue;
      const f = sq & 7, r = sq >> 3;
      const isW = (p & 8) === C.WHITE;
      if (t === C.ROOK) {
        if (isW) {
          if (wPawnFile[f] === 0) {
            mgW += bPawnFile[f] === 0 ? 22 : 12;
            egW += bPawnFile[f] === 0 ? 12 : 6;
          }
          if (r === 6) { mgW += 16; egW += 14; }
        } else {
          if (bPawnFile[f] === 0) {
            mgB += wPawnFile[f] === 0 ? 22 : 12;
            egB += wPawnFile[f] === 0 ? 12 : 6;
          }
          if (r === 1) { mgB += 16; egB += 14; }
        }
      } else {
        // Piyon
        if (isW) {
          let passed = true;
          for (let df = -1; df <= 1; df++) {
            const nf = f + df;
            if (nf >= 0 && nf <= 7 && bMinRank[nf] <= 7 && bMinRank[nf] > r) {
              passed = false; break;
            }
          }
          if (passed) {
            mgW += PASSED_BONUS_MG[r];
            egW += PASSED_BONUS_EG[r];
          }
          if (wPawnFile[f] > 1) { mgW -= 10; egW -= 14; } // duble piyon
        } else {
          let passed = true;
          for (let df = -1; df <= 1; df++) {
            const nf = f + df;
            if (nf >= 0 && nf <= 7 && wMaxRank[nf] >= 0 && wMaxRank[nf] < r) {
              passed = false; break;
            }
          }
          if (passed) {
            mgB += PASSED_BONUS_MG[7 - r];
            egB += PASSED_BONUS_EG[7 - r];
          }
          if (bPawnFile[f] > 1) { mgB -= 10; egB -= 14; }
        }
      }
    }

    // Şah güvenliği (piyon kalkanı - oyun ortası)
    const wkSq = pos.kingSq[0];
    const bkSq = pos.kingSq[1];
    const wkF = wkSq & 7, wkR = wkSq >> 3;
    const bkF = bkSq & 7, bkR = bkSq >> 3;
    if (wkR <= 1) {
      for (let df = -1; df <= 1; df++) {
        const nf = wkF + df;
        if (nf >= 0 && nf <= 7) {
          if (b[C.makeSq(1, nf)] === C.WP) mgW += 12;
          else if (b[C.makeSq(2, nf)] === C.WP) mgW += 6;
        }
      }
    }
    if (bkR >= 6) {
      for (let df = -1; df <= 1; df++) {
        const nf = bkF + df;
        if (nf >= 0 && nf <= 7) {
          if (b[C.makeSq(6, nf)] === C.BP) mgB += 12;
          else if (b[C.makeSq(5, nf)] === C.BP) mgB += 6;
        }
      }
    }

    const mgPhase = Math.min(24, phase);
    const egPhase = 24 - mgPhase;
    const mgScore = mgW - mgB;
    const egScore = egW - egB;
    let score = Math.round((mgScore * mgPhase + egScore * egPhase) / 24);
    score += pos.turn === C.WHITE ? 10 : -10; // tempo
    return pos.turn === C.WHITE ? score : -score;
  }

  // ==================== AÇILIŞ KİTABI ====================
  // Anahtar: UCI hamle dizisi (boşlukla ayrılmış) -> olası güçlü yanıtlar
  const OPENING_BOOK = {
    '': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
    'e2e4': ['e7e5', 'c7c5', 'e7e6', 'c7c6'],
    'd2d4': ['d7d5', 'g8f6', 'e7e6'],
    'c2c4': ['e7e5', 'g8f6', 'c7c5'],
    'g1f3': ['d7d5', 'g8f6', 'c7c5'],
    'e2e4 e7e5': ['g1f3', 'f1c4', 'b1c3'],
    'e2e4 e7e5 g1f3': ['b8c6', 'g8f6'],
    'e2e4 e7e5 g1f3 b8c6': ['f1b5', 'f1c4', 'd2d4'],
    'e2e4 e7e5 g1f3 b8c6 f1b5': ['a7a6', 'g8f6'],
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6': ['b5a4'],
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4': ['g8f6', 'b7b5'],
    'e2e4 e7e5 g1f3 b8c6 f1c4': ['f8c5', 'g8f6'],
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5': ['c2c3', 'd2d3', 'e1g1'],
    'e2e4 e7e5 g1f3 b8c6 d2d4': ['e5d4'],
    'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4': ['f3d4'],
    'e2e4 c7c5': ['g1f3', 'b1c3'],
    'e2e4 c7c5 g1f3': ['d7d6', 'b8c6', 'e7e6'],
    'e2e4 c7c5 g1f3 d7d6': ['d2d4'],
    'e2e4 c7c5 g1f3 d7d6 d2d4': ['c5d4'],
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4': ['f3d4'],
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4': ['g8f6'],
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6': ['b1c3'],
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3': ['a7a6', 'e7e6', 'g7g6'],
    'e2e4 e7e6': ['d2d4'],
    'e2e4 e7e6 d2d4': ['d7d5'],
    'e2e4 e7e6 d2d4 d7d5': ['b1c3', 'b1d2', 'e4e5'],
    'e2e4 c7c6': ['d2d4'],
    'e2e4 c7c6 d2d4': ['d7d5'],
    'e2e4 c7c6 d2d4 d7d5': ['b1c3', 'e4e5', 'e4d5'],
    'd2d4 d7d5': ['c2c4', 'g1f3', 'c1f4'],
    'd2d4 d7d5 c2c4': ['e7e6', 'c7c6', 'd5c4'],
    'd2d4 d7d5 c2c4 e7e6': ['b1c3', 'g1f3'],
    'd2d4 d7d5 c2c4 e7e6 b1c3': ['g8f6', 'f8e7'],
    'd2d4 d7d5 c2c4 c7c6': ['g1f3', 'b1c3'],
    'd2d4 g8f6': ['c2c4', 'g1f3', 'c1f4'],
    'd2d4 g8f6 c2c4': ['e7e6', 'g7g6', 'c7c5'],
    'd2d4 g8f6 c2c4 g7g6': ['b1c3'],
    'd2d4 g8f6 c2c4 g7g6 b1c3': ['f8g7', 'd7d5'],
    'd2d4 g8f6 c2c4 e7e6': ['b1c3', 'g1f3'],
    'd2d4 g8f6 c2c4 e7e6 b1c3': ['f8b4', 'd7d5'],
    'd2d4 g8f6 c2c4 e7e6 g1f3': ['d7d5', 'b7b6'],
    'd2d4 d7d5 c1f4': ['g8f6', 'c7c5', 'e7e6']
  };

  function getBookMove(pos, uciHistory) {
    if (uciHistory.length > 10) return 0;
    const key = uciHistory.join(' ');
    const list = OPENING_BOOK[key];
    if (!list || list.length === 0) return 0;
    const pick = list[Math.floor(Math.random() * list.length)];
    return pos.findMoveByUCI(pick);
  }

  // ==================== TRANSPOSITION TABLE (Typed Arrays) ====================
  const TT_SIZE = 1 << 18; // 262,144 girdi
  const TT_MASK = TT_SIZE - 1;
  const TT_FLAG_NONE = 0;
  const TT_FLAG_EXACT = 1;
  const TT_FLAG_ALPHA = 2; // upper bound
  const TT_FLAG_BETA = 3;  // lower bound

  const ttHi = new Uint32Array(TT_SIZE);
  const ttLo = new Uint32Array(TT_SIZE);
  const ttScore = new Int32Array(TT_SIZE);
  const ttDepth = new Int8Array(TT_SIZE);
  const ttFlag = new Uint8Array(TT_SIZE);
  const ttMove = new Int32Array(TT_SIZE);

  function ttClear() {
    ttFlag.fill(TT_FLAG_NONE);
  }

  function ttStore(hi, lo, depth, score, flag, bestMove, ply) {
    const idx = lo & TT_MASK;
    // Mat skorlarını ply bağımsız sakla
    let s = score;
    if (s > MATE - 200) s += ply;
    else if (s < -MATE + 200) s -= ply;

    if (ttFlag[idx] === TT_FLAG_NONE || depth >= ttDepth[idx] || ttHi[idx] !== hi || ttLo[idx] !== lo) {
      ttHi[idx] = hi;
      ttLo[idx] = lo;
      ttDepth[idx] = depth;
      ttScore[idx] = s;
      ttFlag[idx] = flag;
      if (bestMove) ttMove[idx] = bestMove;
    }
  }

  function ttProbe(hi, lo, depth, alpha, beta, ply) {
    const idx = lo & TT_MASK;
    if (ttFlag[idx] === TT_FLAG_NONE || ttHi[idx] !== hi || ttLo[idx] !== lo) {
      return { hit: false, move: 0, score: 0 };
    }
    const move = ttMove[idx];
    if (ttDepth[idx] >= depth) {
      let s = ttScore[idx];
      if (s > MATE - 200) s -= ply;
      else if (s < -MATE + 200) s += ply;
      const f = ttFlag[idx];
      if (f === TT_FLAG_EXACT) return { hit: true, move, score: s };
      if (f === TT_FLAG_ALPHA && s <= alpha) return { hit: true, move, score: alpha };
      if (f === TT_FLAG_BETA && s >= beta) return { hit: true, move, score: beta };
    }
    return { hit: false, move, score: 0 };
  }

  // ==================== HAMLE SIRALAMA (MVV-LVA + Killer + History) ====================
  const MVV_VAL = [0, 100, 320, 330, 500, 900, 20000];
  const MAX_PLY = 64;

  function makeSearchState(timeLimitMs, level) {
    return {
      nodes: 0,
      deadline: performance.now() + timeLimitMs,
      aborted: false,
      level,
      killers: Array.from({ length: MAX_PLY }, () => [0, 0]),
      history: new Int32Array(2 * 64 * 64)
    };
  }

  function scoreMove(pos, m, ttBest, ply, state) {
    if (m === ttBest) return 1000000;
    const from = C.mFrom(m);
    const to = C.mTo(m);
    const promo = C.mPromo(m);
    const cap = pos.board[to];
    const flag = C.mFlag(m);

    if (promo) return 900000 + MVV_VAL[promo];
    if (cap !== C.EMPTY || flag === C.FLAG_EP) {
      const victim = flag === C.FLAG_EP ? C.PAWN : (cap & 7);
      const attacker = pos.board[from] & 7;
      return 800000 + MVV_VAL[victim] * 10 - attacker;
    }
    if (ply < MAX_PLY) {
      if (state.killers[ply][0] === m) return 700000;
      if (state.killers[ply][1] === m) return 690000;
    }
    const sideIdx = pos.turn === C.WHITE ? 0 : 1;
    return state.history[sideIdx * 4096 + from * 64 + to];
  }

  function sortMoves(pos, moves, ttBest, ply, state) {
    const len = moves.length;
    const scores = new Int32Array(len);
    for (let i = 0; i < len; i++) {
      scores[i] = scoreMove(pos, moves[i], ttBest, ply, state);
    }
    for (let i = 0; i < len - 1; i++) {
      let bestIdx = i;
      let bestScore = scores[i];
      for (let j = i + 1; j < len; j++) {
        if (scores[j] > bestScore) {
          bestScore = scores[j];
          bestIdx = j;
        }
      }
      if (bestIdx !== i) {
        const tm = moves[i]; moves[i] = moves[bestIdx]; moves[bestIdx] = tm;
        const ts = scores[i]; scores[i] = scores[bestIdx]; scores[bestIdx] = ts;
      }
    }
  }

  function hasNonPawnMaterial(pos, color) {
    const b = pos.board;
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p || (p & 8) !== color) continue;
      const t = p & 7;
      if (t >= C.KNIGHT && t <= C.QUEEN) return true;
    }
    return false;
  }

  // ==================== QUIESCENCE SEARCH ====================
  function quiescence(pos, alpha, beta, ply, state) {
    state.nodes++;
    if ((state.nodes & 2047) === 0 && performance.now() >= state.deadline) {
      state.aborted = true;
      return 0;
    }

    if (ply >= MAX_PLY - 1) return evaluate(pos);

    const standPat = evaluate(pos);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const caps = pos.generatePseudoMoves(true);
    sortMoves(pos, caps, 0, ply, state);

    for (let i = 0; i < caps.length; i++) {
      const m = caps[i];
      // Delta budama (terfi hariç)
      if (!C.mPromo(m)) {
        const capPiece = pos.board[C.mTo(m)];
        const gain = C.mFlag(m) === C.FLAG_EP ? 100 : MVV_VAL[capPiece & 7];
        if (standPat + gain + 180 < alpha) continue;
      }
      if (!pos.makeMove(m, false)) continue;
      const score = -quiescence(pos, -beta, -alpha, ply + 1, state);
      pos.unmakeMove(false);
      if (state.aborted) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  // ==================== NEGAMAX + PVS + NULL-MOVE + LMR ====================
  function negamax(pos, depth, alpha, beta, ply, allowNull, state) {
    state.nodes++;
    if ((state.nodes & 2047) === 0 && performance.now() >= state.deadline) {
      state.aborted = true;
      return 0;
    }

    // Tekrar / 50 hamle beraberliği
    if (ply > 0 && (pos.halfmove >= 100 || (pos.posCounts.get(pos.hashKey()) || 0) >= 2)) {
      return 0;
    }

    const inCheck = pos.inCheck();
    if (inCheck && ply < MAX_PLY - 4) {
      depth++; // Şah uzatması (check extension)
    }

    if (depth <= 0) {
      return state.level === 'easy'
        ? evaluate(pos)
        : quiescence(pos, alpha, beta, ply, state);
    }

    const alphaOrig = alpha;
    const isPV = (beta - alpha) > 1;
    const tt = ttProbe(pos.hashHi, pos.hashLo, depth, alpha, beta, ply);
    if (tt.hit && !isPV && ply > 0) {
      return tt.score;
    }

    // Null-Move Pruning (orta & zor seviyede, şahta değilken ve oyun sonu değilken)
    if (
      state.level !== 'easy' &&
      allowNull &&
      !isPV &&
      !inCheck &&
      depth >= 3 &&
      hasNonPawnMaterial(pos, pos.turn)
    ) {
      const nu = pos.makeNullMove();
      const R = depth >= 6 ? 3 : 2;
      const nullScore = -negamax(pos, depth - 1 - R, -beta, -beta + 1, ply + 1, false, state);
      pos.unmakeNullMove(nu);
      if (state.aborted) return 0;
      if (nullScore >= beta && nullScore < MATE - 200) {
        return beta;
      }
    }

    const moves = pos.generatePseudoMoves(false);
    sortMoves(pos, moves, tt.move, ply, state);

    let legalCount = 0;
    let bestScore = -INF;
    let bestMove = 0;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const isCap = pos.board[C.mTo(m)] !== C.EMPTY || C.mFlag(m) === C.FLAG_EP || C.mPromo(m) !== 0;

      if (!pos.makeMove(m, true)) continue;
      legalCount++;

      let score;
      if (legalCount === 1) {
        score = -negamax(pos, depth - 1, -beta, -alpha, ply + 1, true, state);
      } else {
        // LMR (Late Move Reductions) - geç sessiz hamleleri sığ araştır
        let reduction = 0;
        if (state.level === 'hard' && depth >= 3 && legalCount >= 4 && !inCheck && !isCap && !pos.inCheck()) {
          reduction = legalCount >= 10 && depth >= 5 ? 2 : 1;
        }
        score = -negamax(pos, depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true, state);
        if (!state.aborted && score > alpha && (reduction > 0 || score < beta)) {
          score = -negamax(pos, depth - 1, -beta, -alpha, ply + 1, true, state);
        }
      }

      pos.unmakeMove(true);
      if (state.aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
        if (score > alpha) {
          alpha = score;
          if (alpha >= beta) {
            if (!isCap && ply < MAX_PLY) {
              state.killers[ply][1] = state.killers[ply][0];
              state.killers[ply][0] = m;
              const sideIdx = pos.turn === C.WHITE ? 0 : 1;
              const hIdx = sideIdx * 4096 + C.mFrom(m) * 64 + C.mTo(m);
              state.history[hIdx] = Math.min(600000, state.history[hIdx] + depth * depth);
            }
            break;
          }
        }
      }
    }

    if (legalCount === 0) {
      return inCheck ? (-MATE + ply) : 0;
    }

    let flag = TT_FLAG_EXACT;
    if (bestScore <= alphaOrig) flag = TT_FLAG_ALPHA;
    else if (bestScore >= beta) flag = TT_FLAG_BETA;
    ttStore(pos.hashHi, pos.hashLo, depth, bestScore, flag, bestMove, ply);

    return bestScore;
  }

  // ==================== ANA HAMLE SEÇİCİ ====================
  const LEVEL_CONFIG = {
    easy: {
      name: 'Kolay (~700 Elo)',
      maxDepth: 2,
      timeMs: 180,
      useBook: false,
      blunderChance: 0.34,
      noise: 160
    },
    medium: {
      name: 'Orta (~1800 Elo)',
      maxDepth: 5,
      timeMs: 520,
      useBook: true,
      blunderChance: 0.0,
      noise: 18
    },
    hard: {
      name: 'Zor (Maksimum · 2700 Hedef)',
      maxDepth: 9,
      timeMs: 2200,
      useBook: true,
      blunderChance: 0.0,
      noise: 0
    }
  };

  function findBestMove(sourcePos, level = 'medium', uciHistory = [], overrideTimeMs = null) {
    const cfg = LEVEL_CONFIG[level] || LEVEL_CONFIG.medium;
    const pos = sourcePos.clone();
    const legal = pos.generateLegalMoves();
    if (legal.length === 0) {
      return { move: 0, score: 0, depth: 0, nodes: 0, fromBook: false };
    }
    if (legal.length === 1) {
      return { move: legal[0], score: evaluate(pos), depth: 1, nodes: 1, fromBook: false };
    }

    // Açılış kitabı
    if (cfg.useBook) {
      const bm = getBookMove(pos, uciHistory);
      if (bm) {
        return { move: bm, score: 15, depth: 0, nodes: 1, fromBook: true };
      }
    }

    if (level === 'hard') ttClear();
    const timeBudget = overrideTimeMs !== null ? overrideTimeMs : cfg.timeMs;
    const state = makeSearchState(timeBudget, level);

    // Kolay mod için tüm kök hamleleri puanla ve kontrollü hata / çeşitlilik ekle
    if (level === 'easy') {
      const scored = [];
      for (let i = 0; i < legal.length; i++) {
        const m = legal[i];
        pos.makeMove(m, true);
        const s = -negamax(pos, 1, -INF, INF, 1, false, state);
        pos.unmakeMove(true);
        scored.push({ move: m, score: s + (Math.random() - 0.5) * cfg.noise });
      }
      scored.sort((a, b) => b.score - a.score);

      // Eğer zorunlu mat varsa arada kaçırma ihtimali dahil
      let chosen = scored[0];
      if (Math.random() < cfg.blunderChance && scored.length >= 3) {
        const pool = scored.slice(1, Math.min(6, scored.length));
        chosen = pool[Math.floor(Math.random() * pool.length)];
      } else if (scored.length >= 2 && Math.random() < 0.35) {
        chosen = scored[1];
      }
      return {
        move: chosen.move,
        score: pos.turn === C.WHITE ? chosen.score : -chosen.score,
        depth: 2,
        nodes: state.nodes,
        fromBook: false
      };
    }

    // Orta ve Zor mod: Iterative Deepening
    let bestMove = legal[0];
    let bestScore = -INF;
    let reachedDepth = 0;

    for (let d = 1; d <= cfg.maxDepth; d++) {
      let curBestMove = 0;
      let curBestScore = -INF;
      let alpha = -INF;
      const beta = INF;

      sortMoves(pos, legal, bestMove, 0, state);

      for (let i = 0; i < legal.length; i++) {
        const m = legal[i];
        pos.makeMove(m, true);
        let score;
        if (i === 0) {
          score = -negamax(pos, d - 1, -beta, -alpha, 1, true, state);
        } else {
          score = -negamax(pos, d - 1, -alpha - 1, -alpha, 1, true, state);
          if (!state.aborted && score > alpha && score < beta) {
            score = -negamax(pos, d - 1, -beta, -alpha, 1, true, state);
          }
        }
        pos.unmakeMove(true);
        if (state.aborted) break;

        const noisy = cfg.noise ? score + (Math.random() - 0.5) * cfg.noise : score;
        if (noisy > curBestScore) {
          curBestScore = noisy;
          curBestMove = m;
        }
        if (score > alpha) alpha = score;
      }

      if (state.aborted) break;
      if (curBestMove) {
        bestMove = curBestMove;
        bestScore = curBestScore;
        reachedDepth = d;
      }
      if (Math.abs(bestScore) > MATE - 100) break;
      if (performance.now() - (state.deadline - timeBudget) > timeBudget * 0.62) break;
    }

    const whitePov = pos.turn === C.WHITE ? bestScore : -bestScore;
    return {
      move: bestMove,
      score: whitePov,
      depth: reachedDepth,
      nodes: state.nodes,
      fromBook: false
    };
  }

  function formatEval(scoreWhitePov) {
    if (scoreWhitePov > MATE - 200) {
      const plies = Math.max(1, MATE - scoreWhitePov);
      return `M${Math.ceil(plies / 2)}`;
    }
    if (scoreWhitePov < -MATE + 200) {
      const plies = Math.max(1, MATE + scoreWhitePov);
      return `-M${Math.ceil(plies / 2)}`;
    }
    const pawns = scoreWhitePov / 100;
    return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
  }

  const RubiQChessAI = {
    LEVEL_CONFIG,
    evaluate,
    findBestMove,
    formatEval,
    MATE
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RubiQChessAI;
  }
  global.RubiQChessAI = RubiQChessAI;
})(typeof window !== 'undefined' ? window : globalThis);
