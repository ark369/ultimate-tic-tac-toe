/**
 * Ultimate Tic Tac Toe - Game Logic
 */

// State Management
let currentPlayer = 'X';
let gameBoard = Array(9).fill(null).map(() => Array(9).fill(null)); // 9x9 board
let globalBoard = Array(9).fill(null); // Winners of local boards: null, 'X', 'O', or 'D' (Draw)
let nextBoardIndex = -1; // Index of the board the next move must be in. -1 means any board.
let gameActive = true;

// DOM Elements
const gameBoardContainer = document.getElementById('game-board');
const statusText = document.getElementById('status');
const currentPlayerSpan = document.getElementById('current-player');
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

// Initialize Game
function initGame() {
    gameBoardContainer.innerHTML = '';
    currentPlayer = 'X';
    gameBoard = Array(9).fill(null).map(() => Array(9).fill(null));
    globalBoard = Array(9).fill(null);
    nextBoardIndex = -1;
    gameActive = true;

    // Create 9 local boards
    for (let b = 0; b < 9; b++) {
        const boardDiv = document.createElement('div');
        boardDiv.classList.add('local-board');
        boardDiv.dataset.index = b;
        
        // Create 9 cells for each local board
        for (let c = 0; c < 9; c++) {
            const cellDiv = document.createElement('div');
            cellDiv.classList.add('cell');
            cellDiv.dataset.board = b;
            cellDiv.dataset.cell = c;
            cellDiv.addEventListener('click', handleCellClick);
            boardDiv.appendChild(cellDiv);
        }
        
        gameBoardContainer.appendChild(boardDiv);
    }

    updateUI();
    winnerOverlay.classList.add('hidden');
}

// Handle Cell Click
function handleCellClick(e) {
    if (!gameActive) return;

    const b = parseInt(e.target.dataset.board);
    const c = parseInt(e.target.dataset.cell);

    // Validate Move
    if (nextBoardIndex !== -1 && nextBoardIndex !== b) return; // Must play in mandatory board
    if (globalBoard[b] !== null) return; // Board already won/drawn
    if (gameBoard[b][c] !== null) return; // Cell already occupied

    // Execute Move
    gameBoard[b][c] = currentPlayer;
    e.target.textContent = currentPlayer;
    e.target.classList.add(currentPlayer.toLowerCase());

    // Check Local Win
    const localWinner = checkWinner(gameBoard[b]);
    if (localWinner) {
        globalBoard[b] = localWinner;
        const boardElement = document.querySelector(`.local-board[data-index="${b}"]`);
        boardElement.classList.add(`won-${localWinner.toLowerCase()}`);
        
        // Check Global Win
        const globalWinner = checkWinner(globalBoard);
        if (globalWinner) {
            endGame(globalWinner);
            return;
        }
    } else if (gameBoard[b].every(cell => cell !== null)) {
        // Local Draw
        globalBoard[b] = 'D';
        const boardElement = document.querySelector(`.local-board[data-index="${b}"]`);
        boardElement.classList.add('draw');
    }

    // Determine Next Board
    // If the target board is already won or drawn, the next player can go anywhere
    if (globalBoard[c] !== null) {
        nextBoardIndex = -1;
    } else {
        nextBoardIndex = c;
    }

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
function updateUI() {
    currentPlayerSpan.textContent = currentPlayer;
    currentPlayerSpan.className = `player-${currentPlayer.toLowerCase()}`;
    
    // Highlight Active Board
    document.querySelectorAll('.local-board').forEach((board, index) => {
        board.classList.remove('active');
        if (gameActive && (nextBoardIndex === -1 || nextBoardIndex === index) && globalBoard[index] === null) {
            board.classList.add('active');
        }
    });

    // Update Next Move Hint
    if (nextBoardIndex === -1) {
        nextBoardIndicator.textContent = 'Any Board';
    } else {
        const row = Math.floor(nextBoardIndex / 3) + 1;
        const col = (nextBoardIndex % 3) + 1;
        nextBoardIndicator.textContent = `Board ${nextBoardIndex + 1}`;
    }
}

// End Game
function endGame(winner) {
    gameActive = false;
    updateUI();
    winnerText.textContent = winner === 'D' ? "It's a Draw!" : `Player ${winner} Wins!`;
    winnerOverlay.classList.remove('hidden');
}

// Event Listeners
resetButton.addEventListener('click', initGame);
overlayReset.addEventListener('click', initGame);

// Start
initGame();
