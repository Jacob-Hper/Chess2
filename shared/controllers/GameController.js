import { GameState } from '../models/GameState.js';
import { Piece } from '../models/Piece.js';
import { ChessEngine } from '../engine/ChessEngine.js';
import { MoveValidator } from '../engine/MoveValidator.js';
import { BoardRenderer } from '/src/ui/BoardRenderer.js';
import { ScreenManager } from '/src/ui/ScreenManager.js';
import { EventBus } from '../utils/EventBus.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

export class GameController {
  constructor() {
    console.log('GameController constructor called');
    console.log('GAME_CONFIG:', GAME_CONFIG);
    
    this.eventBus = new EventBus();
    console.log('EventBus created');
    
    this.gameState = new GameState();
    console.log('GameState created');
    
    this.chessEngine = new ChessEngine(this.gameState);
    console.log('ChessEngine created');
    
    this.boardRenderer = new BoardRenderer(this.gameState, this.eventBus);
    console.log('BoardRenderer created');
    
    this.screenManager = new ScreenManager(this.eventBus);
    console.log('ScreenManager created');
    
    this.setupEventListeners();
    console.log('GameController setup complete');
  }

  setupEventListeners() {
    this.eventBus.on('gameStateChanged', () => {
      this.updateUI();
    });
  }

  // Navigation methods

  // VESTIGIAL??
  startGame() {
    console.log('GameController.startGame() called');
    this.gameState.gamePhase = GAME_CONFIG.GAME_PHASES.SELECTION;
    console.log('Game phase set to:', this.gameState.gamePhase);
    this.initializePieceSelection();
    console.log('Emitting phaseChanged event');
    this.eventBus.emit('phaseChanged', { newPhase: this.gameState.gamePhase });
  }
  // VESTIGIAL??


  goHome() {
    this.gameState.reset();
    this.eventBus.emit('phaseChanged', { newPhase: GAME_CONFIG.GAME_PHASES.HOME });
  }

  backToHome() {
    this.eventBus.emit('phaseChanged', { newPhase: GAME_CONFIG.GAME_PHASES.HOME });
  }

  // Piece selection methods
  initializePieceSelection() {
    this.gameState.selectionPhase = 'white';
    this.gameState.armies.white.reset();
    this.gameState.armies.black.reset();
    this.updatePieceSelectionDisplay();
    this.updateSelectionHeader();
  }

  handlePieceQuantityChange(pieceType, action) {
    const currentArmy = this.gameState.armies[this.gameState.selectionPhase];
    
    try {
      if (action === 'increase') {
        if (currentArmy.canAfford(pieceType)) {
          currentArmy.addPiece(pieceType);
        }
      } else if (action === 'decrease') {
        currentArmy.removePiece(pieceType);
      }
      
      this.updatePieceSelectionDisplay();
      this.eventBus.emit('gameStateChanged');
    } catch (error) {
      console.error('Error changing piece quantity:', error);
    }
  }

  handleDirectQuantityInput(pieceType, newValue) {
    const currentArmy = this.gameState.armies[this.gameState.selectionPhase];
    const currentQuantity = currentArmy.pieces[pieceType];
    
    // Ensure value is within bounds
    newValue = Math.max(0, Math.min(GAME_CONFIG.MAX_PIECES, newValue));
    
    // Calculate what the total pieces would be with this change
    const currentTotal = currentArmy.getTotalPieces();
    const proposedTotal = currentTotal - currentQuantity + newValue;
    
    // Check piece limit
    if (proposedTotal > GAME_CONFIG.MAX_PIECES) {
      newValue = Math.max(0, GAME_CONFIG.MAX_PIECES - (currentTotal - currentQuantity));
    }
    
    // Check point limit
    const currentCost = currentArmy.getTotalCost();
    const currentPieceCost = currentQuantity * GAME_CONFIG.PIECE_COSTS[pieceType];
    const newPieceCost = newValue * GAME_CONFIG.PIECE_COSTS[pieceType];
    const proposedCost = currentCost - currentPieceCost + newPieceCost;
    
    if (proposedCost > GAME_CONFIG.MAX_POINTS) {
      // Calculate max affordable quantity
      const availablePoints = GAME_CONFIG.MAX_POINTS - (currentCost - currentPieceCost);
      newValue = Math.floor(availablePoints / GAME_CONFIG.PIECE_COSTS[pieceType]);
    }
    
    currentArmy.pieces[pieceType] = newValue;
    this.updatePieceSelectionDisplay();
    this.eventBus.emit('gameStateChanged');
  }

  confirmArmy() {
    if (this.gameState.selectionPhase === 'white') {
      // Switch to black player selection
      this.gameState.selectionPhase = 'black';
      this.updatePieceSelectionDisplay();
      this.updateSelectionHeader();
    } else {
      // Both players have selected, move to piece placement
      this.startPiecePlacement();
    }
  }

  // Piece placement methods
  startPiecePlacement() {
    // Copy selected armies to available pieces for placement (excluding kings)
    this.gameState.availablePieces.white = this.gameState.armies.white.clone();
    this.gameState.availablePieces.black = this.gameState.armies.black.clone();

    this.gameState.gamePhase = GAME_CONFIG.GAME_PHASES.PLACEMENT;
    this.gameState.placementPhase = 'white';
    this.gameState.selectedPieceType = null;

    this.eventBus.emit('phaseChanged', { newPhase: this.gameState.gamePhase });
    this.updatePlacementDisplay();
  }

  handlePlacementClick(square) {
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);

    // Check if square is empty
    if (this.gameState.getPiece(row, col)) {
      // Square occupied - remove piece if it belongs to current player
      const piece = this.gameState.getPiece(row, col);
      if (piece.color === this.gameState.placementPhase) {
        this.removePlacedPiece(row, col);
      }
      return;
    }

    // Check if we have a piece type selected
    if (!this.gameState.selectedPieceType) {
      alert('Please select a piece type from the palette first!');
      return;
    }

    // Check if square is in valid placement zone
    if (!this.gameState.isValidPlacementZone(row, this.gameState.placementPhase)) {
      const zoneName = this.gameState.placementPhase === 'white' ? 'bottom half (rows 5-8)' : 'top half (rows 1-4)';
      alert(`You can only place pieces in your ${zoneName}!`);
      return;
    }

    // Check if we have pieces of this type available
    const availableArmy = this.gameState.availablePieces[this.gameState.placementPhase];
    if (availableArmy.pieces[this.gameState.selectedPieceType] <= 0) {
      alert('No more pieces of this type available!');
      return;
    }

    // Place the piece
    this.placePiece(row, col, this.gameState.selectedPieceType);
  }

  placePiece(row, col, pieceType) {
    // Add piece to board
    const piece = new Piece(pieceType, this.gameState.placementPhase);
    this.gameState.setPiece(row, col, piece);
    
    // Remove from available pieces
    this.gameState.availablePieces[this.gameState.placementPhase].removePiece(pieceType);
    
    // Update display
    this.updatePlacementDisplay();
    this.eventBus.emit('gameStateChanged');
  }

  removePlacedPiece(row, col) {
    const piece = this.gameState.removePiece(row, col);
    
    // Add back to available pieces
    this.gameState.availablePieces[this.gameState.placementPhase].addPiece(piece.type);
    
    // Update display
    this.updatePlacementDisplay();
    this.eventBus.emit('gameStateChanged');
  }

  selectPieceType(pieceType) {
    this.gameState.selectedPieceType = pieceType;
    this.updatePieceSelection();
  }

  finishPlacement() {
    if (this.gameState.placementPhase === 'white') {
      // Switch to black player placement
      this.gameState.placementPhase = 'black';
      this.gameState.selectedPieceType = null;
      this.updatePlacementDisplay();
    } else {
      // Both players finished piece placement, start king placement
      this.startKingPlacement();
    }
  }

  // King placement methods
  startKingPlacement() {
    this.gameState.gamePhase = GAME_CONFIG.GAME_PHASES.KING_PLACEMENT;
    this.gameState.placementPhase = 'white';
    this.gameState.selectedPieceType = 'king';
    
    this.eventBus.emit('phaseChanged', { newPhase: this.gameState.gamePhase });
    this.updateKingPlacementDisplay();
  }

  handleKingPlacementClick(square) {
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);

    // Check if square is empty
    if (this.gameState.getPiece(row, col)) {
      // Square occupied - remove king if it belongs to current player
      const piece = this.gameState.getPiece(row, col);
      if (piece.color === this.gameState.placementPhase && piece.type === 'king') {
        this.removeKing(row, col);
      }
      return;
    }

    // Check if square is in valid placement zone
    if (!this.gameState.isValidPlacementZone(row, this.gameState.placementPhase)) {
      const zoneName = this.gameState.placementPhase === 'white' ? 'bottom half (rows 5-8)' : 'top half (rows 1-4)';
      alert(`You can only place your king in your ${zoneName}!`);
      return;
    }

    // Check if king would be in check
    if (this.wouldKingBeInCheck(row, col, this.gameState.placementPhase)) {
      alert('You cannot place your king in check!');
      return;
    }

    // Remove existing king if placed
    this.removeExistingKing(this.gameState.placementPhase);

    // Place the king
    this.placeKing(row, col);
  }

  wouldKingBeInCheck(row, col, color) {
    // Temporarily place king
    const originalPiece = this.gameState.getPiece(row, col);
    const king = new Piece('king', color);
    this.gameState.setPiece(row, col, king);

    // Check if king would be attacked
    const enemyColor = color === 'white' ? 'black' : 'white';
    const inCheck = MoveValidator.isSquareAttacked(this.gameState, row, col, enemyColor);

    // Restore original state
    this.gameState.setPiece(row, col, originalPiece);

    return inCheck;
  }

  removeExistingKing(color) {
    for (let row = 0; row < GAME_CONFIG.BOARD_SIZE; row++) {
      for (let col = 0; col < GAME_CONFIG.BOARD_SIZE; col++) {
        const piece = this.gameState.getPiece(row, col);
        if (piece && piece.type === 'king' && piece.color === color) {
          this.gameState.removePiece(row, col);
          return;
        }
      }
    }
  }

  placeKing(row, col) {
    // Add king to board
    const king = new Piece('king', this.gameState.placementPhase);
    this.gameState.setPiece(row, col, king);
    
    // Update display
    this.updateKingPlacementDisplay();
    this.eventBus.emit('gameStateChanged');
  }

  removeKing(row, col) {
    // Remove from board
    this.gameState.removePiece(row, col);
    
    // Update display
    this.updateKingPlacementDisplay();
    this.eventBus.emit('gameStateChanged');
  }

  finishKingPlacement() {
    if (this.gameState.placementPhase === 'white') {
      // Switch to black player king placement
      this.gameState.placementPhase = 'black';
      this.updateKingPlacementDisplay();
    } else {
      // Both players finished, start the game
      this.startGameplay();
    }
  }

  // Gameplay methods
  startGameplay() {
    this.gameState.gamePhase = GAME_CONFIG.GAME_PHASES.PLAYING;
    this.gameState.currentPlayer = 'white';
    this.eventBus.emit('phaseChanged', { newPhase: this.gameState.gamePhase });
    this.updateTurnIndicator();
    this.boardRenderer.renderGameBoard();
  }

  handleGameSquareClick(square) {
    // Only handle square clicks during the playing phase
    if (this.gameState.gamePhase !== GAME_CONFIG.GAME_PHASES.PLAYING) {
      return;
    }

    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    const actualRow = this.gameState.isFlipped ? 7 - row : row;
    const actualCol = this.gameState.isFlipped ? 7 - col : col;
    const piece = this.gameState.getPiece(actualRow, actualCol);

    // Clear previous selections from the game board
    this.boardRenderer.clearHighlights('chessboard');

    if (this.gameState.selectedSquare) {
      const selectedRow = this.gameState.selectedSquare.row;
      const selectedCol = this.gameState.selectedSquare.col;

      // If clicking the same square, deselect
      if (selectedRow === actualRow && selectedCol === actualCol) {
        this.gameState.selectedSquare = null;
        return;
      }

      // Try to move piece
      const validation = MoveValidator.validateMove(
        this.gameState, selectedRow, selectedCol, actualRow, actualCol
      );
      
      if (validation.isValid) {
        const movingPiece = this.gameState.getPiece(selectedRow, selectedCol);

        // Check for pawn promotion
        if (movingPiece.type === 'pawn' && 
            this.chessEngine.isPawnPromotion(actualRow, movingPiece.color)) {
          this.handlePawnPromotion(selectedRow, selectedCol, actualRow, actualCol);
          return;
        }

        // Make the move
        const result = this.chessEngine.makeMove(selectedRow, selectedCol, actualRow, actualCol);
        this.gameState.selectedSquare = null;
        this.gameState.switchPlayer();

        // Check for game end conditions
        this.checkGameEnd(result);

        this.updateTurnIndicator();
        this.boardRenderer.renderGameBoard();
        this.eventBus.emit('gameStateChanged');
        return;
      }
    }

    // Select new piece if it belongs to current player
    if (piece && piece.color === this.gameState.currentPlayer) {
      this.gameState.selectedSquare = { row: actualRow, col: actualCol };
      this.boardRenderer.selectSquare(actualRow, actualCol, 'chessboard');
      this.boardRenderer.highlightPossibleMoves(actualRow, actualCol, 'chessboard');
    } else {
      this.gameState.selectedSquare = null;
    }
  }

  handlePawnPromotion(fromRow, fromCol, toRow, toCol) {
    const piece = this.gameState.getPiece(fromRow, fromCol);
    
    // Show promotion dialog
    this.showPromotionDialog(piece.color, (promotedPiece) => {
      // Make the move
      const result = this.chessEngine.makeMove(fromRow, fromCol, toRow, toCol);
      
      // Promote the pawn
      this.chessEngine.promotePawn(toRow, toCol, promotedPiece);
      
      this.gameState.selectedSquare = null;
      this.gameState.switchPlayer();
      
      // Send network action for multiplayer
      this.eventBus.emit('networkAction', {
        action: 'make-move',
        data: {
          fromRow: fromRow,
          fromCol: fromCol,
          toRow: toRow,
          toCol: toCol,
          promotion: promotedPiece
        }
      });
      
      // Check for game end conditions
      this.checkGameEnd(result);
      
      this.updateTurnIndicator();
      this.boardRenderer.renderGameBoard();
      this.eventBus.emit('gameStateChanged');
    });
  }

  showPromotionDialog(color, callback) {
    const dialog = document.createElement('div');
    dialog.className = 'promotion-dialog';
    dialog.innerHTML = `
      <div class="promotion-content">
        <h3>Promote Pawn</h3>
        <div class="promotion-pieces">
          <button class="promotion-piece" data-piece="queen">${GAME_CONFIG.PIECE_SYMBOLS[color].queen}</button>
          <button class="promotion-piece" data-piece="rook">${GAME_CONFIG.PIECE_SYMBOLS[color].rook}</button>
          <button class="promotion-piece" data-piece="bishop">${GAME_CONFIG.PIECE_SYMBOLS[color].bishop}</button>
          <button class="promotion-piece" data-piece="knight">${GAME_CONFIG.PIECE_SYMBOLS[color].knight}</button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);

    // Add event listeners to promotion pieces
    dialog.querySelectorAll('.promotion-piece').forEach(button => {
      button.addEventListener('click', () => {
        const piece = button.dataset.piece;
        document.body.removeChild(dialog);
        callback(piece);
      });
    });
  }

  checkGameEnd(result) {
    if (result.isCheckmate) {
      const winner = this.gameState.currentPlayer === 'white' ? 'Black' : 'White';
      alert(`Checkmate! ${winner} wins!`);
      return;
    }

    if (result.isStalemate) {
      alert('Stalemate! The game is a draw.');
      return;
    }
  }

  // UI Update methods
  updateUI() {
    switch (this.gameState.gamePhase) {
      case GAME_CONFIG.GAME_PHASES.SELECTION:
        this.updatePieceSelectionDisplay();
        break;
      case GAME_CONFIG.GAME_PHASES.PLACEMENT:
        this.updatePlacementDisplay();
        break;
      case GAME_CONFIG.GAME_PHASES.KING_PLACEMENT:
        this.updateKingPlacementDisplay();
        break;
      case GAME_CONFIG.GAME_PHASES.PLAYING:
        this.boardRenderer.renderGameBoard();
        this.updateTurnIndicator();
        break;
    }
  }

  updatePieceSelectionDisplay() {
    const currentArmy = this.gameState.armies[this.gameState.selectionPhase];
    
    // Update input fields
    Object.keys(currentArmy.pieces).forEach(piece => {
      const inputElement = document.getElementById(`${piece}-input`);
      if (inputElement) {
        inputElement.value = currentArmy.pieces[piece];
      }
    });
    
    // Update points remaining
    const pointsElement = document.getElementById('pointsRemaining');
    if (pointsElement) {
      pointsElement.textContent = currentArmy.getRemainingPoints();
    }
    
    // Update button states
    this.updateButtonStates();
    
    // Update army summary
    this.updateArmySummary();
    
    // Update confirm button
    this.updateConfirmButton();
  }

  updateButtonStates() {
    const currentArmy = this.gameState.armies[this.gameState.selectionPhase];
    const remainingPoints = currentArmy.getRemainingPoints();
    const totalPieces = currentArmy.getTotalPieces();

    // Update increase buttons based on available points and piece limit
    Object.keys(currentArmy.pieces).forEach(piece => {
      const cost = GAME_CONFIG.PIECE_COSTS[piece];
      const increaseBtn = document.querySelector(`[data-piece="${piece}"][data-action="increase"]`);
      const decreaseBtn = document.querySelector(`[data-piece="${piece}"][data-action="decrease"]`);

      if (increaseBtn) {
        increaseBtn.disabled = remainingPoints < cost || totalPieces >= GAME_CONFIG.MAX_PIECES;
      }

      if (decreaseBtn) {
        decreaseBtn.disabled = currentArmy.pieces[piece] === 0;
      }
    });
  }

  updateArmySummary() {
    const summaryElement = document.getElementById('armySummary');
    if (!summaryElement) return;
    
    const currentArmy = this.gameState.armies[this.gameState.selectionPhase];
    const totalPieces = currentArmy.getTotalPieces();

    if (totalPieces === 0) {
      summaryElement.innerHTML = "<p class='empty-army'>No pieces selected</p>";
      return;
    }

    let summaryHTML = "";
    Object.entries(currentArmy.pieces).forEach(([piece, quantity]) => {
      if (quantity > 0) {
        const symbol = GAME_CONFIG.PIECE_SYMBOLS[this.gameState.selectionPhase][piece];
        const cost = quantity * GAME_CONFIG.PIECE_COSTS[piece];
        summaryHTML += `
          <div class="army-item">
            <span class="army-piece">${symbol}</span>
            <span class="army-name">${piece.charAt(0).toUpperCase() + piece.slice(1)}</span>
            <span class="army-quantity">×${quantity}</span>
            <span class="army-cost">(${cost} pts)</span>
          </div>
        `;
      }
    });

    summaryElement.innerHTML = summaryHTML;
  }

  updateConfirmButton() {
    const confirmBtn = document.getElementById('confirmArmyBtn');
    if (!confirmBtn) return;
    
    const currentArmy = this.gameState.armies[this.gameState.selectionPhase];
    const totalPieces = currentArmy.getTotalPieces();

    // Require at least 1 piece minimum
    confirmBtn.disabled = totalPieces === 0;

    if (totalPieces === 0) {
      confirmBtn.textContent = "Select at least 1 piece";
    } else if (this.gameState.selectionPhase === 'white') {
      confirmBtn.textContent = `Confirm Army (${totalPieces} pieces)`;
    } else {
      confirmBtn.textContent = `Start Battle (${totalPieces} pieces)`;
    }
  }

  updateSelectionHeader() {
    const headerElement = document.querySelector('.selection-header h2');
    if (headerElement) {
      const playerName = this.gameState.selectionPhase === 'white' ? 'White' : 'Black';
      headerElement.textContent = `${playerName} Player - Choose Your Army`;
    }
  }

  updatePlacementDisplay() {
    this.boardRenderer.renderPlacementBoard('placementBoard');
    this.updatePiecePalette();
    this.updatePlacementHeader();
    this.updateFinishButton();
  }

  updatePiecePalette() {
    const paletteElement = document.getElementById('availablePieces');
    if (!paletteElement) return;
    
    const availablePieces = this.gameState.availablePieces[this.gameState.placementPhase];
    
    let paletteHTML = "";
    Object.entries(availablePieces.pieces).forEach(([pieceType, quantity]) => {
      if (quantity > 0) {
        const symbol = GAME_CONFIG.PIECE_SYMBOLS[this.gameState.placementPhase][pieceType];
        const isSelected = this.gameState.selectedPieceType === pieceType;
        paletteHTML += `
          <div class="palette-piece ${isSelected ? 'selected' : ''}" data-piece="${pieceType}">
            <span class="piece-symbol">${symbol}</span>
            <span class="piece-count">${quantity}</span>
          </div>
        `;
      }
    });
    
    if (paletteHTML === "") {
      paletteHTML = "<p class='no-pieces'>All pieces placed!</p>";
    }
    
    paletteElement.innerHTML = paletteHTML;
  }

  updatePieceSelection() {
    // Update visual selection in palette
    document.querySelectorAll('.palette-piece').forEach(piece => {
      piece.classList.remove('selected');
    });

    if (this.gameState.selectedPieceType) {
      const selectedElements = document.querySelectorAll(`[data-piece="${this.gameState.selectedPieceType}"]`);
      selectedElements.forEach(element => {
        if (element.classList.contains('palette-piece')) {
          element.classList.add('selected');
        }
      });
    }
  }

  updatePlacementHeader() {
    const titleElement = document.getElementById('placementTitle');
    if (titleElement) {
      const playerName = this.gameState.placementPhase === 'white' ? 'White' : 'Black';
      titleElement.textContent = `${playerName} Player - Place Your Pieces`;
    }
  }

  updateFinishButton() {
    const finishBtn = document.getElementById('finishPlacementBtn');
    if (!finishBtn) return;
    
    const availablePieces = this.gameState.availablePieces[this.gameState.placementPhase];
    const totalRemaining = availablePieces.getTotalPieces();

    // Must place ALL selected pieces
    if (totalRemaining > 0) {
      finishBtn.disabled = true;
      finishBtn.textContent = `Place all pieces (${totalRemaining} remaining)`;
    } else {
      finishBtn.disabled = false;
      finishBtn.textContent = "Finish Placement";
    }
  }

  updateKingPlacementDisplay() {
    this.boardRenderer.renderPlacementBoard('kingPlacementBoard');
    this.updateKingPlacementHeader();
    this.updateKingFinishButton();
  }

  updateKingPlacementHeader() {
    const titleElement = document.getElementById('kingPlacementTitle');
    const kingSymbolElement = document.getElementById('kingSymbol');
    if (titleElement && kingSymbolElement) {
      const playerName = this.gameState.placementPhase === 'white' ? 'White' : 'Black';
      titleElement.textContent = `${playerName} Player - Place Your King`;
      kingSymbolElement.textContent = GAME_CONFIG.PIECE_SYMBOLS[this.gameState.placementPhase].king;
    }
  }

  updateKingFinishButton() {
    const finishBtn = document.getElementById('finishKingPlacementBtn');
    if (!finishBtn) return;
    
    const kingPlaced = this.isKingPlaced(this.gameState.placementPhase);
    
    if (kingPlaced) {
      finishBtn.disabled = false;
      finishBtn.textContent = "Confirm King Placement";
    } else {
      finishBtn.disabled = true;
      finishBtn.textContent = "Place Your King First";
    }
  }

  isKingPlaced(color) {
    return this.gameState.findKing(color) !== null;
  }

  updateTurnIndicator() {
    const indicator = document.getElementById('turnIndicator');
    if (!indicator) return;
    
    let text = `${this.gameState.currentPlayer.charAt(0).toUpperCase() + this.gameState.currentPlayer.slice(1)}'s Turn`;

    if (MoveValidator.isInCheck(this.gameState, this.gameState.currentPlayer)) {
      text += " - CHECK!";
    }

    indicator.textContent = text;
    indicator.className = `turn-indicator ${this.gameState.currentPlayer}-turn`;
  }
}