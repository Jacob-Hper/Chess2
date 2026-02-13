export class ErrorHandler {
  static handleError(error, context = 'Unknown') {
    console.error(`Error in ${context}:`, error);
    
    // Log to external service in production
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      // Send to logging service
      this.logToService(error, context);
    }
    
    // Show user-friendly message
    this.showUserMessage(this.getUserMessage(error));
  }

  static getUserMessage(error) {
    if (error.message.includes('Invalid move')) {
      return 'That move is not allowed. Please try a different move.';
    }
    
    if (error.message.includes('Invalid coordinates')) {
      return 'Invalid board position. Please click on a valid square.';
    }
    
    if (error.message.includes('No piece')) {
      return 'No piece found at that position.';
    }
    
    return 'An unexpected error occurred. Please try again.';
  }

  static showUserMessage(message) {
    // Create a toast notification
    const toast = document.createElement('div');
    toast.className = 'error-toast';
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: var(--error-color);
      color: white;
      padding: 15px 20px;
      border-radius: var(--border-radius-small);
      box-shadow: var(--shadow-large);
      z-index: 1000;
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(toast);
    
    // Remove after 3 seconds
    setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => {
        if (toast.parentNode) {
          document.body.removeChild(toast);
        }
      }, 300);
    }, 3000);
  }

  static logToService(error, context) {
    // In a real application, send to logging service like Sentry
    console.log('Would log to service:', { error: error.message, context, stack: error.stack });
  }
}

// Add CSS animations for toast
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }
`;
document.head.appendChild(style);