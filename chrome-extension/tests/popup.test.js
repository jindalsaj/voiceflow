// Chrome Extension Popup Tests
// Note: These are simplified tests for demonstration

describe('Popup Controller', () => {
  let mockChrome;
  let mockDocument;
  let PopupController;

  beforeEach(() => {
    // Mock Chrome APIs
    mockChrome = {
      storage: {
        sync: {
          get: jest.fn(),
          set: jest.fn()
        }
      },
      tabs: {
        query: jest.fn(),
        sendMessage: jest.fn()
      },
      runtime: {
        sendMessage: jest.fn()
      }
    };
    global.chrome = mockChrome;

    // Mock DOM elements
    const mockElements = {
      startReadingBtn: { addEventListener: jest.fn(), disabled: false },
      pauseBtn: { addEventListener: jest.fn(), disabled: true },
      stopBtn: { addEventListener: jest.fn(), disabled: true },
      settingsBtn: { addEventListener: jest.fn() },
      summaryToggle: { addEventListener: jest.fn() },
      voiceSelect: { addEventListener: jest.fn(), value: 'aura-asteria-en' },
      speedRange: { addEventListener: jest.fn(), value: '1.0' },
      speedValue: { textContent: '1.0x' },
      summaryLength: { addEventListener: jest.fn(), value: 'medium' },
      autoSummarize: { addEventListener: jest.fn(), checked: true },
      errorClose: { addEventListener: jest.fn() },
      statusText: { textContent: 'Ready to read' },
      settingsSection: { style: { display: 'none' } },
      summarySection: { style: { display: 'none' } },
      summaryContent: { style: { display: 'none' } },
      errorSection: { style: { display: 'none' } },
      errorMessage: { textContent: '' }
    };

    mockDocument = {
      getElementById: jest.fn((id) => mockElements[id] || null),
      querySelector: jest.fn((selector) => {
        if (selector === '.status-indicator') {
          return { style: { borderLeftColor: '#667eea' } };
        }
        return null;
      }),
      addEventListener: jest.fn()
    };
    global.document = mockDocument;

    // Mock console
    global.console = {
      log: jest.fn(),
      error: jest.fn()
    };

    // Mock setTimeout
    global.setTimeout = jest.fn((fn, delay) => {
      fn(); // Execute immediately for testing
      return 123;
    });

    // PopupController class for testing
    PopupController = class {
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
        this.isInitialized = true;
        await this.loadSettings();
        this.setupEventListeners();
        await this.updateState();
      }

      setupEventListeners() {
        const elements = [
          'startReadingBtn', 'pauseBtn', 'stopBtn', 'settingsBtn',
          'summaryToggle', 'voiceSelect', 'speedRange', 'summaryLength',
          'autoSummarize', 'errorClose'
        ];

        elements.forEach(id => {
          const element = document.getElementById(id);
          if (element) {
            element.addEventListener('click', () => this.handleClick(id));
            element.addEventListener('change', () => this.handleChange(id));
            element.addEventListener('input', () => this.handleInput(id));
          }
        });
      }

      async loadSettings() {
        try {
          const settings = await chrome.storage.sync.get([
            'voice', 'speed', 'summaryLength', 'autoSummarize'
          ]);

          if (settings.voice) {
            const voiceSelect = document.getElementById('voiceSelect');
            if (voiceSelect) voiceSelect.value = settings.voice;
          }

          if (settings.speed) {
            const speedRange = document.getElementById('speedRange');
            const speedValue = document.getElementById('speedValue');
            if (speedRange) speedRange.value = settings.speed;
            if (speedValue) speedValue.textContent = `${settings.speed}x`;
          }

          return settings;
        } catch (error) {
          console.error('Failed to load settings:', error);
          return {};
        }
      }

      async updateSetting(key, value) {
        try {
          await chrome.storage.sync.set({ [key]: value });
          return true;
        } catch (error) {
          console.error('Failed to update setting:', error);
          return false;
        }
      }

      async updateState() {
        try {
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
        
        const startBtn = document.getElementById('startReadingBtn');
        const pauseBtn = document.getElementById('pauseBtn');
        const stopBtn = document.getElementById('stopBtn');
        
        if (startBtn) startBtn.disabled = isPlaying;
        if (pauseBtn) pauseBtn.disabled = !isPlaying;
        if (stopBtn) stopBtn.disabled = !isPlaying;

        const statusText = document.getElementById('statusText');
        if (statusText) {
          statusText.textContent = isPlaying ? 'Playing audio' : 'Ready to read';
        }
      }

      async startReading() {
        try {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          if (!tabs[0]) {
            throw new Error('No active tab found');
          }

          const response = await chrome.tabs.sendMessage(tabs[0].id, {
            action: 'startReading'
          });

          if (response && response.success) {
            this.currentState.isPlaying = true;
            this.updateUI();
            return { success: true };
          } else {
            throw new Error(response?.error || 'Failed to start reading');
          }
        } catch (error) {
          this.showError(error.message);
          return { success: false, error: error.message };
        }
      }

      showError(message) {
        const errorSection = document.getElementById('errorSection');
        const errorMessage = document.getElementById('errorMessage');
        
        if (errorMessage) errorMessage.textContent = message;
        if (errorSection) errorSection.style.display = 'block';
      }

      hideError() {
        const errorSection = document.getElementById('errorSection');
        if (errorSection) errorSection.style.display = 'none';
      }

      sendMessageToBackground(action, data = {}) {
        return new Promise((resolve) => {
          chrome.runtime.sendMessage({ action, data }, resolve);
        });
      }

      handleClick(elementId) {
        switch (elementId) {
          case 'startReadingBtn':
            this.startReading();
            break;
          case 'pauseBtn':
            this.sendMessageToBackground('pauseAudio');
            break;
          case 'stopBtn':
            this.sendMessageToBackground('stopAudio');
            break;
          case 'errorClose':
            this.hideError();
            break;
        }
      }

      handleChange(elementId) {
        const element = document.getElementById(elementId);
        if (!element) return;

        switch (elementId) {
          case 'voiceSelect':
            this.updateSetting('voice', element.value);
            break;
          case 'summaryLength':
            this.updateSetting('summaryLength', element.value);
            break;
          case 'autoSummarize':
            this.updateSetting('autoSummarize', element.checked);
            break;
        }
      }

      handleInput(elementId) {
        const element = document.getElementById(elementId);
        if (!element) return;

        switch (elementId) {
          case 'speedRange':
            const speed = parseFloat(element.value);
            const speedValue = document.getElementById('speedValue');
            if (speedValue) speedValue.textContent = `${speed}x`;
            this.updateSetting('speed', speed);
            break;
        }
      }
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize correctly', async () => {
      chrome.storage.sync.get.mockResolvedValue({
        voice: 'aura-asteria-en',
        speed: 1.0,
        summaryLength: 'medium',
        autoSummarize: true
      });

      chrome.runtime.sendMessage.mockImplementation((message, callback) => {
        callback({ success: true, data: { isPlaying: false } });
      });

      const controller = new PopupController();
      await new Promise(resolve => setTimeout(resolve, 0)); // Wait for async init

      expect(controller.isInitialized).toBe(true);
      expect(chrome.storage.sync.get).toHaveBeenCalledWith([
        'voice', 'speed', 'summaryLength', 'autoSummarize'
      ]);
    });

    it('should setup event listeners', () => {
      const controller = new PopupController();

      // Check that addEventListener was called for each element
      const expectedElements = [
        'startReadingBtn', 'pauseBtn', 'stopBtn', 'settingsBtn',
        'summaryToggle', 'voiceSelect', 'speedRange', 'summaryLength',
        'autoSummarize', 'errorClose'
      ];

      expectedElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
          expect(element.addEventListener).toHaveBeenCalled();
        }
      });
    });
  });

  describe('Settings Management', () => {
    it('should load settings correctly', async () => {
      const mockSettings = {
        voice: 'aura-luna-en',
        speed: 1.5,
        summaryLength: 'long',
        autoSummarize: false
      };

      chrome.storage.sync.get.mockResolvedValue(mockSettings);

      const controller = new PopupController();
      const settings = await controller.loadSettings();

      expect(settings).toEqual(mockSettings);
      expect(chrome.storage.sync.get).toHaveBeenCalledWith([
        'voice', 'speed', 'summaryLength', 'autoSummarize'
      ]);
    });

    it('should update settings correctly', async () => {
      chrome.storage.sync.set.mockResolvedValue();

      const controller = new PopupController();
      const result = await controller.updateSetting('voice', 'aura-orion-en');

      expect(result).toBe(true);
      expect(chrome.storage.sync.set).toHaveBeenCalledWith({
        voice: 'aura-orion-en'
      });
    });

    it('should handle settings update errors', async () => {
      chrome.storage.sync.set.mockRejectedValue(new Error('Storage error'));

      const controller = new PopupController();
      const result = await controller.updateSetting('voice', 'aura-orion-en');

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('UI State Management', () => {
    it('should update UI when playing', () => {
      const controller = new PopupController();
      controller.currentState.isPlaying = true;
      controller.updateUI();

      const startBtn = document.getElementById('startReadingBtn');
      const pauseBtn = document.getElementById('pauseBtn');
      const stopBtn = document.getElementById('stopBtn');
      const statusText = document.getElementById('statusText');

      expect(startBtn.disabled).toBe(true);
      expect(pauseBtn.disabled).toBe(false);
      expect(stopBtn.disabled).toBe(false);
      expect(statusText.textContent).toBe('Playing audio');
    });

    it('should update UI when not playing', () => {
      const controller = new PopupController();
      controller.currentState.isPlaying = false;
      controller.updateUI();

      const startBtn = document.getElementById('startReadingBtn');
      const pauseBtn = document.getElementById('pauseBtn');
      const stopBtn = document.getElementById('stopBtn');
      const statusText = document.getElementById('statusText');

      expect(startBtn.disabled).toBe(false);
      expect(pauseBtn.disabled).toBe(true);
      expect(stopBtn.disabled).toBe(true);
      expect(statusText.textContent).toBe('Ready to read');
    });
  });

  describe('Reading Control', () => {
    it('should start reading successfully', async () => {
      chrome.tabs.query.mockResolvedValue([{ id: 123 }]);
      chrome.tabs.sendMessage.mockImplementation((tabId, message, callback) => {
        callback({ success: true });
      });

      const controller = new PopupController();
      const result = await controller.startReading();

      expect(result.success).toBe(true);
      expect(controller.currentState.isPlaying).toBe(true);
      expect(chrome.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true });
      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(123, {
        action: 'startReading'
      });
    });

    it('should handle start reading errors', async () => {
      chrome.tabs.query.mockResolvedValue([]);

      const controller = new PopupController();
      const result = await controller.startReading();

      expect(result.success).toBe(false);
      expect(result.error).toBe('No active tab found');
    });
  });

  describe('Error Handling', () => {
    it('should show error message', () => {
      const controller = new PopupController();
      controller.showError('Test error message');

      const errorSection = document.getElementById('errorSection');
      const errorMessage = document.getElementById('errorMessage');

      expect(errorMessage.textContent).toBe('Test error message');
      expect(errorSection.style.display).toBe('block');
    });

    it('should hide error message', () => {
      const controller = new PopupController();
      controller.hideError();

      const errorSection = document.getElementById('errorSection');
      expect(errorSection.style.display).toBe('none');
    });
  });

  describe('Event Handling', () => {
    it('should handle start reading button click', () => {
      const controller = new PopupController();
      jest.spyOn(controller, 'startReading').mockImplementation(() => {});

      controller.handleClick('startReadingBtn');

      expect(controller.startReading).toHaveBeenCalled();
    });

    it('should handle voice selection change', () => {
      const controller = new PopupController();
      jest.spyOn(controller, 'updateSetting').mockImplementation(() => {});

      const voiceSelect = document.getElementById('voiceSelect');
      voiceSelect.value = 'aura-luna-en';

      controller.handleChange('voiceSelect');

      expect(controller.updateSetting).toHaveBeenCalledWith('voice', 'aura-luna-en');
    });

    it('should handle speed range input', () => {
      const controller = new PopupController();
      jest.spyOn(controller, 'updateSetting').mockImplementation(() => {});

      const speedRange = document.getElementById('speedRange');
      speedRange.value = '1.5';

      controller.handleInput('speedRange');

      expect(controller.updateSetting).toHaveBeenCalledWith('speed', 1.5);
    });
  });
});
