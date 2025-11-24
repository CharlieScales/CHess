// Import chess.js as an ES module
import { Chess } from "https://esm.sh/chess.js@1.0.0";

const SQUARES = [
  "a8","b8","c8","d8","e8","f8","g8","h8",
  "a7","b7","c7","d7","e7","f7","g7","h7",
  "a6","b6","c6","d6","e6","f6","g6","h6",
  "a5","b5","c5","d5","e5","f5","g5","h5",
  "a4","b4","c4","d4","e4","f4","g4","h4",
  "a3","b3","c3","d3","e3","f3","g3","h3",
  "a2","b2","c2","d2","e2","f2","g2","h2",
  "a1","b1","c1","d1","e1","f1","g1","h1"
];

let game = new Chess();
const humanColor = "w";
const botColor = "b";
let selectedSquare = null;
let botBusy = false;

function pieceToUnicode(piece) {
  const key = piece.color + piece.type;
  const map = {
    wp: "♙",
    wn: "♘",
    wb: "♗",
    wr: "♖",
    wq: "♕",
    wk: "♔",
    bp: "♟",
    bn: "♞",
    bb: "♝",
    br: "♜",
    bq: "♛",
    bk: "♚"
  };
  return map[key] || "";
}

// coord helpers
function squareToCoords(sq) {
  const fileChar = sq[0];
  const rankChar = sq[1];
  const file = fileChar.charCodeAt(0) - "a".charCodeAt(0);
  const rank = parseInt(rankChar, 10) - 1;
  return { file, rank };
}

function coordsToSquare(file, rank) {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  const fileChar = String.fromCharCode("a".charCodeAt(0) + file);
  const rankChar = String(rank + 1);
  return fileChar + rankChar;
}

function addAttack(reach, color, file, rank) {
  const sq = coordsToSquare(file, rank);
  if (!sq) return;
  if (!reach[sq]) return;
  reach[sq][color] += 1;
}

function addRayAttacks(gameInstance, reach, color, fromFile, fromRank, directions) {
  for (const [df, dr] of directions) {
    let f = fromFile + df;
    let r = fromRank + dr;
    while (true) {
      const sq = coordsToSquare(f, r);
      if (!sq) break;
      addAttack(reach, color, f, r);
      const occupant = gameInstance.get(sq);
      if (occupant) break;
      f += df;
      r += dr;
    }
  }
}

// attack map, not legal-move list
function computeReachMap(gameInstance) {
  const reach = {};
  for (const sq of SQUARES) {
    reach[sq] = { w: 0, b: 0 };
  }

  for (const sq of SQUARES) {
    const piece = gameInstance.get(sq);
    if (!piece) continue;

    const color = piece.color;
    const type = piece.type;
    const { file, rank } = squareToCoords(sq);

    if (type === "p") {
      const dir = color === "w" ? 1 : -1;
      addAttack(reach, color, file - 1, rank + dir);
      addAttack(reach, color, file + 1, rank + dir);
    } else if (type === "n") {
      const knightOffsets = [
        [1, 2], [2, 1], [2, -1], [1, -2],
        [-1, -2], [-2, -1], [-2, 1], [-1, 2]
      ];
      for (const [df, dr] of knightOffsets) {
        addAttack(reach, color, file + df, rank + dr);
      }
    } else if (type === "b") {
      const dirs = [
        [1, 1], [1, -1], [-1, 1], [-1, -1]
      ];
      addRayAttacks(gameInstance, reach, color, file, rank, dirs);
    } else if (type === "r") {
      const dirs = [
        [1, 0], [-1, 0], [0, 1], [0, -1]
      ];
      addRayAttacks(gameInstance, reach, color, file, rank, dirs);
    } else if (type === "q") {
      const dirs = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1]
      ];
      addRayAttacks(gameInstance, reach, color, file, rank, dirs);
    } else if (type === "k") {
      const kingOffsets = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1]
      ];
      for (const [df, dr] of kingOffsets) {
        addAttack(reach, color, file + df, rank + dr);
      }
    }
  }

  return reach;
}

function tintForSquare(counts) {
  const diff = counts.w - counts.b;
  if (diff === 0) return null;

  const magnitude = Math.abs(diff);
  const maxMagnitude = 6;
  const clamped = Math.min(magnitude, maxMagnitude);
  const alpha = clamped / maxMagnitude;

  if (diff > 0) {
    return `rgba(0, 255, 0, ${alpha})`;
  } else {
    return `rgba(255, 0, 0, ${alpha})`;
  }
}

function updateStatus() {
  const statusEl = document.getElementById("status");
  if (!statusEl) return;

  if (game.game_over()) {
    if (game.in_checkmate()) {
      const winner = game.turn() === "w" ? "Black" : "White";
      statusEl.textContent = `Game over: checkmate, ${winner} wins.`;
    } else if (game.in_stalemate()) {
      statusEl.textContent = "Game over: stalemate.";
    } else if (game.in_draw()) {
      statusEl.textContent = "Game over: draw.";
    } else {
      statusEl.textContent = "Game over.";
    }
    return;
  }

  const side = game.turn() === "w" ? "White" : "Black";
  statusEl.textContent = `Turn: ${side}`;
}

function renderBoard() {
  const boardEl = document.getElementById("board");
  boardEl.innerHTML = "";

  const reach = computeReachMap(game);

  for (let idx = 0; idx < SQUARES.length; idx++) {
    const sq = SQUARES[idx];

    // robust way to color squares and allow click hit testing
    const rankIndex = Math.floor(idx / 8);
    const fileIndex = idx % 8;
    const isLight = (rankIndex + fileIndex) % 2 === 0;

    const squareEl = document.createElement("div");
    squareEl.dataset.square = sq;
    let classes = "square " + (isLight ? "light" : "dark");
    if (sq === selectedSquare) {
      classes += " selected";
    }
    squareEl.className = classes;

    const counts = reach[sq];
    squareEl.title = `${sq}: white ${counts.w}, black ${counts.b}`;

    const tint = tintForSquare(counts);
    if (tint) {
      squareEl.style.boxShadow = `inset 0 0 0 9999px ${tint}`;
    }

    const piece = game.get(sq);
    if (piece) {
      const span = document.createElement("span");
      span.className = "piece";
      span.textContent = pieceToUnicode(piece);
      squareEl.appendChild(span);
    }

    boardEl.appendChild(squareEl);
  }

  const fenInput = document.getElementById("fenInput");
  if (fenInput) {
    fenInput.value = game.fen();
  }

  updateStatus();
}

function handleSquareClick(event) {
  if (botBusy) return;
  if (game.game_over()) return;
  if (game.turn() !== humanColor) return;

  // walk up DOM to find the square div
  let el = event.target;
  while (el && !el.classList.contains("square")) {
    el = el.parentElement;
  }
  if (!el) return;

  const sq = el.dataset.square;
  if (!sq) return;

  const piece = game.get(sq);

  if (!selectedSquare) {
    if (piece && piece.color === humanColor) {
      selectedSquare = sq;
      renderBoard();
    }
    return;
  }

  if (sq === selectedSquare) {
    selectedSquare = null;
    renderBoard();
    return;
  }

  const move = game.move({ from: selectedSquare, to: sq, promotion: "q" });

  if (move == null) {
    if (piece && piece.color === humanColor) {
      selectedSquare = sq;
    } else {
      selectedSquare = null;
    }
    renderBoard();
    return;
  }

  selectedSquare = null;
  renderBoard();

  if (!game.game_over()) {
    botMove();
  }
}

function botMove() {
  if (game.turn() !== botColor) return;
  botBusy = true;

  setTimeout(() => {
    const moves = game.moves();
    if (moves.length > 0) {
      const choice = moves[Math.floor(Math.random() * moves.length)];
      game.move(choice);
    }
    botBusy = false;
    renderBoard();
  }, 250);
}

function resetPosition() {
  game = new Chess();
  selectedSquare = null;
  botBusy = false;
  renderBoard();
}

function loadFromFen() {
  const input = document.getElementById("fenInput");
  if (!input) return;

  const fen = input.value.trim();
  if (!fen) return;

  const newGame = new Chess();
  const ok = newGame.load(fen);
  if (!ok) {
    alert("FEN could not be loaded. Check that it is valid.");
    return;
  }

  game = newGame;
  selectedSquare = null;
  botBusy = false;
  renderBoard();
}

// wiring once DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  const boardEl = document.getElementById("board");
  const resetBtn = document.getElementById("resetBtn");
  const loadFenBtn = document.getElementById("loadFenBtn");

  if (boardEl) boardEl.addEventListener("click", handleSquareClick);
  if (resetBtn) resetBtn.addEventListener("click", resetPosition);
  if (loadFenBtn) loadFenBtn.addEventListener("click", loadFromFen);

  renderBoard();
});
