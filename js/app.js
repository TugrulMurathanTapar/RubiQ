/**
 * RubiQ - Ana Uygulama Koordinatörü
 * Simülatör, Akıllı Çözücü, WCA Zamanlayıcı ve Türkçe Rehber modüllerini birbirine bağlar.
 */
(function () {
  'use strict';

  const Core = window.RubiQCore;
  const Solver = window.RubiQSolver;
  const Cube3D = window.RubiQCube3D;
  const Sound = window.RubiQSound;
  const Data = window.RubiQData;
  const { SpeedTimer, formatMs } = window.RubiQTimer;
  const CubePainter = window.RubiQPainter;

  // ==================== YARDIMCILAR ====================
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function showToast(msg, type = 'info') {
    const container = $('#toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast is-${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = '220ms ease';
      setTimeout(() => el.remove(), 240);
    }, 2600);
  }

  function copyText(text, successMsg = 'Panoya kopyalandı!') {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg, 'success'),
        () => showToast('Kopyalama başarısız oldu.', 'error')
      );
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg, 'success');
      } catch (_) {
        showToast('Kopyalama başarısız oldu.', 'error');
      }
      ta.remove();
    }
  }

  // Konfeti Kutlama Efekti
  function fireConfetti() {
    const canvas = $('#confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = window.innerWidth;
    const h = canvas.height = window.innerHeight;
    const colors = ['#facc15', '#22c55e', '#3b82f6', '#ef4444', '#f97316', '#f8fafc', '#a855f7'];
    const particles = Array.from({ length: 120 }, () => ({
      x: w / 2 + (Math.random() - 0.5) * 180,
      y: h * 0.35 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 13,
      vy: -Math.random() * 11 - 4,
      size: Math.random() * 7 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.25,
      alpha: 1
    }));

    let frames = 0;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.vx *= 0.99;
        p.rot += p.vr;
        if (frames > 75) p.alpha -= 0.025;
        if (p.alpha > 0 && p.y < h + 20) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }
      }
      frames++;
      if (alive && frames < 160) requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, w, h);
    };
    requestAnimationFrame(draw);
  }

  // ==================== TEMA & SES ====================
  const THEME_KEY = 'rubiq_theme';
  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = t === 'light' ? '#eef2f9' : '#080c15';
    try { localStorage.setItem(THEME_KEY, t); } catch (_) {}
  }

  const savedTheme = (() => {
    try { return localStorage.getItem(THEME_KEY); } catch (_) { return null; }
  })();
  applyTheme(savedTheme || 'dark');

  $('#btn-theme').addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme;
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

  const btnSound = $('#btn-sound');
  function syncSoundBtn() {
    btnSound.classList.toggle('is-muted', !Sound.enabled);
  }
  syncSoundBtn();
  btnSound.addEventListener('click', () => {
    Sound.setEnabled(!Sound.enabled);
    syncSoundBtn();
    showToast(Sound.enabled ? 'Ses efektleri açıldı' : 'Ses efektleri kapatıldı');
  });

  // ==================== KISAYOLLAR MODAL ====================
  const shortcutsModal = $('#shortcuts-modal');
  $('#btn-shortcuts').addEventListener('click', () => { shortcutsModal.hidden = false; });
  $('#shortcuts-close').addEventListener('click', () => { shortcutsModal.hidden = true; });
  shortcutsModal.addEventListener('click', (e) => {
    if (e.target === shortcutsModal) shortcutsModal.hidden = true;
  });

  // ==================== SEKME YÖNETİMİ ====================
  let activeTab = 'simulator';
  let simCube3D, solverCube3D, guideCube3D;

  function switchTab(tabName) {
    const valid = ['simulator', 'solver', 'timer', 'guide', 'chess'];
    if (!valid.includes(tabName)) tabName = 'simulator';
    activeTab = tabName;

    $$('.nav-tab').forEach(btn => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    $$('.tab-panel').forEach(panel => {
      panel.classList.toggle('is-active', panel.id === `tab-${tabName}`);
    });

    if (location.hash !== `#${tabName}`) {
      history.replaceState(null, '', `#${tabName}`);
    }

    // Boyut yenileme (gizliyken 0px ölçülme ihtimaline karşı)
    requestAnimationFrame(() => {
      if (tabName === 'simulator' && simCube3D) {
        simCube3D.computeLayout();
        simCube3D.render();
      } else if (tabName === 'solver' && solverCube3D) {
        solverCube3D.computeLayout();
        solverCube3D.render();
      } else if (tabName === 'guide' && guideCube3D) {
        guideCube3D.computeLayout();
        guideCube3D.render();
      } else if (tabName === 'timer') {
        renderTimerUI();
      }
    });
  }

  $$('.nav-tab').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  $$('[data-tab-link]').forEach(a => a.addEventListener('click', (e) => {
    e.preventDefault();
    switchTab(a.dataset.tabLink);
  }));

  // ==================== 1. SİMÜLATÖR ====================
  let simHistory = [];
  let simRedoStack = [];
  let simMoveCount = 0;
  let simWasScrambled = false;
  let simLastScramble = '';
  let isUndoRedoOp = false;

  const savedStyle = (() => {
    try { return localStorage.getItem('rubiq_cube_style') || 'classic'; } catch (_) { return 'classic'; }
  })();

  simCube3D = new Cube3D('#sim-cube-container', {
    size: 3,
    style: savedStyle,
    animSpeed: 220,
    interactionMode: 'smart',
    onMove: (mv) => {
      if (!isUndoRedoOp) {
        simHistory.push(mv);
        simRedoStack = [];
      }
      simMoveCount++;
      updateSimUI();
    },
    onStateChange: () => {
      const solved = simCube3D.cube.isSolved();
      if (!solved) simWasScrambled = true;
      if (solved && simWasScrambled) {
        simWasScrambled = false;
        Sound.playSolved();
        fireConfetti();
        showToast('Tebrikler! Küpü başarıyla çözdün! 🎉', 'success');
      }
      updateSimUI();
    }
  });

  // Stil seçimini geri yükle
  $$('#sim-style-picker button').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.style === savedStyle);
  });

  function updateSimUI() {
    const solved = simCube3D.cube.isSolved();
    const badge = $('#sim-status-badge');
    badge.textContent = solved ? 'Çözüldü' : 'Karışık';
    badge.className = `status-badge ${solved ? 'is-solved' : 'is-scrambled'}`;

    $('#sim-move-count').textContent = simMoveCount;
    $('#sim-undo').disabled = simHistory.length === 0;
    $('#sim-redo').disabled = simRedoStack.length === 0;
    $('#sim-go-solve').disabled = simCube3D.cube.size !== 3;

    const histEl = $('#sim-history-list');
    if (simHistory.length === 0) {
      histEl.innerHTML = '<span class="muted-text">Henüz hamle yapılmadı.</span>';
    } else {
      const recent = simHistory.slice(-40);
      histEl.innerHTML = recent.map(m => `<span class="move-chip">${m}</span>`).join('');
      histEl.scrollTop = histEl.scrollHeight;
    }
  }

  function resetSim(size = null) {
    simCube3D.stopQueue();
    if (size !== null) simCube3D.setSize(size);
    else simCube3D.cube.reset();
    simCube3D.render();
    simHistory = [];
    simRedoStack = [];
    simMoveCount = 0;
    simWasScrambled = false;
    simLastScramble = '';
    $('#sim-scramble-box').hidden = true;
    updateSimUI();
  }

  // Boyut seçici
  $$('#sim-size-picker button').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('#sim-size-picker button').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      resetSim(Number(btn.dataset.size));
    });
  });

  // Karıştır
  $('#sim-scramble').addEventListener('click', () => {
    const sz = simCube3D.cube.size;
    const sc = Core.generateScramble(sz);
    simCube3D.stopQueue();
    simCube3D.cube.reset();
    simCube3D.render();
    simHistory = [];
    simRedoStack = [];
    simMoveCount = 0;
    simWasScrambled = true;
    simLastScramble = sc.join(' ');
    $('#sim-scramble-text').textContent = simLastScramble;
    $('#sim-scramble-box').hidden = false;
    simCube3D.enqueueMoves(sc, { duration: 48, silent: true, skipCallback: true });
    updateSimUI();
  });

  $('#sim-copy-scramble').addEventListener('click', () => copyText(simLastScramble, 'Karıştırma kopyalandı!'));
  $('#sim-copy-history').addEventListener('click', () => copyText(simHistory.join(' '), 'Hamle geçmişi kopyalandı!'));

  // Sıfırla
  $('#sim-reset').addEventListener('click', () => {
    resetSim();
    showToast('Küp sıfırlandı');
  });

  // Çöz (3x3) sekmesine aktar
  $('#sim-go-solve').addEventListener('click', () => {
    if (simCube3D.cube.size !== 3) {
      showToast('Çözücü sadece 3×3 küp destekler.', 'error');
      return;
    }
    importFromSimulatorAndSolve(true);
    switchTab('solver');
  });

  // Geri Al / Yinele
  $('#sim-undo').addEventListener('click', () => {
    if (simHistory.length === 0) return;
    const last = simHistory.pop();
    simRedoStack.push(last);
    isUndoRedoOp = true;
    simCube3D.enqueueMoves([Core.invertMove(last)]).then(() => {
      isUndoRedoOp = false;
    });
  });

  $('#sim-redo').addEventListener('click', () => {
    if (simRedoStack.length === 0) return;
    const mv = simRedoStack.pop();
    simHistory.push(mv);
    isUndoRedoOp = true;
    simCube3D.enqueueMoves([mv]).then(() => {
      isUndoRedoOp = false;
    });
  });

  // Etkileşim modu & kamera sıfırla
  $('#sim-mode-toggle').addEventListener('click', () => {
    const next = simCube3D.interactionMode === 'smart' ? 'orbit' : 'smart';
    simCube3D.setInteractionMode(next);
    $('#sim-mode-label').textContent = next === 'smart' ? 'Akıllı Mod' : 'Kamera Modu';
    $('#sim-hint').textContent = next === 'smart'
      ? 'Etiketten sürükle → yüzü çevir · Boş alandan sürükle → kamerayı döndür'
      : 'Sadece kamera döndürme açık · Hamleler için butonları veya klavyeyi kullan';
  });

  $('#sim-reset-view').addEventListener('click', () => simCube3D.resetView());

  // Hamle butonları
  $$('.move-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mv = btn.dataset.move;
      if (mv) simCube3D.enqueueMoves([mv]);
    });
  });

  $('#sim-show-slices').addEventListener('change', (e) => {
    $('#sim-slice-pad').hidden = !e.target.checked;
  });

  // Özel algoritma çalıştır
  $('#sim-alg-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#sim-alg-input');
    const moves = Core.parseMoves(input.value);
    if (moves.length === 0) {
      showToast('Geçerli bir hamle dizisi gir (ör. R U R\' U\')', 'error');
      return;
    }
    simCube3D.enqueueMoves(moves);
    input.value = '';
  });

  // Stil & Hız & Etiketler
  $$('#sim-style-picker button').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('#sim-style-picker button').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const st = btn.dataset.style;
      simCube3D.setStyle(st);
      if (solverCube3D) solverCube3D.setStyle(st);
      if (guideCube3D) guideCube3D.setStyle(st);
      try { localStorage.setItem('rubiq_cube_style', st); } catch (_) {}
    });
  });

  $('#sim-speed-range').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    simCube3D.setAnimSpeed(val);
    $('#sim-speed-label').textContent = val === 0 ? 'Anlık' : `${val} ms`;
  });

  $('#sim-show-labels').addEventListener('change', (e) => {
    simCube3D.showLabels = e.target.checked;
    simCube3D.render();
  });

  // ==================== 2. ÇÖZÜCÜ & RENK BOYAMA ====================
  let painterCube = new Core.Cube(3);
  let solverStartCube = new Core.Cube(3);
  let solverSolutionMoves = [];
  let solverStages = [];
  let solverIndex = 0; // 0..solverSolutionMoves.length
  let solverPlaying = false;
  let solverPlayTimer = null;

  solverCube3D = new Cube3D('#solver-cube-container', {
    size: 3,
    style: savedStyle,
    animSpeed: 300,
    interactionMode: 'orbit',
    playSounds: true,
    onStickerClick: (_el, normal, cu) => {
      const paintToggle = $('#solver-3d-paint-toggle');
      if (!paintToggle || !paintToggle.checked) return;
      if (solverPlaying) return;
      // Merkez parçalar sabit kalır
      const absSum = Math.abs(cu.x) + Math.abs(cu.y) + Math.abs(cu.z);
      if (absSum === 1) {
        showToast('Merkez parçaların rengi sabittir.', 'info');
        return;
      }
      // Aynı koordinattaki parçayı painterCube üzerinde de boya ve 2D + 3D senkronize et
      const targetCu = painterCube.getCubie(cu.x, cu.y, cu.z);
      if (!targetCu) return;
      // Eğer çözüm oynatılmışsa önce başlangıç durumuna dönmeden doğrudan görünen durumu al
      if (solverIndex > 0) {
        painterCube = solverCube3D.cube.clone();
        const freshCu = painterCube.getCubie(cu.x, cu.y, cu.z);
        if (freshCu) freshCu.s[normal] = painter.activeColor;
        solverSolutionMoves = [];
        solverStages = [];
        solverIndex = 0;
        renderSolverStages();
      } else {
        targetCu.s[normal] = painter.activeColor;
      }
      stopSolverPlayback();
      solverStartCube = painterCube.clone();
      painter.setCube(painterCube);
      solverCube3D.setCube(painterCube.clone());
      $('#solver-error').hidden = true;
      updateSolverPlayerUI();
      Sound.playBeep(620, 0.03, 0.03);
    }
  });

  const painter = new CubePainter('#painter-net', '#painter-palette', {
    cube: painterCube,
    onChange: (c) => {
      stopSolverPlayback();
      solverStartCube = c.clone();
      solverCube3D.setCube(c.clone());
      $('#solver-error').hidden = true;
    }
  });

  function stopSolverPlayback() {
    solverPlaying = false;
    clearTimeout(solverPlayTimer);
    $('#solver-play-label').textContent = 'Oynat';
  }

  function updateSolverPlayerUI() {
    const total = solverSolutionMoves.length;
    $('#solver-step-pill').textContent = `${solverIndex} / ${total}`;
    const pct = total > 0 ? (solverIndex / total) * 100 : 0;
    $('#solver-progress-fill').style.width = `${pct}%`;

    const hasMoves = total > 0;
    $('#solver-first').disabled = !hasMoves || solverIndex === 0;
    $('#solver-prev').disabled = !hasMoves || solverIndex === 0;
    $('#solver-next').disabled = !hasMoves || solverIndex >= total;
    $('#solver-last').disabled = !hasMoves || solverIndex >= total;
    $('#solver-play').disabled = !hasMoves;

    const descEl = $('#solver-current-desc');
    if (!hasMoves) {
      descEl.innerHTML = 'Çözümü görmek için <strong>Çözümü Hesapla</strong> butonuna bas.';
    } else if (solverIndex === 0) {
      descEl.innerHTML = `Başlangıç durumu hazır · Toplam <strong>${total}</strong> hamle.`;
    } else {
      const mv = solverSolutionMoves[solverIndex - 1];
      const suffix = solverIndex === total ? ' · <strong style="color:var(--accent)">Tamamlandı! 🎉</strong>' : '';
      descEl.innerHTML = `<strong>${mv}</strong> — ${Core.describeMoveTR(mv)}${suffix}`;
    }

    // Aktif hamle çipini vurgula
    $$('#solver-stages-container .move-chip').forEach(ch => {
      const gi = Number(ch.dataset.globalIdx);
      ch.classList.toggle('is-active', gi === solverIndex - 1);
    });
  }

  function jumpSolverTo(targetIdx, animateSingle = false) {
    stopSolverPlayback();
    const clamped = Math.max(0, Math.min(solverSolutionMoves.length, targetIdx));
    if (animateSingle && clamped === solverIndex + 1) {
      const mv = solverSolutionMoves[solverIndex];
      solverIndex = clamped;
      updateSolverPlayerUI();
      solverCube3D.enqueueMoves([mv], { duration: Number($('#solver-speed-range').value) });
      return;
    }
    if (animateSingle && clamped === solverIndex - 1) {
      const mv = solverSolutionMoves[clamped];
      solverIndex = clamped;
      updateSolverPlayerUI();
      solverCube3D.enqueueMoves([Core.invertMove(mv)], { duration: Number($('#solver-speed-range').value) });
      return;
    }

    const temp = solverStartCube.clone();
    temp.applyMoves(solverSolutionMoves.slice(0, clamped));
    solverIndex = clamped;
    solverCube3D.setCube(temp);
    updateSolverPlayerUI();
  }

  function runSolverPlayLoop() {
    if (!solverPlaying) return;
    if (solverIndex >= solverSolutionMoves.length) {
      stopSolverPlayback();
      Sound.playSolved();
      fireConfetti();
      return;
    }
    const dur = Number($('#solver-speed-range').value);
    const mv = solverSolutionMoves[solverIndex];
    solverIndex++;
    updateSolverPlayerUI();
    solverCube3D.enqueueMoves([mv], { duration: Math.max(110, dur - 40) }).then(() => {
      if (!solverPlaying) return;
      solverPlayTimer = setTimeout(runSolverPlayLoop, 45);
    });
  }

  function renderSolverStages() {
    const container = $('#solver-stages-container');
    if (solverStages.length === 0) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }
    container.hidden = false;
    let gIdx = 0;
    container.innerHTML = solverStages.map(st => {
      const chips = st.moves.map(m => {
        const html = `<button type="button" class="move-chip is-clickable" data-global-idx="${gIdx}">${m}</button>`;
        gIdx++;
        return html;
      }).join('');
      return `
        <div class="glass-card stage-card">
          <h3><span>${st.title}</span><span class="stat-pill">${st.moves.length} hamle</span></h3>
          <p>${st.description}</p>
          <div class="stage-moves">${chips}</div>
        </div>
      `;
    }).join('');

    $$('.move-chip', container).forEach(ch => {
      ch.addEventListener('click', () => {
        jumpSolverTo(Number(ch.dataset.globalIdx) + 1);
      });
    });
  }

  function computeSolution() {
    stopSolverPlayback();
    const errBox = $('#solver-error');
    errBox.hidden = true;

    const res = Solver.solve3x3(painterCube);
    if (!res.ok) {
      errBox.textContent = res.error;
      errBox.hidden = false;
      solverSolutionMoves = [];
      solverStages = [];
      solverIndex = 0;
      renderSolverStages();
      updateSolverPlayerUI();
      showToast(res.error, 'error');
      return;
    }

    if (res.alreadySolved) {
      solverSolutionMoves = [];
      solverStages = [];
      solverIndex = 0;
      renderSolverStages();
      updateSolverPlayerUI();
      showToast('Bu küp zaten çözülmüş durumda! ✨', 'success');
      return;
    }

    solverStartCube = painterCube.clone();
    solverCube3D.setCube(solverStartCube.clone());
    solverSolutionMoves = res.moves;
    solverStages = res.stages;
    solverIndex = 0;
    renderSolverStages();
    updateSolverPlayerUI();
    showToast(`Çözüm hazır! Toplam ${res.moveCount} hamle (${res.stages.length} aşama).`, 'success');
  }

  function importFromSimulatorAndSolve(autoRun = false) {
    if (simCube3D.cube.size !== 3) {
      showToast('Simülatör şu an 3×3 değil.', 'error');
      return;
    }
    painterCube = simCube3D.cube.clone();
    solverStartCube = painterCube.clone();
    painter.setCube(painterCube);
    solverCube3D.setCube(painterCube.clone());
    $('#solver-error').hidden = true;
    if (autoRun) computeSolution();
  }

  $('#solver-import-sim').addEventListener('click', () => {
    importFromSimulatorAndSolve(false);
    showToast('Simülatör durumu çözücüye aktarıldı.');
  });

  $('#solver-scramble').addEventListener('click', () => {
    stopSolverPlayback();
    painterCube = new Core.Cube(3);
    const sc = Core.generateScramble(3, 18);
    painterCube.applyMoves(sc);
    painter.setCube(painterCube);
    solverStartCube = painterCube.clone();
    solverCube3D.setCube(painterCube.clone());
    $('#solver-error').hidden = true;
    computeSolution();
  });

  $('#solver-reset-paint').addEventListener('click', () => {
    stopSolverPlayback();
    painterCube = new Core.Cube(3);
    solverStartCube = painterCube.clone();
    painter.setCube(painterCube);
    solverCube3D.setCube(painterCube.clone());
    solverSolutionMoves = [];
    solverStages = [];
    solverIndex = 0;
    $('#solver-error').hidden = true;
    renderSolverStages();
    updateSolverPlayerUI();
  });

  $('#solver-run').addEventListener('click', computeSolution);
  $('#solver-first').addEventListener('click', () => jumpSolverTo(0));
  $('#solver-prev').addEventListener('click', () => jumpSolverTo(solverIndex - 1, true));
  $('#solver-next').addEventListener('click', () => jumpSolverTo(solverIndex + 1, true));
  $('#solver-last').addEventListener('click', () => jumpSolverTo(solverSolutionMoves.length));
  $('#solver-play').addEventListener('click', () => {
    if (solverPlaying) {
      stopSolverPlayback();
    } else {
      if (solverIndex >= solverSolutionMoves.length) jumpSolverTo(0);
      solverPlaying = true;
      $('#solver-play-label').textContent = 'Durdur';
      runSolverPlayLoop();
    }
  });

  $('#solver-speed-range').addEventListener('input', (e) => {
    $('#solver-speed-label').textContent = `${e.target.value} ms`;
  });

  // ==================== 3. ZAMANLAYICI ====================
  const timer = new SpeedTimer({ onUpdate: () => renderTimerUI() });

  function renderTimerUI() {
    const pad = $('#timer-pad');
    const readout = $('#timer-readout');
    const statusText = $('#timer-status-text');

    pad.className = `glass-card timer-display-card state-${timer.state}`;
    $('#timer-scramble-text').textContent = timer.currentScramble.join(' ');
    $('#timer-inspection-toggle').checked = timer.useInspection;
    $('#timer-session-label').textContent = `${timer.size}×${timer.size} Oturumu`;

    $$('#timer-size-picker button').forEach(b => {
      b.classList.toggle('is-active', Number(b.dataset.size) === timer.size);
    });

    if (timer.state === 'running') {
      readout.textContent = formatMs(timer.elapsed);
      statusText.textContent = 'Durdurmak için herhangi bir tuşa veya ekrana dokun';
    } else if (timer.state === 'ready') {
      readout.textContent = '0.00';
      statusText.textContent = 'HAZIR! Başlamak için bırak';
    } else if (timer.state === 'holding') {
      readout.textContent = formatMs(timer.elapsed || 0);
      statusText.textContent = 'Hazırlanıyor... basılı tut';
    } else if (timer.state === 'holding-inspect') {
      readout.textContent = '15';
      statusText.textContent = 'İncelemeyi başlatmak için bırak';
    } else if (timer.state === 'inspecting') {
      if (timer.inspectRemaining <= -2) {
        readout.textContent = 'DNF';
        statusText.textContent = 'İnceleme süresi doldu! (DNF)';
      } else if (timer.inspectRemaining <= 0) {
        readout.textContent = '+2';
        statusText.textContent = '15sn aşıldı (+2 ceza) · Başlamak için basılı tut';
      } else {
        readout.textContent = Math.ceil(timer.inspectRemaining).toString();
        statusText.textContent = 'İnceleme süresi · Başlamak için Space tuşuna basılı tut';
      }
    } else {
      const stats = timer.getStats();
      if (timer.state === 'stopped' && stats.last) {
        readout.textContent = formatMs(stats.last.time, stats.last.penalty);
        statusText.textContent = 'Yeni çözüm için Space tuşuna (veya buraya) basılı tut';
      } else {
        readout.textContent = '0.00';
        statusText.textContent = timer.useInspection
          ? '15sn inceleme başlatmak için Space tuşuna bas'
          : 'Başlamak için Space tuşuna (veya buraya) basılı tut';
      }
    }

    const stats = timer.getStats();
    $('#stat-last').textContent = stats.last ? formatMs(stats.last.time, stats.last.penalty) : '—';
    $('#stat-best').textContent = stats.best !== null ? formatMs(stats.best) : '—';
    $('#stat-ao5').textContent = stats.ao5 === null ? '—' : (isFinite(stats.ao5) ? formatMs(stats.ao5) : 'DNF');
    $('#stat-ao12').textContent = stats.ao12 === null ? '—' : (isFinite(stats.ao12) ? formatMs(stats.ao12) : 'DNF');
    $('#stat-mean').textContent = stats.mean !== null ? formatMs(stats.mean) : '—';
    $('#stat-count').textContent = String(stats.count);

    const lastActions = $('#timer-last-actions');
    if (stats.last && timer.state !== 'running' && timer.state !== 'inspecting') {
      lastActions.hidden = false;
      $('#timer-last-plus2').classList.toggle('btn-accent', stats.last.penalty === '+2');
      $('#timer-last-dnf').classList.toggle('btn-accent', stats.last.penalty === 'DNF');
    } else {
      lastActions.hidden = true;
    }

    $('#timer-chart-container').innerHTML = timer.renderChartSVG();

    const list = timer.getSessionSolves();
    const wrap = $('#timer-history-wrap');
    if (list.length === 0) {
      wrap.innerHTML = '<p class="muted-text">Bu boyutta henüz kayıtlı çözüm yok.</p>';
    } else {
      wrap.innerHTML = `
        <table class="history-table">
          <thead><tr><th>#</th><th>Süre</th><th>İşlemler</th></tr></thead>
          <tbody>
            ${list.slice(0, 60).map((s, idx) => `
              <tr>
                <td>${list.length - idx}</td>
                <td class="history-time" title="${s.scramble}">${formatMs(s.time, s.penalty)}</td>
                <td>
                  <button class="history-pen-btn ${s.penalty === '+2' ? 'is-active' : ''}" data-act="p2" data-id="${s.id}">+2</button>
                  <button class="history-pen-btn ${s.penalty === 'DNF' ? 'is-active' : ''}" data-act="dnf" data-id="${s.id}">DNF</button>
                  <button class="history-pen-btn is-del" data-act="del" data-id="${s.id}" title="Sil">✕</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      $$('.history-pen-btn', wrap).forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.id;
          const act = btn.dataset.act;
          if (act === 'p2') timer.togglePenalty(id, '+2');
          else if (act === 'dnf') timer.togglePenalty(id, 'DNF');
          else if (act === 'del') timer.deleteSolve(id);
        });
      });
    }
  }

  $$('#timer-size-picker button').forEach(btn => {
    btn.addEventListener('click', () => timer.setSize(Number(btn.dataset.size)));
  });
  $('#timer-inspection-toggle').addEventListener('change', (e) => timer.setInspection(e.target.checked));
  $('#timer-new-scramble').addEventListener('click', () => timer.newScramble());
  $('#timer-copy-scramble').addEventListener('click', () => copyText(timer.currentScramble.join(' '), 'Karıştırma kopyalandı!'));
  $('#timer-send-to-sim').addEventListener('click', () => {
    const sc = timer.currentScramble.slice();
    $$('#sim-size-picker button').forEach(b => b.classList.toggle('is-active', Number(b.dataset.size) === timer.size));
    resetSim(timer.size);
    simLastScramble = sc.join(' ');
    simWasScrambled = true;
    $('#sim-scramble-text').textContent = simLastScramble;
    $('#sim-scramble-box').hidden = false;
    simCube3D.cube.applyMoves(sc);
    simCube3D.render();
    updateSimUI();
    switchTab('simulator');
    showToast('Karıştırma simülatöre yüklendi!', 'success');
  });

  // Dokunmatik / Fare ile zamanlayıcı
  const timerPad = $('#timer-pad');
  timerPad.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    timer.handlePressStart();
  });
  window.addEventListener('pointerup', () => {
    if (activeTab === 'timer' && timer.keyHeld) timer.handlePressEnd();
  });

  $('#timer-last-plus2').addEventListener('click', () => {
    const last = timer.getStats().last;
    if (last) timer.togglePenalty(last.id, '+2');
  });
  $('#timer-last-dnf').addEventListener('click', () => {
    const last = timer.getStats().last;
    if (last) timer.togglePenalty(last.id, 'DNF');
  });
  $('#timer-last-del').addEventListener('click', () => {
    const last = timer.getStats().last;
    if (last) timer.deleteSolve(last.id);
  });

  $('#timer-clear').addEventListener('click', () => {
    if (timer.getSessionSolves().length === 0) return;
    if (confirm(`${timer.size}×${timer.size} oturumundaki tüm kayıtlar silinsin mi?`)) {
      timer.clearSession();
      showToast('Oturum geçmişi temizlendi');
    }
  });

  $('#timer-export').addEventListener('click', () => {
    const blob = new Blob([timer.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rubiq-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Yedek dosyası indirildi!', 'success');
  });

  $('#timer-import').addEventListener('click', () => $('#timer-import-file').click());
  $('#timer-import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const count = timer.importJSON(reader.result);
        showToast(`${count} kayıt başarıyla içe aktarıldı!`, 'success');
      } catch (err) {
        showToast(err.message || 'Dosya okunamadı.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // ==================== 4. REHBER & ALGORİTMA KÜTÜPHANESİ ====================
  const FAV_KEY = 'rubiq_fav_algs';
  let favAlgs = new Set();
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) favAlgs = new Set(JSON.parse(raw));
  } catch (_) {}

  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favAlgs))); } catch (_) {}
  }

  let currentDemo = {
    title: 'Sexy Move (Temel Tetik)',
    alg: "R U R' U'",
    desc: 'Hız küpünün en sık kullanılan temel hareket dizisi.',
    startFromSolved: false
  };

  guideCube3D = new Cube3D('#guide-cube-container', {
    size: 3,
    style: savedStyle,
    animSpeed: 320,
    interactionMode: 'orbit',
    showLabels: true
  });

  function loadAndPlayDemo(title, alg, desc, startFromSolved = false) {
    currentDemo = { title, alg, desc, startFromSolved };
    $('#guide-demo-title').textContent = title;
    $('#guide-demo-alg').textContent = alg;
    $('#guide-demo-desc').textContent = desc;

    guideCube3D.stopQueue();
    guideCube3D.cube.reset();
    if (!startFromSolved) {
      guideCube3D.cube.applyMoves(Core.invertMoves(alg));
    }
    guideCube3D.render();
    setTimeout(() => {
      guideCube3D.enqueueMoves(Core.parseMoves(alg), { duration: 300 });
    }, 240);
  }

  $('#guide-demo-play').addEventListener('click', () => {
    loadAndPlayDemo(currentDemo.title, currentDemo.alg, currentDemo.desc, currentDemo.startFromSolved);
  });
  $('#guide-demo-reset').addEventListener('click', () => {
    guideCube3D.stopQueue();
    guideCube3D.cube.reset();
    guideCube3D.render();
  });
  $('#guide-demo-to-sim').addEventListener('click', () => {
    switchTab('simulator');
    setTimeout(() => {
      simCube3D.enqueueMoves(Core.parseMoves(currentDemo.alg));
    }, 180);
  });

  // Başlangıç (7 Adım)
  $('#guide-panel-beginner').innerHTML = Data.BEGINNER_STEPS.map(s => `
    <div class="glass-card guide-step-card">
      <div class="guide-step-head">
        <span class="step-num">${s.step}</span>
        <h3>${s.title}</h3>
      </div>
      <p>${s.summary}</p>
      <ul class="guide-tips">
        ${s.tips.map(t => `<li>${t}</li>`).join('')}
      </ul>
      <div class="guide-alg-row">
        <div>
          <span class="muted-text">${s.algLabel}: </span>
          <code>${s.alg}</code>
        </div>
        <button class="btn btn-soft btn-sm js-demo-btn" data-title="${s.title}" data-alg="${s.alg}" data-desc="${s.summary}">3D'de Göster</button>
      </div>
    </div>
  `).join('');

  // Notasyon
  $('#guide-panel-notation').innerHTML = `
    <div class="notation-grid">
      ${Data.NOTATIONS.map(n => `
        <div class="glass-card notation-card">
          <div class="notation-symbol">${n.symbol}</div>
          <h3>${n.title}</h3>
          <p>${n.desc}</p>
          <button class="btn btn-soft btn-sm js-demo-btn" data-solved="1" data-title="${n.symbol} · ${n.title}" data-alg="${n.move}" data-desc="${n.desc}">3D'de Dene</button>
        </div>
      `).join('')}
    </div>
  `;

  // Sözlük
  $('#guide-panel-glossary').innerHTML = `
    <div class="glossary-grid">
      ${Data.GLOSSARY.map(g => `
        <div class="glass-card glossary-card">
          <h3>${g.term}</h3>
          <p>${g.def}</p>
        </div>
      `).join('')}
    </div>
  `;

  // CFOP Algoritmaları Filtre & Render
  let algCatFilter = 'ALL';
  function renderAlgCards() {
    const q = ($('#alg-search').value || '').trim().toLowerCase();
    const list = Data.ALGORITHMS.filter(a => {
      if (algCatFilter === 'FAV' && !favAlgs.has(a.id)) return false;
      if (algCatFilter !== 'ALL' && algCatFilter !== 'FAV' && a.category !== algCatFilter) return false;
      if (q) {
        const hay = `${a.name} ${a.alg} ${a.desc} ${a.category} ${a.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const grid = $('#alg-cards-grid');
    if (list.length === 0) {
      grid.innerHTML = '<div class="glass-card panel-card muted-text">Eşleşen algoritma bulunamadı.</div>';
      return;
    }

    grid.innerHTML = list.map(a => {
      const isFav = favAlgs.has(a.id);
      return `
        <div class="glass-card alg-card">
          <div class="alg-card-head">
            <h3>${a.name}</h3>
            <button class="fav-btn ${isFav ? 'is-fav' : ''}" data-fav-id="${a.id}" title="Favorilere ekle/çıkar">${isFav ? '★' : '☆'}</button>
          </div>
          <div class="alg-badges">
            <span class="cat-badge">${a.category}</span>
            <span class="diff-badge">${a.difficulty}</span>
          </div>
          <div class="alg-code-block">${a.alg}</div>
          <p>${a.desc}</p>
          <div class="btn-group">
            <button class="btn btn-primary btn-sm js-demo-btn" data-title="${a.name}" data-alg="${a.alg}" data-desc="${a.desc}">3D'de Göster</button>
            <button class="btn btn-soft btn-sm js-copy-btn" data-copy="${a.alg}">Kopyala</button>
          </div>
        </div>
      `;
    }).join('');

    $$('.fav-btn', grid).forEach(b => {
      b.addEventListener('click', () => {
        const id = b.dataset.favId;
        if (favAlgs.has(id)) favAlgs.delete(id);
        else favAlgs.add(id);
        saveFavs();
        renderAlgCards();
      });
    });
  }
  renderAlgCards();

  $('#alg-search').addEventListener('input', renderAlgCards);
  $$('#alg-category-filter button').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('#alg-category-filter button').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      algCatFilter = btn.dataset.cat;
      renderAlgCards();
    });
  });

  // Guide alt sekmeleri
  $$('#guide-subtabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('#guide-subtabs button').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const sub = btn.dataset.sub;
      $$('.guide-subpanel').forEach(p => p.classList.toggle('is-active', p.id === `guide-panel-${sub}`));
    });
  });

  // Delege demo ve kopyala butonları
  $('#tab-guide').addEventListener('click', (e) => {
    const demoBtn = e.target.closest('.js-demo-btn');
    if (demoBtn) {
      loadAndPlayDemo(
        demoBtn.dataset.title,
        demoBtn.dataset.alg,
        demoBtn.dataset.desc,
        demoBtn.dataset.solved === '1'
      );
      return;
    }
    const copyBtn = e.target.closest('.js-copy-btn');
    if (copyBtn) copyText(copyBtn.dataset.copy, 'Algoritma kopyalandı!');
  });

  // ==================== GENEL KLAVYE KISAYOLLARI ====================
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!shortcutsModal.hidden) {
        shortcutsModal.hidden = true;
        return;
      }
      if (activeTab === 'timer') {
        timer.resetAllStates();
      }
      return;
    }

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;

    // Zamanlayıcı sekmesinde Space veya çalışırken herhangi bir tuş
    if (activeTab === 'timer') {
      if (timer.state === 'running') {
        e.preventDefault();
        timer.handlePressStart();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) timer.handlePressStart();
        return;
      }
    }

    // Simülatör kısayolları
    if (activeTab === 'simulator') {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        $('#sim-undo').click();
        return;
      }
      const k = e.key.toUpperCase();
      if (['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S'].includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        simCube3D.enqueueMoves([e.shiftKey ? `${k}'` : k]);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (activeTab === 'timer' && e.code === 'Space') {
      e.preventDefault();
      timer.handlePressEnd();
    }
  });

  // ==================== 5. SATRANÇ BOTU ====================
  const chessUI = window.RubiQChessUI
    ? new window.RubiQChessUI({
        onToast: (msg, type) => showToast(msg, type),
        onWin: () => fireConfetti()
      })
    : null;

  // ==================== BAŞLATMA ====================
  updateSimUI();
  updateSolverPlayerUI();
  renderTimerUI();

  const initialHash = location.hash.replace('#', '');
  if (['simulator', 'solver', 'timer', 'guide', 'chess'].includes(initialHash)) {
    switchTab(initialHash);
  }
})();
