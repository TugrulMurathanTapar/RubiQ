/**
 * RubiQ Satranç - İnteraktif SVG Satranç Tahtası ve Oyun Yöneticisi
 * Özellikler:
 *  - Keskin vektör SVG taşlar (harici görsel yok, tamamen çevrimdışı)
 *  - Tıklayarak ve sürükle-bırak ile hamle
 *  - Zorluk seçimi: Kolay (~700 Elo), Orta (~1800 Elo), Zor (2700 Hedef / Maks. Güç)
 *  - Oyuncu rengi seçimi: Beyaz / Siyah / Rastgele
 *  - Terfi penceresi, ipucu oku, değerlendirme çubuğu, alınan taşlar, PGN kopyala
 *  - Web Worker arka plan düşünme (+ file:// fallback)
 */
(function (global) {
  'use strict';

  const C = global.RubiQChess;
  const AI = global.RubiQChessAI;

  // Keskin, klasik Staunton esintili inline SVG taş çizimleri
  const PIECE_SVGS = {
    // Beyaz Taşlar
    [C.WK]: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#fff" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#fff"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>`,
    [C.WQ]: `<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.2"/><circle cx="14" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="31" cy="9" r="2.2"/><circle cx="39" cy="12" r="2.2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g></svg>`,
    [C.WR]: `<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" stroke-linecap="butt"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none" stroke-linejoin="miter"/></g></svg>`,
    [C.WB]: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g fill="#fff" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke-linejoin="miter"/></g></svg>`,
    [C.WN]: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#fff"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#fff"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="#1e293b"/><path d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#1e293b"/></g></svg>`,
    [C.WP]: `<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fff" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round"/></svg>`,

    // Siyah Taşlar
    [C.BK]: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#1e293b" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#1e293b"/><path d="M20 8h5" stroke-linejoin="miter"/><path d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#e2e8f0" stroke-width="1.2"/></g></svg>`,
    [C.BQ]: `<svg viewBox="0 0 45 45"><g fill-rule="evenodd" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g fill="#1e293b"><circle cx="6" cy="12" r="2.2"/><circle cx="14" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="31" cy="9" r="2.2"/><circle cx="39" cy="12" r="2.2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/></g><path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke-linecap="butt"/><path d="M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0M10.5 37.5a35 35 1 0 0 24 0" fill="none" stroke="#e2e8f0" stroke-width="1.2"/></g></svg>`,
    [C.BR]: `<svg viewBox="0 0 45 45"><g fill-rule="evenodd" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z" fill="#1e293b" stroke-linecap="butt"/><path d="M14 29.5v-13h17v13H14z" fill="#1e293b" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z" fill="#1e293b" stroke-linecap="butt"/><path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="#e2e8f0" stroke-width="1.1" stroke-linejoin="miter"/></g></svg>`,
    [C.BB]: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g fill="#1e293b" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#e2e8f0" stroke-width="1.2" stroke-linejoin="miter"/></g></svg>`,
    [C.BN]: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#1e293b"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#1e293b"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="#e2e8f0" stroke="#e2e8f0"/><path d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#e2e8f0" stroke="#e2e8f0"/><path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z" fill="#e2e8f0" stroke="none" opacity="0.55"/></g></svg>`,
    [C.BP]: `<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#1e293b" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/></svg>`
  };

  class ChessUI {
    constructor(options = {}) {
      this.onToast = options.onToast || (() => {});
      this.onWin = options.onWin || (() => {});
      this.pos = new C.ChessPosition();

      // Ayarlar
      this.level = 'medium'; // 'easy' | 'medium' | 'hard'
      this.colorPref = 'white'; // 'white' | 'black' | 'random'
      this.playerColor = C.WHITE;
      this.flipped = false;
      this.boardTheme = (() => {
        try { return localStorage.getItem('rubiq_chess_theme') || 'classic'; } catch (_) { return 'classic'; }
      })();

      // Oyun durumu
      this.started = false;
      this.gameOver = false;
      this.resigned = false;
      this.thinking = false;
      this.selectedSq = -1;
      this.legalFromSelected = [];
      this.lastMove = null; // { from, to }
      this.hintMove = null; // { from, to }
      this.sanHistory = [];
      this.uciHistory = [];
      this.lastEval = 0; // white pov centipawn
      this.lastDepth = 0;
      this.pendingPromo = null; // { from, to }

      // Sürükle-bırak
      this.dragState = null;

      // Web Worker (http/https'te donmadan arka planda çalışır; file://'da fallback)
      this.worker = null;
      this.workerReqId = 0;
      this.workerCallbacks = new Map();
      this._initWorker();

      this._cacheDOM();
      this._bindEvents();
      this.renderBoardTheme();
      this.render();
    }

    _initWorker() {
      if (typeof Worker === 'undefined' || location.protocol === 'file:') return;
      try {
        this.worker = new Worker('./js/chess-worker.js');
        this.worker.onmessage = (e) => {
          const data = e.data;
          const cb = this.workerCallbacks.get(data.id);
          if (cb) {
            this.workerCallbacks.delete(data.id);
            cb(data);
          }
        };
        this.worker.onerror = () => {
          this.worker = null;
        };
      } catch (_) {
        this.worker = null;
      }
    }

    _computeBestMoveAsync(level, overrideTimeMs = null) {
      const fen = this.pos.toFEN();
      const hist = this.uciHistory.slice();

      if (this.worker) {
        return new Promise((resolve) => {
          const id = ++this.workerReqId;
          this.workerCallbacks.set(id, (res) => {
            if (res.ok) resolve(res);
            else resolve(AI.findBestMove(this.pos, level, hist, overrideTimeMs));
          });
          this.worker.postMessage({ id, fen, level, uciHistory: hist, overrideTimeMs });
        });
      }

      return new Promise((resolve) => {
        setTimeout(() => {
          resolve(AI.findBestMove(this.pos, level, hist, overrideTimeMs));
        }, 35);
      });
    }

    _cacheDOM() {
      this.boardEl = document.getElementById('chess-board');
      this.boardWrap = document.getElementById('chess-board-wrap');
      this.statusEl = document.getElementById('chess-status');
      this.subStatusEl = document.getElementById('chess-substatus');
      this.evalFillEl = document.getElementById('chess-eval-fill');
      this.evalTextEl = document.getElementById('chess-eval-text');
      this.topCapEl = document.getElementById('chess-cap-top');
      this.botCapEl = document.getElementById('chess-cap-bot');
      this.topLabelEl = document.getElementById('chess-player-top');
      this.botLabelEl = document.getElementById('chess-player-bot');
      this.movesEl = document.getElementById('chess-moves-list');
      this.promoModal = document.getElementById('chess-promo-modal');
      this.promoOptions = document.getElementById('chess-promo-options');
      this.btnUndo = document.getElementById('chess-undo');
      this.btnHint = document.getElementById('chess-hint');
      this.btnResign = document.getElementById('chess-resign');
      this.btnFlip = document.getElementById('chess-flip');
      this.btnStart = document.getElementById('chess-start');
      this.btnCopyPgn = document.getElementById('chess-copy-pgn');
      this.levelPicker = document.getElementById('chess-level-picker');
      this.colorPicker = document.getElementById('chess-color-picker');
      this.themePicker = document.getElementById('chess-theme-picker');
      this.engineInfoEl = document.getElementById('chess-engine-info');
    }

    _bindEvents() {
      if (!this.boardEl) return;

      // Zorluk seçici
      this.levelPicker.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          this.levelPicker.querySelectorAll('button').forEach(b => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          this.level = btn.dataset.level;
          this.renderStatus();
        });
      });

      // Renk seçici
      this.colorPicker.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          this.colorPicker.querySelectorAll('button').forEach(b => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          this.colorPref = btn.dataset.color;
        });
      });

      // Tahta teması
      this.themePicker.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          this.boardTheme = btn.dataset.btheme;
          try { localStorage.setItem('rubiq_chess_theme', this.boardTheme); } catch (_) {}
          this.renderBoardTheme();
        });
      });

      this.btnStart.addEventListener('click', () => this.startNewGame());
      this.btnFlip.addEventListener('click', () => {
        this.flipped = !this.flipped;
        this.render();
      });
      this.btnUndo.addEventListener('click', () => this.undoMove());
      this.btnHint.addEventListener('click', () => this.showHint());
      this.btnResign.addEventListener('click', () => this.resign());
      this.btnCopyPgn.addEventListener('click', () => this.copyPGN());

      // Tahta etkileşimi (tıklama ve sürükle-bırak)
      this.boardEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onPointerUp(e));
      window.addEventListener('pointercancel', () => {
        if (this.dragState) {
          this.dragState.ghost.remove();
          this.dragState = null;
        }
      });

      // Terfi modalı kapatma (iptal)
      this.promoModal.addEventListener('click', (e) => {
        if (e.target === this.promoModal) {
          this.pendingPromo = null;
          this.promoModal.hidden = true;
        }
      });
    }

    renderBoardTheme() {
      if (!this.boardEl) return;
      this.boardEl.dataset.boardTheme = this.boardTheme;
      this.themePicker.querySelectorAll('button').forEach(b => {
        b.classList.toggle('is-active', b.dataset.btheme === this.boardTheme);
      });
    }

    startNewGame() {
      this.workerCallbacks.clear();
      this.pos = new C.ChessPosition();
      this.started = true;
      this.gameOver = false;
      this.resigned = false;
      this.thinking = false;
      this.selectedSq = -1;
      this.legalFromSelected = [];
      this.lastMove = null;
      this.hintMove = null;
      this.sanHistory = [];
      this.uciHistory = [];
      this.lastEval = 0;
      this.lastDepth = 0;
      this.pendingPromo = null;
      this.promoModal.hidden = true;

      if (this.colorPref === 'random') {
        this.playerColor = Math.random() < 0.5 ? C.WHITE : C.BLACK;
      } else {
        this.playerColor = this.colorPref === 'black' ? C.BLACK : C.WHITE;
      }
      this.flipped = this.playerColor === C.BLACK;

      if (global.RubiQSound && global.RubiQSound.playChessMove) {
        global.RubiQSound.playChessMove(false);
      }

      this.render();
      const sideStr = this.playerColor === C.WHITE ? 'Beyaz' : 'Siyah';
      this.onToast(`Yeni oyun başladı! Sen ${sideStr} oynuyorsun.`, 'success');

      if (this.playerColor === C.BLACK) {
        this.triggerBotMove();
      }
    }

    _canInteract() {
      return this.started && !this.gameOver && !this.thinking && this.pos.turn === this.playerColor;
    }

    _getSquareFromPoint(clientX, clientY) {
      const rect = this.boardEl.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return -1;
      const col = Math.floor((x / rect.width) * 8);
      const row = Math.floor((y / rect.height) * 8);
      const file = this.flipped ? (7 - col) : col;
      const rank = this.flipped ? row : (7 - row);
      return C.makeSq(rank, file);
    }

    _onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (!this._canInteract()) return;

      const sq = this._getSquareFromPoint(e.clientX, e.clientY);
      if (sq < 0) return;

      const piece = this.pos.board[sq];
      const isOwnPiece = piece !== C.EMPTY && (piece & 8) === this.playerColor;

      // Eğer zaten bir taş seçiliyse ve hedef kare yasal bir hamleyse hemen oyna
      if (this.selectedSq >= 0 && !isOwnPiece) {
        const matches = this.legalFromSelected.filter(m => C.mTo(m) === sq);
        if (matches.length > 0) {
          this._handleUserMoveCandidates(this.selectedSq, sq, matches);
          return;
        }
        this.selectedSq = -1;
        this.legalFromSelected = [];
        this.renderBoard();
        return;
      }

      if (isOwnPiece) {
        this.selectedSq = sq;
        this.legalFromSelected = this.pos.generateLegalMoves().filter(m => C.mFrom(m) === sq);
        this.renderBoard();

        // Sürükleme hayalet taşını başlat
        const ghost = document.createElement('div');
        ghost.className = 'chess-drag-ghost';
        ghost.innerHTML = PIECE_SVGS[piece];
        ghost.style.left = `${e.clientX}px`;
        ghost.style.top = `${e.clientY}px`;
        document.body.appendChild(ghost);
        this.dragState = { fromSq: sq, ghost, startX: e.clientX, startY: e.clientY, moved: false };
      }
    }

    _onPointerMove(e) {
      if (!this.dragState) return;
      this.dragState.ghost.style.left = `${e.clientX}px`;
      this.dragState.ghost.style.top = `${e.clientY}px`;
      if (Math.hypot(e.clientX - this.dragState.startX, e.clientY - this.dragState.startY) > 6) {
        this.dragState.moved = true;
      }
    }

    _onPointerUp(e) {
      if (!this.dragState) return;
      const { fromSq, ghost, moved } = this.dragState;
      ghost.remove();
      this.dragState = null;

      if (!moved) return;
      const toSq = this._getSquareFromPoint(e.clientX, e.clientY);
      if (toSq < 0 || toSq === fromSq) return;

      const matches = this.pos.generateLegalMoves().filter(m => C.mFrom(m) === fromSq && C.mTo(m) === toSq);
      if (matches.length > 0) {
        this._handleUserMoveCandidates(fromSq, toSq, matches);
      }
    }

    _handleUserMoveCandidates(from, to, matches) {
      if (matches.length > 1 && matches.some(m => C.mPromo(m) > 0)) {
        // Terfi seçimi penceresini aç
        this.pendingPromo = { from, to };
        this.promoOptions.innerHTML = '';
        for (const pType of [C.QUEEN, C.ROOK, C.BISHOP, C.KNIGHT]) {
          const pieceCode = this.playerColor | pType;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'promo-btn';
          btn.title = C.TYPE_NAME_TR[pType];
          btn.innerHTML = `${PIECE_SVGS[pieceCode]}<span>${C.TYPE_NAME_TR[pType]}</span>`;
          btn.addEventListener('click', () => {
            const mv = C.packMove(from, to, pType);
            this.promoModal.hidden = true;
            this.pendingPromo = null;
            this._applyMove(mv, true);
          });
          this.promoOptions.appendChild(btn);
        }
        this.promoModal.hidden = false;
        return;
      }

      this._applyMove(matches[0], true);
    }

    _applyMove(move, isPlayer) {
      const san = this.pos.moveToSAN(move);
      const uci = C.moveToUCI(move);
      const isCap = this.pos.board[C.mTo(move)] !== C.EMPTY || C.mFlag(move) === C.FLAG_EP;
      const isCastle = C.mFlag(move) === C.FLAG_CASTLE;

      const ok = this.pos.makeMove(move, true);
      if (!ok) return;

      this.sanHistory.push(san);
      this.uciHistory.push(uci);
      this.lastMove = { from: C.mFrom(move), to: C.mTo(move) };
      this.hintMove = null;
      this.selectedSq = -1;
      this.legalFromSelected = [];

      const st = this.pos.getStatus();
      if (global.RubiQSound && global.RubiQSound.playChessMove) {
        if (st.over) global.RubiQSound.playSolved();
        else if (st.inCheck) global.RubiQSound.playChessCheck();
        else global.RubiQSound.playChessMove(isCap, isCastle);
      }

      if (st.over) {
        this.gameOver = true;
        this.lastEval = st.result === 'white' ? AI.MATE : (st.result === 'black' ? -AI.MATE : 0);
        if (
          (st.result === 'white' && this.playerColor === C.WHITE) ||
          (st.result === 'black' && this.playerColor === C.BLACK)
        ) {
          this.onWin();
        }
      }

      this.render();

      if (!st.over && isPlayer && this.pos.turn !== this.playerColor) {
        this.triggerBotMove();
      }
    }

    async triggerBotMove() {
      if (this.gameOver || this.thinking) return;
      this.thinking = true;
      this.renderStatus();

      const t0 = performance.now();
      const res = await this._computeBestMoveAsync(this.level);
      const elapsed = performance.now() - t0;

      // Çok hızlı açılış kitabı/kolay hamlelerde doğal bir tempo için hafif bekleme
      const minWait = this.level === 'easy' ? 280 : 180;
      if (elapsed < minWait) {
        await new Promise(r => setTimeout(r, minWait - elapsed));
      }

      if (!this.started || this.gameOver || !this.thinking) return;
      this.thinking = false;

      if (res && res.move) {
        this.lastEval = res.score;
        this.lastDepth = res.depth;
        if (this.engineInfoEl) {
          this.engineInfoEl.textContent = res.fromBook
            ? 'Açılış kitabı'
            : `Derinlik: ${res.depth} · ${(res.nodes || 0).toLocaleString('tr-TR')} düğüm`;
        }
        this._applyMove(res.move, false);
      } else {
        this.render();
      }
    }

    undoMove() {
      if (!this.started || this.thinking || this.pos.history.length === 0) return;
      this.gameOver = false;
      this.resigned = false;
      this.hintMove = null;
      this.selectedSq = -1;
      this.legalFromSelected = [];

      // Oyuncu sırası tekrar bize gelsin diye bot + oyuncu hamlesini geri al
      const steps = (this.pos.turn === this.playerColor && this.pos.history.length >= 2) ? 2 : 1;
      for (let i = 0; i < steps; i++) {
        if (this.pos.history.length === 0) break;
        this.pos.unmakeMove(true);
        this.sanHistory.pop();
        this.uciHistory.pop();
      }
      if (this.pos.history.length > 0) {
        const lastUndo = this.pos.history[this.pos.history.length - 1];
        this.lastMove = { from: C.mFrom(lastUndo.move), to: C.mTo(lastUndo.move) };
      } else {
        this.lastMove = null;
      }
      this.lastEval = (this.pos.turn === C.WHITE ? 1 : -1) * AI.evaluate(this.pos);
      this.render();
      this.onToast('Hamle geri alındı.');
    }

    async showHint() {
      if (!this._canInteract()) return;
      this.onToast('İpucu hesaplanıyor...');
      const res = await this._computeBestMoveAsync('hard', 700);
      if (res && res.move) {
        this.hintMove = { from: C.mFrom(res.move), to: C.mTo(res.move) };
        const san = this.pos.moveToSAN(res.move);
        this.renderBoard();
        this.onToast(`Önerilen hamle: ${san}`, 'success');
      }
    }

    resign() {
      if (!this.started || this.gameOver) return;
      this.thinking = false;
      this.gameOver = true;
      this.resigned = true;
      this.render();
      this.onToast('Oyundan çekildin.');
    }

    copyPGN() {
      if (this.sanHistory.length === 0) {
        this.onToast('Henüz hamle yok.', 'error');
        return;
      }
      const pairs = [];
      for (let i = 0; i < this.sanHistory.length; i += 2) {
        const num = Math.floor(i / 2) + 1;
        pairs.push(`${num}. ${this.sanHistory[i]}${this.sanHistory[i + 1] ? ' ' + this.sanHistory[i + 1] : ''}`);
      }
      const text = pairs.join(' ');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => this.onToast('PGN hamle listesi kopyalandı!', 'success'),
          () => this.onToast('Kopyalama başarısız.', 'error')
        );
      }
    }

    render() {
      this.renderBoard();
      this.renderStatus();
      this.renderEval();
      this.renderCaptured();
      this.renderMoves();
      this.btnUndo.disabled = !this.started || this.thinking || this.pos.history.length === 0;
      this.btnHint.disabled = !this._canInteract();
      this.btnResign.disabled = !this.started || this.gameOver;
    }

    renderBoard() {
      if (!this.boardEl) return;
      const inCheck = this.pos.inCheck();
      const checkKingSq = inCheck ? this.pos.kingSq[this.pos.turn === C.WHITE ? 0 : 1] : -1;
      const targetSet = new Set(this.legalFromSelected.map(m => C.mTo(m)));

      const frag = document.createDocumentFragment();
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const rank = this.flipped ? row : (7 - row);
          const file = this.flipped ? (7 - col) : col;
          const sq = C.makeSq(rank, file);
          const isLight = ((rank + file) & 1) === 1;

          const cell = document.createElement('div');
          cell.className = `chess-sq ${isLight ? 'is-light' : 'is-dark'}`;
          cell.dataset.sq = String(sq);

          if (this.lastMove && (this.lastMove.from === sq || this.lastMove.to === sq)) {
            cell.classList.add('is-last');
          }
          if (this.hintMove && (this.hintMove.from === sq || this.hintMove.to === sq)) {
            cell.classList.add('is-hint');
          }
          if (this.selectedSq === sq) {
            cell.classList.add('is-selected');
          }
          if (checkKingSq === sq) {
            cell.classList.add('is-check');
          }

          // Koordinat etiketleri (sol kenar ve alt kenar)
          if (col === 0) {
            const rl = document.createElement('span');
            rl.className = 'coord-rank';
            rl.textContent = String(rank + 1);
            cell.appendChild(rl);
          }
          if (row === 7) {
            const fl = document.createElement('span');
            fl.className = 'coord-file';
            fl.textContent = C.FILES[file];
            cell.appendChild(fl);
          }

          const p = this.pos.board[sq];
          if (p !== C.EMPTY) {
            const pEl = document.createElement('div');
            pEl.className = 'chess-piece';
            pEl.innerHTML = PIECE_SVGS[p];
            cell.appendChild(pEl);
          }

          if (targetSet.has(sq)) {
            cell.classList.add(p !== C.EMPTY || sq === this.pos.epSquare ? 'is-capture' : 'is-target');
          }

          frag.appendChild(cell);
        }
      }
      this.boardEl.innerHTML = '';
      this.boardEl.appendChild(frag);
    }

    renderStatus() {
      const cfg = AI.LEVEL_CONFIG[this.level] || AI.LEVEL_CONFIG.medium;
      if (!this.started) {
        this.statusEl.textContent = 'Oyuna Hazır';
        this.subStatusEl.textContent = `Zorluk ve renk seçip "Yeni Oyun Başlat" butonuna tıkla.`;
        this.statusEl.className = 'chess-status-pill';
        return;
      }

      if (this.resigned) {
        this.statusEl.textContent = 'Pes Ettin — Bot Kazandı';
        this.subStatusEl.textContent = 'Yeni bir oyun başlatarak tekrar dene.';
        this.statusEl.className = 'chess-status-pill is-over';
        return;
      }

      const st = this.pos.getStatus();
      if (st.over) {
        if (st.result === 'draw') {
          const reasonMap = {
            stalemate: 'Pat (Hamle kalmadı)',
            fifty: '50 hamle kuralı',
            insufficient: 'Yetersiz materyal',
            repetition: '3 kez konum tekrarı'
          };
          this.statusEl.textContent = 'Berabere!';
          this.subStatusEl.textContent = reasonMap[st.reason] || 'Oyun berabere bitti.';
          this.statusEl.className = 'chess-status-pill is-draw';
        } else {
          const playerWon = (st.result === 'white' && this.playerColor === C.WHITE) ||
                            (st.result === 'black' && this.playerColor === C.BLACK);
          this.statusEl.textContent = playerWon ? 'Şah Mat! Kazandın 🎉' : 'Şah Mat! Bot Kazandı';
          this.subStatusEl.textContent = playerWon
            ? `${cfg.name} seviyesini yendin!`
            : `Zorluk: ${cfg.name}`;
          this.statusEl.className = `chess-status-pill ${playerWon ? 'is-win' : 'is-over'}`;
        }
        return;
      }

      if (this.thinking) {
        this.statusEl.textContent = 'Bot düşünüyor...';
        this.subStatusEl.textContent = cfg.name;
        this.statusEl.className = 'chess-status-pill is-thinking';
      } else {
        const turnName = this.pos.turn === C.WHITE ? 'Beyaz' : 'Siyah';
        this.statusEl.textContent = st.inCheck ? `Şah! Sıra Sende (${turnName})` : `Sıra Sende (${turnName})`;
        this.subStatusEl.textContent = `Rakip: ${cfg.name}`;
        this.statusEl.className = `chess-status-pill ${st.inCheck ? 'is-over' : 'is-turn'}`;
      }
    }

    renderEval() {
      const text = AI.formatEval(this.lastEval);
      this.evalTextEl.textContent = text;
      // Sigmoid ile bar yüzdesi (%5..%95 beyaz)
      const clamped = Math.max(-1200, Math.min(1200, this.lastEval));
      let whitePct = 50 + (Math.tanh(clamped / 450) * 45);
      if (this.flipped) whitePct = 100 - whitePct;
      this.evalFillEl.style.height = `${whitePct.toFixed(1)}%`;
      this.evalFillEl.classList.toggle('is-flipped', this.flipped);
    }

    renderCaptured() {
      const info = this.pos.getMaterialInfo();
      const cfg = AI.LEVEL_CONFIG[this.level] || AI.LEVEL_CONFIG.medium;
      const topIsWhite = this.flipped;

      const renderMini = (pieces) => pieces.map(p => `<span class="mini-piece">${PIECE_SVGS[p]}</span>`).join('');
      const wLead = info.diff > 0 ? ` <strong class="mat-diff">+${info.diff}</strong>` : '';
      const bLead = info.diff < 0 ? ` <strong class="mat-diff">+${-info.diff}</strong>` : '';

      const whiteIsPlayer = this.playerColor === C.WHITE;
      const whiteName = whiteIsPlayer ? 'Sen (Beyaz)' : `RubiQ Bot (${cfg.name.split(' ')[0]})`;
      const blackName = !whiteIsPlayer ? 'Sen (Siyah)' : `RubiQ Bot (${cfg.name.split(' ')[0]})`;

      if (topIsWhite) {
        this.topLabelEl.textContent = whiteName;
        this.botLabelEl.textContent = blackName;
        this.topCapEl.innerHTML = renderMini(info.capturedByWhite) + wLead;
        this.botCapEl.innerHTML = renderMini(info.capturedByBlack) + bLead;
      } else {
        this.topLabelEl.textContent = blackName;
        this.botLabelEl.textContent = whiteName;
        this.topCapEl.innerHTML = renderMini(info.capturedByBlack) + bLead;
        this.botCapEl.innerHTML = renderMini(info.capturedByWhite) + wLead;
      }
    }

    renderMoves() {
      if (this.sanHistory.length === 0) {
        this.movesEl.innerHTML = '<span class="muted-text">Henüz hamle yapılmadı.</span>';
        return;
      }
      const rows = [];
      for (let i = 0; i < this.sanHistory.length; i += 2) {
        const num = Math.floor(i / 2) + 1;
        const wMove = this.sanHistory[i];
        const bMove = this.sanHistory[i + 1] || '';
        rows.push(`<div class="chess-move-row">
          <span class="cm-num">${num}.</span>
          <span class="cm-san ${i === this.sanHistory.length - 1 ? 'is-last' : ''}">${wMove}</span>
          <span class="cm-san ${i + 1 === this.sanHistory.length - 1 ? 'is-last' : ''}">${bMove}</span>
        </div>`);
      }
      this.movesEl.innerHTML = rows.join('');
      this.movesEl.scrollTop = this.movesEl.scrollHeight;
    }
  }

  global.RubiQChessUI = ChessUI;
})(window);
