import { Server } from "socket.io";
import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { MoveValidator } from "../shared/engine/MoveValidator.js";
import { Piece } from "../shared/models/Piece.js";
import { Army } from "../shared/models/Army.js";
import { GameState } from "../shared/models/GameState.js";
import { GAME_CONFIG } from "../shared/config/gameConfig.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);

// UPDATE ORIGIN WHEN PUBLISHING
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Serve static files from client directory (go up one level from /server/)
app.use(express.static(path.join(__dirname, "../client")));
app.use("/shared", express.static(path.join(__dirname, "../shared")));

// Serve index.html for root route
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/index.html"));
});

// Game rooms storage
const rooms = new Map();

// Generate unique room code
function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do {
    code = Array.from(
      { length: 4 },
      () => chars[Math.floor(Math.random() * chars.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

// Helper function to convert server game state to GameState instance
function createGameStateFromServer(serverGameState) {
  const gameState = new GameState();

  // Copy all properties
  gameState.board = serverGameState.board;
  gameState.gamePhase = serverGameState.gamePhase;
  gameState.selectionPhase = serverGameState.selectionPhase;
  gameState.placementPhase = serverGameState.placementPhase;
  gameState.currentPlayer = serverGameState.currentPlayer;
  gameState.lastMove = serverGameState.lastMove;

  // Convert armies to Army instances
  gameState.armies.white = new Army("white");
  gameState.armies.white.pieces = serverGameState.armies.white.pieces;
  gameState.armies.black = new Army("black");
  gameState.armies.black.pieces = serverGameState.armies.black.pieces;

  // Do the same for availablePieces
  gameState.availablePieces.white = new Army("white");
  gameState.availablePieces.white.pieces =
    serverGameState.availablePieces.white.pieces;
  gameState.availablePieces.black = new Army("black");
  gameState.availablePieces.black.pieces =
    serverGameState.availablePieces.black.pieces;

  // Convert pieces from plain objects back to Piece instances
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (gameState.board[row][col]) {
        const pieceData = gameState.board[row][col];
        gameState.board[row][col] = new Piece(pieceData.type, pieceData.color);
        if (pieceData.hasMoved) {
          gameState.board[row][col].hasMoved = pieceData.hasMoved;
        }
      }
    }
  }

  return gameState;
}


// REPLACE WITH FUNCTION FROM GAME CONTROLLER
function wouldKingBeInCheck(serverGameState, row, col, color) {
  // Convert to GameState instance for proper validation
  const gameState = createGameStateFromServer(serverGameState);

  // Temporarily place king
  const originalPiece = gameState.getPiece(row, col);
  const king = new Piece("king", color);
  gameState.setPiece(row, col, king);

  // Check if king would be attacked
  const enemyColor = color === "white" ? "black" : "white";
  const inCheck = MoveValidator.isSquareAttacked(
    gameState,
    row,
    col,
    enemyColor
  );

  // Restore original state
  gameState.setPiece(row, col, originalPiece);

  return inCheck;
}

// Filter game state based on what player should see
function filterStateForPlayer(gameState, requestingColor) {
  const filtered = JSON.parse(JSON.stringify(gameState));

  // During selection phase, hide opponent's selections
  if (gameState.gamePhase === "SELECTION") {
    const opponentColor = requestingColor === "white" ? "black" : "white";
    if (gameState.selectionPhase !== requestingColor) {
      // Only show current player's army during their turn
      filtered.armies[opponentColor] = {
        pieces: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 },
      };
    }
  }

  // During placement, show opponent's army but hide placement
  if (gameState.gamePhase === "PLACEMENT") {
    const opponentColor = requestingColor === "white" ? "black" : "white";
    // Clear opponent's placed pieces
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = filtered.board[row][col];
        if (piece && piece.color === opponentColor) {
          filtered.board[row][col] = null;
        }
      }
    }
  }

  // During king placement, show opponent's pieces but hide king
  if (gameState.gamePhase === "KING_PLACEMENT") {
    const opponentColor = requestingColor === "white" ? "black" : "white";
    // Remove opponent's king if placed
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = filtered.board[row][col];
        if (piece && piece.color === opponentColor && piece.type === "king") {
          filtered.board[row][col] = null;
        }
      }
    }
  }

  return filtered;
}

io.on("connection", (socket) => {
  console.log("Player connected:", socket.id);

  // Create new room (host)
  socket.on("host-game", () => {
    const roomCode = generateRoomCode();

    rooms.set(roomCode, {
      host: socket.id,
      guest: null,
      hostColor: "white", // Host is always white
      guestColor: "black",
      gameState: {
        gamePhase: "SELECTION",
        selectionPhase: "white",
        placementPhase: "white",
        currentPlayer: "white",
        board: Array(8)
          .fill(null)
          .map(() => Array(8).fill(null)),
        armies: {
          white: {
            pieces: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 },
          },
          black: {
            pieces: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 },
          },
        },
        availablePieces: {
          white: {
            pieces: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 },
          },
          black: {
            pieces: { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 },
          },
        },
      },
    });

    socket.join(roomCode);
    socket.emit("room-created", { roomCode, playerColor: "white" });
    console.log(`Room created: ${roomCode} by ${socket.id}`);
  });

  // Join existing room (guest)
  socket.on("join-game", (roomCode) => {
    const room = rooms.get(roomCode);

    if (!room) {
      socket.emit("join-error", { message: "Room not found" });
      return;
    }

    if (room.guest) {
      socket.emit("join-error", { message: "Room is full" });
      return;
    }

    room.guest = socket.id;
    socket.join(roomCode);

    // Notify both players
    socket.emit("room-joined", { roomCode, playerColor: "black" });
    io.to(room.host).emit("opponent-joined");

    // Send initial game state to guest
    const filteredState = filterStateForPlayer(room.gameState, "black");
    socket.emit("game-state-update", filteredState);

    console.log(`Player ${socket.id} joined room ${roomCode}`);
  });

  // Handle game state updates
  socket.on("game-action", ({ roomCode, action, data }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const isHost = socket.id === room.host;
    const playerColor = isHost ? room.hostColor : room.guestColor;

    // Validate it's player's turn for actions that require it
    const turnBasedActions = [
      "confirm-army",
      "finish-placement",
      "finish-king-placement",
      "make-move",
    ];
    if (turnBasedActions.includes(action)) {
      const expectedColor =
        action === "make-move"
          ? room.gameState.currentPlayer
          : room.gameState[
              action.includes("army") ? "selectionPhase" : "placementPhase"
            ];

      if (playerColor !== expectedColor) {
        socket.emit("action-error", { message: "Not your turn" });
        return;
      }
    }

    // Update game state based on action
    switch (action) {
      case "update-army":
        room.gameState.armies[playerColor] = data.army;
        break;

      case "confirm-army":
        room.gameState.armies[playerColor] = data.army;
        if (room.gameState.selectionPhase === "white") {
          room.gameState.selectionPhase = "black";
          // Notify black player it's their turn
          io.to(room.guest).emit("phase-transition", {
            phase: "SELECTION",
            activePlayer: "black",
          });
        } else {
          // Both selected, move to placement
          room.gameState.gamePhase = "PLACEMENT";
          room.gameState.placementPhase = "white";
          room.gameState.availablePieces = JSON.parse(
            JSON.stringify(room.gameState.armies)
          );
          io.to(roomCode).emit("phase-transition", {
            phase: "PLACEMENT",
            activePlayer: "white",
          });
        }
        break;

      case "place-piece":
        // Validate placement zone
        const gameStateForPlacement = createGameStateFromServer(room.gameState);
        if (
          !gameStateForPlacement.isValidPlacementZone(data.row, playerColor)
        ) {
          socket.emit("action-error", { message: "Invalid placement zone" });
          return;
        }

        // Check if square is empty
        if (room.gameState.board[data.row][data.col]) {
          socket.emit("action-error", { message: "Square already occupied" });
          return;
        }

        // Check if piece is available
        if (
          room.gameState.availablePieces[playerColor].pieces[data.piece.type] <=
          0
        ) {
          socket.emit("action-error", {
            message: "No pieces of this type available",
          });
          return;
        }

        // Create proper Piece instance
        const newPiece = new Piece(data.piece.type, data.piece.color);
        room.gameState.board[data.row][data.col] = newPiece;
        room.gameState.availablePieces[playerColor].pieces[data.piece.type]--;
        break;

      case "remove-piece":
        const piece = room.gameState.board[data.row][data.col];
        if (piece && piece.color === playerColor) {
          room.gameState.board[data.row][data.col] = null;
          room.gameState.availablePieces[playerColor].pieces[piece.type]++;
        }
        break;

      case "finish-placement":
        // Check if all pieces are placed
        const availablePieces =
          room.gameState.availablePieces[playerColor].pieces;
        const totalRemaining = Object.values(availablePieces).reduce(
          (sum, count) => sum + count,
          0
        );

        if (totalRemaining > 0) {
          socket.emit("action-error", {
            message: "Must place all pieces before finishing",
          });
          return;
        }

        if (room.gameState.placementPhase === "white") {
          room.gameState.placementPhase = "black";
          io.to(room.guest).emit("phase-transition", {
            phase: "PLACEMENT",
            activePlayer: "black",
          });
        } else {
          // Both placed, move to king placement
          room.gameState.gamePhase = "KING_PLACEMENT";
          room.gameState.placementPhase = "white";
          io.to(roomCode).emit("phase-transition", {
            phase: "KING_PLACEMENT",
            activePlayer: "white",
          });
        }
        break;

      case "place-king":
        // Validate placement zone
        const gameStateForKing = createGameStateFromServer(room.gameState);
        if (!gameStateForKing.isValidPlacementZone(data.row, playerColor)) {
          socket.emit("action-error", { message: "Invalid placement zone" });
          return;
        }

        // Check if square is empty
        if (room.gameState.board[data.row][data.col]) {
          socket.emit("action-error", { message: "Square already occupied" });
          return;
        }

        // Check if king would be in check
        if (
          wouldKingBeInCheck(room.gameState, data.row, data.col, playerColor)
        ) {
          socket.emit("action-error", {
            message: "Cannot place king in check",
          });
          return;
        }

        // Create proper Piece instance for king
        const king = new Piece("king", playerColor);
        room.gameState.board[data.row][data.col] = king;
        break;

      case "remove-king":
        room.gameState.board[data.row][data.col] = null;
        break;

      case "finish-king-placement":
        // Check if king is placed
        let kingPlaced = false;
        for (let row = 0; row < 8; row++) {
          for (let col = 0; col < 8; col++) {
            const piece = room.gameState.board[row][col];
            if (piece && piece.type === "king" && piece.color === playerColor) {
              kingPlaced = true;
              break;
            }
          }
          if (kingPlaced) break;
        }

        if (!kingPlaced) {
          socket.emit("action-error", {
            message: "Must place king before finishing",
          });
          return;
        }

        if (room.gameState.placementPhase === "white") {
          room.gameState.placementPhase = "black";
          io.to(room.guest).emit("phase-transition", {
            phase: "KING_PLACEMENT",
            activePlayer: "black",
          });
        } else {
          // Both placed kings, start game
          room.gameState.gamePhase = "PLAYING";
          room.gameState.currentPlayer = "white";
          io.to(roomCode).emit("phase-transition", {
            phase: "PLAYING",
            activePlayer: "white",
          });
        }
        break;

      case "make-move":
        // Validate the move
        const gameStateForMove = createGameStateFromServer(room.gameState);
        const validation = MoveValidator.validateMove(
          gameStateForMove,
          data.fromRow,
          data.fromCol,
          data.toRow,
          data.toCol
        );

        if (!validation.isValid) {
          socket.emit("action-error", {
            message: `Invalid move: ${validation.errors.join(", ")}`,
          });
          return;
        }

        // Update board with move
        const movingPiece = room.gameState.board[data.fromRow][data.fromCol];
        room.gameState.board[data.toRow][data.toCol] = movingPiece;
        room.gameState.board[data.fromRow][data.fromCol] = null;

        // Mark piece as moved if it's a Piece instance
        if (
          movingPiece &&
          typeof movingPiece === "object" &&
          "hasMoved" in movingPiece
        ) {
          movingPiece.hasMoved = true;
        }

        // Handle pawn promotion if needed
        if (data.promotion && movingPiece) {
          // Create new promoted piece
          const promotedPiece = new Piece(data.promotion, movingPiece.color);
          promotedPiece.hasMoved = true;
          room.gameState.board[data.toRow][data.toCol] = promotedPiece;
        }

        // Switch player
        room.gameState.currentPlayer =
          room.gameState.currentPlayer === "white" ? "black" : "white";
        room.gameState.lastMove = {
          from: [data.fromRow, data.fromCol],
          to: [data.toRow, data.toCol],
        };
        break;
    }

    // Broadcast filtered state to both players
    const hostState = filterStateForPlayer(room.gameState, room.hostColor);
    const guestState = filterStateForPlayer(room.gameState, room.guestColor);

    io.to(room.host).emit("game-state-update", hostState);
    if (room.guest) {
      io.to(room.guest).emit("game-state-update", guestState);
    }
  });

  // Handle disconnection
  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);

    // Find and cleanup room
    for (const [roomCode, room] of rooms.entries()) {
      if (room.host === socket.id || room.guest === socket.id) {
        // Notify other player
        const otherId = room.host === socket.id ? room.guest : room.host;
        if (otherId) {
          io.to(otherId).emit("opponent-disconnected");
        }
        rooms.delete(roomCode);
        console.log(`Room ${roomCode} deleted due to disconnection`);
        break;
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`Chess 2 server running on http://localhost:${PORT}`);
  console.log(`Active rooms: ${rooms.size}`);
});
