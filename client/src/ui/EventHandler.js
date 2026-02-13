export class EventHandler {
  constructor(gameController, eventBus, networkManager = null) {
    this.gameController = gameController;
    this.eventBus = eventBus;
    this.networkManager = networkManager;
    
    this.setupEventListeners();
    
    // Listen for phase changes to show/hide screens
    this.eventBus.on('phaseChanged', ({ newPhase }) => {
      this.handlePhaseChange(newPhase);
    });
  }

  setupEventListeners() {
    // Navigation buttons
    this.setupNavigationEvents();

    // Board interactions
    this.setupBoardEvents();

    // Piece selection events
    this.setupPieceSelectionEvents();

    // Input field events
    this.setupInputEvents();
  }

  setupNavigationEvents() {
    const buttons = [
      // Local game
      { id: "startGameBtn", action: () => this.handleStartLocalGame() },
      
      // Multiplayer buttons (NEW)
      { id: "hostGameBtn", action: () => this.handleHostGame() },
      { id: "joinGameBtn", action: () => this.handleJoinGame() },
      
      // Home buttons
      { id: "homeBtn", action: () => this.gameController.goHome() },
      { id: "placementHomeBtn", action: () => this.gameController.goHome() },
      { id: "kingPlacementHomeBtn", action: () => this.gameController.goHome() },
      { id: "backToHomeBtn", action: () => this.gameController.backToHome() },
      
      // Phase progression buttons (with multiplayer checks)
      { id: "confirmArmyBtn", action: () => this.handleConfirmArmy() },
      { id: "finishPlacementBtn", action: () => this.handleFinishPlacement() },
      { id: "finishKingPlacementBtn", action: () => this.handleFinishKingPlacement() },
    ];

    buttons.forEach(({ id, action }) => {
      const button = document.getElementById(id);
      if (button) {
        console.log(`Setting up event listener for ${id}`);
        button.addEventListener("click", (e) => {
          console.log(`Button ${id} clicked`);
          e.preventDefault();
          e.stopPropagation();
          
          // Block if multiplayer and not our turn (except home buttons)
          if (this.isMultiplayer() && !this.isOurTurn() && 
              !id.includes('home') && !id.includes('Home')) {
            return;
          }
          
          try {
            action();
          } catch (error) {
            console.error(`Error executing action for ${id}:`, error);
          }
        });
      } else {
        console.warn(`Button with id '${id}' not found`);
      }
    });
  }

  setupBoardEvents() {
    const boards = [
      {
        id: "chessboard",
        handler: (square) => this.handleGameBoardClick(square),
      },
      {
        id: "placementBoard",
        handler: (square) => this.handlePlacementBoardClick(square),
      },
      {
        id: "kingPlacementBoard",
        handler: (square) => this.handleKingPlacementBoardClick(square),
      },
    ];

    boards.forEach(({ id, handler }) => {
      const board = document.getElementById(id);
      if (board) {
        board.addEventListener("click", (e) => {
          const square = e.target.closest(".square");
          if (square) {
            e.preventDefault();
            e.stopPropagation();
            handler(square);
          }
        });
      }
    });
  }

  setupPieceSelectionEvents() {
    document.addEventListener("click", (e) => {
      // Block if multiplayer and not our turn
      if (this.isMultiplayer() && !this.isOurTurn()) {
        return;
      }
      
      // Quantity buttons for piece selection
      if (e.target.classList.contains("quantity-btn")) {
        e.preventDefault();
        e.stopPropagation();
        const piece = e.target.dataset.piece;
        const action = e.target.dataset.action;
        this.gameController.handlePieceQuantityChange(piece, action);
        
        // Send update to network
        this.syncArmyToNetwork();
        return;
      }

      // Piece palette clicks for placement
      if (
        e.target.classList.contains("palette-piece") ||
        e.target.closest(".palette-piece")
      ) {
        e.preventDefault();
        e.stopPropagation();
        const paletteElement = e.target.closest(".palette-piece") || e.target;
        const piece = paletteElement.dataset.piece;
        if (piece) {
          this.gameController.selectPieceType(piece);
        }
        return;
      }
    });
  }

  setupInputEvents() {
    document.addEventListener("input", (e) => {
      // Block if multiplayer and not our turn
      if (this.isMultiplayer() && !this.isOurTurn()) {
        e.preventDefault();
        return;
      }
      
      if (e.target.classList.contains("quantity-input")) {
        const piece = e.target.dataset.piece;
        const value = parseInt(e.target.value) || 0;
        this.gameController.handleDirectQuantityInput(piece, value);
        
        // Send update to network
        this.syncArmyToNetwork();
      }
    });
  }

  // ===== NEW MULTIPLAYER HANDLERS =====
  
  handleStartLocalGame() {
    // Ensure this is not treated as multiplayer
    if (this.networkManager) {
      this.networkManager.isMultiplayer = false;
    }
    this.gameController.startGame();
  }
  
  handleHostGame() {
    if (!this.networkManager) {
      alert('Multiplayer not available');
      return;
    }
    this.networkManager.hostGame();
  }
  
  handleJoinGame() {
    if (!this.networkManager) {
      alert('Multiplayer not available');
      return;
    }
    const code = prompt('Enter room code:');
    if (code && code.trim()) {
      this.networkManager.joinGame(code.trim());
    }
  }
  
  handleConfirmArmy() {
    const currentArmy = this.gameController.gameState.armies[
      this.gameController.gameState.selectionPhase
    ];
    
    if (this.isMultiplayer()) {
      this.eventBus.emit('networkAction', {
        action: 'confirm-army',
        data: { army: currentArmy }
      });
    } else {
      this.gameController.confirmArmy();
    }
  }
  
  handleFinishPlacement() {
    if (this.isMultiplayer()) {
      this.eventBus.emit('networkAction', {
        action: 'finish-placement',
        data: {}
      });
    } else {
      this.gameController.finishPlacement();
    }
  }
  
  handleFinishKingPlacement() {
    if (this.isMultiplayer()) {
      this.eventBus.emit('networkAction', {
        action: 'finish-king-placement',
        data: {}
      });
    } else {
      this.gameController.finishKingPlacement();
    }
  }
  
  // Board click handlers with network sync
  handlePlacementBoardClick(square) {
    if (this.isMultiplayer() && !this.isOurTurn()) {
      return;
    }
    
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    const piece = this.gameController.gameState.getPiece(row, col);
    
    // Send to network if multiplayer
    if (this.isMultiplayer()) {
      if (piece) {
        // Removing piece
        this.eventBus.emit('networkAction', {
          action: 'remove-piece',
          data: { row, col }
        });
      } else if (this.gameController.gameState.selectedPieceType) {
        // Placing piece
        const pieceData = {
          type: this.gameController.gameState.selectedPieceType,
          color: this.gameController.gameState.placementPhase
        };
        this.eventBus.emit('networkAction', {
          action: 'place-piece',
          data: { row, col, piece: pieceData }
        });
      }
    }
    
    // Always handle locally (server will override in multiplayer)
    if (!this.isMultiplayer()) {
      this.gameController.handlePlacementClick(square);
    }
  }
  
  handleKingPlacementBoardClick(square) {
    if (this.isMultiplayer() && !this.isOurTurn()) {
      return;
    }
    
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);
    const piece = this.gameController.gameState.getPiece(row, col);
    
    // Send to network if multiplayer
    if (this.isMultiplayer()) {
      if (piece && piece.type === 'king') {
        this.eventBus.emit('networkAction', {
          action: 'remove-king',
          data: { row, col }
        });
      } else {
        this.eventBus.emit('networkAction', {
          action: 'place-king',
          data: { row, col }
        });
      }
    }
    
    // Always handle locally
    if (!this.isMultiplayer()) {
      this.gameController.handleKingPlacementClick(square);
    }
  }
  
  handleGameBoardClick(square) {
    if (this.isMultiplayer() && !this.isOurTurn()) {
      return;
    }
    
    const selectedBefore = this.gameController.gameState.selectedSquare;
    this.gameController.handleGameSquareClick(square);
    
    // If move was made in multiplayer, send to network
    if (this.isMultiplayer() && selectedBefore && 
        !this.gameController.gameState.selectedSquare) {
      const row = parseInt(square.dataset.row);
      const col = parseInt(square.dataset.col);
      const actualRow = this.gameController.gameState.isFlipped ? 7 - row : row;
      const actualCol = this.gameController.gameState.isFlipped ? 7 - col : col;
      
      // Check if there's a piece at destination (move was successful)
      if (this.gameController.gameState.getPiece(actualRow, actualCol)) {
        this.eventBus.emit('networkAction', {
          action: 'make-move',
          data: {
            fromRow: selectedBefore.row,
            fromCol: selectedBefore.col,
            toRow: actualRow,
            toCol: actualCol
          }
        });
      }
    }
  }
  
  // Send army updates to network
  syncArmyToNetwork() {
    if (this.isMultiplayer()) {
      const currentArmy = this.gameController.gameState.armies[
        this.gameController.gameState.selectionPhase
      ];
      this.eventBus.emit('networkAction', {
        action: 'update-army',
        data: { army: currentArmy }
      });
    }
  }
  
  // Handle phase changes (show/hide screens)
  handlePhaseChange(newPhase) {
    const screens = ['homeScreen', 'pieceSelectionScreen', 'placementScreen', 
                     'kingPlacementScreen', 'gameScreen'];
    
    // Hide all screens
    screens.forEach(id => {
      const screen = document.getElementById(id);
      if (screen) screen.classList.add('hidden');
    });
    
    // Show appropriate screen
    const screenMap = {
      'HOME': 'homeScreen',
      'SELECTION': 'pieceSelectionScreen',
      'PLACEMENT': 'placementScreen',
      'KING_PLACEMENT': 'kingPlacementScreen',
      'PLAYING': 'gameScreen'
    };
    
    const screenId = screenMap[newPhase];
    if (screenId) {
      const screen = document.getElementById(screenId);
      if (screen) screen.classList.remove('hidden');
    }
  }

  // ===== UTILITY METHODS =====
  
  isMultiplayer() {
    return this.networkManager && this.networkManager.isMultiplayerMode();
  }
  
  isOurTurn() {
    if (!this.isMultiplayer()) return true;
    return this.networkManager.isOurTurn();
  }

  // Utility method to safely add event listener
  addEventListenerSafely(elementId, event, handler) {
    const element = document.getElementById(elementId);
    if (element) {
      element.addEventListener(event, handler);
      return true;
    }
    console.warn(`Element with id '${elementId}' not found`);
    return false;
  }
}