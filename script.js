/**
 * Ultimate Tic Tac Toe - Kid-Friendly 2-Player Game Engine
 */

// Constants
const WINNING_COMBINATIONS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
    [0, 4, 8], [2, 4, 6]             // Diagonals
];

const POSITION_NAMES = [
    'Top-Left', 'Top-Center', 'Top-Right',
    'Middle-Left', 'Center', 'Middle-Right',
    'Bottom-Left', 'Bottom-Center', 'Bottom-Right'
];

const MASCOTS = ['🦊', '🦖', '🐼', '🚀', '🦄', '🐙', '🤖', '🐱', '🦁', '🐸', '🦋', '🐶'];

const WIN_CHEERS = [
    'Super 3-in-a-row!',
    'What an awesome match!',
    'Ultimate Tic-Tac-Toe Champion!',
    'Brilliant strategy!'
];

const STORAGE_KEY = 'ultimate_ttt_kids_v1';

// Persistent Player & Session Preferences
const players = {
    X: { name: 'Player 1', avatar: '🦊', score: 0 },
    O: { name: 'Player 2', avatar: '🦖', score: 0 }
};
let tiesScore = 0;
let soundEnabled = true;

// Match State
let startingPlayer = 'X';
let currentPlayer = 'X';
let gameBoard = [];
let globalBoard = [];
let localWinCombos = [];
let globalWinCombo = null;
let nextBoardIndex = -1;
let lastMove = null; // { b, c }
let moveHistory = [];
let gameActive = true;
let gameResult = null; // null | 'X' | 'O' | 'D'
let nudgeTimeoutId = null;
let resetScoresConfirmTimeoutId = null;

// Cached DOM References
let boardElements = [];
let cellElements = []; // 9x9 array of button elements

const gameBoardContainer = document.getElementById('game-board');
const statusBanner = document.getElementById('status-banner');
const statusText = document.getElementById('status-text');
const undoButton = document.getElementById('undo-button');
const resetButton = document.getElementById('reset-button');
const resetScoresButton = document.getElementById('reset-scores-button');

const cardX = document.getElementById('card-x');
const cardO = document.getElementById('card-o');
const avatarBtnX = document.getElementById('avatar-btn-x');
const avatarBtnO = document.getElementById('avatar-btn-o');
const avatarXEl = document.getElementById('avatar-x');
const avatarOEl = document.getElementById('avatar-o');
const nameInputX = document.getElementById('name-x');
const nameInputO = document.getElementById('name-o');
const scoreXEl = document.getElementById('score-x');
const scoreOEl = document.getElementById('score-o');
const scoreTiesEl = document.getElementById('score-ties');

const soundToggle = document.getElementById('sound-toggle');
const soundOnIcon = soundToggle.querySelector('.icon-sound-on');
const soundOffIcon = soundToggle.querySelector('.icon-sound-off');

const winnerOverlay = document.getElementById('winner-overlay');
const winnerEmoji = document.getElementById('winner-emoji');
const winnerText = document.getElementById('winner-text');
const winnerSubtitle = document.getElementById('winner-subtitle');
const peekBoardButton = document.getElementById('peek-board-button');
const overlayReset = document.getElementById('overlay-reset');

const helpButton = document.getElementById('help-button');
const helpOverlay = document.getElementById('help-overlay');
const closeHelpButton = document.getElementById('close-help-button');
const gotItButton = document.getElementById('got-it-button');

const confettiCanvas = document.getElementById('confetti-canvas');

// ==========================================
// Storage Helpers
// ==========================================
function loadSavedState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (data.X) {
            if (typeof data.X.name === 'string' && data.X.name.trim()) players.X.name = data.X.name.trim().slice(0, 14);
            if (MASCOTS.includes(data.X.avatar)) players.X.avatar = data.X.avatar;
            if (Number.isInteger(data.X.score) && data.X.score >= 0) players.X.score = data.X.score;
        }
        if (data.O) {
            if (typeof data.O.name === 'string' && data.O.name.trim()) players.O.name = data.O.name.trim().slice(0, 14);
            if (MASCOTS.includes(data.O.avatar)) players.O.avatar = data.O.avatar;
            if (Number.isInteger(data.O.score) && data.O.score >= 0) players.O.score = data.O.score;
        }
        if (Number.isInteger(data.ties) && data.ties >= 0) tiesScore = data.ties;
        if (typeof data.soundEnabled === 'boolean') soundEnabled = data.soundEnabled;
    } catch {
        // Ignore storage errors in restricted browsing contexts
    }
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            X: players.X,
            O: players.O,
            ties: tiesScore,
            soundEnabled
        }));
    } catch {
        // Ignore storage errors
    }
}

// ==========================================
// Playful Web Audio Synthesizer (Zero Assets)
// ==========================================
let audioCtx = null;

function getAudioContext() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function playTone(freq, duration, { type = 'sine', gain = 0.14, delay = 0, slideTo = null } = {}) {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
}

function playMoveSound(player) {
    if (player === 'X') {
        playTone(523.25, 0.11, { type: 'triangle', gain: 0.16, slideTo: 659.25 });
    } else {
        playTone(392.0, 0.11, { type: 'triangle', gain: 0.16, slideTo: 493.88 });
    }
}

function playMiniWinSound() {
    playTone(523.25, 0.12, { type: 'triangle', gain: 0.16, delay: 0 });
    playTone(659.25, 0.12, { type: 'triangle', gain: 0.16, delay: 0.08 });
    playTone(783.99, 0.2, { type: 'triangle', gain: 0.18, delay: 0.16 });
}

function playMiniDrawSound() {
    playTone(349.23, 0.1, { type: 'sine', gain: 0.1, delay: 0 });
    playTone(329.63, 0.14, { type: 'sine', gain: 0.1, delay: 0.09 });
}

function playNudgeSound() {
    playTone(210, 0.13, { type: 'sine', gain: 0.13, slideTo: 140 });
}

function playUndoSound() {
    playTone(480, 0.09, { type: 'sine', gain: 0.11, slideTo: 330 });
}

function playAvatarSound() {
    playTone(587.33, 0.08, { type: 'triangle', gain: 0.12, slideTo: 740 });
}

function playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
        playTone(n, i === 3 ? 0.42 : 0.14, {
            type: 'triangle',
            gain: 0.18,
            delay: i * 0.1
        });
    });
}

function playDrawFanfare() {
    playTone(440, 0.14, { type: 'triangle', gain: 0.14, delay: 0 });
    playTone(392, 0.14, { type: 'triangle', gain: 0.14, delay: 0.12 });
    playTone(440, 0.24, { type: 'triangle', gain: 0.14, delay: 0.24 });
}

// ==========================================
// Lightweight Confetti Celebration
// ==========================================
let confettiAnimationId = null;

function launchConfetti() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }

    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;

    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;

    const colors = ['#EE4D4D', '#0284C7', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6'];
    const particles = Array.from({ length: 95 }, () => ({
        x: Math.random() * confettiCanvas.width,
        y: -20 - Math.random() * 140,
        size: 7 + Math.random() * 7,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 5,
        vy: 3 + Math.random() * 4.5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        shape: Math.random() > 0.4 ? 'rect' : 'circle'
    }));

    if (confettiAnimationId) cancelAnimationFrame(confettiAnimationId);

    function step() {
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        let alive = 0;

        for (const p of particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.08;
            p.rotation += p.vRot;

            if (p.y < confettiCanvas.height + 30) {
                alive++;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation);
                ctx.fillStyle = p.color;
                if (p.shape === 'rect') {
                    ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
                } else {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        }

        if (alive > 0) {
            confettiAnimationId = requestAnimationFrame(step);
        } else {
            ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
            confettiAnimationId = null;
        }
    }

    confettiAnimationId = requestAnimationFrame(step);
}

function stopConfetti() {
    if (confettiAnimationId) {
        cancelAnimationFrame(confettiAnimationId);
        confettiAnimationId = null;
    }
    const ctx = confettiCanvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
}

// ==========================================
// SVG Mark Generators
// ==========================================
function createMarkSvg(symbol, className = 'mark-svg') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add(className);

    if (symbol === 'X') {
        const l1 = document.createElementNS(ns, 'line');
        l1.setAttribute('x1', '14');
        l1.setAttribute('y1', '14');
        l1.setAttribute('x2', '50');
        l1.setAttribute('y2', '50');
        l1.setAttribute('stroke', '#EE4D4D');
        l1.setAttribute('stroke-width', '11');
        l1.setAttribute('stroke-linecap', 'round');

        const l2 = document.createElementNS(ns, 'line');
        l2.setAttribute('x1', '50');
        l2.setAttribute('y1', '14');
        l2.setAttribute('x2', '14');
        l2.setAttribute('y2', '50');
        l2.setAttribute('stroke', '#EE4D4D');
        l2.setAttribute('stroke-width', '11');
        l2.setAttribute('stroke-linecap', 'round');

        svg.append(l1, l2);
    } else if (symbol === 'O') {
        const circle = document.createElementNS(ns, 'circle');
        circle.setAttribute('cx', '32');
        circle.setAttribute('cy', '32');
        circle.setAttribute('r', '20');
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', '#0284C7');
        circle.setAttribute('stroke-width', '11');
        svg.appendChild(circle);
    } else {
        // Friendly "=" draw symbol
        const top = document.createElementNS(ns, 'line');
        top.setAttribute('x1', '16');
        top.setAttribute('y1', '24');
        top.setAttribute('x2', '48');
        top.setAttribute('y2', '24');
        top.setAttribute('stroke', '#786D61');
        top.setAttribute('stroke-width', '9');
        top.setAttribute('stroke-linecap', 'round');

        const bottom = document.createElementNS(ns, 'line');
        bottom.setAttribute('x1', '16');
        bottom.setAttribute('y1', '40');
        bottom.setAttribute('x2', '48');
        bottom.setAttribute('y2', '40');
        bottom.setAttribute('stroke', '#786D61');
        bottom.setAttribute('stroke-width', '9');
        bottom.setAttribute('stroke-linecap', 'round');

        svg.append(top, bottom);
    }

    return svg;
}

// ==========================================
// Game Logic Helpers
// ==========================================
function findWinningLine(board) {
    for (const combo of WINNING_COMBINATIONS) {
        const [a, b, c] = combo;
        if (board[a] && board[a] !== 'D' && board[a] === board[b] && board[a] === board[c]) {
            return { winner: board[a], combo };
        }
    }
    return null;
}

function wouldFinishBoard(boardIndex, cellIndex, player) {
    const simulated = gameBoard[boardIndex].slice();
    simulated[cellIndex] = player;
    if (findWinningLine(simulated)) return true;
    return simulated.every(val => val !== null);
}

function cloneStateSnapshot() {
    return {
        gameBoard: gameBoard.map(row => row.slice()),
        globalBoard: globalBoard.slice(),
        localWinCombos: localWinCombos.map(combo => (combo ? combo.slice() : null)),
        nextBoardIndex,
        currentPlayer,
        lastMove: lastMove ? { ...lastMove } : null
    };
}

// ==========================================
// Initialization & Rendering
// ==========================================
function initGame({ alternateStarter = false } = {}) {
    if (alternateStarter) {
        startingPlayer = startingPlayer === 'X' ? 'O' : 'X';
    }

    clearNudgeTimeout();
    stopConfetti();

    currentPlayer = startingPlayer;
    gameBoard = Array(9).fill(null).map(() => Array(9).fill(null));
    globalBoard = Array(9).fill(null);
    localWinCombos = Array(9).fill(null);
    globalWinCombo = null;
    nextBoardIndex = -1;
    lastMove = null;
    moveHistory = [];
    gameActive = true;
    gameResult = null;

    buildBoardDOM();
    hideModal(winnerOverlay);
    resetButton.textContent = 'New Round';
    syncPlayerHeaderUI();
    updateUI();
}

function buildBoardDOM() {
    gameBoardContainer.innerHTML = '';
    boardElements = [];
    cellElements = [];

    const fragment = document.createDocumentFragment();
    for (let b = 0; b < 9; b++) {
        const boardDiv = document.createElement('div');
        boardDiv.classList.add('local-board');
        boardDiv.dataset.index = String(b);
        boardDiv.setAttribute('role', 'group');
        boardDiv.setAttribute('aria-label', `${POSITION_NAMES[b]} board`);

        const cellsRow = [];
        for (let c = 0; c < 9; c++) {
            const cellBtn = document.createElement('button');
            cellBtn.type = 'button';
            cellBtn.classList.add('cell');
            cellBtn.dataset.board = String(b);
            cellBtn.dataset.cell = String(c);
            cellBtn.setAttribute('aria-label', `${POSITION_NAMES[b]} board, ${POSITION_NAMES[c]} cell`);
            boardDiv.appendChild(cellBtn);
            cellsRow.push(cellBtn);
        }

        boardElements.push(boardDiv);
        cellElements.push(cellsRow);
        fragment.appendChild(boardDiv);
    }

    gameBoardContainer.appendChild(fragment);
}

function renderAllBoardContents() {
    for (let b = 0; b < 9; b++) {
        const boardDiv = boardElements[b];
        boardDiv.classList.remove('won-x', 'won-o', 'draw', 'global-win-board', 'target-preview', 'nudge');

        const existingOverlay = boardDiv.querySelector('.board-claim-overlay');
        if (existingOverlay) existingOverlay.remove();

        for (let c = 0; c < 9; c++) {
            const cell = cellElements[b][c];
            const mark = gameBoard[b][c];
            cell.classList.remove('x', 'o', 'last-move', 'local-win-cell');
            cell.innerHTML = '';

            if (mark) {
                cell.classList.add(mark.toLowerCase());
                cell.appendChild(createMarkSvg(mark));
                cell.setAttribute('aria-label', `${POSITION_NAMES[b]} board, ${POSITION_NAMES[c]} cell, ${mark}`);
            } else {
                cell.setAttribute('aria-label', `${POSITION_NAMES[b]} board, ${POSITION_NAMES[c]} cell`);
            }
        }

        if (localWinCombos[b]) {
            for (const cIdx of localWinCombos[b]) {
                cellElements[b][cIdx].classList.add('local-win-cell');
            }
        }

        if (globalBoard[b]) {
            applyBoardClaimVisual(b, globalBoard[b]);
        }
    }
}

function applyBoardClaimVisual(boardIndex, outcome) {
    const boardDiv = boardElements[boardIndex];
    if (outcome === 'X') boardDiv.classList.add('won-x');
    else if (outcome === 'O') boardDiv.classList.add('won-o');
    else if (outcome === 'D') boardDiv.classList.add('draw');

    if (!boardDiv.querySelector('.board-claim-overlay')) {
        const overlay = document.createElement('div');
        overlay.className = `board-claim-overlay claim-${outcome.toLowerCase()}`;
        overlay.appendChild(createMarkSvg(outcome, 'claim-svg'));
        boardDiv.appendChild(overlay);
    }
}

function syncPlayerHeaderUI() {
    avatarXEl.textContent = players.X.avatar;
    avatarOEl.textContent = players.O.avatar;
    nameInputX.value = players.X.name;
    nameInputO.value = players.O.name;
    scoreXEl.textContent = String(players.X.score);
    scoreOEl.textContent = String(players.O.score);
    scoreTiesEl.textContent = String(tiesScore);

    soundToggle.setAttribute('aria-pressed', String(!soundEnabled));
    soundToggle.setAttribute('aria-label', soundEnabled ? 'Mute sound effects' : 'Unmute sound effects');
    soundOnIcon.classList.toggle('hidden', !soundEnabled);
    soundOffIcon.classList.toggle('hidden', soundEnabled);

    const hasScores = players.X.score > 0 || players.O.score > 0 || tiesScore > 0;
    resetScoresButton.disabled = !hasScores;
    if (!hasScores) {
        disarmResetScores();
    }
}

function updateUI() {
    // Turn classes on outer board and player cards
    gameBoardContainer.classList.toggle('turn-x', currentPlayer === 'X');
    gameBoardContainer.classList.toggle('turn-o', currentPlayer === 'O');
    gameBoardContainer.classList.toggle('has-mandatory', gameActive && nextBoardIndex !== -1);

    cardX.classList.toggle('is-turn', gameActive && currentPlayer === 'X');
    cardO.classList.toggle('is-turn', gameActive && currentPlayer === 'O');

    // Sync playable boards, cells, last-move marker, and global winning boards
    for (let b = 0; b < 9; b++) {
        const boardDiv = boardElements[b];
        const isPlayableBoard =
            gameActive &&
            (nextBoardIndex === -1 || nextBoardIndex === b) &&
            globalBoard[b] === null;

        boardDiv.classList.toggle('active', isPlayableBoard);
        boardDiv.classList.toggle(
            'global-win-board',
            Boolean(globalWinCombo && globalWinCombo.includes(b))
        );

        for (let c = 0; c < 9; c++) {
            const cell = cellElements[b][c];
            const isEmpty = gameBoard[b][c] === null;
            const isOpen = isPlayableBoard && isEmpty;

            cell.classList.toggle('is-open', isOpen);
            cell.classList.toggle('last-move', Boolean(lastMove && lastMove.b === b && lastMove.c === c));
            // Keep occupied cells truly disabled; use aria-disabled for locked boards so kid taps trigger a friendly nudge!
            cell.disabled = !isEmpty || !gameActive;
            cell.setAttribute('aria-disabled', String(!isOpen));
            cell.tabIndex = isOpen ? 0 : -1;
        }
    }

    // Undo button availability
    undoButton.disabled = !gameActive || moveHistory.length === 0;

    // Guidance status banner
    updateStatusBanner();
}

function updateStatusBanner() {
    statusBanner.classList.remove('free-pick', 'nudge-alert');

    if (!gameActive) {
        if (gameResult === 'D') {
            statusText.textContent = "🤝 It's a tie! Tap Play Again for a rematch!";
        } else if (gameResult) {
            const p = players[gameResult];
            statusText.textContent = `🏆 ${p.avatar} ${p.name} wins! Tap Play Again for a rematch!`;
        }
        return;
    }

    const active = players[currentPlayer];
    if (nextBoardIndex === -1) {
        statusBanner.classList.add('free-pick');
        if (moveHistory.length === 0) {
            statusText.textContent = `${active.avatar} ${active.name} goes first — tap any square!`;
        } else {
            statusText.textContent = `⭐ Free Pick! ${active.avatar} ${active.name}, tap any open board!`;
        }
    } else {
        statusText.textContent = `${active.avatar} ${active.name}'s turn — play in the ${POSITION_NAMES[nextBoardIndex]} board!`;
    }
}

// ==========================================
// Interactive Move & Friendly Nudge Handling
// ==========================================
function clearTargetPreview() {
    for (const board of boardElements) {
        board.classList.remove('target-preview');
    }
}

function clearNudgeTimeout() {
    if (nudgeTimeoutId) {
        clearTimeout(nudgeTimeoutId);
        nudgeTimeoutId = null;
    }
}

function nudgePlayableBoards(message) {
    playNudgeSound();
    clearNudgeTimeout();

    statusBanner.classList.remove('free-pick', 'nudge-alert');
    // Force reflow so shake replays on repeated taps
    void statusBanner.offsetWidth;
    statusBanner.classList.add('nudge-alert');
    statusText.textContent = message;

    for (const board of boardElements) {
        if (board.classList.contains('active')) {
            board.classList.remove('nudge');
            void board.offsetWidth;
            board.classList.add('nudge');
        }
    }

    nudgeTimeoutId = setTimeout(() => {
        nudgeTimeoutId = null;
        if (gameActive) {
            updateStatusBanner();
        }
    }, 1700);
}

function handleBoardClick(e) {
    if (!gameActive) return;

    const cell = e.target.closest('.cell');
    if (!cell || !gameBoardContainer.contains(cell)) return;

    const b = Number.parseInt(cell.dataset.board, 10);
    const c = Number.parseInt(cell.dataset.cell, 10);
    if (Number.isNaN(b) || Number.isNaN(c)) return;

    // Already occupied cell
    if (gameBoard[b][c] !== null) return;

    // Tapped a completed board or wrong board -> friendly visual nudge
    if (globalBoard[b] !== null) {
        nudgePlayableBoards(
            nextBoardIndex === -1
                ? 'That board is already finished! Pick an open board!'
                : `That board is finished! Play in the highlighted ${POSITION_NAMES[nextBoardIndex]} board!`
        );
        return;
    }

    if (nextBoardIndex !== -1 && nextBoardIndex !== b) {
        nudgePlayableBoards(`Oops! Play inside the highlighted ${POSITION_NAMES[nextBoardIndex]} board!`);
        return;
    }

    // Valid move: save snapshot for Undo
    clearNudgeTimeout();
    clearTargetPreview();
    moveHistory.push(cloneStateSnapshot());

    // Place mark
    gameBoard[b][c] = currentPlayer;
    lastMove = { b, c };
    cell.classList.add(currentPlayer.toLowerCase());
    cell.innerHTML = '';
    cell.appendChild(createMarkSvg(currentPlayer));
    cell.setAttribute('aria-label', `${POSITION_NAMES[b]} board, ${POSITION_NAMES[c]} cell, ${currentPlayer}`);

    // Check Local Win or Draw
    let playedSpecialSound = false;
    const localWin = findWinningLine(gameBoard[b]);
    if (localWin) {
        globalBoard[b] = localWin.winner;
        localWinCombos[b] = localWin.combo;
        for (const cIdx of localWin.combo) {
            cellElements[b][cIdx].classList.add('local-win-cell');
        }
        applyBoardClaimVisual(b, localWin.winner);

        // Check Global Win
        const globalWin = findWinningLine(globalBoard);
        if (globalWin) {
            globalWinCombo = globalWin.combo;
            endGame(globalWin.winner);
            return;
        }
        playMiniWinSound();
        playedSpecialSound = true;
    } else if (gameBoard[b].every(val => val !== null)) {
        globalBoard[b] = 'D';
        applyBoardClaimVisual(b, 'D');
        playMiniDrawSound();
        playedSpecialSound = true;
    }

    // Check Global Draw (all 9 local boards decided without a global 3-in-a-row)
    if (globalBoard.every(status => status !== null)) {
        endGame('D');
        return;
    }

    if (!playedSpecialSound) {
        playMoveSound(currentPlayer);
    }

    // Determine Next Board: if target board is already decided, next player gets Free Pick
    nextBoardIndex = globalBoard[c] !== null ? -1 : c;

    // Switch Player
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    updateUI();
}

function handleCellHoverOrFocus(e) {
    if (!gameActive) return;
    const cell = e.target.closest('.cell');
    if (!cell || !cell.classList.contains('is-open')) {
        clearTargetPreview();
        return;
    }

    const b = Number.parseInt(cell.dataset.board, 10);
    const c = Number.parseInt(cell.dataset.cell, 10);
    if (Number.isNaN(b) || Number.isNaN(c)) return;

    clearTargetPreview();

    // Preview where the opponent will be sent next (only if that board remains open)
    if (globalBoard[c] === null) {
        if (c === b && wouldFinishBoard(b, c, currentPlayer)) {
            return; // Winning/filling this board sends opponent to Free Pick
        }
        boardElements[c].classList.add('target-preview');
    }
}

function handleUndo() {
    if (!gameActive || moveHistory.length === 0) return;

    clearNudgeTimeout();
    clearTargetPreview();

    const prev = moveHistory.pop();
    gameBoard = prev.gameBoard;
    globalBoard = prev.globalBoard;
    localWinCombos = prev.localWinCombos;
    nextBoardIndex = prev.nextBoardIndex;
    currentPlayer = prev.currentPlayer;
    lastMove = prev.lastMove;

    playUndoSound();
    renderAllBoardContents();
    updateUI();
}

function endGame(winner) {
    gameActive = false;
    gameResult = winner;
    clearTargetPreview();
    clearNudgeTimeout();

    if (winner === 'D') {
        tiesScore++;
        winnerEmoji.textContent = '🤝';
        winnerText.textContent = "It's a Tie!";
        winnerText.className = 'winner-title';
        winnerSubtitle.textContent = 'What a close battle! Ready for a rematch?';
        playDrawFanfare();
    } else {
        players[winner].score++;
        const p = players[winner];
        winnerEmoji.textContent = p.avatar;
        winnerText.textContent = `${p.name} Wins!`;
        winnerText.className = `winner-title win-${winner.toLowerCase()}`;
        winnerSubtitle.textContent = WIN_CHEERS[Math.floor(Math.random() * WIN_CHEERS.length)];
        playVictoryFanfare();
        launchConfetti();
    }

    saveState();
    syncPlayerHeaderUI();
    resetButton.textContent = 'Play Again!';
    updateUI();
    showModal(winnerOverlay, overlayReset);
}

// ==========================================
// Modals, Avatars, Names & Controls
// ==========================================
function showModal(overlayEl, focusEl) {
    overlayEl.classList.remove('hidden');
    overlayEl.setAttribute('aria-hidden', 'false');
    if (focusEl) {
        requestAnimationFrame(() => focusEl.focus());
    }
}

function hideModal(overlayEl, returnFocusEl = null) {
    overlayEl.classList.add('hidden');
    overlayEl.setAttribute('aria-hidden', 'true');
    if (returnFocusEl) {
        returnFocusEl.focus();
    }
}

function cycleAvatar(playerKey, btnEl) {
    const otherKey = playerKey === 'X' ? 'O' : 'X';
    let idx = MASCOTS.indexOf(players[playerKey].avatar);
    do {
        idx = (idx + 1) % MASCOTS.length;
    } while (MASCOTS[idx] === players[otherKey].avatar);

    players[playerKey].avatar = MASCOTS[idx];
    saveState();
    syncPlayerHeaderUI();
    updateStatusBanner();
    playAvatarSound();

    btnEl.classList.remove('avatar-pop');
    void btnEl.offsetWidth;
    btnEl.classList.add('avatar-pop');
}

function handleNameChange(playerKey, inputEl) {
    const trimmed = inputEl.value.trim().slice(0, 14);
    players[playerKey].name = trimmed || (playerKey === 'X' ? 'Player 1' : 'Player 2');
    inputEl.value = players[playerKey].name;
    saveState();
    updateStatusBanner();
}

function disarmResetScores() {
    if (resetScoresConfirmTimeoutId) {
        clearTimeout(resetScoresConfirmTimeoutId);
        resetScoresConfirmTimeoutId = null;
    }
    resetScoresButton.classList.remove('is-armed');
    resetScoresButton.textContent = 'Reset Scores';
}

function handleResetScores() {
    if (!resetScoresButton.classList.contains('is-armed')) {
        resetScoresButton.classList.add('is-armed');
        resetScoresButton.textContent = 'Tap Again to Clear';
        playNudgeSound();
        resetScoresConfirmTimeoutId = setTimeout(disarmResetScores, 3000);
        return;
    }

    disarmResetScores();
    players.X.score = 0;
    players.O.score = 0;
    tiesScore = 0;
    saveState();
    syncPlayerHeaderUI();
    playUndoSound();
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    saveState();
    syncPlayerHeaderUI();
    if (soundEnabled) {
        playAvatarSound();
    }
}

// ==========================================
// Event Listeners
// ==========================================
gameBoardContainer.addEventListener('click', handleBoardClick);
gameBoardContainer.addEventListener('mouseover', handleCellHoverOrFocus);
gameBoardContainer.addEventListener('focusin', handleCellHoverOrFocus);
gameBoardContainer.addEventListener('mouseleave', clearTargetPreview);
gameBoardContainer.addEventListener('focusout', clearTargetPreview);

undoButton.addEventListener('click', handleUndo);

resetButton.addEventListener('click', () => {
    initGame({ alternateStarter: !gameActive });
});

overlayReset.addEventListener('click', () => {
    initGame({ alternateStarter: true });
});

peekBoardButton.addEventListener('click', () => {
    hideModal(winnerOverlay, resetButton);
});

resetScoresButton.addEventListener('click', handleResetScores);
soundToggle.addEventListener('click', toggleSound);

avatarBtnX.addEventListener('click', () => cycleAvatar('X', avatarBtnX));
avatarBtnO.addEventListener('click', () => cycleAvatar('O', avatarBtnO));

nameInputX.addEventListener('change', () => handleNameChange('X', nameInputX));
nameInputO.addEventListener('change', () => handleNameChange('O', nameInputO));
nameInputX.addEventListener('keydown', e => {
    if (e.key === 'Enter') nameInputX.blur();
});
nameInputO.addEventListener('keydown', e => {
    if (e.key === 'Enter') nameInputO.blur();
});

helpButton.addEventListener('click', () => showModal(helpOverlay, gotItButton));
closeHelpButton.addEventListener('click', () => hideModal(helpOverlay, helpButton));
gotItButton.addEventListener('click', () => hideModal(helpOverlay, helpButton));

helpOverlay.addEventListener('click', e => {
    if (e.target === helpOverlay) hideModal(helpOverlay, helpButton);
});

winnerOverlay.addEventListener('click', e => {
    if (e.target === winnerOverlay) hideModal(winnerOverlay, resetButton);
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        if (!helpOverlay.classList.contains('hidden')) {
            hideModal(helpOverlay, helpButton);
        } else if (!winnerOverlay.classList.contains('hidden')) {
            hideModal(winnerOverlay, resetButton);
        }
    }
});

// Boot
loadSavedState();
initGame();
