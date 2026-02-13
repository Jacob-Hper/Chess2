import { GAME_CONFIG } from '/shared/config/gameConfig.js';

export class BoardRenderer {
  constructor(gameState, eventBus) {
    this.gameState = gameState;
    this.eventBus = eventBus;
  }

  renderGameBoard() {
    const chessboard = document.getElementById('chessboard');
    if (!chessboard) return;
    
    chessboard.innerHTML = '';

    for (let row = 0; row < GAME_CONFIG.BOARD_SIZE; row++) {
      for (let col = 0; col < GAME_CONFIG.BOARD_SIZE; col++) {
        const square = this.createSquare(row, col);
        
        // Add piece if exists
        const displayRow = this.gameState.isFlipped ? 7 - row : row;
        const displayCol = this.gameState.isFlipped ? 7 - col : col;
        const piece = this.gameState.getPiece(displayRow, displayCol);

        if (piece) {
          const pieceElement = this.createPieceElement(piece);
          square.appendChild(pieceElement);

          // Highlight king if in check
          if (piece.type === 'king') {
            this.isKingInCheck(piece.color).then(inCheck => {
              if (inCheck) {
                square.classList.add('king-in-check');
              }
            }).catch(error => {
              console.error('Error checking king status:', error);
            });
          }
        }

        chessboard.appendChild(square);
      }
    }
  }

  renderPlacementBoard(boardId = 'placementBoard') {
    const placementBoard = document.getElementById(boardId);
    if (!placementBoard) return;
    
    placementBoard.innerHTML = '';

    for (let row = 0; row < GAME_CONFIG.BOARD_SIZE; row++) {
      for (let col = 0; col < GAME_CONFIG.BOARD_SIZE; col++) {
        const square = this.createSquare(row, col);

        // Add placement zone indicators
        if (this.gameState.isValidPlacementZone(row, this.gameState.placementPhase)) {
          square.classList.add('placement-zone');
        }

        // Add piece if exists
        const piece = this.gameState.getPiece(row, col);
        if (piece) {
          const pieceElement = this.createPieceElement(piece);
          square.appendChild(pieceElement);
        }

        // Highlight squares where king would be in check (for king placement)
        if (boardId === 'kingPlacementBoard' && !piece && 
            this.gameState.isValidPlacementZone(row, this.gameState.placementPhase)) {
          // Handle async check for king placement
          this.wouldKingBeInCheck(row, col, this.gameState.placementPhase).then(inCheck => {
            if (inCheck) {
              square.classList.add('check-square');
            }
          }).catch(error => {
            console.error('Error checking king placement:', error);
          });
        }

        placementBoard.appendChild(square);
      }
    }
  }

  createSquare(row, col) {
    const square = document.createElement('div');
    square.className = 'square';
    square.dataset.row = row;
    square.dataset.col = col;

    // Determine square color
    const isLight = (row + col) % 2 === 0;
    square.classList.add(isLight ? 'light' : 'dark');

    return square;
  }

  createPieceElement(piece) {
    const pieceElement = document.createElement('span');
    pieceElement.className = 'piece';
    pieceElement.textContent = piece.getSymbol();
    return pieceElement;
  }

  highlightPossibleMoves(row, col, boardId = 'chessboard') {
    // Clear previous highlights
    this.clearHighlights(boardId);

    // Import MoveValidator here to avoid circular dependency
    import('../../../shared/engine/MoveValidator.js').then(({ MoveValidator }) => {
      for (let r = 0; r < GAME_CONFIG.BOARD_SIZE; r++) {
        for (let c = 0; c < GAME_CONFIG.BOARD_SIZE; c++) {
          const validation = MoveValidator.validateMove(this.gameState, row, col, r, c);
          if (validation.isValid) {
            const displayRow = this.gameState.isFlipped ? 7 - r : r;
            const displayCol = this.gameState.isFlipped ? 7 - c : c;
            const square = document.querySelector(
              `#${boardId} [data-row="${displayRow}"][data-col="${displayCol}"]`
            );
            if (square) {
              square.classList.add('possible-move');
            }
          }
        }
      }
    }).catch(error => {
      console.error('Error highlighting possible moves:', error);
    });
  }

  clearHighlights(boardId = 'chessboard') {
    document.querySelectorAll(`#${boardId} .square`).forEach(square => {
      square.classList.remove('selected', 'possible-move');
    });
  }

  selectSquare(row, col, boardId = 'chessboard') {
    const displayRow = this.gameState.isFlipped ? 7 - row : row;
    const displayCol = this.gameState.isFlipped ? 7 - col : col;
    const square = document.querySelector(
      `#${boardId} [data-row="${displayRow}"][data-col="${displayCol}"]`
    );
    if (square) {
      square.classList.add('selected');
    }
  }

  async isKingInCheck(color) {
    // Import MoveValidator here to avoid circular dependency
    const { MoveValidator } = await import('../../../shared/engine/MoveValidator.js');
    return MoveValidator.isInCheck(this.gameState, color);
  }

  async wouldKingBeInCheck(row, col, color) {
    // Import MoveValidator and Piece here to avoid circular dependency
    const [{ MoveValidator }, { Piece }] = await Promise.all([
      import('../../../shared/engine/MoveValidator.js'),
      import('../../../shared/models/Piece.js')
    ]);
    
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
}