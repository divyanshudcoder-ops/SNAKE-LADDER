(function () {
  'use strict';

  // ---------- Board configuration ----------

  const LADDERS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
  const SNAKES  = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };

  const PLAYER_COLORS = [
    { name: 'Brass',   value: 'var(--p1)' },
    { name: 'Moss',    value: 'var(--p2)' },
    { name: 'Crimson', value: 'var(--p3)' },
    { name: 'Slate',   value: 'var(--p4)' }
  ];

  const DEFAULT_NAMES = ['Wanderer', 'Rook', 'Fox', 'Magpie'];

  // ---------- DOM refs ----------

  const boardEl = document.getElementById('board');
  const connectorsEl = document.getElementById('connectors');
  const setupPanel = document.getElementById('setupPanel');
  const playPanel = document.getElementById('playPanel');
  const winPanel = document.getElementById('winPanel');
  const playerSetupRows = document.getElementById('playerSetupRows');
  const addPlayerBtn = document.getElementById('addPlayerBtn');
  const startGameBtn = document.getElementById('startGameBtn');
  const newGameBtn = document.getElementById('newGameBtn');
  const rulesBtn = document.getElementById('rulesBtn');
  const closeRulesBtn = document.getElementById('closeRulesBtn');
  const rulesModal = document.getElementById('rulesModal');
  const playerListEl = document.getElementById('playerList');
  const rollBtn = document.getElementById('rollBtn');
  const diceEl = document.getElementById('dice');
  const diceFaceEl = document.getElementById('diceFace');
  const logFeedEl = document.getElementById('logFeed');
  const turnHeadingEl = document.getElementById('turnHeading');
  const winHeadingEl = document.getElementById('winHeading');
  const winMessageEl = document.getElementById('winMessage');
  const playAgainBtn = document.getElementById('playAgainBtn');

  let tokensLayer = null;
  let cellByNumber = {};
  let players = [];
  let currentPlayerIndex = 0;
  let gameOver = false;
  let rolling = false;

  // ---------- Board rendering ----------

  function buildBoard() {
    boardEl.innerHTML = '';
    cellByNumber = {};

    for (let d = 0; d < 10; d++) {
      const rowFromBottom = 9 - d;
      const base = rowFromBottom * 10 + 1;
      const leftToRight = rowFromBottom % 2 === 0;

      for (let c = 0; c < 10; c++) {
        const number = leftToRight ? base + c : base + (9 - c);

        const cell = document.createElement('div');
        cell.className = 'cell';
        if ((Math.floor((number - 1) / 10)) % 2 === 1) cell.classList.add('alt');
        if (number === 1) cell.classList.add('start');
        if (number === 100) cell.classList.add('finish');
        if (LADDERS[number]) cell.classList.add('has-ladder-foot');
        if (SNAKES[number]) cell.classList.add('has-snake-head');

        const label = document.createElement('span');
        label.className = 'num';
        label.textContent = number;
        cell.appendChild(label);

        cell.dataset.number = number;
        boardEl.appendChild(cell);
        cellByNumber[number] = cell;
      }
    }

    tokensLayer = document.createElement('div');
    tokensLayer.className = 'tokens-layer';
    boardEl.appendChild(tokensLayer);

    drawConnectors();
  }

  function cellCenter(number, wrapRect) {
    const rect = cellByNumber[number].getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2 - wrapRect.left,
      y: rect.top + rect.height / 2 - wrapRect.top
    };
  }

  function drawConnectors() {
    const wrap = document.querySelector('.board-wrap');
    const wrapRect = wrap.getBoundingClientRect();
    const boardRect = boardEl.getBoundingClientRect();

    connectorsEl.style.left = (boardRect.left - wrapRect.left) + 'px';
    connectorsEl.style.top = (boardRect.top - wrapRect.top) + 'px';
    connectorsEl.style.width = boardRect.width + 'px';
    connectorsEl.style.height = boardRect.height + 'px';
    connectorsEl.setAttribute('viewBox', `0 0 ${boardRect.width} ${boardRect.height}`);
    connectorsEl.innerHTML = '';

    const svgNS = 'http://www.w3.org/2000/svg';

    function offsetWrap(number) {
      const r = cellByNumber[number].getBoundingClientRect();
      return {
        x: r.left + r.width / 2 - boardRect.left,
        y: r.top + r.height / 2 - boardRect.top
      };
    }

    Object.entries(LADDERS).forEach(([from, to]) => {
      const a = offsetWrap(Number(from));
      const b = offsetWrap(Number(to));
      drawLadder(a, b, svgNS);
    });

    Object.entries(SNAKES).forEach(([from, to]) => {
      const a = offsetWrap(Number(from));
      const b = offsetWrap(Number(to));
      drawSnake(a, b, svgNS);
    });
  }

  function drawLadder(a, b, svgNS) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len;
    const railOffset = 7;

    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('stroke', 'var(--brass)');
    g.setAttribute('stroke-width', '3');
    g.setAttribute('stroke-linecap', 'round');
    g.setAttribute('opacity', '0.85');

    [1, -1].forEach(side => {
      const rail = document.createElementNS(svgNS, 'line');
      rail.setAttribute('x1', a.x + nx * railOffset * side);
      rail.setAttribute('y1', a.y + ny * railOffset * side);
      rail.setAttribute('x2', b.x + nx * railOffset * side);
      rail.setAttribute('y2', b.y + ny * railOffset * side);
      g.appendChild(rail);
    });

    const rungCount = Math.max(3, Math.floor(len / 22));
    for (let i = 1; i < rungCount; i++) {
      const t = i / rungCount;
      const px = a.x + dx * t, py = a.y + dy * t;
      const rung = document.createElementNS(svgNS, 'line');
      rung.setAttribute('x1', px + nx * railOffset);
      rung.setAttribute('y1', py + ny * railOffset);
      rung.setAttribute('x2', px - nx * railOffset);
      rung.setAttribute('y2', py - ny * railOffset);
      rung.setAttribute('stroke-width', '2');
      g.appendChild(rung);
    }

    connectorsEl.appendChild(g);
  }

  function drawSnake(a, b, svgNS) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len;
    const waves = Math.max(2, Math.round(len / 40));

    let d = `M ${a.x} ${a.y}`;
    for (let i = 1; i <= waves; i++) {
      const t = i / waves;
      const prevT = (i - 1) / waves;
      const midT = (t + prevT) / 2;
      const wobble = (i % 2 === 0 ? 1 : -1) * Math.min(24, len / waves * 0.55);
      const mx = a.x + dx * midT + nx * wobble;
      const my = a.y + dy * midT + ny * wobble;
      const ex = a.x + dx * t;
      const ey = a.y + dy * t;
      d += ` Q ${mx} ${my} ${ex} ${ey}`;
    }

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'var(--crimson)');
    path.setAttribute('stroke-width', '7');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('opacity', '0.85');
    connectorsEl.appendChild(path);

    const head = document.createElementNS(svgNS, 'circle');
    head.setAttribute('cx', a.x);
    head.setAttribute('cy', a.y);
    head.setAttribute('r', 6);
    head.setAttribute('fill', 'var(--crimson-light)');
    connectorsEl.appendChild(head);
  }

  window.addEventListener('resize', () => {
    if (boardEl.children.length) drawConnectors();
  });

  // ---------- Player setup ----------

  function renderSetupRows() {
    playerSetupRows.innerHTML = '';
    players.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'player-setup-row';

      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.background = p.color.value;

      const input = document.createElement('input');
      input.type = 'text';
      input.value = p.name;
      input.maxLength = 16;
      input.addEventListener('input', () => { p.name = input.value; });

      row.appendChild(swatch);
      row.appendChild(input);

      if (players.length > 2) {
        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-player';
        removeBtn.textContent = '\u2715';
        removeBtn.title = 'Remove player';
        removeBtn.addEventListener('click', () => {
          players.splice(i, 1);
          renderSetupRows();
        });
        row.appendChild(removeBtn);
      }

      playerSetupRows.appendChild(row);
    });

    addPlayerBtn.style.display = players.length >= 4 ? 'none' : '';
  }

  function initSetup() {
    players = [0, 1].map(i => ({
      name: DEFAULT_NAMES[i],
      color: PLAYER_COLORS[i],
      position: 0
    }));
    renderSetupRows();
  }

  addPlayerBtn.addEventListener('click', () => {
    if (players.length >= 4) return;
    const i = players.length;
    players.push({ name: DEFAULT_NAMES[i], color: PLAYER_COLORS[i], position: 0 });
    renderSetupRows();
  });

  // ---------- Game flow ----------

  function startGame() {
    players.forEach(p => { p.position = 0; });
    currentPlayerIndex = 0;
    gameOver = false;

    setupPanel.classList.add('hidden');
    winPanel.classList.add('hidden');
    playPanel.classList.remove('hidden');

    buildBoard();
    renderTokens();
    renderPlayerList();
    logFeedEl.innerHTML = '';
    log(`The board is set. ${players.length} travellers begin their climb.`);
    updateTurnHeading();
    rollBtn.disabled = false;
  }

  function renderTokens() {
    tokensLayer.innerHTML = '';
    players.forEach((p, i) => {
      const token = document.createElement('div');
      token.className = 'token';
      token.style.background = p.color.value;
      token.textContent = (i + 1);
      token.dataset.player = i;
      tokensLayer.appendChild(token);
      p.tokenEl = token;
    });
    players.forEach(p => positionToken(p, p.position || 1, true));
  }

  function positionToken(player, number, instant) {
    const cell = cellByNumber[Math.max(1, Math.min(100, number))];
    if (!cell) return;
    const boardRect = boardEl.getBoundingClientRect();
    const cellRect = cell.getBoundingClientRect();
    const idx = players.indexOf(player);
    const jitterX = (idx % 2) * 8 - 4;
    const jitterY = Math.floor(idx / 2) * 8 - 4;

    const cw = cellRect.width, ch = cellRect.height;
    const left = cellRect.left - boardRect.left + cw * 0.5 - (cw * 0.11) + jitterX;
    const top = cellRect.top - boardRect.top + ch * 0.5 - (ch * 0.11) + jitterY;

    if (instant) {
      player.tokenEl.style.transition = 'none';
    } else {
      player.tokenEl.style.transition = '';
    }
    player.tokenEl.style.left = left + 'px';
    player.tokenEl.style.top = top + 'px';
    if (instant) {
      // force reflow then re-enable transitions
      void player.tokenEl.offsetHeight;
      player.tokenEl.style.transition = '';
    }
  }

  function renderPlayerList() {
    playerListEl.innerHTML = '';
    players.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'player-row' + (i === currentPlayerIndex && !gameOver ? ' active' : '');

      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.background = p.color.value;

      const name = document.createElement('span');
      name.className = 'p-name';
      name.textContent = p.name;

      const square = document.createElement('span');
      square.className = 'p-square';
      square.textContent = p.position || '-';

      row.appendChild(swatch);
      row.appendChild(name);
      row.appendChild(square);
      playerListEl.appendChild(row);
    });
  }

  function updateTurnHeading() {
    const p = players[currentPlayerIndex];
    turnHeadingEl.textContent = `${p.name}'s Turn`;
  }

  function log(message) {
    const line = document.createElement('div');
    line.textContent = message;
    logFeedEl.prepend(line);
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async function rollDice() {
    if (rolling || gameOver) return;
    rolling = true;
    rollBtn.disabled = true;
    diceEl.classList.add('rolling');

    const rollDuration = 550;
    const start = Date.now();
    let finalValue = 1 + Math.floor(Math.random() * 6);

    while (Date.now() - start < rollDuration) {
      diceFaceEl.textContent = 1 + Math.floor(Math.random() * 6);
      await sleep(60);
    }
    diceFaceEl.textContent = finalValue;
    diceEl.classList.remove('rolling');

    await handleMove(finalValue);

    rolling = false;
    if (!gameOver) rollBtn.disabled = false;
  }

  async function handleMove(steps) {
    const player = players[currentPlayerIndex];
    const from = player.position;
    const target = from + steps;

    if (target > 100) {
      log(`${player.name} rolls a ${steps} — too far to move, the turn passes.`);
      await sleep(500);
      nextTurn();
      return;
    }

    log(`${player.name} rolls a ${steps} and moves to square ${target}.`);

    for (let sq = from + 1; sq <= target; sq++) {
      player.position = sq;
      positionToken(player, sq, false);
      renderPlayerList();
      await sleep(140);
    }

    await sleep(200);

    if (LADDERS[target]) {
      const dest = LADDERS[target];
      log(`A ladder! ${player.name} climbs from ${target} up to ${dest}.`);
      player.position = dest;
      positionToken(player, dest, false);
      renderPlayerList();
      await sleep(500);
    } else if (SNAKES[target]) {
      const dest = SNAKES[target];
      log(`A snake! ${player.name} slides from ${target} down to ${dest}.`);
      player.position = dest;
      positionToken(player, dest, false);
      renderPlayerList();
      await sleep(500);
    }

    if (player.position === 100) {
      endGame(player);
      return;
    }

    if (steps === 6) {
      log(`${player.name} rolled a six and takes another turn.`);
      updateTurnHeading();
      return;
    }

    nextTurn();
  }

  function nextTurn() {
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    renderPlayerList();
    updateTurnHeading();
  }

  function endGame(winner) {
    gameOver = true;
    rollBtn.disabled = true;
    renderPlayerList();
    log(`${winner.name} reaches square 100 and wins the game!`);

    winHeadingEl.textContent = 'Victory!';
    winMessageEl.textContent = `${winner.name} has conquered the board.`;
    playPanel.classList.add('hidden');
    winPanel.classList.remove('hidden');
  }

  // ---------- Wiring ----------

  startGameBtn.addEventListener('click', startGame);
  rollBtn.addEventListener('click', rollDice);

  newGameBtn.addEventListener('click', () => {
    playPanel.classList.add('hidden');
    winPanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
    initSetup();
  });

  playAgainBtn.addEventListener('click', () => {
    winPanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
    initSetup();
  });

  rulesBtn.addEventListener('click', () => rulesModal.classList.remove('hidden'));
  closeRulesBtn.addEventListener('click', () => rulesModal.classList.add('hidden'));
  rulesModal.addEventListener('click', (e) => {
    if (e.target === rulesModal) rulesModal.classList.add('hidden');
  });

  // ---------- Init ----------

  buildBoard();
  initSetup();
})();
