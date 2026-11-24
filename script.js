/**
 * Ultimate Tic Tac Toe - Game Logic
 */

// State Management
let currentPlayer = 'X';
let gameBoard = Array(9).fill(null).map(() => Array(9).fill(null)); // 9x9 board
let globalBoard = Array(9).fill(null); // Winners of local boards: null, 'X', 'O', or 'D' (Draw)
let nextBoardIndex = -1; // Index of the board the next move must be in. -1 means any board.
let gameActive = true;
let boardElements = [];

// DOM Elements
const gameBoardContainer = document.getElementById('game-board');
const statusText = document.getElementById('status');
const nextBoardIndicator = document.getElementById('next-board-indicator');
const resetButton = document.getElementById('reset-button');
const winnerOverlay = document.getElementById('winner-overlay');
const winnerText = document.getElementById('winner-text');
const overlayReset = document.getElementById('overlay-reset');

// Constants for Winning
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

// Initialize Game
function initGame() {
    gameBoardContainer.innerHTML = '';
    currentPlayer = 'X';
    gameBoard = Array(9).fill(null).map(() => Array(9).fill(null));
    globalBoard = Array(9).fill(null);
    nextBoardIndex = -1;
    gameActive = true;
    boardElements = [];

    // Create 9 local boards
    const fragment = document.createDocumentFragment();
    for (let b = 0; b < 9; b++) {
        const boardDiv = document.createElement('div');
        boardDiv.classList.add('local-board');
        boardDiv.dataset.index = String(b);
        boardDiv.setAttribute('role', 'group');
        boardDiv.setAttribute('aria-label', `${POSITION_NAMES[b]} board`);

        // Create 9 cells for each local board
        for (let c = 0; c < 9; c++) {
            const cellBtn = document.createElement('button');
            cellBtn.type = 'button';
            cellBtn.classList.add('cell');
            cellBtn.dataset.board = String(b);
            cellBtn.dataset.cell = String(c);
            cellBtn.setAttribute('aria-label', `${POSITION_NAMES[b]} board, ${POSITION_NAMES[c]} cell`);
            boardDiv.appendChild(cellBtn);
        }

        boardElements.push(boardDiv);
        fragment.appendChild(boardDiv);
    }

    gameBoardContainer.appendChild(fragment);

    winnerOverlay.classList.add('hidden');
    winnerOverlay.setAttribute('aria-hidden', 'true');
    updateUI();
}

// Handle Cell Click (delegated from gameBoardContainer)
function handleBoardClick(e) {
    if (!gameActive) return;

    const cell = e.target.closest('.cell');
    if (!cell || !gameBoardContainer.contains(cell)) return;

    const b = Number.parseInt(cell.dataset.board, 10);
    const c = Number.parseInt(cell.dataset.cell, 10);

    if (Number.isNaN(b) || Number.isNaN(c)) return;

    // Validate Move
    if (nextBoardIndex !== -1 && nextBoardIndex !== b) return; // Must play in mandatory board
    if (globalBoard[b] !== null) return; // Board already won/drawn
    if (gameBoard[b][c] !== null) return; // Cell already occupied

    // Execute Move
    gameBoard[b][c] = currentPlayer;
    cell.textContent = currentPlayer;
    cell.classList.add(currentPlayer.toLowerCase());
    cell.setAttribute(
        'aria-label',
        `${POSITION_NAMES[b]} board, ${POSITION_NAMES[c]} cell, ${currentPlayer}`
    );

    // Check Local Win or Draw
    const localWinner = checkWinner(gameBoard[b]);
    if (localWinner) {
        globalBoard[b] = localWinner;
        boardElements[b].classList.add(`won-${localWinner.toLowerCase()}`);

        // Check Global Win
        const globalWinner = checkWinner(globalBoard);
        if (globalWinner) {
            endGame(globalWinner);
            return;
        }
    } else if (gameBoard[b].every(val => val !== null)) {
        // Local Draw
        globalBoard[b] = 'D';
        boardElements[b].classList.add('draw');
    }

    // Check Global Draw (all 9 local boards are decided without a global 3-in-a-row)
    if (globalBoard.every(status => status !== null)) {
        endGame('D');
        return;
    }

    // Determine Next Board
    // If the target board is already won or drawn, the next player can go anywhere
    nextBoardIndex = globalBoard[c] !== null ? -1 : c;

    // Switch Player
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    updateUI();
}

// Check Winner Helper
function checkWinner(board) {
    for (const combo of WINNING_COMBINATIONS) {
        const [a, b, c] = combo;
        if (board[a] && board[a] !== 'D' && board[a] === board[b] && board[a] === board[c]) {
            return board[a];
        }
    }
    return null;
}

// Update UI Elements
function updateUI(winner = null) {
    if (gameActive) {
        statusText.innerHTML = `Player <span id="current-player" class="player-${currentPlayer.toLowerCase()}">${currentPlayer}</span>'s Turn`;
    } else if (winner === 'D') {
        statusText.textContent = "It's a Draw!";
    } else if (winner) {
        statusText.innerHTML = `Player <span class="player-${winner.toLowerCase()}">${winner}</span> Wins!`;
    }

    // Highlight Active Boards and sync cell disabled states
    boardElements.forEach((board, index) => {
        const isPlayableBoard =
            gameActive &&
            (nextBoardIndex === -1 || nextBoardIndex === index) &&
            globalBoard[index] === null;

        board.classList.toggle('active', isPlayableBoard);

        const cells = board.children;
        for (let c = 0; c < cells.length; c++) {
            cells[c].disabled = !isPlayableBoard || gameBoard[index][c] !== null;
        }
    });

    // Update Next Move Hint
    if (!gameActive) {
        nextBoardIndicator.textContent = 'Game Over';
    } else if (nextBoardIndex === -1) {
        nextBoardIndicator.textContent = 'Any Open Board';
    } else {
        nextBoardIndicator.textContent = `${POSITION_NAMES[nextBoardIndex]} Board`;
    }
}

// End Game
function endGame(winner) {
    gameActive = false;
    updateUI(winner);
    winnerText.textContent = winner === 'D' ? "It's a Draw!" : `Player ${winner} Wins!`;
    winnerOverlay.classList.remove('hidden');
    winnerOverlay.setAttribute('aria-hidden', 'false');
    overlayReset.focus();
}

// Event Listeners
gameBoardContainer.addEventListener('click', handleBoardClick);
resetButton.addEventListener('click', initGame);
overlayReset.addEventListener('click', initGame);

// Start
initGame();
