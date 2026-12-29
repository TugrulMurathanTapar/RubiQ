/**
 * RubiQ - WCA Standartlarında Hız Küpü Zamanlayıcısı
 * Özellikler:
 *  - Space basılı tut -> kırmızı (hazırlanıyor) -> yeşil (hazır) -> bırak -> başla!
 *  - İsteğe bağlı 15 saniyelik İnceleme (Inspection) süresi (8sn / 12sn uyarıları)
 *  - 2x2, 3x3 ve 4x4 boyutlarına göre ayrı oturum ve karıştırıcı
 *  - +2, DNF, Sil, Not ekleme
 *  - En İyi, Son, Ao5, Ao12, Ortalama hesaplamaları
 *  - SVG trend grafiği ve localStorage kalıcılığı + JSON yedekleme
 */
(function (global) {
  'use strict';

  const Core = global.RubiQCore;
  const STORAGE_KEY = 'rubiq_timer_solves_v1';
  const SETTINGS_KEY = 'rubiq_timer_settings_v1';

  function formatMs(ms, penalty = null) {
    if (penalty === 'DNF') return 'DNF';
    if (ms === null || ms === undefined || !isFinite(ms)) return '—';
    const eff = penalty === '+2' ? ms + 2000 : ms;
    const totalSec = eff / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const suffix = penalty === '+2' ? '+' : '';
    if (mins > 0) {
      return `${mins}:${secs.toFixed(2).padStart(5, '0')}${suffix}`;
    }
    return `${secs.toFixed(2)}${suffix}`;
  }

  function effectiveMs(solve) {
    if (!solve) return Infinity;
    if (solve.penalty === 'DNF') return Infinity;
    return solve.penalty === '+2' ? solve.time + 2000 : solve.time;
  }

  /**
   * Trimmed average (Ao5, Ao12) - WCA kuralı: en iyi ve en kötü 1 (veya %5) atılır
   */
  function calcTrimmedAvg(solves, n) {
    if (solves.length < n) return null;
    const slice = solves.slice(0, n).map(effectiveMs);
    const dnfs = slice.filter(v => !isFinite(v)).length;
    if (dnfs >= 2) return Infinity; // DNF
    slice.sort((a, b) => a - b);
    const trimmed = slice.slice(1, slice.length - 1);
    return trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
  }

  class SpeedTimer {
    constructor(options = {}) {
      this.onUpdate = options.onUpdate || (() => {});
      this.size = 3;
      this.useInspection = false;
      this.hideWhileRunning = false;
      this.solves = [];
      this.currentScramble = [];

      // Durum: 'idle' | 'inspecting' | 'holding' | 'ready' | 'running' | 'stopped'
      this.state = 'idle';
      this.holdTimer = null;
      this.rafId = null;
      this.startTime = 0;
      this.elapsed = 0;
      this.inspectStart = 0;
      this.inspectInterval = null;
      this.inspectRemaining = 15;
      this.inspectWarned8 = false;
      this.inspectWarned12 = false;
      this.lastPenalty = null;
      this.keyHeld = false;

      this._load();
      this.newScramble();
    }

    _load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) this.solves = parsed;
        }
        const sr = localStorage.getItem(SETTINGS_KEY);
        if (sr) {
          const s = JSON.parse(sr);
          if (s.size) this.size = Number(s.size) || 3;
          if (typeof s.useInspection === 'boolean') this.useInspection = s.useInspection;
          if (typeof s.hideWhileRunning === 'boolean') this.hideWhileRunning = s.hideWhileRunning;
        }
      } catch (_) {}
    }

    _save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.solves));
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({
          size: this.size,
          useInspection: this.useInspection,
          hideWhileRunning: this.hideWhileRunning
        }));
      } catch (_) {}
    }

    setSize(size) {
      this.size = Number(size) || 3;
      this._save();
      this.newScramble();
    }

    setInspection(val) {
      this.useInspection = Boolean(val);
      this._save();
      if (!val && this.state === 'inspecting') {
        this._stopInspection();
        this.state = 'idle';
      }
      this.onUpdate();
    }

    newScramble() {
      this.currentScramble = Core.generateScramble(this.size);
      this.onUpdate();
      return this.currentScramble;
    }

    getSessionSolves() {
      return this.solves.filter(s => (s.size || 3) === this.size);
    }

    getStats() {
      const list = this.getSessionSolves();
      if (list.length === 0) {
        return { count: 0, last: null, best: null, ao5: null, ao12: null, mean: null };
      }
      const valid = list.map(effectiveMs).filter(v => isFinite(v));
      const best = valid.length ? Math.min(...valid) : null;
      const mean = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
      return {
        count: list.length,
        last: list[0],
        best,
        ao5: calcTrimmedAvg(list, 5),
        ao12: calcTrimmedAvg(list, 12),
        mean
      };
    }

    _startInspection() {
      this._stopInspection();
      this.state = 'inspecting';
      this.inspectStart = performance.now();
      this.inspectRemaining = 15;
      this.inspectWarned8 = false;
      this.inspectWarned12 = false;
      this.lastPenalty = null;
      if (global.RubiQSound) global.RubiQSound.playBeep(660, 0.08, 0.06);

      this.inspectInterval = setInterval(() => {
        const sec = (performance.now() - this.inspectStart) / 1000;
        const rem = 15 - sec;
        this.inspectRemaining = rem;
        if (sec >= 8 && !this.inspectWarned8) {
          this.inspectWarned8 = true;
          if (global.RubiQSound) global.RubiQSound.playBeep(740, 0.12, 0.08);
        }
        if (sec >= 12 && !this.inspectWarned12) {
          this.inspectWarned12 = true;
          if (global.RubiQSound) global.RubiQSound.playBeep(920, 0.18, 0.09);
        }
        if (rem <= -2) {
          this.lastPenalty = 'DNF';
        } else if (rem <= 0) {
          this.lastPenalty = '+2';
        }
        this.onUpdate();
      }, 60);
      this.onUpdate();
    }

    _stopInspection() {
      if (this.inspectInterval) {
        clearInterval(this.inspectInterval);
        this.inspectInterval = null;
      }
    }

    handlePressStart() {
      if (this.state === 'running') {
        this._stopRun();
        return;
      }
      if (this.keyHeld) return;
      this.keyHeld = true;

      if (this.useInspection && (this.state === 'idle' || this.state === 'stopped')) {
        // Bırakınca incelemeyi başlatacak
        this.state = 'holding-inspect';
        this.onUpdate();
        return;
      }

      this.state = 'holding';
      clearTimeout(this.holdTimer);
      this.holdTimer = setTimeout(() => {
        if (this.state === 'holding') {
          this.state = 'ready';
          if (global.RubiQSound) global.RubiQSound.playBeep(880, 0.05, 0.05);
          this.onUpdate();
        }
      }, 280);
      this.onUpdate();
    }

    handlePressEnd() {
      if (!this.keyHeld && this.state !== 'running') return;
      this.keyHeld = false;
      clearTimeout(this.holdTimer);

      if (this.state === 'holding-inspect') {
        this._startInspection();
        return;
      }

      if (this.state === 'ready') {
        this._stopInspection();
        this._startRun();
        return;
      }

      if (this.state === 'holding') {
        this.state = this.inspectInterval ? 'inspecting' : 'idle';
        this.onUpdate();
      }
    }

    _startRun() {
      this.state = 'running';
      this.startTime = performance.now();
      this.elapsed = 0;
      const tick = () => {
        if (this.state !== 'running') return;
        this.elapsed = performance.now() - this.startTime;
        this.onUpdate();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
      this.onUpdate();
    }

    _stopRun() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.elapsed = performance.now() - this.startTime;
      this.state = 'stopped';
      if (global.RubiQSound) global.RubiQSound.playBeep(520, 0.09, 0.07);

      const solve = {
        id: 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        time: Math.round(this.elapsed),
        penalty: this.lastPenalty || null,
        scramble: this.currentScramble.join(' '),
        size: this.size,
        date: new Date().toISOString()
      };
      this.lastPenalty = null;
      this.solves.unshift(solve);
      this._save();
      this.newScramble();
    }

    resetAllStates() {
      clearTimeout(this.holdTimer);
      this._stopInspection();
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.state = 'idle';
      this.keyHeld = false;
      this.elapsed = 0;
      this.onUpdate();
    }

    togglePenalty(id, pen) {
      const s = this.solves.find(x => x.id === id);
      if (!s) return;
      s.penalty = s.penalty === pen ? null : pen;
      this._save();
      this.onUpdate();
    }

    deleteSolve(id) {
      this.solves = this.solves.filter(x => x.id !== id);
      this._save();
      this.onUpdate();
    }

    clearSession() {
      this.solves = this.solves.filter(s => (s.size || 3) !== this.size);
      this._save();
      this.elapsed = 0;
      this.state = 'idle';
      this.onUpdate();
    }

    exportJSON() {
      return JSON.stringify({ app: 'RubiQ', version: 1, solves: this.solves }, null, 2);
    }

    importJSON(text) {
      const data = JSON.parse(text);
      if (!data || !Array.isArray(data.solves)) {
        throw new Error('Geçersiz RubiQ yedek dosyası.');
      }
      this.solves = data.solves;
      this._save();
      this.onUpdate();
      return data.solves.length;
    }

    /**
     * Son çözümlerin şık SVG çizgi grafiğini oluşturur
     */
    renderChartSVG(width = 640, height = 160) {
      const list = this.getSessionSolves()
        .filter(s => s.penalty !== 'DNF')
        .slice(0, 30)
        .reverse();

      if (list.length < 2) {
        return `<div class="chart-empty">Grafik için en az 2 geçerli çözüm gerekli.</div>`;
      }

      const vals = list.map(effectiveMs);
      const minV = Math.min(...vals);
      const maxV = Math.max(...vals);
      const padX = 42, padY = 18;
      const w = width - padX - 16;
      const h = height - padY * 2;
      const range = Math.max(500, maxV - minV);

      const xAt = (i) => padX + (i / (vals.length - 1)) * w;
      const yAt = (v) => padY + h - ((v - minV) / range) * h;

      const pts = vals.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
      const areaPts = `${xAt(0).toFixed(1)},${(padY + h).toFixed(1)} ${pts} ${xAt(vals.length - 1).toFixed(1)},${(padY + h).toFixed(1)}`;

      const dots = vals.map((v, i) =>
        `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="3.2" class="chart-dot"><title>#${i + 1}: ${formatMs(v)}</title></circle>`
      ).join('');

      const midV = (minV + maxV) / 2;
      return `
        <svg viewBox="0 0 ${width} ${height}" class="timer-chart-svg" preserveAspectRatio="none">
          <defs>
            <linearGradient id="rubiqChartGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.32"/>
              <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          <line x1="${padX}" y1="${padY}" x2="${width - 16}" y2="${padY}" class="chart-grid"/>
          <line x1="${padX}" y1="${padY + h / 2}" x2="${width - 16}" y2="${padY + h / 2}" class="chart-grid"/>
          <line x1="${padX}" y1="${padY + h}" x2="${width - 16}" y2="${padY + h}" class="chart-grid"/>
          <text x="${padX - 6}" y="${padY + 4}" text-anchor="end" class="chart-label">${(maxV / 1000).toFixed(1)}s</text>
          <text x="${padX - 6}" y="${padY + h / 2 + 4}" text-anchor="end" class="chart-label">${(midV / 1000).toFixed(1)}s</text>
          <text x="${padX - 6}" y="${padY + h + 4}" text-anchor="end" class="chart-label">${(minV / 1000).toFixed(1)}s</text>
          <polygon points="${areaPts}" fill="url(#rubiqChartGrad)"/>
          <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          ${dots}
        </svg>
      `;
    }
  }

  global.RubiQTimer = {
    SpeedTimer,
    formatMs,
    effectiveMs
  };
})(window);
