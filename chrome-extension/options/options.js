// Article Reader Options Page Script

class OptionsController {
  constructor() {
    this.isInitialized = false;
    this.saveTimeout = null;
    
    this.init();
  }

  async init() {
    if (this.isInitialized) return;
    
    console.log('Options controller initialized');
    this.isInitialized = true;
    
    // Load current settings
    await this.loadSettings();
    
    // Set up event listeners
    this.setupEventListeners();
    
    // Show initial save status
    this.showSaveStatus('Settings loaded', 'success');
  }

  setupEventListeners() {
    // Voice settings
    document.getElementById('voiceSelect').addEventListener('change', (e) => {
      this.updateSetting('voice', e.target.value);
    });

    document.getElementById('speedRange').addEventListener('input', (e) => {
      const speed = parseFloat(e.target.value);
      document.getElementById('speedValue').textContent = `${speed}x`;
      this.updateSetting('speed', speed);
    });

    // Content settings
    document.getElementById('summaryLength').addEventListener('change', (e) => {
      this.updateSetting('summaryLength', e.target.value);
    });

    document.getElementById('autoSummarize').addEventListener('change', (e) => {
      this.updateSetting('autoSummarize', e.target.checked);
    });

    document.getElementById('autoHighlight').addEventListener('change', (e) => {
      this.updateSetting('autoHighlight', e.target.checked);
    });

    // Reset button
    document.getElementById('resetButton').addEventListener('click', () => {
      this.resetToDefaults();
    });
  }

  async loadSettings() {
    try {
      const settings = await chrome.storage.sync.get([
        'voice', 'speed', 'summaryLength', 'autoSummarize', 'autoHighlight'
      ]);

      // Apply loaded settings to UI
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
      
      if (settings.autoHighlight !== undefined) {
        document.getElementById('autoHighlight').checked = settings.autoHighlight;
      }

      console.log('Settings loaded:', settings);
    } catch (error) {
      console.error('Failed to load settings:', error);
      this.showSaveStatus('Failed to load settings', 'error');
    }
  }

  async updateSetting(key, value) {
    try {
      await chrome.storage.sync.set({ [key]: value });
      console.log(`Setting updated: ${key} = ${value}`);
      
      // Show save confirmation
      this.showSaveStatus('Settings saved', 'success');
      
      // Clear any existing timeout
      if (this.saveTimeout) {
        clearTimeout(this.saveTimeout);
      }
      
      // Hide save status after 2 seconds
      this.saveTimeout = setTimeout(() => {
        this.showSaveStatus('Settings saved automatically', 'default');
      }, 2000);
      
    } catch (error) {
      console.error('Failed to update setting:', error);
      this.showSaveStatus('Failed to save settings', 'error');
    }
  }

  async resetToDefaults() {
    if (!confirm('Are you sure you want to reset all settings to their default values?')) {
      return;
    }

    try {
      const defaultSettings = {
        voice: 'aura-asteria-en',
        speed: 1.0,
        summaryLength: 'medium',
        autoSummarize: true,
        autoHighlight: true
      };

      await chrome.storage.sync.set(defaultSettings);
      
      // Update UI with default values
      document.getElementById('voiceSelect').value = defaultSettings.voice;
      document.getElementById('speedRange').value = defaultSettings.speed;
      document.getElementById('speedValue').textContent = `${defaultSettings.speed}x`;
      document.getElementById('summaryLength').value = defaultSettings.summaryLength;
      document.getElementById('autoSummarize').checked = defaultSettings.autoSummarize;
      document.getElementById('autoHighlight').checked = defaultSettings.autoHighlight;

      this.showSaveStatus('Settings reset to defaults', 'success');
      
      console.log('Settings reset to defaults');
    } catch (error) {
      console.error('Failed to reset settings:', error);
      this.showSaveStatus('Failed to reset settings', 'error');
    }
  }

  showSaveStatus(message, type = 'default') {
    const saveStatus = document.getElementById('saveStatus');
    saveStatus.textContent = message;
    
    // Remove existing type classes
    saveStatus.classList.remove('success', 'error', 'default');
    
    // Add new type class
    saveStatus.classList.add(type);
    
    // Add fade-in animation
    saveStatus.classList.remove('fade-in');
    setTimeout(() => {
      saveStatus.classList.add('fade-in');
    }, 10);
  }
}

// Initialize options when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new OptionsController();
});

// Add CSS for save status types
const style = document.createElement('style');
style.textContent = `
  .save-status.success {
    color: #48bb78;
  }
  
  .save-status.error {
    color: #e53e3e;
  }
  
  .save-status.default {
    color: #718096;
  }
`;
document.head.appendChild(style);
