import { GameController } from '/shared/controllers/GameController.js';
import { EventHandler } from './ui/EventHandler.js';
import { NetworkManager } from './network/NetworkManager.js';

class Chess2Game {
  constructor() {
    this.gameController = null;
    this.eventHandler = null;
    this.networkManager = null;
  }

  async init() {
    try {
      // Wait for DOM to be ready
      if (document.readyState === 'loading') {
        await new Promise(resolve => {
          document.addEventListener('DOMContentLoaded', resolve);
        });
      }

      // Initialize game controller
      console.log('Initializing GameController...');
      this.gameController = new GameController();
      console.log('GameController initialized');
      
      // Initialize network manager
      console.log('Initializing NetworkManager...');
      this.networkManager = new NetworkManager(
        this.gameController, 
        this.gameController.eventBus
      );
      console.log('NetworkManager initialized');
      
      // Initialize event handler (with network manager)
      console.log('Initializing EventHandler...');
      this.eventHandler = new EventHandler(
        this.gameController, 
        this.gameController.eventBus,
        this.networkManager
      );
      console.log('EventHandler initialized');

      // Set up global error handling
      this.setupErrorHandling();

      console.log('Chess 2 initialized successfully!');
      
    } catch (error) {
      console.error('Failed to initialize Chess 2:', error);
      this.showErrorMessage('Failed to initialize game. Please refresh the page.');
    }
  }

  setupErrorHandling() {
    window.addEventListener('error', (event) => {
      console.error('Global error:', event.error);
      this.showErrorMessage('An unexpected error occurred. Please refresh the page.');
    });

    window.addEventListener('unhandledrejection', (event) => {
      console.error('Unhandled promise rejection:', event.reason);
      this.showErrorMessage('An unexpected error occurred. Please refresh the page.');
    });
  }

  showErrorMessage(message) {
    // Create a simple error overlay
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      font-family: Arial, sans-serif;
    `;
    
    errorDiv.innerHTML = `
      <div style="text-align: center; padding: 20px; background: #e74c3c; border-radius: 10px;">
        <h2>Error</h2>
        <p>${message}</p>
        <button onclick="location.reload()" style="padding: 10px 20px; margin-top: 10px; cursor: pointer;">
          Refresh Page
        </button>
      </div>
    `;
    
    document.body.appendChild(errorDiv);
  }
}

// Initialize the game
const game = new Chess2Game();
game.init();