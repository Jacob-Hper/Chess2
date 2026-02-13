import { Piece } from '/shared/models/Piece.js';

export class NetworkManager {
  constructor(gameController, eventBus) {
    this.gameController = gameController;
    this.eventBus = eventBus;
    this.socket = null;
    this.roomCode = null;
    this.playerColor = null;
    this.isMultiplayer = false;
    this.isConnected = false;
    this.opponentConnected = false;
    
    this.setupLocalEventListeners();
  }
  
  // Connect to server
  connect() {
    if (this.socket) return;
    
    // Connect to server (adjust URL for production)
    this.socket = io('http://localhost:3000');
    
    this.socket.on('connect', () => {
      console.log('Connected to server');
      this.isConnected = true;
    });
    
    this.socket.on('disconnect', () => {
      console.log('Disconnected from server');
      this.isConnected = false;
      this.showDisconnectionMessage();
    });
    
    this.setupServerEventListeners();
  }
  
  // Setup listeners for server events
  setupServerEventListeners() {
    // Room created (host)
    this.socket.on('room-created', ({ roomCode, playerColor }) => {
      this.roomCode = roomCode;
      this.playerColor = playerColor;
      this.isMultiplayer = true;
      this.showRoomCode(roomCode);
    });
    
    // Room joined (guest)
    this.socket.on('room-joined', ({ roomCode, playerColor }) => {
      this.roomCode = roomCode;
      this.playerColor = playerColor;
      this.isMultiplayer = true;
      this.opponentConnected = true;
      this.showJoinSuccess();
      
      // Don't start selection yet - wait for game state update
    });
    
    // Join error
    this.socket.on('join-error', ({ message }) => {
      alert(`Cannot join game: ${message}`);
      this.gameController.goHome();
    });
    
    // Opponent joined
    this.socket.on('opponent-joined', () => {
      this.opponentConnected = true;
      this.hideWaitingForOpponent();
      
      // Host can now start selection
      this.gameController.gameState.gamePhase = 'SELECTION';
      this.gameController.initializePieceSelection();
      this.eventBus.emit('phaseChanged', { newPhase: 'SELECTION' });
    });
    
    // Opponent disconnected
    this.socket.on('opponent-disconnected', () => {
      alert('Opponent disconnected. Returning to home screen.');
      this.cleanup();
      this.gameController.goHome();
    });
    
    // Phase transition
    this.socket.on('phase-transition', ({ phase, activePlayer }) => {
      console.log(`Phase transition: ${phase}, active: ${activePlayer}`);
      
      // Update waiting indicator
      if (activePlayer !== this.playerColor) {
        this.showWaitingForOpponent();
      } else {
        this.hideWaitingForOpponent();
      }
    });
    
    // Game state update from server
    this.socket.on('game-state-update', (serverState) => {
      console.log('Received game state update:', serverState);
      this.applyServerState(serverState);
    });
    
    // Action error
    this.socket.on('action-error', ({ message }) => {
      console.error('Action error:', message);
      alert(message);
    });
  }
  
  // Setup listeners for local game events
  setupLocalEventListeners() {
    // Listen for game actions that need to be sent to server
    this.eventBus.on('networkAction', ({ action, data }) => {
      if (this.isMultiplayer && this.socket) {
        this.socket.emit('game-action', {
          roomCode: this.roomCode,
          action,
          data
        });
      }
    });
  }
  
  // Apply server state to local game state
  applyServerState(serverState) {
    const gs = this.gameController.gameState;
    const previousPhase = gs.gamePhase;
    
    // Update phase
    gs.gamePhase = serverState.gamePhase;
    gs.selectionPhase = serverState.selectionPhase;
    gs.placementPhase = serverState.placementPhase;
    gs.currentPlayer = serverState.currentPlayer;

    if (gs.gamePhase !== previousPhase) {
      this.eventBus.emit('phaseChanged', { newPhase: gs.gamePhase });
    }
    
    // Update armies (filtered by server)
    gs.armies.white.pieces = serverState.armies.white.pieces;
    gs.armies.black.pieces = serverState.armies.black.pieces;
    
    // Update available pieces
    if (serverState.availablePieces) {
      gs.availablePieces.white.pieces = serverState.availablePieces.white.pieces;
      gs.availablePieces.black.pieces = serverState.availablePieces.black.pieces;
    }
    
    // Update board
    gs.board = serverState.board;

    // Update board - convert plain objects back to Piece instances
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        if (serverState.board[row][col]) {
          const pieceData = serverState.board[row][col];
          gs.board[row][col] = new Piece(pieceData.type, pieceData.color);
          if (pieceData.hasMoved) {
            gs.board[row][col].hasMoved = pieceData.hasMoved;
          }
        }
      }
    }
    
    // Update last move
    if (serverState.lastMove) {
      gs.lastMove = serverState.lastMove;
    }
    
    // Update UI
    this.gameController.updateUI();
    
    // Show waiting indicator if not our turn
    const isOurTurn = this.isOurTurn();
    if (!isOurTurn) {
      this.showWaitingForOpponent();
    } else {
      this.hideWaitingForOpponent();
    }
  }
  
  // Check if it's our turn
  isOurTurn() {
    const gs = this.gameController.gameState;
    
    switch (gs.gamePhase) {
      case 'SELECTION':
        return gs.selectionPhase === this.playerColor;
      case 'PLACEMENT':
      case 'KING_PLACEMENT':
        return gs.placementPhase === this.playerColor;
      case 'PLAYING':
        return gs.currentPlayer === this.playerColor;
      default:
        return false;
    }
  }
  
  // Host a game
  hostGame() {
    this.connect();
    this.socket.emit('host-game');
  }
  
  // Join a game
  joinGame(roomCode) {
    this.connect();
    this.socket.emit('join-game', roomCode.toUpperCase());
  }
  
  // UI Helper methods
  showRoomCode(code) {
    const overlay = document.createElement('div');
    overlay.id = 'roomCodeOverlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    `;
    
    overlay.innerHTML = `
      <div style="background: white; padding: 30px; border-radius: 10px; text-align: center;">
        <h2>Room Created!</h2>
        <p>Share this code with your opponent:</p>
        <div style="font-size: 48px; font-weight: bold; letter-spacing: 8px; margin: 20px 0; color: #2c3e50;">
          ${code}
        </div>
        <p style="color: #7f8c8d;">Waiting for opponent to join...</p>
        <div class="spinner" style="margin: 20px auto; width: 40px; height: 40px; border: 4px solid #f3f3f3; border-top: 4px solid #3498db; border-radius: 50%; animation: spin 1s linear infinite;"></div>
        <button id="cancelWaitBtn" style="margin-top: 20px; padding: 10px 20px; cursor: pointer;">Cancel</button>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    // Add cancel handler
    document.getElementById('cancelWaitBtn').addEventListener('click', () => {
      this.cleanup();
      this.gameController.goHome();
    });
    
    // Add spinner animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }
  
  hideWaitingForOpponent() {
    const overlay = document.getElementById('roomCodeOverlay');
    if (overlay) {
      overlay.remove();
    }
    
    const waitIndicator = document.getElementById('waitingIndicator');
    if (waitIndicator) {
      waitIndicator.remove();
    }
  }
  
  showWaitingForOpponent() {
    // Don't show if already showing
    if (document.getElementById('waitingIndicator')) return;
    
    const indicator = document.createElement('div');
    indicator.id = 'waitingIndicator';
    indicator.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: rgba(52, 152, 219, 0.9);
      color: white;
      padding: 15px 25px;
      border-radius: 8px;
      font-weight: bold;
      z-index: 999;
      animation: pulse 2s infinite;
    `;
    indicator.textContent = "Waiting for opponent...";
    
    document.body.appendChild(indicator);
    
    // Add pulse animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.6; }
      }
    `;
    if (!document.getElementById('pulseAnimation')) {
      style.id = 'pulseAnimation';
      document.head.appendChild(style);
    }
  }
  
  showJoinSuccess() {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    `;
    
    overlay.innerHTML = `
      <div style="background: white; padding: 30px; border-radius: 10px; text-align: center;">
        <h2 style="color: #27ae60;">✓ Joined Successfully!</h2>
        <p>Connected as <strong>${this.playerColor === 'white' ? 'White' : 'Black'}</strong></p>
        <p style="margin-top: 20px; color: #7f8c8d;">Waiting for host to start...</p>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    // Remove after 2 seconds
    setTimeout(() => {
      overlay.remove();
    }, 2000);
  }
  
  showDisconnectionMessage() {
    if (!this.isMultiplayer) return;
    
    alert('Connection to server lost. Returning to home screen.');
    this.cleanup();
    this.gameController.goHome();
  }
  
  // Cleanup on disconnect/cancel
  cleanup() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    
    this.roomCode = null;
    this.playerColor = null;
    this.isMultiplayer = false;
    this.isConnected = false;
    this.opponentConnected = false;
    
    // Remove any overlays
    this.hideWaitingForOpponent();
  }
  
  // Check if we're in multiplayer mode
  isMultiplayerMode() {
    return this.isMultiplayer;
  }
  
  getPlayerColor() {
    return this.playerColor;
  }
}