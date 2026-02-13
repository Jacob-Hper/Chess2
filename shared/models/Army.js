import { GAME_CONFIG } from '../config/gameConfig.js';
import { Piece } from './Piece.js';

export class Army {
  constructor(color) {
    this.color = color;
    this.pieces = {
      pawn: 0,
      bishop: 0,
      knight: 0,
      rook: 0,
      queen: 0
    };
  }

  addPiece(type, quantity = 1) {
    if (!Piece.isValidType(type) || type === 'king') {
      throw new Error(`Invalid piece type: ${type}`);
    }
    this.pieces[type] = Math.max(0, this.pieces[type] + quantity);
  }

  removePiece(type, quantity = 1) {
    if (!this.pieces[type]) {
      throw new Error(`No ${type} pieces to remove`);
    }
    this.pieces[type] = Math.max(0, this.pieces[type] - quantity);
  }

  getTotalCost() {
    return Object.entries(this.pieces).reduce((total, [type, quantity]) => {
      return total + (quantity * GAME_CONFIG.PIECE_COSTS[type]);
    }, 0);
  }

  getTotalPieces() {
    return Object.values(this.pieces).reduce((total, quantity) => total + quantity, 0);
  }

  getRemainingPoints() {
    return GAME_CONFIG.MAX_POINTS - this.getTotalCost();
  }

  canAfford(type, quantity = 1) {
    const cost = GAME_CONFIG.PIECE_COSTS[type] * quantity;
    const totalAfterPurchase = this.getTotalPieces() + quantity;
    return this.getRemainingPoints() >= cost && totalAfterPurchase <= GAME_CONFIG.MAX_PIECES;
  }

  reset() {
    Object.keys(this.pieces).forEach(type => {
      this.pieces[type] = 0;
    });
  }

  clone() {
    const army = new Army(this.color);
    army.pieces = { ...this.pieces };
    return army;
  }

  toArray() {
    const result = [];
    Object.entries(this.pieces).forEach(([type, quantity]) => {
      for (let i = 0; i < quantity; i++) {
        result.push(new Piece(type, this.color));
      }
    });
    return result;
  }
}