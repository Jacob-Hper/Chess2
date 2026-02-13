export const GAME_CONFIG = {
  BOARD_SIZE: 8,
  MAX_POINTS: 39,
  MAX_PIECES: 31,
  PIECE_COSTS: {
    pawn: 1,
    bishop: 3,
    knight: 3,
    rook: 5,
    queen: 9
  },
  PLACEMENT_ZONES: {
    white: { minRow: 4, maxRow: 7 },
    black: { minRow: 0, maxRow: 3 }
  },
  PIECE_SYMBOLS: {
    white: {
      king: "♔",
      queen: "♕",
      rook: "♖",
      bishop: "♗",
      knight: "♘",
      pawn: "♙",
    },
    black: {
      king: "♚",
      queen: "♛",
      rook: "♜",
      bishop: "♝",
      knight: "♞",
      pawn: "♟",
    },
  },
  GAME_PHASES: {
    HOME: 'home',
    SELECTION: 'SELECTION',
    PLACEMENT: 'PLACEMENT',
    KING_PLACEMENT: 'KING_PLACEMENT',
    PLAYING: 'PLAYING'
  }
};