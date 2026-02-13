import { MoveValidator } from './MoveValidator.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

export class ChessEngine {
  constructor(gameState) {
    this.gameState = gameState;
  }

  getAllValidMoves(color) {
    const moves = [];
    
    for (let fromRow = 0; fromRow < GAME_CONFIG.BOARD_SIZE; fromRow++) {
      for (let fromCol = 0; fromCol < GAME_CONFIG.BOARD_SIZE; fromCol++) {
        const piece = this.gameState.getPiece(fromRow, fromCol);
        if (piece && piece.color === color) {
          for (let toRow = 0; toRow < GAME_CONFIG.BOARD_SIZE; toRow++) {
            for (let toCol = 0; toCol < GAME_CONFIG.BOARD_SIZE; toCol++) {
              const validation = MoveValidator.validateMove(
                this.gameState, fromRow, fromCol, toRow, toCol
              );
              if (validation.isValid) {
                moves.push({ fromRow, fromCol, toRow, toCol });
              }
            }
          }
        }
      }
    }
    
    return moves;
  }

  isCheckmate(color) {
    if (!MoveValidator.isInCheck(this.gameState, color)) {
      return false;
    }
    return this.getAllValidMoves(color).length === 0;
  }

  isStalemate(color) {
    if (MoveValidator.isInCheck(this.gameState, color)) {
      return false;
    }
    return this.getAllValidMoves(color).length === 0;
  }

  makeMove(fromRow, fromCol, toRow, toCol) {
    const validation = MoveValidator.validateMove(
      this.gameState, fromRow, fromCol, toRow, toCol
    );
    
    if (!validation.isValid) {
      throw new Error(`Invalid move: ${validation.errors.join(', ')}`);
    }

    const piece = this.gameState.getPiece(fromRow, fromCol);
    
    // Handle en passant capture
    if (piece.type === 'pawn' && 
        MoveValidator.isEnPassantCapture(this.gameState, fromRow, fromCol, toRow, toCol)) {
      // Remove the captured pawn
      this.gameState.removePiece(this.gameState.lastMove.toRow, this.gameState.lastMove.toCol);
    }
    
    // Record the move for en passant tracking
    this.gameState.lastMove = {
      fromRow,
      fromCol,
      toRow,
      toCol,
      piece: piece.clone()
    };
    
    // Make the move
    this.gameState.removePiece(fromRow, fromCol);
    this.gameState.setPiece(toRow, toCol, piece);
    piece.hasMoved = true;
    
    return {
      isValid: true,
      isCheck: MoveValidator.isInCheck(this.gameState, this.gameState.currentPlayer === 'white' ? 'black' : 'white'),
      isCheckmate: this.isCheckmate(this.gameState.currentPlayer === 'white' ? 'black' : 'white'),
      isStalemate: this.isStalemate(this.gameState.currentPlayer === 'white' ? 'black' : 'white')
    };
  }

  isPawnPromotion(row, color) {
    return (color === 'white' && row === 0) || (color === 'black' && row === 7);
  }

  promotePawn(row, col, newPieceType) {
    const piece = this.gameState.getPiece(row, col);
    if (!piece || piece.type !== 'pawn') {
      throw new Error('No pawn at specified position');
    }
    
    if (!['queen', 'rook', 'bishop', 'knight'].includes(newPieceType)) {
      throw new Error('Invalid promotion piece type');
    }
    
    piece.type = newPieceType;
  }
}