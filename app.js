/**
 * LCS CODEBREAKER
 * Longest Common Subsequence (LCS) 2D Dynamic Programming Game & Visualizer
 */

// ============================================================================
// Web Audio API Synthesizer (Zero external audio dependencies)
// ============================================================================
class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.08, type = 'triangle', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playSelect() {
    this.tone(540, 0.05, 'square', 0.04);
  }

  playMatch(step = 0) {
    const base = 440 * Math.pow(1.06, step);
    this.tone(base, 0.09, 'triangle', 0.09, 0);
    this.tone(base * 1.5, 0.13, 'triangle', 0.08, 0.05);
  }

  playError() {
    this.tone(150, 0.14, 'sawtooth', 0.07, 0);
    this.tone(120, 0.14, 'sawtooth', 0.07, 0.07);
  }

  playStep(dpVal) {
    const freq = 260 + dpVal * 42;
    this.tone(freq, 0.045, 'sine', 0.035);
  }

  playBacktrackMatch() {
    this.tone(660, 0.09, 'triangle', 0.07, 0);
    this.tone(880, 0.12, 'sine', 0.06, 0.04);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.18, 'triangle', 0.09, idx * 0.08);
    });
  }
}

// ============================================================================
// Puzzle Generator
// ============================================================================
const PRESET_PAIRS = {
  rookie: [
    ['ALPHA', 'ALOHA'],
    ['CIPHER', 'SPHERE'],
    ['SIGNAL', 'SINGLE'],
    ['VECTOR', 'SECTOR'],
    ['MATRIX', 'METRIC'],
    ['BEACON', 'BACON'],
  ],
  agent: [
    ['TRANSMIT', 'TERMINAL'],
    ['PROTOCOL', 'PORTABLE'],
    ['SEQUENCE', 'CONQUEST'],
    ['ENCRYPT', 'DECRYPT'],
    ['PHOSPHOR', 'PROPHETS'],
    ['OVERRIDE', 'PROVIDES'],
  ],
  master: [
    ['SUBSEQUENCE', 'CONSEQUENCE'],
    ['CRYPTOGRAM', 'ALGORITHMS'],
    ['TELEMETRY', 'ELEMENTARY'],
    ['CALIBRATE', 'CELEBRATE'],
    ['INTERCEPT', 'PERCEPTION'],
  ],
};

function generatePuzzle(difficulty) {
  const pool = PRESET_PAIRS[difficulty] || PRESET_PAIRS.rookie;
  // 70% curated meaningful cipher pairs, 30% procedural overlapping strings
  if (Math.random() < 0.7) {
    const pair = pool[Math.floor(Math.random() * pool.length)];
    return { a: pair[0], b: pair[1] };
  }
  const lengths = { rookie: 6, agent: 8, master: 10 };
  const len = lengths[difficulty] || 6;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  const coreLen = Math.max(2, Math.floor(len * 0.45));
  let core = '';
  for (let i = 0; i < coreLen; i++) {
    core += alphabet[Math.floor(Math.random() * 12)];
  }
  const weave = (targetLen) => {
    const chars = core.split('');
    while (chars.length < targetLen) {
      const pos = Math.floor(Math.random() * (chars.length + 1));
      const ch = alphabet[Math.floor(Math.random() * 16)];
      chars.splice(pos, 0, ch);
    }
    return chars.join('');
  };
  return { a: weave(len), b: weave(len) };
}

// ============================================================================
// Core LCS Dynamic Programming Engine
// ============================================================================
function computeFullLCS(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  const dir = Array.from({ length: m + 1 }, () => Array(n + 1).fill(''));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
        dir[i][j] = 'diag';
      } else if (dp[i - 1][j] >= dp[i][j - 1]) {
        dp[i][j] = dp[i - 1][j];
        dir[i][j] = 'up';
      } else {
        dp[i][j] = dp[i][j - 1];
        dir[i][j] = 'left';
      }
    }
  }

  // Reconstruct one optimal backtrack path & alignment
  const path = [];
  const matches = [];
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    path.push({ i, j, dir: dir[i][j] });
    if (dir[i][j] === 'diag') {
      matches.unshift({ i: i - 1, j: j - 1, char: a[i - 1] });
      i--;
      j--;
    } else if (dir[i][j] === 'up') {
      i--;
    } else {
      j--;
    }
  }
  path.push({ i, j, dir: 'start' });

  return { dp, dir, optimalLength: dp[m][n], path, matches };
}

// ============================================================================
// Game State & DOM References
// ============================================================================
const audio = new RetroAudio();

const dom = {
  streamA: document.getElementById('stream-a'),
  streamB: document.getElementById('stream-b'),
  lenA: document.getElementById('len-a'),
  lenB: document.getElementById('len-b'),
  decodedOutput: document.getElementById('decoded-output'),
  decodedModeLabel: document.getElementById('decoded-mode-label'),
  statusBadge: document.getElementById('status-badge'),
  hudLcs: document.getElementById('hud-lcs'),
  hudSteps: document.getElementById('hud-steps'),
  hudCell: document.getElementById('hud-cell'),
  hudRule: document.getElementById('hud-rule'),
  hudScore: document.getElementById('hud-score'),
  alignmentView: document.getElementById('alignment-view'),
  terminalLog: document.getElementById('terminal-log'),
  inspectorDetail: document.getElementById('inspector-detail'),
  canvas: document.getElementById('dp-canvas'),
  canvasWrapper: document.getElementById('canvas-wrapper'),
  btnNew: document.getElementById('btn-new'),
  btnMute: document.getElementById('btn-mute'),
  btnUndo: document.getElementById('btn-undo'),
  btnHint: document.getElementById('btn-hint'),
  btnReset: document.getElementById('btn-reset'),
  btnStep: document.getElementById('btn-step'),
  btnAutosolve: document.getElementById('btn-autosolve'),
  selectSpeed: document.getElementById('select-speed'),
  customForm: document.getElementById('custom-form'),
  inputA: document.getElementById('input-a'),
  inputB: document.getElementById('input-b'),
  diffBtns: document.querySelectorAll('.diff-btn'),
};

const state = {
  difficulty: 'rookie',
  strA: '',
  strB: '',
  solution: null,

  // Manual play state
  selectedA: null,
  selectedB: null,
  manualMatches: [], // [{ i, j, char }]
  hintPair: null,
  errorTimer: null,
  cracked: false,

  // Gamification
  score: 0,
  streak: 0,

  // DP Visualizer state
  dpGrid: [],
  dirGrid: [],
  filledCount: 0, // 0 .. m*n
  backtrackIdx: 0, // 0 .. solution.path.length
  phase: 'idle', // 'idle' | 'filling' | 'backtracking' | 'done'
  autoTimer: null,
  activeCell: null, // { i, j }
  hoverCell: null, // { i, j }

  // Canvas animation & particles
  particles: [],
  cellGlows: new Map(), // "i,j" -> intensity 0..1
  layout: {
    cellSize: 38,
    originX: 48,
    originY: 48,
    dpr: 1,
  },
};

// ============================================================================
// Initialization & Puzzle Loading
// ============================================================================
function loadPuzzle(a, b) {
  stopAutoSolve();
  state.strA = a.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  state.strB = b.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (!state.strA) state.strA = 'ALPHA';
  if (!state.strB) state.strB = 'ALOHA';

  state.solution = computeFullLCS(state.strA, state.strB);
  resetProgress(false);
}

function resetProgress(keepAuto = false) {
  if (!keepAuto) stopAutoSolve();
  const m = state.strA.length;
  const n = state.strB.length;

  state.selectedA = null;
  state.selectedB = null;
  state.manualMatches = [];
  state.hintPair = null;
  state.cracked = false;

  state.dpGrid = Array.from({ length: m + 1 }, () => Array(n + 1).fill(null));
  state.dirGrid = Array.from({ length: m + 1 }, () => Array(n + 1).fill(''));
  for (let i = 0; i <= m; i++) state.dpGrid[i][0] = 0;
  for (let j = 0; j <= n; j++) state.dpGrid[0][j] = 0;

  state.filledCount = 0;
  state.backtrackIdx = 0;
  state.phase = 'idle';
  state.activeCell = null;
  state.cellGlows.clear();

  dom.alignmentView.textContent = 'Press STEP or AUTO-SOLVE to trace DP backtrack...';
  setStatus('AWAITING INPUT', 'amber');
  setLog('Select matching characters in SIGNAL_A and SIGNAL_B, or step through the 2D DP matrix.');
  renderAll();
}

function setStatus(text, tone = 'amber') {
  dom.statusBadge.textContent = text;
  const colors = {
    amber: 'text-[#ffb000] border-[#3d3210]',
    green: 'text-[#4ade80] border-[#4ade80]',
    red: 'text-[#ff4d4d] border-[#ff4d4d]',
  };
  dom.statusBadge.className = `rounded border bg-[#141910] px-2 py-0.5 text-[11px] font-semibold ${colors[tone] || colors.amber}`;
}

function setLog(msg) {
  dom.terminalLog.textContent = msg;
}

// ============================================================================
// Manual Cipher-Cracking Logic
// ============================================================================
function getLastMatchedIndices() {
  if (state.manualMatches.length === 0) return { lastI: -1, lastJ: -1 };
  const last = state.manualMatches[state.manualMatches.length - 1];
  return { lastI: last.i, lastJ: last.j };
}

function handleCharClick(stream, idx) {
  if (state.cracked) return;
  const { lastI, lastJ } = getLastMatchedIndices();

  if (stream === 'A' && idx <= lastI) {
    triggerError('ORDER VIOLATION: Choose a character after the last matched index in SIGNAL_A.');
    return;
  }
  if (stream === 'B' && idx <= lastJ) {
    triggerError('ORDER VIOLATION: Choose a character after the last matched index in SIGNAL_B.');
    return;
  }

  state.hintPair = null;

  if (stream === 'A') {
    state.selectedA = state.selectedA === idx ? null : idx;
  } else {
    state.selectedB = state.selectedB === idx ? null : idx;
  }

  audio.playSelect();

  if (state.selectedA !== null && state.selectedB !== null) {
    const chA = state.strA[state.selectedA];
    const chB = state.strB[state.selectedB];
    if (chA === chB) {
      // Valid match!
      const match = { i: state.selectedA, j: state.selectedB, char: chA };
      state.manualMatches.push(match);
      state.selectedA = null;
      state.selectedB = null;

      // Light up corresponding DP cell (i+1, j+1)
      const ci = match.i + 1;
      const cj = match.j + 1;
      state.cellGlows.set(`${ci},${cj}`, 1.0);
      spawnCellParticles(ci, cj, '#4ade80', 14);
      audio.playMatch(state.manualMatches.length - 1);

      setLog(`MATCH LOCKED: '${chA}' at A[${match.i}] ↔ B[${match.j}]`);
      checkManualVictory();
    } else {
      triggerError(`MISMATCH: '${chA}' ≠ '${chB}'. Select identical characters.`);
      state.selectedA = null;
      state.selectedB = null;
    }
  }

  renderStreams();
  updateHUD();
}

function triggerError(message) {
  audio.playError();
  setStatus('SIGNAL ERROR', 'red');
  setLog(message);
  if (state.errorTimer) clearTimeout(state.errorTimer);
  state.errorTimer = setTimeout(() => {
    if (!state.cracked) setStatus('ACTIVE TRACE', 'amber');
  }, 900);
}

function checkManualVictory() {
  const optLen = state.solution.optimalLength;
  if (state.manualMatches.length === optLen) {
    state.cracked = true;
    const bonus = optLen * 100 + (state.difficulty === 'master' ? 150 : state.difficulty === 'agent' ? 75 : 25);
    state.score += bonus;
    state.streak += 1;
    setStatus('CIPHER CRACKED', 'green');
    setLog(`CIPHER CRACKED! Optimal LCS length ${optLen} achieved (+${bonus} PTS).`);
    audio.playVictory();
    // Celebratory burst across matched cells
    state.manualMatches.forEach((m) => spawnCellParticles(m.i + 1, m.j + 1, '#ffb000', 18));
  } else {
    setStatus('ACTIVE TRACE', 'amber');
  }
}

function undoLastMatch() {
  if (state.manualMatches.length === 0 || state.cracked) return;
  const removed = state.manualMatches.pop();
  state.selectedA = null;
  state.selectedB = null;
  state.hintPair = null;
  audio.playSelect();
  setLog(`UNDO: Removed '${removed.char}' at (${removed.i}, ${removed.j}).`);
  renderStreams();
  updateHUD();
}

function showHint() {
  if (state.cracked) return;
  const { lastI, lastJ } = getLastMatchedIndices();
  // Find first optimal match strictly after (lastI, lastJ), or compute remaining LCS
  const subA = state.strA.slice(lastI + 1);
  const subB = state.strB.slice(lastJ + 1);
  const subSol = computeFullLCS(subA, subB);
  if (subSol.matches.length === 0) {
    triggerError('NO OPTIMAL REMAINING MATCHES: Try UNDO [Z] to backtrack.');
    return;
  }
  const next = subSol.matches[0];
  state.hintPair = { i: lastI + 1 + next.i, j: lastJ + 1 + next.j };
  audio.playSelect();
  setLog(`HINT: Match '${next.char}' at A[${state.hintPair.i}] ↔ B[${state.hintPair.j}].`);
  renderStreams();
}

// ============================================================================
// DP Matrix Step & Auto-Solve Engine
// ============================================================================
function stepDP() {
  const m = state.strA.length;
  const n = state.strB.length;
  const totalCells = m * n;

  if (state.phase === 'done') return false;

  if (state.filledCount < totalCells) {
    state.phase = 'filling';
    const idx = state.filledCount;
    const i = Math.floor(idx / n) + 1;
    const j = (idx % n) + 1;

    const val = state.solution.dp[i][j];
    const dir = state.solution.dir[i][j];
    state.dpGrid[i][j] = val;
    state.dirGrid[i][j] = dir;
    state.activeCell = { i, j };
    state.filledCount++;
    state.cellGlows.set(`${i},${j}`, 1.0);

    audio.playStep(val);
    if (dir === 'diag') {
      spawnCellParticles(i, j, '#4ade80', 8);
    }

    if (state.filledCount === totalCells) {
      state.phase = 'backtracking';
      setLog('DP Matrix complete! Stepping through diagonal backtrack path...');
    }
    updateHUD();
    return true;
  }

  // Backtracking phase
  if (state.backtrackIdx < state.solution.path.length) {
    state.phase = 'backtracking';
    const node = state.solution.path[state.backtrackIdx];
    state.activeCell = { i: node.i, j: node.j };
    state.cellGlows.set(`${node.i},${node.j}`, 1.0);

    if (node.dir === 'diag') {
      audio.playBacktrackMatch();
      spawnCellParticles(node.i, node.j, '#ffd166', 14);
    } else {
      audio.playStep(state.dpGrid[node.i][node.j] || 0);
    }

    state.backtrackIdx++;
    updateAlignmentView();

    if (state.backtrackIdx >= state.solution.path.length) {
      state.phase = 'done';
      stopAutoSolve();
      setStatus('DP SOLVED', 'green');
      setLog(`BACKTRACK COMPLETE: Optimal LCS "${state.solution.matches.map((x) => x.char).join('')}" (len ${state.solution.optimalLength}).`);
      audio.playVictory();
    }
    updateHUD();
    return true;
  }

  return false;
}

function toggleAutoSolve() {
  if (state.autoTimer) {
    stopAutoSolve();
    return;
  }
  if (state.phase === 'done') {
    resetProgress(true);
  }
  dom.btnAutosolve.textContent = '[SPACE] PAUSE';
  const delay = Number(dom.selectSpeed.value) || 110;
  state.autoTimer = setInterval(() => {
    const advanced = stepDP();
    if (!advanced) stopAutoSolve();
  }, delay);
}

function stopAutoSolve() {
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
  }
  dom.btnAutosolve.textContent = '[SPACE] AUTO-SOLVE';
}

function updateAlignmentView() {
  // Build alignment from the solved path so far
  const a = state.strA;
  const b = state.strB;
  const revealedNodes = state.solution.path.slice(0, state.backtrackIdx);
  if (revealedNodes.length === 0) return;

  let alignA = '';
  let alignM = '';
  let alignB = '';

  for (let k = 0; k < revealedNodes.length; k++) {
    const node = revealedNodes[k];
    if (node.i === 0 && node.j === 0) continue;
    if (node.dir === 'diag') {
      alignA = a[node.i - 1] + alignA;
      alignM = '|' + alignM;
      alignB = b[node.j - 1] + alignB;
    } else if (node.dir === 'up') {
      alignA = a[node.i - 1] + alignA;
      alignM = ' ' + alignM;
      alignB = '-' + alignB;
    } else if (node.dir === 'left') {
      alignA = '-' + alignA;
      alignM = ' ' + alignM;
      alignB = b[node.j - 1] + alignB;
    }
  }

  dom.alignmentView.textContent = `A: ${alignA}\n   ${alignM}\nB: ${alignB}`;
}

// ============================================================================
// DOM Rendering
// ============================================================================
function renderStreams() {
  const { lastI, lastJ } = getLastMatchedIndices();
  const matchedA = new Set(state.manualMatches.map((m) => m.i));
  const matchedB = new Set(state.manualMatches.map((m) => m.j));

  const buildStream = (el, str, streamName, selectedIdx, matchedSet, lastMatchedIdx, otherSelectedIdx, otherStr) => {
    el.innerHTML = '';
    for (let idx = 0; idx < str.length; idx++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'char-tile';
      if (matchedSet.has(idx)) {
        btn.classList.add('tile-matched', 'tile-locked');
      } else if (idx <= lastMatchedIdx) {
        btn.classList.add('tile-past');
      } else if (selectedIdx === idx) {
        btn.classList.add('tile-selected');
      } else if (
        otherSelectedIdx !== null &&
        otherStr[otherSelectedIdx] === str[idx] &&
        idx > lastMatchedIdx
      ) {
        btn.classList.add('tile-candidate');
      }

      if (
        state.hintPair &&
        ((streamName === 'A' && state.hintPair.i === idx) ||
          (streamName === 'B' && state.hintPair.j === idx))
      ) {
        btn.classList.add('tile-hint');
      }

      btn.innerHTML = `<span>${str[idx]}</span><span class="tile-idx">${idx}</span>`;
      btn.addEventListener('click', () => handleCharClick(streamName, idx));
      el.appendChild(btn);
    }
  };

  buildStream(dom.streamA, state.strA, 'A', state.selectedA, matchedA, lastI, state.selectedB, state.strB);
  buildStream(dom.streamB, state.strB, 'B', state.selectedB, matchedB, lastJ, state.selectedA, state.strA);

  dom.lenA.textContent = `LEN: ${state.strA.length}`;
  dom.lenB.textContent = `LEN: ${state.strB.length}`;

  if (state.manualMatches.length > 0) {
    dom.decodedOutput.textContent = state.manualMatches.map((m) => m.char).join('');
    dom.decodedModeLabel.textContent = 'MANUAL TRACE';
  } else if (state.phase === 'done') {
    dom.decodedOutput.textContent = state.solution.matches.map((m) => m.char).join('') || '∅';
    dom.decodedModeLabel.textContent = 'DP OPTIMAL';
  } else {
    dom.decodedOutput.textContent = '_';
    dom.decodedModeLabel.textContent = 'MANUAL TRACE';
  }
}

function updateHUD() {
  const m = state.strA.length;
  const n = state.strB.length;
  const opt = state.solution.optimalLength;

  dom.hudLcs.textContent = `${state.manualMatches.length} / ${opt}`;
  dom.hudSteps.textContent = `${state.filledCount} / ${m * n}`;
  dom.hudScore.textContent = `${String(state.score).padStart(4, '0')} // x${state.streak}`;

  const inspect = state.hoverCell || state.activeCell;
  if (inspect) {
    const { i, j } = inspect;
    dom.hudCell.textContent = `(${i}, ${j})`;
    const val = state.dpGrid[i]?.[j];
    const dir = state.dirGrid[i]?.[j];
    if (i === 0 || j === 0) {
      dom.hudRule.textContent = 'BASE CASE = 0';
      dom.inspectorDetail.textContent = `dp[${i}][${j}] = 0 (Boundary)`;
    } else if (val !== null && val !== undefined) {
      const chA = state.strA[i - 1];
      const chB = state.strB[j - 1];
      if (dir === 'diag') {
        dom.hudRule.textContent = `MATCH '${chA}' ↖ +1`;
        dom.inspectorDetail.textContent = `A[${i - 1}]='${chA}' == B[${j - 1}]='${chB}' → dp[${i - 1}][${j - 1}]+1 = ${val}`;
      } else {
        const src = dir === 'up' ? `dp[${i - 1}][${j}]` : `dp[${i}][${j - 1}]`;
        dom.hudRule.textContent = `MAX(${dir === 'up' ? '↑' : '←'}) = ${val}`;
        dom.inspectorDetail.textContent = `'${chA}' ≠ '${chB}' → max(↑, ←) via ${src} = ${val}`;
      }
    } else {
      dom.hudRule.textContent = 'UNCOMPUTED';
      dom.inspectorDetail.textContent = `Cell (${i}, ${j}) pending`;
    }
  } else {
    dom.hudCell.textContent = '(-, -)';
    dom.hudRule.textContent = 'READY';
    dom.inspectorDetail.textContent = 'HOVER MATRIX';
  }
}

function renderAll() {
  renderStreams();
  updateHUD();
  resizeCanvas();
}

// ============================================================================
// 2D DP Matrix Canvas Renderer & 60fps Loop
// ============================================================================
function resizeCanvas() {
  const m = state.strA.length;
  const n = state.strB.length;
  const cols = n + 2; // header + 0..n
  const rows = m + 2; // header + 0..m

  const rect = dom.canvasWrapper.getBoundingClientRect();
  const availW = Math.max(280, rect.width - 16);
  const availH = Math.max(280, rect.height - 16);

  const cellSize = Math.floor(Math.min(46, Math.max(24, Math.min(availW / cols, availH / rows))));
  const width = cols * cellSize;
  const height = rows * cellSize;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  dom.canvas.width = width * dpr;
  dom.canvas.height = height * dpr;
  dom.canvas.style.width = `${width}px`;
  dom.canvas.style.height = `${height}px`;

  state.layout = { cellSize, originX: cellSize, originY: cellSize, dpr };
}

function spawnCellParticles(i, j, color, count = 10) {
  const { cellSize, originX, originY } = state.layout;
  const cx = originX + j * cellSize + cellSize / 2;
  const cy = originY + i * cellSize + cellSize / 2;
  for (let k = 0; k < count; k++) {
    const angle = (Math.PI * 2 * k) / count + Math.random() * 0.4;
    const speed = 0.8 + Math.random() * 2.2;
    state.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.0,
      color,
      size: 2 + Math.random() * 2,
    });
  }
}

function drawMatrix() {
  const ctx = dom.canvas.getContext('2d');
  const { cellSize, originX, originY, dpr } = state.layout;
  const m = state.strA.length;
  const n = state.strB.length;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, dom.canvas.width / dpr, dom.canvas.height / dpr);

  // Build quick lookup for backtrack path revealed so far
  const backtrackSet = new Set();
  const backtrackDiagSet = new Set();
  for (let k = 0; k < state.backtrackIdx; k++) {
    const node = state.solution.path[k];
    backtrackSet.add(`${node.i},${node.j}`);
    if (node.dir === 'diag') backtrackDiagSet.add(`${node.i},${node.j}`);
  }

  // Manual match cells
  const manualSet = new Set(state.manualMatches.map((x) => `${x.i + 1},${x.j + 1}`));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Column headers (B)
  for (let j = 0; j <= n; j++) {
    const x = originX + j * cellSize;
    ctx.fillStyle = '#12160e';
    ctx.fillRect(x + 1, 1, cellSize - 2, cellSize - 2);
    ctx.font = `600 ${Math.max(12, Math.floor(cellSize * 0.42))}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = j === 0 ? '#785c1e' : '#ffd166';
    ctx.fillText(j === 0 ? '∅' : state.strB[j - 1], x + cellSize / 2, cellSize / 2);
  }

  // Row headers (A)
  for (let i = 0; i <= m; i++) {
    const y = originY + i * cellSize;
    ctx.fillStyle = '#12160e';
    ctx.fillRect(1, y + 1, cellSize - 2, cellSize - 2);
    ctx.font = `600 ${Math.max(12, Math.floor(cellSize * 0.42))}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = i === 0 ? '#785c1e' : '#ffd166';
    ctx.fillText(i === 0 ? '∅' : state.strA[i - 1], cellSize / 2, y + cellSize / 2);
  }

  // Corner label
  ctx.fillStyle = '#594718';
  ctx.font = `600 ${Math.max(10, Math.floor(cellSize * 0.28))}px "IBM Plex Mono", monospace`;
  ctx.fillText('DP', cellSize / 2, cellSize / 2);

  // Matrix cells (0..m, 0..n)
  for (let i = 0; i <= m; i++) {
    for (let j = 0; j <= n; j++) {
      const x = originX + j * cellSize;
      const y = originY + i * cellSize;
      const key = `${i},${j}`;
      const val = state.dpGrid[i]?.[j];
      const dir = state.dirGrid[i]?.[j];

      const isActive = state.activeCell && state.activeCell.i === i && state.activeCell.j === j;
      const isHover = state.hoverCell && state.hoverCell.i === i && state.hoverCell.j === j;
      const inBacktrack = backtrackSet.has(key);
      const isBacktrackDiag = backtrackDiagSet.has(key);
      const isManual = manualSet.has(key);
      const glow = state.cellGlows.get(key) || 0;

      // Cell background
      let bg = '#0b0e08';
      if (isBacktrackDiag || isManual) bg = 'rgba(74, 222, 128, 0.2)';
      else if (inBacktrack) bg = 'rgba(255, 176, 0, 0.16)';
      else if (val !== null) bg = '#12170e';

      ctx.fillStyle = bg;
      ctx.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2);

      if (glow > 0.02) {
        ctx.fillStyle = `rgba(255, 209, 102, ${glow * 0.35})`;
        ctx.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
        state.cellGlows.set(key, glow * 0.9);
      } else if (glow > 0) {
        state.cellGlows.delete(key);
      }

      // Cell border
      ctx.lineWidth = isActive || isHover ? 2 : 1;
      ctx.strokeStyle = isActive
        ? '#ffd166'
        : isHover
          ? '#ffb000'
          : isBacktrackDiag || isManual
            ? '#4ade80'
            : inBacktrack
              ? '#ffb000'
              : '#2b240c';
      ctx.strokeRect(x + 1, y + 1, cellSize - 2, cellSize - 2);

      // Direction arrow indicator
      if (dir) {
        ctx.font = `${Math.max(9, Math.floor(cellSize * 0.28))}px "IBM Plex Mono", monospace`;
        ctx.fillStyle = dir === 'diag' ? '#4ade80' : '#996900';
        const arrow = dir === 'diag' ? '↖' : dir === 'up' ? '↑' : '←';
        ctx.fillText(arrow, x + cellSize * 0.24, y + cellSize * 0.25);
      }

      // Cell value
      if (val !== null && val !== undefined) {
        ctx.font = `600 ${Math.max(12, Math.floor(cellSize * 0.42))}px "IBM Plex Mono", monospace`;
        ctx.fillStyle = isBacktrackDiag || isManual ? '#4ade80' : i === 0 || j === 0 ? '#785c1e' : '#ffb000';
        ctx.fillText(String(val), x + cellSize * 0.54, y + cellSize * 0.56);
      }
    }
  }

  // Particles
  for (let p = state.particles.length - 1; p >= 0; p--) {
    const pt = state.particles[p];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.life -= 0.032;
    if (pt.life <= 0) {
      state.particles.splice(p, 1);
      continue;
    }
    ctx.globalAlpha = pt.life;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
  requestAnimationFrame(drawMatrix);
}

// ============================================================================
// Event Listeners & Keyboard Shortcuts
// ============================================================================
function setupEvents() {
  dom.diffBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      dom.diffBtns.forEach((b) => b.classList.remove('active-diff'));
      btn.classList.add('active-diff');
      state.difficulty = btn.dataset.diff;
      const p = generatePuzzle(state.difficulty);
      loadPuzzle(p.a, p.b);
    });
  });

  dom.btnNew.addEventListener('click', () => {
    audio.playSelect();
    const p = generatePuzzle(state.difficulty);
    loadPuzzle(p.a, p.b);
  });

  dom.btnMute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    dom.btnMute.textContent = audio.muted ? '🔇 SFX: OFF' : '🔊 SFX: ON';
    dom.btnMute.setAttribute('aria-pressed', String(audio.muted));
  });

  dom.btnUndo.addEventListener('click', undoLastMatch);
  dom.btnHint.addEventListener('click', showHint);
  dom.btnReset.addEventListener('click', () => {
    audio.playSelect();
    resetProgress(false);
  });
  dom.btnStep.addEventListener('click', stepDP);
  dom.btnAutosolve.addEventListener('click', toggleAutoSolve);

  dom.customForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const a = dom.inputA.value.trim();
    const b = dom.inputB.value.trim();
    if (!a || !b) {
      triggerError('CUSTOM LOAD FAILED: Provide both SIGNAL_A and SIGNAL_B.');
      return;
    }
    audio.playSelect();
    loadPuzzle(a, b);
    dom.inputA.value = '';
    dom.inputB.value = '';
  });

  // Canvas Hover & Click Inspector
  const getCellFromEvent = (e) => {
    const rect = dom.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const { cellSize, originX, originY } = state.layout;
    const j = Math.floor((x - originX) / cellSize);
    const i = Math.floor((y - originY) / cellSize);
    if (i >= 0 && i <= state.strA.length && j >= 0 && j <= state.strB.length) {
      return { i, j };
    }
    return null;
  };

  dom.canvas.addEventListener('mousemove', (e) => {
    state.hoverCell = getCellFromEvent(e);
    updateHUD();
  });

  dom.canvas.addEventListener('mouseleave', () => {
    state.hoverCell = null;
    updateHUD();
  });

  dom.canvas.addEventListener('click', (e) => {
    const cell = getCellFromEvent(e);
    if (cell) {
      state.activeCell = cell;
      audio.playSelect();
      updateHUD();
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const key = e.key.toLowerCase();
    if (key === 'n') {
      dom.btnNew.click();
    } else if (key === 's') {
      stepDP();
    } else if (key === ' ' || key === 'a') {
      e.preventDefault();
      toggleAutoSolve();
    } else if (key === 'r') {
      dom.btnReset.click();
    } else if (key === 'z') {
      undoLastMatch();
    } else if (key === 'h') {
      showHint();
    } else if (key === 'm') {
      dom.btnMute.click();
    }
  });

  window.addEventListener('resize', resizeCanvas);
}

// ============================================================================
// Boot
// ============================================================================
setupEvents();
const initial = generatePuzzle(state.difficulty);
loadPuzzle(initial.a, initial.b);
requestAnimationFrame(drawMatrix);
