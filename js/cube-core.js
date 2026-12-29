/**
 * RubiQ - Saf Matematiksel Küp Motoru (2x2, 3x3, 4x4)
 * Sıfır bağımlılık, %100 tarayıcı uyumlu.
 * Koordinat Sistemi (Sağ El):
 *   +x = R (Sağ, Kırmızı)    -x = L (Sol, Turuncu)
 *   +y = U (Üst, Sarı)       -y = D (Alt, Beyaz)
 *   +z = F (Ön, Yeşil)       -z = B (Arka, Mavi)
 */
(function (global) {
  'use strict';

  const COLORS = {
    W: { code: 'W', name: 'Beyaz', hex: '#f8fafc', hexDark: '#e2e8f0', border: '#cbd5e1', text: '#0f172a' },
    Y: { code: 'Y', name: 'Sarı', hex: '#facc15', hexDark: '#eab308', border: '#ca8a04', text: '#0f172a' },
    G: { code: 'G', name: 'Yeşil', hex: '#22c55e', hexDark: '#16a34a', border: '#15803d', text: '#052e16' },
    B: { code: 'B', name: 'Mavi', hex: '#3b82f6', hexDark: '#2563eb', border: '#1d4ed8', text: '#eff6ff' },
    R: { code: 'R', name: 'Kırmızı', hex: '#ef4444', hexDark: '#dc2626', border: '#b91c1c', text: '#fef2f2' },
    O: { code: 'O', name: 'Turuncu', hex: '#f97316', hexDark: '#ea580c', border: '#c2410c', text: '#fff7ed' }
  };

  // Varsayılan çözülmüş renkler (CFOP ve Türkçe rehber standardı: Üst Sarı, Alt Beyaz, Ön Yeşil)
  const DEFAULT_FACE_COLORS = {
    py: 'Y', // U
    ny: 'W', // D
    pz: 'G', // F
    nz: 'B', // B
    px: 'R', // R
    nx: 'O'  // L
  };

  const FACE_TO_NORMAL = {
    U: 'py',
    D: 'ny',
    F: 'pz',
    B: 'nz',
    R: 'px',
    L: 'nx'
  };

  const NORMAL_TO_FACE = {
    py: 'U',
    ny: 'D',
    pz: 'F',
    nz: 'B',
    px: 'R',
    nx: 'L'
  };

  const FACE_NAMES_TR = {
    U: 'Üst',
    D: 'Alt',
    F: 'Ön',
    B: 'Arka',
    R: 'Sağ',
    L: 'Sol'
  };

  // Saat yönünde 90° döndürme kuralları (yüzeye dışarıdan bakıldığında)
  const AXIS_ROT_CW = {
    U: {
      pos: (x, y, z) => ({ x: -z, y, z: x }),
      norm: (s) => ({
        py: s.py, ny: s.ny,
        nx: s.pz, pz: s.px, px: s.nz, nz: s.nx
      })
    },
    D: {
      pos: (x, y, z) => ({ x: z, y, z: -x }),
      norm: (s) => ({
        py: s.py, ny: s.ny,
        px: s.pz, nz: s.px, nx: s.nz, pz: s.nx
      })
    },
    R: {
      pos: (x, y, z) => ({ x, y: z, z: -y }),
      norm: (s) => ({
        px: s.px, nx: s.nx,
        py: s.pz, nz: s.py, ny: s.nz, pz: s.ny
      })
    },
    L: {
      pos: (x, y, z) => ({ x, y: -z, z: y }),
      norm: (s) => ({
        px: s.px, nx: s.nx,
        ny: s.pz, nz: s.ny, py: s.nz, pz: s.py
      })
    },
    F: {
      pos: (x, y, z) => ({ x: y, y: -x, z }),
      norm: (s) => ({
        pz: s.pz, nz: s.nz,
        px: s.py, ny: s.px, nx: s.ny, py: s.nx
      })
    },
    B: {
      pos: (x, y, z) => ({ x: -y, y: x, z }),
      norm: (s) => ({
        pz: s.pz, nz: s.nz,
        nx: s.py, ny: s.nx, px: s.ny, py: s.px
      })
    }
  };

  /**
   * Bir hamle dizgesini ayrıştırır (ör. "R'", "U2", "Rw", "M'", "x2")
   */
  function parseMove(token) {
    if (!token || typeof token !== 'string') return null;
    const t = token.trim().replace(/’/g, "'");
    const m = t.match(/^([UDLRFB])(w)?(['2]?)$/) ||
              t.match(/^([udlrfbMESxyz])(['2]?)$/);
    if (!m) return null;

    let base = m[1];
    let wide = false;
    let mod = '';

    if (m.length === 4) {
      wide = m[2] === 'w';
      mod = m[3] || '';
    } else {
      if ('udlrfb'.includes(base)) {
        base = base.toUpperCase();
        wide = true;
      }
      mod = m[2] || '';
    }

    const turns = mod === '2' ? 2 : (mod === "'" ? 3 : 1);
    const angleDeg = mod === '2' ? 180 : (mod === "'" ? -90 : 90);
    return {
      raw: t,
      base,
      wide,
      mod,
      turns,
      angleDeg,
      normalized: base + (wide ? 'w' : '') + mod
    };
  }

  /**
   * Hamle metnini (boşlukla ayrılmış) diziye çevirir
   */
  function parseMoves(str) {
    if (!str) return [];
    if (Array.isArray(str)) return str.map(s => String(s).trim()).filter(Boolean);
    return str
      .replace(/[()[\],]/g, ' ')
      .split(/\s+/)
      .map(s => s.trim())
      .filter(s => parseMove(s) !== null);
  }

  /**
   * Bir hamlenin tersini döndürür (ör. "R" -> "R'", "U2" -> "U2")
   */
  function invertMove(token) {
    const p = parseMove(token);
    if (!p) return token;
    const suffix = p.mod === '2' ? '2' : (p.mod === "'" ? '' : "'");
    return p.base + (p.wide ? 'w' : '') + suffix;
  }

  /**
   * Hamle dizisinin tersini döndürür
   */
  function invertMoves(moves) {
    const list = parseMoves(moves);
    return list.slice().reverse().map(invertMove);
  }

  /**
   * Ardışık aynı eksenli hamleleri sadeleştirir (ör. R R -> R2, R R' -> boş, U U2 -> U')
   */
  function simplifyMoves(moves) {
    const list = parseMoves(moves);
    const out = [];

    for (const raw of list) {
      const p = parseMove(raw);
      if (!p) continue;
      const key = p.base + (p.wide ? 'w' : '');
      if (out.length > 0) {
        const last = parseMove(out[out.length - 1]);
        const lastKey = last.base + (last.wide ? 'w' : '');
        if (lastKey === key) {
          const sum = (last.turns + p.turns) % 4;
          out.pop();
          if (sum === 1) out.push(key);
          else if (sum === 2) out.push(key + '2');
          else if (sum === 3) out.push(key + "'");
          continue;
        }
        // Karşılıklı yüzler değişmeli: R L R -> R2 L gibi sadeleştirme
        const oppMap = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
        if (out.length >= 2 && !p.wide && !last.wide && oppMap[p.base] === last.base) {
          const prev2 = parseMove(out[out.length - 2]);
          if (prev2 && !prev2.wide && prev2.base === p.base) {
            const sum = (prev2.turns + p.turns) % 4;
            const middle = out.pop();
            out.pop();
            if (sum === 1) out.push(p.base);
            else if (sum === 2) out.push(p.base + '2');
            else if (sum === 3) out.push(p.base + "'");
            out.push(middle);
            continue;
          }
        }
      }
      out.push(key + p.mod);
    }

    return out;
  }

  /**
   * Matematiksel Küp Sınıfı
   */
  class Cube {
    constructor(size = 3) {
      this.size = size;
      this.half = (size - 1) / 2;
      this.cubies = [];
      this.reset();
    }

    reset() {
      this.cubies = [];
      const h = this.half;
      const n = this.size;
      for (let ix = 0; ix < n; ix++) {
        for (let iy = 0; iy < n; iy++) {
          for (let iz = 0; iz < n; iz++) {
            const x = ix - h;
            const y = iy - h;
            const z = iz - h;
            // Sadece dış kabuktaki parçaları tut
            if (
              Math.abs(x) !== h &&
              Math.abs(y) !== h &&
              Math.abs(z) !== h
            ) continue;

            const s = {};
            if (x === h) s.px = DEFAULT_FACE_COLORS.px;
            if (x === -h) s.nx = DEFAULT_FACE_COLORS.nx;
            if (y === h) s.py = DEFAULT_FACE_COLORS.py;
            if (y === -h) s.ny = DEFAULT_FACE_COLORS.ny;
            if (z === h) s.pz = DEFAULT_FACE_COLORS.pz;
            if (z === -h) s.nz = DEFAULT_FACE_COLORS.nz;

            this.cubies.push({
              id: `${ix}_${iy}_${iz}`,
              x, y, z, s
            });
          }
        }
      }
      return this;
    }

    clone() {
      const c = new Cube(this.size);
      c.cubies = this.cubies.map(cu => ({
        id: cu.id,
        x: cu.x,
        y: cu.y,
        z: cu.z,
        s: Object.assign({}, cu.s)
      }));
      return c;
    }

    /**
     * Bir hamlenin hangi parçaları etkilediğini ve hangi eksen kuralını kullandığını döndürür
     */
    getMoveSpec(token) {
      const p = parseMove(token);
      if (!p) return null;
      const h = this.half;
      const eps = 1e-6;
      let axisRule = p.base;
      let selector = () => false;
      // 3D CSS dönüş ekseni (sağ el, ekran +x sağ, +y aşağı, +z izleyiciye doğru)
      // Math (x, y, z) -> CSS (x, -y, z)
      // angleDeg: pozitif = CW (yüzeye dışarıdan bakıldığında)
      let cssAxis = 'y';
      let cssSign = 1;

      switch (p.base) {
        case 'U':
          selector = (c) => p.wide ? (c.y >= h - 1 - eps) : (c.y >= h - eps);
          axisRule = 'U'; cssAxis = 'y'; cssSign = -1;
          break;
        case 'D':
          selector = (c) => p.wide ? (c.y <= -h + 1 + eps) : (c.y <= -h + eps);
          axisRule = 'D'; cssAxis = 'y'; cssSign = 1;
          break;
        case 'R':
          selector = (c) => p.wide ? (c.x >= h - 1 - eps) : (c.x >= h - eps);
          axisRule = 'R'; cssAxis = 'x'; cssSign = 1;
          break;
        case 'L':
          selector = (c) => p.wide ? (c.x <= -h + 1 + eps) : (c.x <= -h + eps);
          axisRule = 'L'; cssAxis = 'x'; cssSign = -1;
          break;
        case 'F':
          selector = (c) => p.wide ? (c.z >= h - 1 - eps) : (c.z >= h - eps);
          axisRule = 'F'; cssAxis = 'z'; cssSign = 1;
          break;
        case 'B':
          selector = (c) => p.wide ? (c.z <= -h + 1 + eps) : (c.z <= -h + eps);
          axisRule = 'B'; cssAxis = 'z'; cssSign = -1;
          break;
        case 'M':
          selector = (c) => Math.abs(c.x) < 0.1;
          axisRule = 'L'; cssAxis = 'x'; cssSign = -1;
          break;
        case 'E':
          selector = (c) => Math.abs(c.y) < 0.1;
          axisRule = 'D'; cssAxis = 'y'; cssSign = 1;
          break;
        case 'S':
          selector = (c) => Math.abs(c.z) < 0.1;
          axisRule = 'F'; cssAxis = 'z'; cssSign = 1;
          break;
        case 'x':
          selector = () => true;
          axisRule = 'R'; cssAxis = 'x'; cssSign = 1;
          break;
        case 'y':
          selector = () => true;
          axisRule = 'U'; cssAxis = 'y'; cssSign = -1;
          break;
        case 'z':
          selector = () => true;
          axisRule = 'F'; cssAxis = 'z'; cssSign = 1;
          break;
      }

      return {
        move: p,
        axisRule,
        selector,
        cssAxis,
        cssAngleDeg: p.angleDeg * cssSign
      };
    }

    move(token) {
      const spec = this.getMoveSpec(token);
      if (!spec) return this;
      const rot = AXIS_ROT_CW[spec.axisRule];
      const turns = spec.move.turns;

      for (const cu of this.cubies) {
        if (!spec.selector(cu)) continue;
        for (let t = 0; t < turns; t++) {
          const np = rot.pos(cu.x, cu.y, cu.z);
          cu.x = np.x;
          cu.y = np.y;
          cu.z = np.z;
          const rawN = rot.norm(cu.s);
          const cleanN = {};
          for (const k in rawN) {
            if (rawN[k] !== undefined) cleanN[k] = rawN[k];
          }
          cu.s = cleanN;
        }
      }
      return this;
    }

    applyMoves(moves) {
      const list = parseMoves(moves);
      for (const m of list) this.move(m);
      return this;
    }

    /**
     * Belirli koordinattaki parçayı döndürür
     */
    getCubie(x, y, z) {
      const eps = 1e-6;
      return this.cubies.find(
        c => Math.abs(c.x - x) < eps && Math.abs(c.y - y) < eps && Math.abs(c.z - z) < eps
      ) || null;
    }

    /**
     * Bir yüzün N x N etiket matrisini (dışarıdan bakıldığında sol-üst -> sağ-alt) döndürür
     */
    getFaceGrid(face) {
      const n = this.size;
      const h = this.half;
      const norm = FACE_TO_NORMAL[face];
      const grid = [];

      for (let r = 0; r < n; r++) {
        const row = [];
        for (let c = 0; c < n; c++) {
          let x = 0, y = 0, z = 0;
          if (face === 'U') { x = c - h; y = h; z = r - h; }
          else if (face === 'D') { x = c - h; y = -h; z = h - r; }
          else if (face === 'F') { x = c - h; y = h - r; z = h; }
          else if (face === 'B') { x = h - c; y = h - r; z = -h; }
          else if (face === 'R') { x = h; y = h - r; z = h - c; }
          else if (face === 'L') { x = -h; y = h - r; z = c - h; }
          const cu = this.getCubie(x, y, z);
          row.push(cu && cu.s[norm] ? cu.s[norm] : 'W');
        }
        grid.push(row);
      }
      return grid;
    }

    /**
     * Tüm 6 yüzün grid sözlüğünü döndürür (Boyayıcı ve 2D açılım için)
     */
    getAllFaceGrids() {
      return {
        U: this.getFaceGrid('U'),
        D: this.getFaceGrid('D'),
        F: this.getFaceGrid('F'),
        B: this.getFaceGrid('B'),
        R: this.getFaceGrid('R'),
        L: this.getFaceGrid('L')
      };
    }

    /**
     * Bir yüzdeki belirli (r, c) etiketinin rengini ayarlar
     */
    setFaceSticker(face, r, c, color) {
      const h = this.half;
      const norm = FACE_TO_NORMAL[face];
      let x = 0, y = 0, z = 0;
      if (face === 'U') { x = c - h; y = h; z = r - h; }
      else if (face === 'D') { x = c - h; y = -h; z = h - r; }
      else if (face === 'F') { x = c - h; y = h - r; z = h; }
      else if (face === 'B') { x = h - c; y = h - r; z = -h; }
      else if (face === 'R') { x = h; y = h - r; z = h - c; }
      else if (face === 'L') { x = -h; y = h - r; z = c - h; }
      const cu = this.getCubie(x, y, z);
      if (cu) cu.s[norm] = color;
    }

    /**
     * 6 yüzün grid sözlüğünden küp durumunu yükler
     */
    loadFromFaceGrids(grids) {
      const n = this.size;
      for (const face of ['U', 'D', 'F', 'B', 'R', 'L']) {
        if (!grids[face]) continue;
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            this.setFaceSticker(face, r, c, grids[face][r][c]);
          }
        }
      }
      return this;
    }

    /**
     * Küpün çözülmüş olup olmadığını kontrol eder (her yüz kendi içinde tek renk)
     */
    isSolved() {
      for (const face of ['U', 'D', 'F', 'B', 'R', 'L']) {
        const g = this.getFaceGrid(face);
        const first = g[0][0];
        for (let r = 0; r < this.size; r++) {
          for (let c = 0; c < this.size; c++) {
            if (g[r][c] !== first) return false;
          }
        }
      }
      return true;
    }

    /**
     * 3x3 Merkez renklerini döndürür
     */
    getCenters() {
      if (this.size !== 3) return null;
      return {
        U: this.getCubie(0, 1, 0).s.py,
        D: this.getCubie(0, -1, 0).s.ny,
        F: this.getCubie(0, 0, 1).s.pz,
        B: this.getCubie(0, 0, -1).s.nz,
        R: this.getCubie(1, 0, 0).s.px,
        L: this.getCubie(-1, 0, 0).s.nx
      };
    }

    /**
     * Geçerli bir durum anahtarı üretir
     */
    getStateKey() {
      const faces = ['U', 'R', 'F', 'D', 'L', 'B'];
      return faces.map(f => this.getFaceGrid(f).flat().join('')).join('');
    }
  }

  /**
   * WCA standartlarına uygun karıştırma (scramble) üretici
   */
  function generateScramble(size = 3, length = null) {
    const defaultLens = { 2: 11, 3: 20, 4: 40 };
    const len = length || defaultLens[size] || 20;

    let faces;
    if (size === 2) faces = ['U', 'R', 'F'];
    else if (size === 4) faces = ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Rw', 'Fw'];
    else faces = ['U', 'D', 'L', 'R', 'F', 'B'];

    const axisOf = (f) => {
      const b = f[0];
      if (b === 'U' || b === 'D') return 0;
      if (b === 'L' || b === 'R') return 1;
      return 2;
    };
    const mods = ['', "'", '2'];
    const moves = [];
    let lastBase = '';
    let lastAxis = -1;
    let prevAxisCount = 0;

    for (let i = 0; i < len; i++) {
      let candidates = faces.filter(f => {
        if (f[0] === lastBase[0] && f === lastBase) return false;
        const ax = axisOf(f);
        // Aynı eksende arka arkaya 3 hamleyi engelle (ör. R L R')
        if (ax === lastAxis && prevAxisCount >= 2) return false;
        // 3x3 ve 2x2'de aynı yüzü arka arkaya engelle
        if (f[0] === lastBase[0] && (size <= 3 || f === lastBase)) return false;
        return true;
      });
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const mod = mods[Math.floor(Math.random() * mods.length)];
      moves.push(pick + mod);

      const ax = axisOf(pick);
      if (ax === lastAxis) prevAxisCount++;
      else { lastAxis = ax; prevAxisCount = 1; }
      lastBase = pick;
    }

    return moves;
  }

  /**
   * Hamlelerin insan dostu Türkçe açıklamasını üretir
   */
  function describeMoveTR(token) {
    const p = parseMove(token);
    if (!p) return token;
    const faceMap = {
      U: 'Üst yüzü', D: 'Alt yüzü', F: 'Ön yüzü', B: 'Arka yüzü', R: 'Sağ yüzü', L: 'Sol yüzü',
      M: 'Orta dikey dilimi', E: 'Orta yatay dilimi', S: 'Orta ön dilimi',
      x: 'Tüm küpü (R yönünde)', y: 'Tüm küpü (U yönünde)', z: 'Tüm küpü (F yönünde)'
    };
    const dir = p.mod === '2' ? '180° çevir' : (p.mod === "'" ? 'saat yönünün tersine 90° çevir' : 'saat yönünde 90° çevir');
    const wideText = p.wide ? ' (çift katman)' : '';
    return `${faceMap[p.base] || p.base}${wideText} ${dir}`;
  }

  const RubiQCore = {
    COLORS,
    DEFAULT_FACE_COLORS,
    FACE_TO_NORMAL,
    NORMAL_TO_FACE,
    FACE_NAMES_TR,
    Cube,
    parseMove,
    parseMoves,
    invertMove,
    invertMoves,
    simplifyMoves,
    generateScramble,
    describeMoveTR
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RubiQCore;
  }
  global.RubiQCore = RubiQCore;
})(typeof window !== 'undefined' ? window : globalThis);
