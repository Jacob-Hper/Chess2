import { GAME_CONFIG } from '../config/gameConfig.js';

export class MoveValidator {
  static validateMove(gameState, fromRow, fromCol, toRow, toCol) {
    const errors = [];
    
    // Basic coordinate validation
    if (!gameState.isValidPosition(fromRow, fromCol) || !gameState.isValidPosition(toRow, toCol)) {
      errors.push('Invalid coordinates');
      return { isValid: false, errors };
    }

    const piece = gameState.getPiece(fromRow, fromCol);
    const targetPiece = gameState.getPiece(toRow, toCol);

    // Piece existence validation
    if (!piece) {
      errors.push('No piece at source position');
      return { isValid: false, errors };
    }

    // Same square validation
    if (fromRow === toRow && fromCol === toCol) {
      errors.push('Cannot move to same square');
      return { isValid: false, errors };
    }

    // Own piece capture validation
    if (targetPiece && targetPiece.color === piece.color) {
      errors.push('Cannot capture own piece');
      return { isValid: false, errors };
    }

    // Piece-specific move validation
    if (!this.isValidPieceMove(gameState, piece.type, fromRow, fromCol, toRow, toCol)) {
      errors.push(`Invalid ${piece.type} move`);
      return { isValid: false, errors };
    }

    // Check validation (would leave king in check)
    if (this.wouldLeaveKingInCheck(gameState, fromRow, fromCol, toRow, toCol)) {
      errors.push('Move would leave king in check');
      return { isValid: false, errors };
    }

    return { isValid: errors.length === 0, errors };
  }

  static isValidPieceMove(gameState, pieceType, fromRow, fromCol, toRow, toCol) {
    const rowDiff = Math.abs(toRow - fromRow);
    const colDiff = Math.abs(toCol - fromCol);

    switch (pieceType) {
      case 'pawn':
        return this.isValidPawnMove(gameState, fromRow, fromCol, toRow, toCol);
      case 'rook':
        return (rowDiff === 0 || colDiff === 0) && 
               this.isPathClear(gameState, fromRow, fromCol, toRow, toCol);
      case 'bishop':
        return rowDiff === colDiff && 
               this.isPathClear(gameState, fromRow, fromCol, toRow, toCol);
      case 'queen':
        return (rowDiff === 0 || colDiff === 0 || rowDiff === colDiff) && 
               this.isPathClear(gameState, fromRow, fromCol, toRow, toCol);
      case 'king':
        return rowDiff <= 1 && colDiff <= 1;
      case 'knight':
        return (rowDiff === 2 && colDiff === 1) || (rowDiff === 1 && colDiff === 2);
      default:
        return false;
    }
  }

  static isValidPawnMove(gameState, fromRow, fromCol, toRow, toCol) {
    const piece = gameState.getPiece(fromRow, fromCol);
    const direction = piece.color === 'white' ? -1 : 1;
    const startRow = piece.color === 'white' ? 6 : 1;
    const targetPiece = gameState.getPiece(toRow, toCol);

    // Forward move
    if (fromCol === toCol) {
      if (toRow === fromRow + direction && !targetPiece) {
        return true;
      }
      // Two squares from starting position
      if (fromRow === startRow && toRow === fromRow + 2 * direction && !targetPiece) {
        return true;
      }
    }

    // Diagonal capture
    if (Math.abs(fromCol - toCol) === 1 && toRow === fromRow + direction) {
      // Regular diagonal capture
      if (targetPiece && targetPiece.color !== piece.color) {
        return true;
      }
      
      // En passant capture
      if (this.isEnPassantCapture(gameState, fromRow, fromCol, toRow, toCol)) {
        return true;
      }
    }

    return false;
  }

  static isEnPassantCapture(gameState, fromRow, fromCol, toRow, toCol) {
    if (!gameState.lastMove) return false;
    
    const piece = gameState.getPiece(fromRow, fromCol);
    const direction = piece.color === 'white' ? -1 : 1;
    const enemyPawnRow = piece.color === 'white' ? 3 : 4;
    
    // Check if we're on the correct rank for en passant
    if (fromRow !== enemyPawnRow) return false;
    
    // Check if last move was a two-square pawn move
    const lastMovePiece = gameState.getPiece(gameState.lastMove.toRow, gameState.lastMove.toCol);
    if (!lastMovePiece || lastMovePiece.type !== 'pawn') return false;
    
    // Check if the last move was a two-square pawn advance
    if (Math.abs(gameState.lastMove.fromRow - gameState.lastMove.toRow) !== 2) return false;
    
    // Check if the target square is behind the enemy pawn
    return (
      gameState.lastMove.toCol === toCol &&
      gameState.lastMove.toRow === fromRow &&
      toRow === fromRow + direction
    );
  }

  static isPathClear(gameState, fromRow, fromCol, toRow, toCol) {
    const rowStep = toRow > fromRow ? 1 : toRow < fromRow ? -1 : 0;
    const colStep = toCol > fromCol ? 1 : toCol < fromCol ? -1 : 0;

    let currentRow = fromRow + rowStep;
    let currentCol = fromCol + colStep;

    while (currentRow !== toRow || currentCol !== toCol) {
      if (gameState.getPiece(currentRow, currentCol)) {
        return false;
      }
      currentRow += rowStep;
      currentCol += colStep;
    }

    return true;
  }

  static wouldLeaveKingInCheck(gameState, fromRow, fromCol, toRow, toCol) {
    // Create a temporary game state
    const tempState = gameState.clone();
    
    // Make the move temporarily
    const piece = tempState.removePiece(fromRow, fromCol);
    tempState.setPiece(toRow, toCol, piece);

    // Check if king would be in check
    return this.isInCheck(tempState, piece.color);
  }

  static isInCheck(gameState, color) {
    const king = gameState.findKing(color);
    if (!king) return false;
    
    return this.isSquareAttacked(gameState, king.row, king.col, color === 'white' ? 'black' : 'white');
  }

  static isSquareAttacked(gameState, row, col, byColor) {
    for (let r = 0; r < GAME_CONFIG.BOARD_SIZE; r++) {
      for (let c = 0; c < GAME_CONFIG.BOARD_SIZE; c++) {
        const piece = gameState.getPiece(r, c);
        if (piece && piece.color === byColor) {
          if (this.canPieceAttackSquare(gameState, piece.type, r, c, row, col)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  static canPieceAttackSquare(gameState, pieceType, fromRow, fromCol, toRow, toCol) {
    const rowDiff = Math.abs(toRow - fromRow);
    const colDiff = Math.abs(toCol - fromCol);

    switch (pieceType) {
      case 'pawn':
        const piece = gameState.getPiece(fromRow, fromCol);
        const direction = piece.color === 'white' ? -1 : 1;
        return Math.abs(fromCol - toCol) === 1 && toRow === fromRow + direction;
      case 'rook':
        return (rowDiff === 0 || colDiff === 0) && 
               this.isPathClear(gameState, fromRow, fromCol, toRow, toCol);
      case 'bishop':
        return rowDiff === colDiff && 
               this.isPathClear(gameState, fromRow, fromCol, toRow, toCol);
      case 'queen':
        return (rowDiff === 0 || colDiff === 0 || rowDiff === colDiff) && 
               this.isPathClear(gameState, fromRow, fromCol, toRow, toCol);
      case 'king':
        return rowDiff <= 1 && colDiff <= 1;
      case 'knight':
        return (rowDiff === 2 && colDiff === 1) || (rowDiff === 1 && colDiff === 2);
      default:
        return false;
    }
  }
}