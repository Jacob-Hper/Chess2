import { GAME_CONFIG } from '../config/gameConfig.js';
import { Army } from './Army.js';

export class GameState {
  constructor() {
    this.reset();
  }

  reset() {
    this.board = this.createEmptyBoard();
    this.armies = {
      white: new Army('white'),
      black: new Army('black')
    };
    this.availablePieces = {
      white: new Army('white'),
      black: new Army('black')
    };
    this.gamePhase = GAME_CONFIG.GAME_PHASES.HOME;
    this.selectionPhase = 'white';
    this.placementPhase = 'white';
    this.currentPlayer = 'white';
    this.selectedSquare = null;
    this.selectedPieceType = null;
    this.lastMove = null;
    this.isFlipped = false;
  }

  createEmptyBoard() {
    return Array(GAME_CONFIG.BOARD_SIZE)
      .fill(null)
      .map(() => Array(GAME_CONFIG.BOARD_SIZE).fill(null));
  }

  getPiece(row, col) {
    if (!this.isValidPosition(row, col)) {
      return null;
    }
    return this.board[row][col];
  }

  setPiece(row, col, piece) {
    if (!this.isValidPosition(row, col)) {
      throw new Error(`Invalid position: ${row}, ${col}`);
    }
    this.board[row][col] = piece;
  }

  removePiece(row, col) {
    if (!this.isValidPosition(row, col)) {
      throw new Error(`Invalid position: ${row}, ${col}`);
    }
    const piece = this.board[row][col];
    this.board[row][col] = null;
    return piece;
  }

  isValidPosition(row, col) {
    return row >= 0 && row < GAME_CONFIG.BOARD_SIZE && 
           col >= 0 && col < GAME_CONFIG.BOARD_SIZE;
  }

  isValidPlacementZone(row, color) {
    const zone = GAME_CONFIG.PLACEMENT_ZONES[color];
    return row >= zone.minRow && row <= zone.maxRow;
  }

  findKing(color) {
    for (let row = 0; row < GAME_CONFIG.BOARD_SIZE; row++) {
      for (let col = 0; col < GAME_CONFIG.BOARD_SIZE; col++) {
        const piece = this.board[row][col];
        if (piece && piece.type === 'king' && piece.color === color) {
          return { row, col };
        }
      }
    }
    return null;
  }

  // DEPRICATED?
  countPieces(color, type = null) {
    let count = 0;
    for (let row = 0; row < GAME_CONFIG.BOARD_SIZE; row++) {
      for (let col = 0; col < GAME_CONFIG.BOARD_SIZE; col++) {
        const piece = this.board[row][col];
        if (piece && piece.color === color) {
          if (!type || piece.type === type) {
            count++;
          }
        }
      }
    }
    return count;
  }
  // DEPRICATED?

  switchPlayer() {
    this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
  }

  clone() {
    const newState = new GameState();
    
    // Deep clone board
    newState.board = this.board.map(row => 
      row.map(piece => piece ? piece.clone() : null)
    );
    
    // Clone armies
    newState.armies.white = this.armies.white.clone();
    newState.armies.black = this.armies.black.clone();
    newState.availablePieces.white = this.availablePieces.white.clone();
    newState.availablePieces.black = this.availablePieces.black.clone();
    
    // Copy primitive values
    newState.gamePhase = this.gamePhase;
    newState.selectionPhase = this.selectionPhase;
    newState.placementPhase = this.placementPhase;
    newState.currentPlayer = this.currentPlayer;
    newState.selectedSquare = this.selectedSquare ? { ...this.selectedSquare } : null;
    newState.selectedPieceType = this.selectedPieceType;
    newState.lastMove = this.lastMove ? { ...this.lastMove } : null;
    newState.isFlipped = this.isFlipped;
    
    return newState;
  }
}