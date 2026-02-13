import { GAME_CONFIG } from '../config/gameConfig.js';

export class Validator {
  static validateGameState(gameState) {
    const errors = [];
    
    if (!gameState) {
      errors.push('Game state is null or undefined');
      return { isValid: false, errors };
    }
    
    // Validate board
    if (!Array.isArray(gameState.board) || gameState.board.length !== GAME_CONFIG.BOARD_SIZE) {
      errors.push('Invalid board structure');
    }
    
    // Validate armies
    if (!gameState.armies || !gameState.armies.white || !gameState.armies.black) {
      errors.push('Invalid army structure');
    }
    
    // Validate game phase
    if (!Object.values(GAME_CONFIG.GAME_PHASES).includes(gameState.gamePhase)) {
      errors.push('Invalid game phase');
    }
    
    // Validate current player
    if (!['white', 'black'].includes(gameState.currentPlayer)) {
      errors.push('Invalid current player');
    }
    
    return { isValid: errors.length === 0, errors };
  }

  static validateArmy(army) {
    const errors = [];
    
    if (!army) {
      errors.push('Army is null or undefined');
      return { isValid: false, errors };
    }
    
    // Validate color
    if (!['white', 'black'].includes(army.color)) {
      errors.push('Invalid army color');
    }
    
    // Validate pieces
    if (!army.pieces || typeof army.pieces !== 'object') {
      errors.push('Invalid pieces structure');
    } else {
      // Check piece quantities
      Object.entries(army.pieces).forEach(([type, quantity]) => {
        if (!GAME_CONFIG.PIECE_COSTS.hasOwnProperty(type)) {
          errors.push(`Invalid piece type: ${type}`);
        }
        
        if (typeof quantity !== 'number' || quantity < 0) {
          errors.push(`Invalid quantity for ${type}: ${quantity}`);
        }
      });
      
      // Check total cost
      if (army.getTotalCost() > GAME_CONFIG.MAX_POINTS) {
        errors.push(`Army exceeds point limit: ${army.getTotalCost()}/${GAME_CONFIG.MAX_POINTS}`);
      }
      
      // Check total pieces
      if (army.getTotalPieces() > GAME_CONFIG.MAX_PIECES) {
        errors.push(`Army exceeds piece limit: ${army.getTotalPieces()}/${GAME_CONFIG.MAX_PIECES}`);
      }
    }
    
    return { isValid: errors.length === 0, errors };
  }

  static validatePiece(piece) {
    const errors = [];
    
    if (!piece) {
      errors.push('Piece is null or undefined');
      return { isValid: false, errors };
    }
    
    // Validate type
    if (!['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].includes(piece.type)) {
      errors.push(`Invalid piece type: ${piece.type}`);
    }
    
    // Validate color
    if (!['white', 'black'].includes(piece.color)) {
      errors.push(`Invalid piece color: ${piece.color}`);
    }
    
    return { isValid: errors.length === 0, errors };
  }

  static validatePosition(row, col) {
    const errors = [];
    
    if (typeof row !== 'number' || row < 0 || row >= GAME_CONFIG.BOARD_SIZE) {
      errors.push(`Invalid row: ${row}`);
    }
    
    if (typeof col !== 'number' || col < 0 || col >= GAME_CONFIG.BOARD_SIZE) {
      errors.push(`Invalid column: ${col}`);
    }
    
    return { isValid: errors.length === 0, errors };
  }

  static validateMove(move) {
    const errors = [];
    
    if (!move) {
      errors.push('Move is null or undefined');
      return { isValid: false, errors };
    }
    
    // Validate coordinates
    const fromValidation = this.validatePosition(move.fromRow, move.fromCol);
    const toValidation = this.validatePosition(move.toRow, move.toCol);
    
    errors.push(...fromValidation.errors);
    errors.push(...toValidation.errors);
    
    // Check if move is to same square
    if (move.fromRow === move.toRow && move.fromCol === move.toCol) {
      errors.push('Cannot move to same square');
    }
    
    return { isValid: errors.length === 0, errors };
  }
}