(() => {
  'use strict';
  const COLS = 10, ROWS = 20, CELL = 30;
  const COLORS = { I:'#42d9ed', O:'#ffd34e', T:'#b879ff', S:'#5ce38b', Z:'#ff637e', J:'#668aff', L:'#ff9c4b' };
  const SHAPES = {
    I:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O:[[1,1],[1,1]],
    T:[[0,1,0],[1,1,1],[0,0,0]],
    S:[[0,1,1],[1,1,0],[0,0,0]],
    Z:[[1,1,0],[0,1,1],[0,0,0]],
    J:[[1,0,0],[1,1,1],[0,0,0]],
    L:[[0,0,1],[1,1,1],[0,0,0]]
  };
  const canvas = document.querySelector('#game-canvas'), ctx = canvas.getContext('2d');
  const holdCanvas = document.querySelector('#hold-canvas'), holdCtx = holdCanvas.getContext('2d');
  const nextCanvas = document.querySelector('#next-canvas'), nextCtx = nextCanvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  let board, bag, current, next, held, canHold, score, lines, level, state = 'ready', timer = null;
  let softDrop = false, soundOn = false, lastDrop = 0;
  const bestStored = Number(localStorage.getItem('neon-blocks-best') || 0);
  $('best-score').textContent = pad(bestStored);
  const audio = window.AudioContext ? new AudioContext() : null;

  function pad(n) { return String(n).padStart(6, '0'); }
  function shuffledBag() {
    const items = Object.keys(SHAPES);
    for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
    return items;
  }
  function drawPiece(type) { return { type, matrix: SHAPES[type].map(row => row.slice()), x: Math.floor(COLS / 2) - Math.ceil(SHAPES[type].length / 2), y: -1 }; }
  function takePiece() { if (!bag.length) bag = shuffledBag(); return bag.pop(); }
  function reset() {
    if (timer) clearInterval(timer);
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null)); bag = shuffledBag();
    current = drawPiece(takePiece()); next = drawPiece(takePiece()); held = null; canHold = true;
    score = 0; lines = 0; level = 1; state = 'playing'; softDrop = false;
    hideOverlay(); updateStats(); drawPreviews(); updateTimer(); draw();
  }
  function start() { if (state === 'ready' || state === 'over') reset(); else if (state === 'paused') resume(); }
  function pause() { if (state !== 'playing') return; state = 'paused'; clearInterval(timer); showOverlay('PAUSED', 'GAME<br><span>PAUSED</span>', '잠시 숨을 고르세요.', '계속하기'); draw(); }
  function resume() { if (state !== 'paused') return; state = 'playing'; hideOverlay(); updateTimer(); lastDrop = performance.now(); }
  function showOverlay(kicker, title, text, button) { $('overlay-kicker').textContent = kicker; $('overlay-title').innerHTML = title; $('overlay-text').textContent = text; $('main-button').innerHTML = `<span>▶</span> ${button}`; $('overlay').classList.remove('hidden'); }
  function hideOverlay() { $('overlay').classList.add('hidden'); }
  function updateTimer() { if (timer) clearInterval(timer); const delay = Math.max(85, 850 * Math.pow(0.82, level - 1)); timer = setInterval(() => { if (state === 'playing') stepDown(false); }, delay); }
  function collides(piece, dx = 0, dy = 0, matrix = piece.matrix) {
    for (let y = 0; y < matrix.length; y++) for (let x = 0; x < matrix[y].length; x++) if (matrix[y][x]) {
      const bx = piece.x + x + dx, by = piece.y + y + dy;
      if (bx < 0 || bx >= COLS || by >= ROWS || (by >= 0 && board[by][bx])) return true;
    }
    return false;
  }
  function move(dx) { if (state !== 'playing' || !collides(current, dx, 0)) { if (state === 'playing') { current.x += dx; draw(); } } }
  function rotate(matrix, dir) {
    const result = matrix[0].map((_, i) => matrix.map(row => row[i]));
    return dir > 0 ? result.map(row => row.reverse()) : result.reverse();
  }
  function rotatePiece(dir) {
    if (state !== 'playing') return;
    const rotated = rotate(current.matrix, dir);
    for (const kick of [0, -1, 1, -2, 2]) if (!collides(current, kick, 0, rotated)) { current.x += kick; current.matrix = rotated; draw(); sound(550, .025); return; }
  }
  function stepDown(manual) {
    if (state !== 'playing') return;
    if (!collides(current, 0, 1)) { current.y++; if (manual) score++; draw(); }
    else lockPiece();
    if (manual) updateStats();
  }
  function hardDrop() {
    if (state !== 'playing') return;
    let distance = 0; while (!collides(current, 0, 1)) { current.y++; distance++; }
    score += distance * 2; sound(170, .07); lockPiece(); updateStats();
  }
  function lockPiece() {
    for (let y = 0; y < current.matrix.length; y++) for (let x = 0; x < current.matrix[y].length; x++) if (current.matrix[y][x]) {
      const by = current.y + y, bx = current.x + x;
      if (by < 0) { gameOver(); return; }
      board[by][bx] = current.type;
    }
    clearLines();
    current = next; current.x = Math.floor(COLS / 2) - Math.ceil(current.matrix.length / 2); current.y = -1;
    next = drawPiece(takePiece()); canHold = true; drawPreviews();
    if (collides(current)) { gameOver(); return; }
    draw(); sound(260, .025);
  }
  function clearLines() {
    const full = board.map((row, i) => row.every(Boolean) ? i : -1).filter(i => i >= 0);
    if (!full.length) return;
    $('clear-flash').classList.remove('flash'); void $('clear-flash').offsetWidth; $('clear-flash').classList.add('flash');
    board = board.filter(row => !row.every(Boolean));
    while (board.length < ROWS) board.unshift(Array(COLS).fill(null));
    const points = [0, 100, 300, 500, 800][full.length] || full.length * 200;
    score += points * level; lines += full.length;
    const newLevel = Math.floor(lines / 10) + 1;
    if (newLevel !== level) { level = newLevel; updateTimer(); sound(740, .16); }
    sound(660 + full.length * 90, .11); updateStats();
  }
  function holdPiece() {
    if (state !== 'playing' || !canHold) return;
    const oldType = current.type;
    if (!held) { held = oldType; current = next; next = drawPiece(takePiece()); current.x = Math.floor(COLS / 2) - Math.ceil(current.matrix.length / 2); current.y = -1; }
    else { current = drawPiece(held); held = oldType; }
    canHold = false; drawPreviews(); draw();
    if (collides(current)) gameOver();
  }
  function gameOver() {
    state = 'over'; clearInterval(timer); softDrop = false;
    const best = Math.max(Number(localStorage.getItem('neon-blocks-best') || 0), score);
    localStorage.setItem('neon-blocks-best', String(best)); $('best-score').textContent = pad(best);
    showOverlay('RUN COMPLETE', 'GAME<br><span>OVER</span>', `최종 점수 ${pad(score)} · ${lines} 라인`, '다시 플레이'); sound(110, .3); draw();
  }
  function updateStats() { $('score').textContent = pad(score); $('lines').textContent = String(lines).padStart(2, '0'); $('level').textContent = String(level).padStart(2, '0'); $('side-level').textContent = String(level).padStart(2, '0'); }
  function drawCell(target, x, y, color, size, alpha = 1) {
    target.globalAlpha = alpha; target.fillStyle = color; target.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    target.fillStyle = '#ffffff27'; target.fillRect(x * size + 2, y * size + 2, size - 4, 3);
    target.fillStyle = '#00000024'; target.fillRect(x * size + 2, (y + 1) * size - 5, size - 4, 3);
    target.globalAlpha = 1;
  }
  function draw() {
    ctx.fillStyle = '#0b0d15'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#ffffff0a'; ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * CELL + .5, 0); ctx.lineTo(x * CELL + .5, ROWS * CELL); ctx.stroke(); }
    for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * CELL + .5); ctx.lineTo(COLS * CELL, y * CELL + .5); ctx.stroke(); }
    if (!board) return;
    board.forEach((row, y) => row.forEach((type, x) => { if (type) drawCell(ctx, x, y, COLORS[type], CELL); }));
    if (current) {
      let ghostY = current.y; while (!collides(current, 0, ghostY - current.y + 1)) ghostY++;
      current.matrix.forEach((row, y) => row.forEach((cell, x) => { if (cell && ghostY + y >= 0) drawCell(ctx, current.x + x, ghostY + y, COLORS[current.type], CELL, .2); }));
      current.matrix.forEach((row, y) => row.forEach((cell, x) => { if (cell && current.y + y >= 0) drawCell(ctx, current.x + x, current.y + y, COLORS[current.type], CELL); }));
    }
  }
  function paintPreview(target, piece, width, height, cell = 24) {
    target.clearRect(0, 0, width, height); if (!piece) return;
    const matrix = piece.matrix, cols = matrix[0].length, rows = matrix.length;
    const offsetX = Math.floor((width - cols * cell) / 2), offsetY = Math.floor((height - rows * cell) / 2);
    matrix.forEach((row, y) => row.forEach((filled, x) => { if (!filled) return; const px = offsetX + x * cell, py = offsetY + y * cell; target.fillStyle = COLORS[piece.type]; target.fillRect(px + 1, py + 1, cell - 2, cell - 2); target.fillStyle = '#ffffff32'; target.fillRect(px + 2, py + 2, cell - 4, 3); target.fillStyle = '#00000025'; target.fillRect(px + 2, py + cell - 5, cell - 4, 3); }));
  }
  function drawPreviews() { paintPreview(holdCtx, held ? drawPiece(held) : null, holdCanvas.width, holdCanvas.height, 22); $('hold-empty').style.display = held ? 'none' : 'block'; paintPreview(nextCtx, next, nextCanvas.width, nextCanvas.height, 25); }
  function sound(freq, duration) {
    if (!soundOn || !audio) return;
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator(), gain = audio.createGain(); osc.type = 'square'; osc.frequency.value = freq; gain.gain.setValueAtTime(.035, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration); osc.connect(gain); gain.connect(audio.destination); osc.start(); osc.stop(audio.currentTime + duration);
  }
  function action(key) {
    if (key === 'left') move(-1); else if (key === 'right') move(1); else if (key === 'rotate') rotatePiece(1); else if (key === 'down') stepDown(true); else if (key === 'drop') hardDrop(); else if (key === 'hold') holdPiece();
  }
  document.addEventListener('keydown', e => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Shift'].includes(e.key)) e.preventDefault();
    if (e.repeat && ['ArrowUp','z','Z','x','X',' ','c','C','Shift','p','P','Escape','r','R','Enter'].includes(e.key)) return;
    if (e.key === 'ArrowLeft') action('left'); else if (e.key === 'ArrowRight') action('right');
    else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'x') action('rotate'); else if (e.key.toLowerCase() === 'z') rotatePiece(-1);
    else if (e.key === 'ArrowDown') action('down'); else if (e.key === ' ') action('drop');
    else if (e.key.toLowerCase() === 'c' || e.key === 'Shift') action('hold');
    else if (e.key.toLowerCase() === 'p' || e.key === 'Escape') state === 'playing' ? pause() : state === 'paused' ? resume() : null;
    else if (e.key.toLowerCase() === 'r') reset(); else if (e.key === 'Enter') start();
  });
  $('main-button').addEventListener('click', start); $('restart-button').addEventListener('click', reset);
  $('sound-toggle').addEventListener('click', () => { soundOn = !soundOn; $('sound-toggle').classList.toggle('active', soundOn); $('sound-toggle').setAttribute('aria-label', soundOn ? '효과음 끄기' : '효과음 켜기'); if (soundOn) sound(520,.06); });
  document.querySelectorAll('.mobile-controls button').forEach(button => {
    const run = event => { event.preventDefault(); action(button.dataset.action); };
    button.addEventListener('pointerdown', run);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') pause(); });
  showOverlay('READY?', 'READY PLAYER<br><span>ONE</span>', '블록을 쌓고, 라인을 지우세요.', '게임 시작');
  board = Array.from({ length: ROWS }, () => Array(COLS).fill(null)); bag = shuffledBag(); current = drawPiece(takePiece()); next = drawPiece(takePiece()); held = null; score = 0; lines = 0; level = 1; updateStats(); drawPreviews(); draw();
})();
