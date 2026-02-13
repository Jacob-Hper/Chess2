import { GAME_CONFIG } from '/shared/config/gameConfig.js';

export class ScreenManager {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.screens = {
      [GAME_CONFIG.GAME_PHASES.HOME]: 'homeScreen',
      [GAME_CONFIG.GAME_PHASES.SELECTION]: 'pieceSelectionScreen',
      [GAME_CONFIG.GAME_PHASES.PLACEMENT]: 'placementScreen',
      [GAME_CONFIG.GAME_PHASES.KING_PLACEMENT]: 'kingPlacementScreen',
      [GAME_CONFIG.GAME_PHASES.PLAYING]: 'gameScreen'
    };
    
    this.setupEventListeners();
  }

  setupEventListeners() {
    this.eventBus.on('phaseChanged', (data) => {
      console.log('ScreenManager received phaseChanged event:', data);
      this.showScreen(data.newPhase);
    });
  }

  showScreen(phase) {
    console.log('ScreenManager.showScreen() called with phase:', phase);
    
    // Hide all screens
    Object.values(this.screens).forEach(screenId => {
      const screen = document.getElementById(screenId);
      if (screen) {
        screen.classList.add('hidden');
        console.log(`Hidden screen: ${screenId}`);
      }
    });

    // Show target screen
    const targetScreenId = this.screens[phase];
    console.log('Target screen ID:', targetScreenId);
    if (targetScreenId) {
      const targetScreen = document.getElementById(targetScreenId);
      if (targetScreen) {
        targetScreen.classList.remove('hidden');
        console.log(`Shown screen: ${targetScreenId}`);
      } else {
        console.error(`Target screen element not found: ${targetScreenId}`);
      }
    } else {
      console.error(`No screen mapping found for phase: ${phase}`);
    }
  }

  getCurrentScreen() {
    for (const [phase, screenId] of Object.entries(this.screens)) {
      const screen = document.getElementById(screenId);
      if (screen && !screen.classList.contains('hidden')) {
        return phase;
      }
    }
    return null;
  }

  hideAllScreens() {
    Object.values(this.screens).forEach(screenId => {
      const screen = document.getElementById(screenId);
      if (screen) {
        screen.classList.add('hidden');
      }
    });
  }
}