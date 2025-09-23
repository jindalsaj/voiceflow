// Article Reader Popup Script

class PopupController {
  constructor() {
    this.isInitialized = false;
    this.currentState = {
      isPlaying: false,
      article: null,
      summary: null
    };
    
    this.init();
  }

  async init() {
    if (this.isInitialized) return;
    
    console.log('Popup controller initialized');
    this.isInitialized = true;
    
    // Load settings
    await this.loadSettings();
    
    // Set up event listeners
    this.setupEventListeners();
    
    // Update UI state
    await this.updateState();
  }

  setupEventListeners() {
    // Main action buttons
    document.getElementById('startReadingBtn').addEventListener('click', () => {
      this.startReading();
    });

    document.getElementById('pauseBtn').addEventListener('click', () => {
      this.pauseReading();
    });

    document.getElementById('stopBtn').addEventListener('click', () => {
      this.stopReading();
    });

    // Settings button
    document.getElementById('settingsBtn').addEventListener('click', () => {
      this.toggleSettings();
    });

    // Summary toggle
    document.getElementById('summaryToggle').addEventListener('click', () => {
      this.toggleSummary();
    });

    // Settings controls
    document.getElementById('voiceSelect').addEventListener('change', (e) => {
      this.updateSetting('voice', e.target.value);
    });

    document.getElementById('speedRange').addEventListener('input', (e) => {
      const speed = parseFloat(e.target.value);
      document.getElementById('speedValue').textContent = `${speed}x`;
      this.updateSetting('speed', speed);
    });

    document.getElementById('summaryLength').addEventListener('change', (e) => {
      this.updateSetting('summaryLength', e.target.value);
    });

    document.getElementById('autoSummarize').addEventListener('change', (e) => {
      this.updateSetting('autoSummarize', e.target.checked);
    });

    // Error close
    document.getElementById('errorClose').addEventListener('click', () => {
      this.hideError();
    });
  }

  async loadSettings() {
    try {
      const settings = await chrome.storage.sync.get([
        'voice', 'speed', 'summaryLength', 'autoSummarize'
      ]);

      // Update UI with loaded settings
      if (settings.voice) {
        document.getElementById('voiceSelect').value = settings.voice;
      }
      
      if (settings.speed) {
        document.getElementById('speedRange').value = settings.speed;
        document.getElementById('speedValue').textContent = `${settings.speed}x`;
      }
      
      if (settings.summaryLength) {
        document.getElementById('summaryLength').value = settings.summaryLength;
      }
      
      if (settings.autoSummarize !== undefined) {
        document.getElementById('autoSummarize').checked = settings.autoSummarize;
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  async updateSetting(key, value) {
    try {
      await chrome.storage.sync.set({ [key]: value });
      console.log(`Setting updated: ${key} = ${value}`);
    } catch (error) {
      console.error('Failed to update setting:', error);
      this.showError('Failed to save settings');
    }
  }

  async updateState() {
    try {
      // Get current state from background script
      const response = await this.sendMessageToBackground('getState');
      
      if (response && response.success) {
        this.currentState = { ...this.currentState, ...response.data };
        this.updateUI();
      }
    } catch (error) {
      console.error('Failed to update state:', error);
    }
  }

  updateUI() {
    const { isPlaying } = this.currentState;
    
    // Update button states
    document.getElementById('startReadingBtn').disabled = isPlaying;
    document.getElementById('pauseBtn').disabled = !isPlaying;
    document.getElementById('stopBtn').disabled = !isPlaying;
    
    // Update status
    const statusText = document.getElementById('statusText');
    const statusIndicator = document.querySelector('.status-indicator');
    
    if (isPlaying) {
      statusText.textContent = 'Playing audio';
      statusIndicator.style.borderLeftColor = '#48bb78';
    } else {
      statusText.textContent = 'Ready to read';
      statusIndicator.style.borderLeftColor = '#667eea';
    }
  }

  async startReading() {
    try {
      this.showLoading('Extracting article content...');
      
      // Get current tab
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs[0]) {
        throw new Error('No active tab found');
      }

      // Send message to content script to start reading
      const response = await chrome.tabs.sendMessage(tabs[0].id, {
        action: 'startReading'
      });

      if (response && response.success) {
        this.currentState.isPlaying = true;
        this.updateUI();
        
        // Auto-generate summary if enabled
        const settings = await chrome.storage.sync.get(['autoSummarize']);
        if (settings.autoSummarize) {
          this.generateSummary();
        }
      } else {
        throw new Error(response?.error || 'Failed to start reading');
      }
      
      this.hideLoading();
    } catch (error) {
      console.error('Start reading error:', error);
      this.hideLoading();
      this.showError(error.message);
    }
  }

  async pauseReading() {
    try {
      const response = await this.sendMessageToBackground('pauseAudio');
      
      if (response && response.success) {
        this.currentState.isPlaying = false;
        this.updateUI();
      }
    } catch (error) {
      console.error('Pause reading error:', error);
      this.showError('Failed to pause reading');
    }
  }

  async stopReading() {
    try {
      const response = await this.sendMessageToBackground('stopAudio');
      
      if (response && response.success) {
        this.currentState.isPlaying = false;
        this.updateUI();
      }
    } catch (error) {
      console.error('Stop reading error:', error);
      this.showError('Failed to stop reading');
    }
  }

  async generateSummary() {
    try {
      // This would be called after content extraction
      // For now, we'll show a placeholder
      const summarySection = document.getElementById('summarySection');
      summarySection.style.display = 'block';
      
      const summaryText = document.getElementById('summaryText');
      summaryText.textContent = 'Summary generation is in progress...';
      
      // TODO: Implement actual summary generation
      // const response = await this.sendMessageToBackground('summarizeText', { text: articleText });
    } catch (error) {
      console.error('Summary generation error:', error);
    }
  }

  toggleSettings() {
    const settingsSection = document.getElementById('settingsSection');
    const isVisible = settingsSection.style.display !== 'none';
    
    settingsSection.style.display = isVisible ? 'none' : 'block';
    
    if (!isVisible) {
      settingsSection.classList.add('fade-in');
    }
  }

  toggleSummary() {
    const summaryContent = document.getElementById('summaryContent');
    const summaryToggle = document.getElementById('summaryToggle');
    const isVisible = summaryContent.style.display !== 'none';
    
    summaryContent.style.display = isVisible ? 'none' : 'block';
    summaryToggle.textContent = isVisible ? 'Show' : 'Hide';
    
    if (!isVisible) {
      summaryContent.classList.add('fade-in');
    }
  }

  showLoading(message = 'Loading...') {
    const statusText = document.getElementById('statusText');
    statusText.textContent = message;
    
    // Disable buttons during loading
    document.getElementById('startReadingBtn').disabled = true;
  }

  hideLoading() {
    // Re-enable buttons
    this.updateUI();
  }

  showError(message) {
    const errorSection = document.getElementById('errorSection');
    const errorMessage = document.getElementById('errorMessage');
    
    errorMessage.textContent = message;
    errorSection.style.display = 'block';
    errorSection.classList.add('fade-in');
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
      this.hideError();
    }, 5000);
  }

  hideError() {
    const errorSection = document.getElementById('errorSection');
    errorSection.style.display = 'none';
  }

  sendMessageToBackground(action, data = {}) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action, data }, resolve);
    });
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
