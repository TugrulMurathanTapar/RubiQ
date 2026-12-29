/**
 * RubiQ - 2D Küp Açılımı & Renk Boyama Editörü
 * Kullanıcı fiziksel 3x3 küpünün renklerini boyayıp doğrulatarak anında çözüm alabilir.
 */
(function (global) {
  'use strict';

  const Core = global.RubiQCore;

  class CubePainter {
    constructor(netContainer, paletteContainer, options = {}) {
      this.netEl = typeof netContainer === 'string' ? document.querySelector(netContainer) : netContainer;
      this.paletteEl = typeof paletteContainer === 'string' ? document.querySelector(paletteContainer) : paletteContainer;
      this.cube = options.cube || new Core.Cube(3);
      this.activeColor = 'W';
      this.onChange = options.onChange || (() => {});
      this.renderPalette();
      this.renderNet();
    }

    setCube(cube) {
      this.cube = cube;
      this.renderNet();
    }

    renderPalette() {
      if (!this.paletteEl) return;
      this.paletteEl.innerHTML = '';
      ['W', 'Y', 'G', 'B', 'R', 'O'].forEach(code => {
        const info = Core.COLORS[code];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'palette-swatch' + (this.activeColor === code ? ' is-active' : '');
        btn.style.backgroundColor = info.hex;
        btn.title = `${info.name} seç`;
        btn.setAttribute('aria-label', `${info.name} rengini seç`);
        btn.innerHTML = `<span class="swatch-code" style="color:${info.text}">${code}</span>`;
        btn.addEventListener('click', () => {
          this.activeColor = code;
          this.renderPalette();
        });
        this.paletteEl.appendChild(btn);
      });
    }

    renderNet() {
      if (!this.netEl) return;
      const grids = this.cube.getAllFaceGrids();
      const layout = [
        null, 'U', null, null,
        'L', 'F', 'R', 'B',
        null, 'D', null, null
      ];

      this.netEl.innerHTML = '';
      const countMap = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };

      for (const face of layout) {
        if (!face) {
          const spacer = document.createElement('div');
          spacer.className = 'net-spacer';
          this.netEl.appendChild(spacer);
          continue;
        }
        const fEl = document.createElement('div');
        fEl.className = 'net-face';
        fEl.dataset.face = face;

        const tag = document.createElement('span');
        tag.className = 'net-face-tag';
        tag.textContent = `${face} · ${Core.FACE_NAMES_TR[face]}`;
        fEl.appendChild(tag);

        const g = grids[face];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const col = g[r][c];
            if (countMap[col] !== undefined) countMap[col]++;
            const isCenter = r === 1 && c === 1;
            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'net-cell' + (isCenter ? ' is-center' : '');
            cell.style.backgroundColor = (Core.COLORS[col] && Core.COLORS[col].hex) || '#94a3b8';
            cell.title = isCenter
              ? `${Core.FACE_NAMES_TR[face]} merkezi (sabit)`
              : `${Core.FACE_NAMES_TR[face]} yüzünü boya`;
            if (isCenter) {
              cell.innerHTML = `<span style="color:${Core.COLORS[col].text}">${face}</span>`;
            } else {
              cell.addEventListener('click', () => {
                this.cube.setFaceSticker(face, r, c, this.activeColor);
                if (global.RubiQSound) global.RubiQSound.playBeep(620, 0.03, 0.03);
                this.renderNet();
                this.onChange(this.cube);
              });
            }
            fEl.appendChild(cell);
          }
        }
        this.netEl.appendChild(fEl);
      }

      // Renk sayaç rozetlerini güncelle
      const counterEl = document.getElementById('painter-color-counts');
      if (counterEl) {
        counterEl.innerHTML = ['W', 'Y', 'G', 'B', 'R', 'O'].map(code => {
          const info = Core.COLORS[code];
          const n = countMap[code] || 0;
          const ok = n === 9;
          return `<span class="count-pill ${ok ? 'is-ok' : 'is-warn'}" title="${info.name}: ${n}/9">
            <i style="background:${info.hex}"></i>${n}/9
          </span>`;
        }).join('');
      }
    }
  }

  global.RubiQPainter = CubePainter;
})(window);
