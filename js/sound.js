/**
 * RubiQ - Web Audio API Ses Motoru
 * Sıfır harici ses dosyası gerektirir; mekanik küp sesi, zamanlayıcı uyarıları ve kutlama akoru sentezler.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      try {
        const saved = localStorage.getItem('rubiq_sound');
        if (saved !== null) this.enabled = saved === 'true';
      } catch (_) {}
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      try {
        localStorage.setItem('rubiq_sound', String(this.enabled));
      } catch (_) {}
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    /**
     * Hafif mekanik hız küpü çevirme sesi
     */
    playTurn(isDouble = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const triggerClick = (offset, pitchMul) => {
        const now = ctx.currentTime + offset;
        // Kısa filtrelenmiş gürültü darbesi (plastik/manyetik klik)
        const bufferSize = Math.floor(ctx.sampleRate * 0.032);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = Math.exp(-i / (bufferSize * 0.22));
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime((950 + Math.random() * 350) * pitchMul, now);
        filter.Q.setValueAtTime(2.4, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);

        // Çok hafif manyetik alt tık
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190 * pitchMul, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.03);
        oGain.gain.setValueAtTime(0.045, now);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        osc.connect(oGain);
        oGain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.035);
      };

      triggerClick(0, 1);
      if (isDouble) triggerClick(0.055, 1.12);
    }

    /**
     * Küp çözüldüğünde hoş bir akor çalar
     */
    playSolved() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach((freq, i) => {
        const now = ctx.currentTime + i * 0.075;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.58);
      });
    }

    /**
     * Zamanlayıcı bip sesi (hazır, 8sn/12sn uyarı, durma)
     */
    playBeep(freq = 880, duration = 0.08, volume = 0.07) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    /**
     * Satranç taş sesi (normal, alma, rok)
     */
    playChessMove(isCapture = false, isCastle = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const strike = (offset, freq, dur, vol) => {
        const now = ctx.currentTime + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.38, now + dur);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      };

      if (isCastle) {
        strike(0, 290, 0.055, 0.14);
        strike(0.085, 230, 0.06, 0.13);
      } else if (isCapture) {
        strike(0, 190, 0.09, 0.18);
        strike(0.01, 520, 0.04, 0.08);
      } else {
        strike(0, 310, 0.055, 0.12);
      }
    }

    playChessCheck() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.playBeep(780, 0.09, 0.07);
      setTimeout(() => this.playBeep(980, 0.11, 0.07), 70);
    }
  }

  global.RubiQSound = new SoundEngine();
})(window);
