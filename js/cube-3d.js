/**
 * RubiQ - Donanım Hızlandırmalı CSS 3D Küp Görüntüleyici
 * Özellikler:
 *  - 2x2, 3x3 ve 4x4 desteği
 *  - Akıcı kamera döndürme (orbit) ve yakınlaştırma (zoom)
 *  - Doğrudan etiket üzerinden sürükleyerek yüz çevirme (smart drag)
 *  - Çift tıklama/kuyruk korumalı katman animasyonları
 *  - 4 görsel stil: Klasik, Stickerless, Karbon Fiber, Pastel
 */
(function (global) {
  'use strict';

  const Core = global.RubiQCore;

  const STYLE_PALETTES = {
    classic: {
      W: '#f8fafc', Y: '#facc15', G: '#22c55e', B: '#3b82f6', R: '#ef4444', O: '#f97316'
    },
    stickerless: {
      W: '#f1f5f9', Y: '#fde047', G: '#10b981', B: '#2563eb', R: '#f43f5e', O: '#fb923c'
    },
    carbon: {
      W: '#e2e8f0', Y: '#eab308', G: '#16a34a', B: '#2563eb', R: '#dc2626', O: '#ea580c'
    },
    pastel: {
      W: '#fdfcfb', Y: '#fef08a', G: '#86efac', B: '#93c5fd', R: '#fca5a5', O: '#fdba74'
    }
  };

  function degToRad(d) {
    return (d * Math.PI) / 180;
  }

  /**
   * 3D vektörü CSS kamera rotasyonuyla (rotateX(rotX) rotateY(rotY)) ekrana izdüşürür
   */
  function projectDirToScreen(vx, vy, vz, rotXDeg, rotYDeg) {
    // Önce Y ekseni etrafında rotYDeg (CSS rotateY: +z -> +x)
    const ry = degToRad(rotYDeg);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const x1 = vx * cy + vz * sy;
    const y1 = vy;
    const z1 = -vx * sy + vz * cy;

    // Sonra X ekseni etrafında rotXDeg (CSS rotateX: +y -> -z, +z -> +y değil, sağ el kuralı: +y -> +z, +z -> -y)
    const rx = degToRad(rotXDeg);
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const x2 = x1;
    const y2 = y1 * cx - z1 * sx;
    return { x: x2, y: y2 };
  }

  class Cube3D {
    constructor(container, options = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      this.cube = options.cube || new Core.Cube(options.size || 3);
      this.style = options.style || 'classic';
      this.animSpeed = options.animSpeed !== undefined ? options.animSpeed : 220; // ms
      this.interactionMode = options.interactionMode || 'smart'; // 'smart' | 'orbit'
      this.interactive = options.interactive !== false;
      this.showLabels = options.showLabels || false;
      this.rotX = options.rotX !== undefined ? options.rotX : -27;
      this.rotY = options.rotY !== undefined ? options.rotY : -36;
      this.zoom = options.zoom !== undefined ? options.zoom : 1;
      this.defaultRotX = this.rotX;
      this.defaultRotY = this.rotY;
      this.onMove = options.onMove || null;
      this.onStateChange = options.onStateChange || null;
      this.onStickerClick = options.onStickerClick || null;
      this.playSounds = options.playSounds !== false;

      this.queue = [];
      this.isAnimating = false;
      this.cubieEls = new Map();
      this.cubieSize = 56;
      this.gap = 3;

      this._buildDOM();
      this._bindEvents();
      this.computeLayout();
      this.render();
    }

    _buildDOM() {
      this.container.innerHTML = '';
      this.container.classList.add('rubiq-scene');
      this.container.dataset.cubeStyle = this.style;

      this.wrapper = document.createElement('div');
      this.wrapper.className = 'rubiq-stage';

      this.cubeEl = document.createElement('div');
      this.cubeEl.className = 'rubiq-cube';

      this.shadowEl = document.createElement('div');
      this.shadowEl.className = 'rubiq-floor-shadow';

      this.wrapper.appendChild(this.shadowEl);
      this.wrapper.appendChild(this.cubeEl);
      this.container.appendChild(this.wrapper);

      this.updateCamera();
    }

    computeLayout() {
      const rect = this.container.getBoundingClientRect();
      const minDim = Math.min(rect.width || 320, rect.height || 320);
      const n = this.cube.size;
      const targetCubePx = Math.max(120, Math.min(minDim * 0.56, 260));
      this.cubieSize = Math.floor(targetCubePx / n);
      this.gap = this.style === 'stickerless' ? 2 : (n === 4 ? 2 : 3);
      this.container.style.perspective = `${Math.max(700, targetCubePx * 4.2)}px`;
      const shadowSize = targetCubePx * 0.96;
      this.shadowEl.style.width = `${shadowSize}px`;
      this.shadowEl.style.height = `${shadowSize}px`;
      this.shadowEl.style.transform = `translate(-50%, -50%) translateY(${targetCubePx * 0.68}px) rotateX(90deg)`;
    }

    setCube(cube) {
      this.stopQueue();
      this.cube = cube;
      this.computeLayout();
      this.render();
    }

    setSize(size) {
      this.stopQueue();
      this.cube = new Core.Cube(size);
      this.computeLayout();
      this.render();
      if (this.onStateChange) this.onStateChange();
    }

    setStyle(style) {
      this.style = STYLE_PALETTES[style] ? style : 'classic';
      this.container.dataset.cubeStyle = this.style;
      this.computeLayout();
      this.render();
    }

    setAnimSpeed(ms) {
      this.animSpeed = Math.max(0, Number(ms) || 0);
    }

    setInteractionMode(mode) {
      this.interactionMode = mode === 'orbit' ? 'orbit' : 'smart';
    }

    setZoom(val) {
      this.zoom = Math.max(0.65, Math.min(1.55, val));
      this.updateCamera();
    }

    resetView() {
      this.rotX = this.defaultRotX;
      this.rotY = this.defaultRotY;
      this.zoom = 1;
      this.cubeEl.style.transition = 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)';
      this.updateCamera();
      setTimeout(() => {
        this.cubeEl.style.transition = '';
      }, 400);
    }

    updateCamera() {
      this.cubeEl.style.transform = `scale3d(${this.zoom}, ${this.zoom}, ${this.zoom}) rotateX(${this.rotX}deg) rotateY(${this.rotY}deg)`;
    }

    render() {
      this.cubeEl.innerHTML = '';
      this.cubieEls.clear();

      const sz = this.cubieSize;
      const step = sz;
      const halfFace = sz / 2;
      const palette = STYLE_PALETTES[this.style] || STYLE_PALETTES.classic;

      const faceDefs = [
        { key: 'pz', face: 'F', transform: `translateZ(${halfFace}px)` },
        { key: 'nz', face: 'B', transform: `rotateY(180deg) translateZ(${halfFace}px)` },
        { key: 'px', face: 'R', transform: `rotateY(90deg) translateZ(${halfFace}px)` },
        { key: 'nx', face: 'L', transform: `rotateY(-90deg) translateZ(${halfFace}px)` },
        { key: 'py', face: 'U', transform: `rotateX(90deg) translateZ(${halfFace}px)` },
        { key: 'ny', face: 'D', transform: `rotateX(-90deg) translateZ(${halfFace}px)` }
      ];

      for (const cu of this.cube.cubies) {
        const el = document.createElement('div');
        el.className = 'rubiq-cubie';
        el.dataset.id = cu.id;
        el.style.width = `${sz}px`;
        el.style.height = `${sz}px`;
        el.style.marginLeft = `${-sz / 2}px`;
        el.style.marginTop = `${-sz / 2}px`;
        el.style.transform = `translate3d(${cu.x * step}px, ${-cu.y * step}px, ${cu.z * step}px)`;

        for (const fd of faceDefs) {
          const faceEl = document.createElement('div');
          faceEl.className = 'rubiq-face';
          faceEl.style.width = `${sz}px`;
          faceEl.style.height = `${sz}px`;
          faceEl.style.transform = fd.transform;

          const colorCode = cu.s[fd.key];
          if (colorCode) {
            const sticker = document.createElement('div');
            sticker.className = 'rubiq-sticker';
            sticker.style.backgroundColor = palette[colorCode] || '#94a3b8';
            sticker.dataset.color = colorCode;
            sticker.dataset.normal = fd.key;
            sticker.dataset.cubieId = cu.id;

            // Merkez parçalarına hafif yüz harfi (isteğe bağlı)
            if (this.showLabels && this.cube.size === 3) {
              const absSum = Math.abs(cu.x) + Math.abs(cu.y) + Math.abs(cu.z);
              if (absSum === 1) {
                const lbl = document.createElement('span');
                lbl.className = 'rubiq-sticker-label';
                lbl.textContent = fd.face;
                sticker.appendChild(lbl);
              }
            }
            faceEl.appendChild(sticker);
          } else {
            faceEl.classList.add('rubiq-inner-face');
          }

          el.appendChild(faceEl);
        }

        this.cubeEl.appendChild(el);
        this.cubieEls.set(cu.id, el);
      }
    }

    /**
     * Animasyon kuyruğunu temizler
     */
    stopQueue() {
      this.queue = [];
    }

    /**
     * Bir veya birden fazla hamleyi sırayla animasyonlu oynatır
     */
    enqueueMoves(moves, options = {}) {
      const list = Core.parseMoves(moves);
      if (list.length === 0) return Promise.resolve();

      return new Promise((resolve) => {
        list.forEach((m, idx) => {
          this.queue.push({
            move: m,
            duration: options.duration !== undefined ? options.duration : this.animSpeed,
            silent: Boolean(options.silent),
            skipCallback: Boolean(options.skipCallback),
            onDone: options.onStep ? () => options.onStep(m, idx) : null,
            resolveAll: idx === list.length - 1 ? resolve : null
          });
        });
        this._processQueue();
      });
    }

    _processQueue() {
      if (this.isAnimating || this.queue.length === 0) return;
      const item = this.queue.shift();
      this.isAnimating = true;

      const spec = this.cube.getMoveSpec(item.move);
      if (!spec) {
        this.isAnimating = false;
        if (item.resolveAll) item.resolveAll();
        this._processQueue();
        return;
      }

      const dur = item.duration;
      if (dur <= 15) {
        this.cube.move(item.move);
        this.render();
        if (!item.silent && this.playSounds && global.RubiQSound) {
          global.RubiQSound.playTurn(spec.move.mod === '2');
        }
        if (!item.skipCallback && this.onMove) this.onMove(item.move);
        if (item.onDone) item.onDone();
        if (this.onStateChange) this.onStateChange();
        this.isAnimating = false;
        if (item.resolveAll) item.resolveAll();
        this._processQueue();
        return;
      }

      // Katmandaki parçaları geçici pivot içerisine taşı
      const pivot = document.createElement('div');
      pivot.className = 'rubiq-pivot';
      const activeEls = [];

      for (const cu of this.cube.cubies) {
        if (spec.selector(cu)) {
          const el = this.cubieEls.get(cu.id);
          if (el) {
            pivot.appendChild(el);
            activeEls.push(el);
          }
        }
      }
      this.cubeEl.appendChild(pivot);

      const rotFn = spec.cssAxis === 'x' ? 'rotateX' : (spec.cssAxis === 'y' ? 'rotateY' : 'rotateZ');
      // Çift hamle (180°) biraz daha uzun süre alsın ki doğal görünsün
      const effectiveDur = spec.move.mod === '2' ? Math.round(dur * 1.25) : dur;

      if (!item.silent && this.playSounds && global.RubiQSound) {
        global.RubiQSound.playTurn(spec.move.mod === '2');
      }

      // Reflow tetikle
      pivot.getBoundingClientRect();
      pivot.style.transition = `transform ${effectiveDur}ms cubic-bezier(0.24, 0.84, 0.34, 1)`;
      pivot.style.transform = `${rotFn}(${spec.cssAngleDeg}deg)`;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        this.cube.move(item.move);
        this.render();
        if (!item.skipCallback && this.onMove) this.onMove(item.move);
        if (item.onDone) item.onDone();
        if (this.onStateChange) this.onStateChange();
        this.isAnimating = false;
        if (item.resolveAll) item.resolveAll();
        this._processQueue();
      };

      pivot.addEventListener('transitionend', finish, { once: true });
      setTimeout(finish, effectiveDur + 60);
    }

    /**
     * Bir etiketteki sürükleme yönünden en uygun yüz dönüş hamlesini hesaplar
     */
    _resolveStickerDrag(stickerEl, dx, dy) {
      const normal = stickerEl.dataset.normal;
      const cubieId = stickerEl.dataset.cubieId;
      const cu = this.cube.cubies.find(c => c.id === cubieId);
      if (!cu || !normal) return null;

      // Normal vektöre dik 2 matematiksel teğet eksen ve bunlara karşılık gelen hamleler
      // CSS ekseni: (x, -y, z)
      const h = this.cube.half;
      const isLayerTop = Math.abs(cu.y - h) < 0.1;
      const isLayerBot = Math.abs(cu.y + h) < 0.1;
      const isLayerRight = Math.abs(cu.x - h) < 0.1;
      const isLayerLeft = Math.abs(cu.x + h) < 0.1;
      const isLayerFront = Math.abs(cu.z - h) < 0.1;
      const isLayerBack = Math.abs(cu.z + h) < 0.1;

      const candidates = [];
      const addAxisPair = (mathVec, posMove, negMove) => {
        // math (vx, vy, vz) -> CSS (vx, -vy, vz)
        const s = projectDirToScreen(mathVec[0], -mathVec[1], mathVec[2], this.rotX, this.rotY);
        const len = Math.hypot(s.x, s.y);
        if (len < 0.05) return;
        const dot = (dx * s.x + dy * s.y) / len;
        candidates.push({ score: Math.abs(dot), move: dot >= 0 ? posMove : negMove });
      };

      // Her yüz için doğru sağ-el hamle yönleri:
      if (normal === 'pz') { // Ön (F)
        // +x (sağa sürükle): üst -> U', alt -> D, orta -> E
        const hMovePos = isLayerTop ? "U'" : (isLayerBot ? 'D' : (this.cube.size === 3 ? 'E' : null));
        const hMoveNeg = isLayerTop ? 'U' : (isLayerBot ? "D'" : (this.cube.size === 3 ? "E'" : null));
        if (hMovePos) addAxisPair([1, 0, 0], hMovePos, hMoveNeg);
        // +y (yukarı sürükle): sağ -> R, sol -> L', orta -> M'
        const vMovePos = isLayerRight ? 'R' : (isLayerLeft ? "L'" : (this.cube.size === 3 ? "M'" : null));
        const vMoveNeg = isLayerRight ? "R'" : (isLayerLeft ? 'L' : (this.cube.size === 3 ? 'M' : null));
        if (vMovePos) addAxisPair([0, 1, 0], vMovePos, vMoveNeg);
      } else if (normal === 'nz') { // Arka (B)
        const hMovePos = isLayerTop ? 'U' : (isLayerBot ? "D'" : (this.cube.size === 3 ? "E'" : null));
        const hMoveNeg = isLayerTop ? "U'" : (isLayerBot ? 'D' : (this.cube.size === 3 ? 'E' : null));
        if (hMovePos) addAxisPair([1, 0, 0], hMovePos, hMoveNeg);
        const vMovePos = isLayerRight ? "R'" : (isLayerLeft ? 'L' : (this.cube.size === 3 ? 'M' : null));
        const vMoveNeg = isLayerRight ? 'R' : (isLayerLeft ? "L'" : (this.cube.size === 3 ? "M'" : null));
        if (vMovePos) addAxisPair([0, 1, 0], vMovePos, vMoveNeg);
      } else if (normal === 'px') { // Sağ (R)
        // -z (sağa sürükle arka yöne doğru)
        const hMovePos = isLayerTop ? "U'" : (isLayerBot ? 'D' : (this.cube.size === 3 ? 'E' : null));
        const hMoveNeg = isLayerTop ? 'U' : (isLayerBot ? "D'" : (this.cube.size === 3 ? "E'" : null));
        if (hMovePos) addAxisPair([0, 0, -1], hMovePos, hMoveNeg);
        // +y (yukarı sürükle): ön -> F', arka -> B, orta -> S'
        const vMovePos = isLayerFront ? "F'" : (isLayerBack ? 'B' : (this.cube.size === 3 ? "S'" : null));
        const vMoveNeg = isLayerFront ? 'F' : (isLayerBack ? "B'" : (this.cube.size === 3 ? 'S' : null));
        if (vMovePos) addAxisPair([0, 1, 0], vMovePos, vMoveNeg);
      } else if (normal === 'nx') { // Sol (L)
        const hMovePos = isLayerTop ? "U'" : (isLayerBot ? 'D' : (this.cube.size === 3 ? 'E' : null));
        const hMoveNeg = isLayerTop ? 'U' : (isLayerBot ? "D'" : (this.cube.size === 3 ? "E'" : null));
        if (hMovePos) addAxisPair([0, 0, 1], hMovePos, hMoveNeg);
        const vMovePos = isLayerFront ? 'F' : (isLayerBack ? "B'" : (this.cube.size === 3 ? 'S' : null));
        const vMoveNeg = isLayerFront ? "F'" : (isLayerBack ? 'B' : (this.cube.size === 3 ? "S'" : null));
        if (vMovePos) addAxisPair([0, 1, 0], vMovePos, vMoveNeg);
      } else if (normal === 'py') { // Üst (U)
        // +x (sağa sürükle): ön -> F, arka -> B', orta -> S
        const xMovePos = isLayerFront ? 'F' : (isLayerBack ? "B'" : (this.cube.size === 3 ? 'S' : null));
        const xMoveNeg = isLayerFront ? "F'" : (isLayerBack ? 'B' : (this.cube.size === 3 ? "S'" : null));
        if (xMovePos) addAxisPair([1, 0, 0], xMovePos, xMoveNeg);
        // -z (ileri/arka sürükle): sağ -> R, sol -> L', orta -> M'
        const zMovePos = isLayerRight ? 'R' : (isLayerLeft ? "L'" : (this.cube.size === 3 ? "M'" : null));
        const zMoveNeg = isLayerRight ? "R'" : (isLayerLeft ? 'L' : (this.cube.size === 3 ? 'M' : null));
        if (zMovePos) addAxisPair([0, 0, -1], zMovePos, zMoveNeg);
      } else if (normal === 'ny') { // Alt (D)
        const xMovePos = isLayerFront ? "F'" : (isLayerBack ? 'B' : (this.cube.size === 3 ? "S'" : null));
        const xMoveNeg = isLayerFront ? 'F' : (isLayerBack ? "B'" : (this.cube.size === 3 ? 'S' : null));
        if (xMovePos) addAxisPair([1, 0, 0], xMovePos, xMoveNeg);
        const zMovePos = isLayerRight ? "R'" : (isLayerLeft ? 'L' : (this.cube.size === 3 ? 'M' : null));
        const zMoveNeg = isLayerRight ? 'R' : (isLayerLeft ? "L'" : (this.cube.size === 3 ? "M'" : null));
        if (zMovePos) addAxisPair([0, 0, -1], zMovePos, zMoveNeg);
      }

      if (candidates.length === 0) return null;
      candidates.sort((a, b) => b.score - a.score);
      return candidates[0].move;
    }

    _bindEvents() {
      let dragging = false;
      let startX = 0, startY = 0;
      let lastX = 0, lastY = 0;
      let stickerTarget = null;
      let clickedSticker = null;
      let totalMoved = 0;
      let dragConsumed = false;
      const activePointers = new Map();
      let lastPinchDist = 0;

      const onDown = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.pointerId !== undefined) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        // İki parmakla yakınlaştırma (telefon / tablet / akıllı tahta)
        if (activePointers.size === 2) {
          const pts = Array.from(activePointers.values());
          lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          dragging = false;
          stickerTarget = null;
          clickedSticker = null;
          return;
        }

        const target = e.target.closest('.rubiq-sticker');
        dragging = true;
        dragConsumed = false;
        totalMoved = 0;
        clickedSticker = this.onStickerClick ? target : null;
        stickerTarget = (this.interactive && this.interactionMode === 'smart') ? target : null;
        startX = lastX = e.clientX;
        startY = lastY = e.clientY;
        this.container.classList.add('is-dragging');
        if (this.container.setPointerCapture && e.pointerId !== undefined) {
          try { this.container.setPointerCapture(e.pointerId); } catch (_) {}
        }
      };

      const onMove = (e) => {
        if (e.pointerId !== undefined && activePointers.has(e.pointerId)) {
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (activePointers.size === 2 && this.interactive) {
          const pts = Array.from(activePointers.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (lastPinchDist > 0) {
            this.setZoom(this.zoom + (dist - lastPinchDist) * 0.0045);
          }
          lastPinchDist = dist;
          return;
        }

        if (!dragging) return;
        const totalDx = e.clientX - startX;
        const totalDy = e.clientY - startY;
        totalMoved = Math.hypot(totalDx, totalDy);

        if (stickerTarget && !dragConsumed) {
          if (totalMoved > 18) {
            const mv = this._resolveStickerDrag(stickerTarget, totalDx, totalDy);
            dragConsumed = true;
            if (mv) this.enqueueMoves([mv]);
          }
          return;
        }

        if (dragConsumed) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        this.rotY += dx * 0.48;
        this.rotX -= dy * 0.48;
        this.rotX = Math.max(-88, Math.min(88, this.rotX));
        this.updateCamera();
      };

      const onUp = (e) => {
        if (e && e.pointerId !== undefined) activePointers.delete(e.pointerId);
        if (activePointers.size < 2) lastPinchDist = 0;
        if (activePointers.size === 0) {
          // Kısa dokunuş / tıklama -> 3D boyama callback'i
          if (clickedSticker && totalMoved < 8 && this.onStickerClick) {
            const normal = clickedSticker.dataset.normal;
            const cubieId = clickedSticker.dataset.cubieId;
            const cu = this.cube.cubies.find(c => c.id === cubieId);
            if (cu && normal) {
              this.onStickerClick(clickedSticker, normal, cu);
            }
          }
          dragging = false;
          stickerTarget = null;
          clickedSticker = null;
          dragConsumed = false;
          this.container.classList.remove('is-dragging');
        }
      };

      this.container.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);

      this.container.addEventListener('wheel', (e) => {
        if (!this.interactive) return;
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.07 : 0.07;
        this.setZoom(this.zoom + delta);
      }, { passive: false });

      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => {
          this.computeLayout();
          this.render();
        });
        this._ro.observe(this.container);
      }
    }

    destroy() {
      if (this._ro) this._ro.disconnect();
      this.stopQueue();
    }
  }

  global.RubiQCube3D = Cube3D;
  global.RubiQStylePalettes = STYLE_PALETTES;
})(window);
