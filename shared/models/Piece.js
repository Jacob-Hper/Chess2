import { GAME_CONFIG } from '../config/gameConfig.js';

export class Piece {
  constructor(type, color) {
    this.type = type;
    this.color = color;
    this.hasMoved = false;
  }

  getSymbol() {
    return GAME_CONFIG.PIECE_SYMBOLS[this.color][this.type];
  }

  getCost() {
    return GAME_CONFIG.PIECE_COSTS[this.type] || 0;
  }

  clone() {
    const piece = new Piece(this.type, this.color);
    piece.hasMoved = this.hasMoved;
    return piece;
  }

  static isValidType(type) {
    return ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].includes(type);
  }

  static isValidColor(color) {
    return ['white', 'black'].includes(color);
  }
}