/**
 * RubiQ Satranç - Tam Kurallı Çevrimdışı Satranç Motoru
 * 64-kare hızlı dizi gösterimi, Zobrist hash, tüm FIDE kuralları:
 *   - Rok (kısa/uzun), geçerken alma (en passant), terfi (promotion)
 *   - Şah, şah mat, pat, 50 hamle kuralı, yetersiz materyal, 3 kez tekrar
 *   - Artımlı makeMove / unmakeMove (arama performansı için sıfır kopyalama)
 *   - Standart cebirsel notasyon (SAN) ve FEN dönüşümleri
 */
(function (global) {
  'use strict';

  // Taş kodları: 0 = boş, 1..6 = Beyaz (P,N,B,R,Q,K), 9..14 = Siyah (p,n,b,r,q,k)
  // Bit 3 (8) = renk (0=Beyaz, 8=Siyah), alt 3 bit = tip (1=P,2=N,3=B,4=R,5=Q,6=K)
  const EMPTY = 0;
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const WHITE = 0, BLACK = 8;

  const WP = 1, WN = 2, WB = 3, WR = 4, WQ = 5, WK = 6;
  const BP = 9, BN = 10, BB = 11, BR = 12, BQ = 13, BK = 14;

  // Rok hakları bit maskeleri
  const CASTLE_WK = 1;
  const CASTLE_WQ = 2;
  const CASTLE_BK = 4;
  const CASTLE_BQ = 8;

  const PIECE_CHARS = {
    [WP]: 'P', [WN]: 'N', [WB]: 'B', [WR]: 'R', [WQ]: 'Q', [WK]: 'K',
    [BP]: 'p', [BN]: 'n', [BB]: 'b', [BR]: 'r', [BQ]: 'q', [BK]: 'k'
  };
  const CHAR_TO_PIECE = {
    P: WP, N: WN, B: WB, R: WR, Q: WQ, K: WK,
    p: BP, n: BN, b: BB, r: BR, q: BQ, k: BK
  };
  const TYPE_SAN = ['', '', 'N', 'B', 'R', 'Q', 'K'];
  const TYPE_NAME_TR = ['', 'Piyon', 'At', 'Fil', 'Kale', 'Vezir', 'Şah'];

  const FILES = 'abcdefgh';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // Deterministik PRNG (Zobrist hash tabloları için)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0);
    };
  }

  const rng = mulberry32(0x52756269);
  const ZOB_PIECE_HI = new Uint32Array(16 * 64);
  const ZOB_PIECE_LO = new Uint32Array(16 * 64);
  const ZOB_CASTLE_HI = new Uint32Array(16);
  const ZOB_CASTLE_LO = new Uint32Array(16);
  const ZOB_EP_HI = new Uint32Array(8);
  const ZOB_EP_LO = new Uint32Array(8);
  const ZOB_SIDE_HI = rng();
  const ZOB_SIDE_LO = rng();

  for (let i = 0; i < 16 * 64; i++) {
    ZOB_PIECE_HI[i] = rng();
    ZOB_PIECE_LO[i] = rng();
  }
  for (let i = 0; i < 16; i++) {
    ZOB_CASTLE_HI[i] = rng();
    ZOB_CASTLE_LO[i] = rng();
  }
  for (let i = 0; i < 8; i++) {
    ZOB_EP_HI[i] = rng();
    ZOB_EP_LO[i] = rng();
  }

  // Kare koordinat yardımcıları (sq = rank * 8 + file; rank 0 = 1. sıra / beyaz)
  const sqFile = (sq) => sq & 7;
  const sqRank = (sq) => sq >> 3;
  const makeSq = (r, f) => (r << 3) | f;
  const sqName = (sq) => FILES[sq & 7] + ((sq >> 3) + 1);
  const parseSq = (str) => {
    const f = FILES.indexOf(str[0]);
    const r = Number(str[1]) - 1;
    if (f < 0 || r < 0 || r > 7) return -1;
    return makeSq(r, f);
  };

  // Hamle paketleme (int32):
  // bits 0-5: from (0..63)
  // bits 6-11: to (0..63)
  // bits 12-14: promo type (0 veya 2..5)
  // bits 15-17: flags (1=ep, 2=castle, 4=double pawn push)
  const FLAG_EP = 1;
  const FLAG_CASTLE = 2;
  const FLAG_DP = 4;

  const packMove = (from, to, promo = 0, flag = 0) =>
    from | (to << 6) | (promo << 12) | (flag << 15);
  const mFrom = (m) => m & 63;
  const mTo = (m) => (m >> 6) & 63;
  const mPromo = (m) => (m >> 12) & 7;
  const mFlag = (m) => (m >> 15) & 7;
  const moveToUCI = (m) => {
    const p = mPromo(m);
    const pChar = p ? TYPE_SAN[p].toLowerCase() : '';
    return sqName(mFrom(m)) + sqName(mTo(m)) + pChar;
  };

  // Yön tabloları
  const KNIGHT_DIRS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];
  const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const KING_DIRS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  // Rok hakkı maske güncelleme tablosu (bir taş from/to karesine dokunursa silinen bitler)
  const CASTLE_MASK = new Uint8Array(64);
  CASTLE_MASK.fill(15);
  CASTLE_MASK[0] = 15 & ~CASTLE_WQ;  // a1
  CASTLE_MASK[4] = 15 & ~(CASTLE_WK | CASTLE_WQ); // e1
  CASTLE_MASK[7] = 15 & ~CASTLE_WK;  // h1
  CASTLE_MASK[56] = 15 & ~CASTLE_BQ; // a8
  CASTLE_MASK[60] = 15 & ~(CASTLE_BK | CASTLE_BQ); // e8
  CASTLE_MASK[63] = 15 & ~CASTLE_BK; // h8

  class ChessPosition {
    constructor(fen = START_FEN) {
      this.board = new Uint8Array(64);
      this.turn = WHITE;
      this.castling = 15;
      this.epSquare = -1;
      this.halfmove = 0;
      this.fullmove = 1;
      this.kingSq = [4, 60]; // [beyaz şah (0), siyah şah (1)]
      this.hashHi = 0;
      this.hashLo = 0;
      this.history = [];
      this.posCounts = new Map();
      this.loadFEN(fen);
    }

    loadFEN(fen) {
      this.board.fill(EMPTY);
      this.history = [];
      this.posCounts = new Map();
      const parts = fen.trim().split(/\s+/);
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let f = 0;
        const boardR = 7 - r;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') {
            f += Number(ch);
          } else {
            const p = CHAR_TO_PIECE[ch] || EMPTY;
            const sq = makeSq(boardR, f);
            this.board[sq] = p;
            if (p === WK) this.kingSq[0] = sq;
            else if (p === BK) this.kingSq[1] = sq;
            f++;
          }
        }
      }
      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      const cStr = parts[2] || '-';
      this.castling = 0;
      if (cStr.includes('K')) this.castling |= CASTLE_WK;
      if (cStr.includes('Q')) this.castling |= CASTLE_WQ;
      if (cStr.includes('k')) this.castling |= CASTLE_BK;
      if (cStr.includes('q')) this.castling |= CASTLE_BQ;

      this.epSquare = (!parts[3] || parts[3] === '-') ? -1 : parseSq(parts[3]);
      this.halfmove = parts[4] ? Number(parts[4]) : 0;
      this.fullmove = parts[5] ? Number(parts[5]) : 1;

      this._recomputeHash();
      this._recordRep();
    }

    toFEN() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[makeSq(r, f)];
          if (p === EMPTY) empty++;
          else {
            if (empty) { s += empty; empty = 0; }
            s += PIECE_CHARS[p];
          }
        }
        if (empty) s += empty;
        if (r > 0) s += '/';
      }
      s += this.turn === WHITE ? ' w ' : ' b ';
      let c = '';
      if (this.castling & CASTLE_WK) c += 'K';
      if (this.castling & CASTLE_WQ) c += 'Q';
      if (this.castling & CASTLE_BK) c += 'k';
      if (this.castling & CASTLE_BQ) c += 'q';
      s += (c || '-') + ' ';
      s += (this.epSquare >= 0 ? sqName(this.epSquare) : '-') + ' ';
      s += `${this.halfmove} ${this.fullmove}`;
      return s;
    }

    _recomputeHash() {
      let hi = 0, lo = 0;
      for (let sq = 0; sq < 64; sq++) {
        const p = this.board[sq];
        if (p) {
          const idx = p * 64 + sq;
          hi ^= ZOB_PIECE_HI[idx];
          lo ^= ZOB_PIECE_LO[idx];
        }
      }
      if (this.turn === BLACK) {
        hi ^= ZOB_SIDE_HI;
        lo ^= ZOB_SIDE_LO;
      }
      hi ^= ZOB_CASTLE_HI[this.castling];
      lo ^= ZOB_CASTLE_LO[this.castling];
      if (this.epSquare >= 0) {
        const ef = this.epSquare & 7;
        hi ^= ZOB_EP_HI[ef];
        lo ^= ZOB_EP_LO[ef];
      }
      this.hashHi = hi >>> 0;
      this.hashLo = lo >>> 0;
    }

    hashKey() {
      // Big-endian kombinasyon anahtarı (tekrar kontrolü için)
      return this.hashHi * 4294967296 + this.hashLo;
    }

    _recordRep() {
      const k = this.hashKey();
      this.posCounts.set(k, (this.posCounts.get(k) || 0) + 1);
    }

    _unrecordRep() {
      const k = this.hashKey();
      const v = (this.posCounts.get(k) || 1) - 1;
      if (v <= 0) this.posCounts.delete(k);
      else this.posCounts.set(k, v);
    }

    /**
     * Verilen kareye `byColor` tarafı saldırıyor mu?
     */
    isSquareAttacked(sq, byColor) {
      const r = sqRank(sq);
      const f = sqFile(sq);
      const b = this.board;

      // Piyon saldırıları
      const pawn = byColor | PAWN;
      const pr = byColor === WHITE ? r - 1 : r + 1;
      if (pr >= 0 && pr <= 7) {
        if (f > 0 && b[makeSq(pr, f - 1)] === pawn) return true;
        if (f < 7 && b[makeSq(pr, f + 1)] === pawn) return true;
      }

      // At saldırıları
      const knight = byColor | KNIGHT;
      for (let i = 0; i < 8; i++) {
        const nr = r + KNIGHT_DIRS[i][0];
        const nf = f + KNIGHT_DIRS[i][1];
        if (nr >= 0 && nr <= 7 && nf >= 0 && nf <= 7 && b[makeSq(nr, nf)] === knight) {
          return true;
        }
      }

      // Şah saldırısı
      const king = byColor | KING;
      for (let i = 0; i < 8; i++) {
        const nr = r + KING_DIRS[i][0];
        const nf = f + KING_DIRS[i][1];
        if (nr >= 0 && nr <= 7 && nf >= 0 && nf <= 7 && b[makeSq(nr, nf)] === king) {
          return true;
        }
      }

      // Çapraz saldırılar (Fil / Vezir)
      const bishop = byColor | BISHOP;
      const queen = byColor | QUEEN;
      for (let d = 0; d < 4; d++) {
        const dr = BISHOP_DIRS[d][0], df = BISHOP_DIRS[d][1];
        let nr = r + dr, nf = f + df;
        while (nr >= 0 && nr <= 7 && nf >= 0 && nf <= 7) {
          const p = b[makeSq(nr, nf)];
          if (p !== EMPTY) {
            if (p === bishop || p === queen) return true;
            break;
          }
          nr += dr;
          nf += df;
        }
      }

      // Düz saldırılar (Kale / Vezir)
      const rook = byColor | ROOK;
      for (let d = 0; d < 4; d++) {
        const dr = ROOK_DIRS[d][0], df = ROOK_DIRS[d][1];
        let nr = r + dr, nf = f + df;
        while (nr >= 0 && nr <= 7 && nf >= 0 && nf <= 7) {
          const p = b[makeSq(nr, nf)];
          if (p !== EMPTY) {
            if (p === rook || p === queen) return true;
            break;
          }
          nr += dr;
          nf += df;
        }
      }

      return false;
    }

    inCheck(color = this.turn) {
      const ksq = this.kingSq[color === WHITE ? 0 : 1];
      return this.isSquareAttacked(ksq, color ^ 8);
    }

    /**
     * Yarı-yasal hamle üretici (capturesOnly=true ise sadece yakalamalar & terfiler)
     */
    generatePseudoMoves(capturesOnly = false) {
      const moves = [];
      const b = this.board;
      const us = this.turn;
      const them = us ^ 8;
      const dir = us === WHITE ? 1 : -1;
      const startRank = us === WHITE ? 1 : 6;
      const promoRank = us === WHITE ? 7 : 0;

      for (let sq = 0; sq < 64; sq++) {
        const p = b[sq];
        if (p === EMPTY || (p & 8) !== us) continue;
        const type = p & 7;
        const r = sqRank(sq);
        const f = sqFile(sq);

        if (type === PAWN) {
          const nr = r + dir;
          if (nr >= 0 && nr <= 7) {
            const forward = makeSq(nr, f);
            // İleri yürüyüş
            if (b[forward] === EMPTY) {
              if (nr === promoRank) {
                moves.push(packMove(sq, forward, QUEEN));
                moves.push(packMove(sq, forward, ROOK));
                moves.push(packMove(sq, forward, BISHOP));
                moves.push(packMove(sq, forward, KNIGHT));
              } else if (!capturesOnly) {
                moves.push(packMove(sq, forward));
                if (r === startRank) {
                  const forward2 = makeSq(r + dir * 2, f);
                  if (b[forward2] === EMPTY) {
                    moves.push(packMove(sq, forward2, 0, FLAG_DP));
                  }
                }
              }
            }
            // Çapraz yeme & en passant
            for (const df of [-1, 1]) {
              const nf = f + df;
              if (nf < 0 || nf > 7) continue;
              const capSq = makeSq(nr, nf);
              const target = b[capSq];
              if (target !== EMPTY && (target & 8) === them) {
                if (nr === promoRank) {
                  moves.push(packMove(sq, capSq, QUEEN));
                  moves.push(packMove(sq, capSq, ROOK));
                  moves.push(packMove(sq, capSq, BISHOP));
                  moves.push(packMove(sq, capSq, KNIGHT));
                } else {
                  moves.push(packMove(sq, capSq));
                }
              } else if (capSq === this.epSquare) {
                moves.push(packMove(sq, capSq, 0, FLAG_EP));
              }
            }
          }
        } else if (type === KNIGHT) {
          for (let i = 0; i < 8; i++) {
            const nr = r + KNIGHT_DIRS[i][0];
            const nf = f + KNIGHT_DIRS[i][1];
            if (nr < 0 || nr > 7 || nf < 0 || nf > 7) continue;
            const to = makeSq(nr, nf);
            const t = b[to];
            if (t === EMPTY) {
              if (!capturesOnly) moves.push(packMove(sq, to));
            } else if ((t & 8) === them) {
              moves.push(packMove(sq, to));
            }
          }
        } else if (type === BISHOP || type === ROOK || type === QUEEN) {
          const dirs = type === BISHOP ? BISHOP_DIRS : (type === ROOK ? ROOK_DIRS : KING_DIRS);
          for (let d = 0; d < dirs.length; d++) {
            const dr = dirs[d][0], df = dirs[d][1];
            let nr = r + dr, nf = f + df;
            while (nr >= 0 && nr <= 7 && nf >= 0 && nf <= 7) {
              const to = makeSq(nr, nf);
              const t = b[to];
              if (t === EMPTY) {
                if (!capturesOnly) moves.push(packMove(sq, to));
              } else {
                if ((t & 8) === them) moves.push(packMove(sq, to));
                break;
              }
              nr += dr;
              nf += df;
            }
          }
        } else if (type === KING) {
          for (let i = 0; i < 8; i++) {
            const nr = r + KING_DIRS[i][0];
            const nf = f + KING_DIRS[i][1];
            if (nr < 0 || nr > 7 || nf < 0 || nf > 7) continue;
            const to = makeSq(nr, nf);
            const t = b[to];
            if (t === EMPTY) {
              if (!capturesOnly) moves.push(packMove(sq, to));
            } else if ((t & 8) === them) {
              moves.push(packMove(sq, to));
            }
          }
          // Rok
          if (!capturesOnly) {
            if (us === WHITE) {
              if ((this.castling & CASTLE_WK) && b[5] === EMPTY && b[6] === EMPTY && b[7] === WR) {
                if (!this.isSquareAttacked(4, BLACK) && !this.isSquareAttacked(5, BLACK) && !this.isSquareAttacked(6, BLACK)) {
                  moves.push(packMove(4, 6, 0, FLAG_CASTLE));
                }
              }
              if ((this.castling & CASTLE_WQ) && b[3] === EMPTY && b[2] === EMPTY && b[1] === EMPTY && b[0] === WR) {
                if (!this.isSquareAttacked(4, BLACK) && !this.isSquareAttacked(3, BLACK) && !this.isSquareAttacked(2, BLACK)) {
                  moves.push(packMove(4, 2, 0, FLAG_CASTLE));
                }
              }
            } else {
              if ((this.castling & CASTLE_BK) && b[61] === EMPTY && b[62] === EMPTY && b[63] === BR) {
                if (!this.isSquareAttacked(60, WHITE) && !this.isSquareAttacked(61, WHITE) && !this.isSquareAttacked(62, WHITE)) {
                  moves.push(packMove(60, 62, 0, FLAG_CASTLE));
                }
              }
              if ((this.castling & CASTLE_BQ) && b[59] === EMPTY && b[58] === EMPTY && b[57] === EMPTY && b[56] === BR) {
                if (!this.isSquareAttacked(60, WHITE) && !this.isSquareAttacked(59, WHITE) && !this.isSquareAttacked(58, WHITE)) {
                  moves.push(packMove(60, 58, 0, FLAG_CASTLE));
                }
              }
            }
          }
        }
      }
      return moves;
    }

    /**
     * Hamleyi uygular; şahı tehlikede bırakıyorsa geri alıp false döner.
     */
    makeMove(move, trackRep = true) {
      const from = mFrom(move);
      const to = mTo(move);
      const promo = mPromo(move);
      const flag = mFlag(move);
      const b = this.board;
      const us = this.turn;
      const them = us ^ 8;
      const piece = b[from];
      let captured = b[to];

      const undo = {
        move,
        piece,
        captured,
        castling: this.castling,
        epSquare: this.epSquare,
        halfmove: this.halfmove,
        fullmove: this.fullmove,
        hashHi: this.hashHi,
        hashLo: this.hashLo,
        trackRep
      };

      // Hash'ten eski ep & castling çıkar
      let hi = this.hashHi, lo = this.hashLo;
      hi ^= ZOB_CASTLE_HI[this.castling];
      lo ^= ZOB_CASTLE_LO[this.castling];
      if (this.epSquare >= 0) {
        const ef = this.epSquare & 7;
        hi ^= ZOB_EP_HI[ef];
        lo ^= ZOB_EP_LO[ef];
      }

      // from karesinden taşı kaldır
      b[from] = EMPTY;
      hi ^= ZOB_PIECE_HI[piece * 64 + from];
      lo ^= ZOB_PIECE_LO[piece * 64 + from];

      // Yakalama
      if (flag === FLAG_EP) {
        const capSq = us === WHITE ? to - 8 : to + 8;
        captured = b[capSq];
        undo.captured = captured;
        b[capSq] = EMPTY;
        hi ^= ZOB_PIECE_HI[captured * 64 + capSq];
        lo ^= ZOB_PIECE_LO[captured * 64 + capSq];
      } else if (captured !== EMPTY) {
        hi ^= ZOB_PIECE_HI[captured * 64 + to];
        lo ^= ZOB_PIECE_LO[captured * 64 + to];
      }

      // Yeni taşı koy (terfi varsa)
      const placed = promo ? (us | promo) : piece;
      b[to] = placed;
      hi ^= ZOB_PIECE_HI[placed * 64 + to];
      lo ^= ZOB_PIECE_LO[placed * 64 + to];

      // Rok kale hareketi
      if (flag === FLAG_CASTLE) {
        let rFrom, rTo;
        if (to === 6) { rFrom = 7; rTo = 5; }
        else if (to === 2) { rFrom = 0; rTo = 3; }
        else if (to === 62) { rFrom = 63; rTo = 61; }
        else { rFrom = 56; rTo = 59; }
        const rook = b[rFrom];
        b[rFrom] = EMPTY;
        b[rTo] = rook;
        hi ^= ZOB_PIECE_HI[rook * 64 + rFrom] ^ ZOB_PIECE_HI[rook * 64 + rTo];
        lo ^= ZOB_PIECE_LO[rook * 64 + rFrom] ^ ZOB_PIECE_LO[rook * 64 + rTo];
      }

      // Şah konumu
      if ((piece & 7) === KING) {
        this.kingSq[us === WHITE ? 0 : 1] = to;
      }

      // Rok hakları, en passant ve sayaçlar
      this.castling &= CASTLE_MASK[from] & CASTLE_MASK[to];
      this.epSquare = flag === FLAG_DP ? (us === WHITE ? from + 8 : from - 8) : -1;
      if ((piece & 7) === PAWN || captured !== EMPTY) this.halfmove = 0;
      else this.halfmove++;
      if (us === BLACK) this.fullmove++;

      // Sıra değiştir
      this.turn = them;
      hi ^= ZOB_SIDE_HI;
      lo ^= ZOB_SIDE_LO;
      hi ^= ZOB_CASTLE_HI[this.castling];
      lo ^= ZOB_CASTLE_LO[this.castling];
      if (this.epSquare >= 0) {
        const ef = this.epSquare & 7;
        hi ^= ZOB_EP_HI[ef];
        lo ^= ZOB_EP_LO[ef];
      }
      this.hashHi = hi >>> 0;
      this.hashLo = lo >>> 0;

      // Kendi şahımız saldırı altındaysa yasal değil -> geri al!
      if (this.isSquareAttacked(this.kingSq[us === WHITE ? 0 : 1], them)) {
        this.history.push(undo);
        this.unmakeMove(false);
        return false;
      }

      this.history.push(undo);
      if (trackRep) this._recordRep();
      return true;
    }

    unmakeMove(popRep = true) {
      if (this.history.length === 0) return null;
      const undo = this.history.pop();
      if (popRep && undo.trackRep) this._unrecordRep();

      const { move, piece, captured } = undo;
      const from = mFrom(move);
      const to = mTo(move);
      const flag = mFlag(move);
      const us = this.turn ^ 8;
      const b = this.board;

      this.turn = us;
      this.castling = undo.castling;
      this.epSquare = undo.epSquare;
      this.halfmove = undo.halfmove;
      this.fullmove = undo.fullmove;
      this.hashHi = undo.hashHi;
      this.hashLo = undo.hashLo;

      b[from] = piece;
      if (flag === FLAG_EP) {
        b[to] = EMPTY;
        const capSq = us === WHITE ? to - 8 : to + 8;
        b[capSq] = captured;
      } else {
        b[to] = captured;
      }

      if (flag === FLAG_CASTLE) {
        let rFrom, rTo;
        if (to === 6) { rFrom = 7; rTo = 5; }
        else if (to === 2) { rFrom = 0; rTo = 3; }
        else if (to === 62) { rFrom = 63; rTo = 61; }
        else { rFrom = 56; rTo = 59; }
        b[rFrom] = b[rTo];
        b[rTo] = EMPTY;
      }

      if ((piece & 7) === KING) {
        this.kingSq[us === WHITE ? 0 : 1] = from;
      }
      return undo;
    }

    /**
     * Null move (arama budama için)
     */
    makeNullMove() {
      const undo = {
        epSquare: this.epSquare,
        hashHi: this.hashHi,
        hashLo: this.hashLo
      };
      let hi = this.hashHi, lo = this.hashLo;
      if (this.epSquare >= 0) {
        const ef = this.epSquare & 7;
        hi ^= ZOB_EP_HI[ef];
        lo ^= ZOB_EP_LO[ef];
      }
      this.epSquare = -1;
      this.turn ^= 8;
      hi ^= ZOB_SIDE_HI;
      lo ^= ZOB_SIDE_LO;
      this.hashHi = hi >>> 0;
      this.hashLo = lo >>> 0;
      return undo;
    }

    unmakeNullMove(undo) {
      this.turn ^= 8;
      this.epSquare = undo.epSquare;
      this.hashHi = undo.hashHi;
      this.hashLo = undo.hashLo;
    }

    generateLegalMoves(capturesOnly = false) {
      const pseudo = this.generatePseudoMoves(capturesOnly);
      const legal = [];
      for (let i = 0; i < pseudo.length; i++) {
        const m = pseudo[i];
        if (this.makeMove(m, false)) {
          legal.push(m);
          this.unmakeMove(false);
        }
      }
      return legal;
    }

    isInsufficientMaterial() {
      let wp = 0, wn = 0, wb = 0, wr = 0, wq = 0;
      let bp = 0, bn = 0, bb = 0, br = 0, bq = 0;
      let wbColor = -1, bbColor = -1;
      for (let sq = 0; sq < 64; sq++) {
        const p = this.board[sq];
        if (!p) continue;
        switch (p) {
          case WP: wp++; break; case WN: wn++; break; case WB: wb++; wbColor = (sqRank(sq) + sqFile(sq)) & 1; break;
          case WR: wr++; break; case WQ: wq++; break;
          case BP: bp++; break; case BN: bn++; break; case BB: bb++; bbColor = (sqRank(sq) + sqFile(sq)) & 1; break;
          case BR: br++; break; case BQ: bq++; break;
        }
      }
      if (wp || bp || wr || br || wq || bq) return false;
      const wMin = wn + wb, bMin = bn + bb;
      if (wMin === 0 && bMin === 0) return true; // Şah vs Şah
      if ((wMin === 1 && bMin === 0) || (wMin === 0 && bMin === 1)) return true; // K+B/N vs K
      if (wn === 0 && bn === 0 && wb === 1 && bb === 1 && wbColor === bbColor) return true; // Aynı renk filler
      return false;
    }

    isThreefoldRepetition() {
      return (this.posCounts.get(this.hashKey()) || 0) >= 3;
    }

    isDraw() {
      return this.halfmove >= 100 || this.isInsufficientMaterial() || this.isThreefoldRepetition();
    }

    getStatus() {
      const legal = this.generateLegalMoves();
      const check = this.inCheck();
      if (legal.length === 0) {
        if (check) {
          return {
            over: true,
            result: this.turn === WHITE ? 'black' : 'white',
            reason: 'checkmate',
            inCheck: true
          };
        }
        return { over: true, result: 'draw', reason: 'stalemate', inCheck: false };
      }
      if (this.halfmove >= 100) return { over: true, result: 'draw', reason: 'fifty', inCheck: check };
      if (this.isInsufficientMaterial()) return { over: true, result: 'draw', reason: 'insufficient', inCheck: check };
      if (this.isThreefoldRepetition()) return { over: true, result: 'draw', reason: 'repetition', inCheck: check };
      return { over: false, result: null, reason: null, inCheck: check };
    }

    /**
     * Hamle için SAN (Standart Cebirsel Notasyon) üretir (makeMove ÖNCESİNDE çağrılmalı)
     */
    moveToSAN(move) {
      const from = mFrom(move);
      const to = mTo(move);
      const promo = mPromo(move);
      const flag = mFlag(move);
      const piece = this.board[from];
      const type = piece & 7;
      const isCap = this.board[to] !== EMPTY || flag === FLAG_EP;

      let san = '';
      if (flag === FLAG_CASTLE) {
        san = (to === 6 || to === 62) ? 'O-O' : 'O-O-O';
      } else if (type === PAWN) {
        if (isCap) san += FILES[sqFile(from)] + 'x';
        san += sqName(to);
        if (promo) san += '=' + TYPE_SAN[promo];
      } else {
        san += TYPE_SAN[type];
        // Belirsizlik giderme (disambiguation)
        const legal = this.generateLegalMoves();
        const others = legal.filter(m =>
          m !== move && mTo(m) === to && this.board[mFrom(m)] === piece
        );
        if (others.length > 0) {
          const sameFile = others.some(m => sqFile(mFrom(m)) === sqFile(from));
          const sameRank = others.some(m => sqRank(mFrom(m)) === sqRank(from));
          if (!sameFile) san += FILES[sqFile(from)];
          else if (!sameRank) san += (sqRank(from) + 1);
          else san += sqName(from);
        }
        if (isCap) san += 'x';
        san += sqName(to);
      }

      this.makeMove(move, false);
      const check = this.inCheck();
      if (check) {
        const hasReply = this.generateLegalMoves().length > 0;
        san += hasReply ? '+' : '#';
      }
      this.unmakeMove(false);
      return san;
    }

    /**
     * Materyal farkını hesaplar (pozitif = Beyaz önde)
     */
    getMaterialInfo() {
      const vals = [0, 1, 3, 3, 5, 9, 0];
      const startCounts = { 1: 8, 2: 2, 3: 2, 4: 2, 5: 1 };
      const curW = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      const curB = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let matW = 0, matB = 0;

      for (let sq = 0; sq < 64; sq++) {
        const p = this.board[sq];
        if (!p) continue;
        const t = p & 7;
        if (t === KING) continue;
        if ((p & 8) === WHITE) { curW[t]++; matW += vals[t]; }
        else { curB[t]++; matB += vals[t]; }
      }

      const capturedByWhite = []; // Siyahın kaybettiği taşlar
      const capturedByBlack = []; // Beyazın kaybettiği taşlar
      for (const t of [QUEEN, ROOK, BISHOP, KNIGHT, PAWN]) {
        for (let i = curB[t]; i < startCounts[t]; i++) capturedByWhite.push(BLACK | t);
        for (let i = curW[t]; i < startCounts[t]; i++) capturedByBlack.push(WHITE | t);
      }

      return {
        diff: matW - matB,
        capturedByWhite,
        capturedByBlack
      };
    }

    /**
     * UCI dizgesinden (ör. "e2e4", "e7e8q") yasal hamleyi bulur
     */
    findMoveByUCI(uci) {
      if (!uci || uci.length < 4) return 0;
      const u = uci.toLowerCase();
      const legal = this.generateLegalMoves();
      return legal.find(m => moveToUCI(m) === u) || 0;
    }

    clone() {
      const c = new ChessPosition(START_FEN);
      c.board.set(this.board);
      c.turn = this.turn;
      c.castling = this.castling;
      c.epSquare = this.epSquare;
      c.halfmove = this.halfmove;
      c.fullmove = this.fullmove;
      c.kingSq = [this.kingSq[0], this.kingSq[1]];
      c.hashHi = this.hashHi;
      c.hashLo = this.hashLo;
      c.history = this.history.map(u => Object.assign({}, u));
      c.posCounts = new Map(this.posCounts);
      return c;
    }
  }

  const RubiQChess = {
    EMPTY, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, BLACK,
    WP, WN, WB, WR, WQ, WK, BP, BN, BB, BR, BQ, BK,
    CASTLE_WK, CASTLE_WQ, CASTLE_BK, CASTLE_BQ,
    FLAG_EP, FLAG_CASTLE, FLAG_DP,
    START_FEN, PIECE_CHARS, TYPE_SAN, TYPE_NAME_TR, FILES,
    sqFile, sqRank, makeSq, sqName, parseSq,
    packMove, mFrom, mTo, mPromo, mFlag, moveToUCI,
    ChessPosition
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RubiQChess;
  }
  global.RubiQChess = RubiQChess;
})(typeof window !== 'undefined' ? window : globalThis);
