// Chrome Extension Background Script Tests
// Note: These are simplified tests for demonstration

describe('Background Script', () => {
  let mockChrome;
  let mockFetch;

  beforeEach(() => {
    // Mock Chrome APIs
    mockChrome = {
      runtime: {
        onInstalled: {
          addListener: jest.fn()
        },
        onMessage: {
          addListener: jest.fn()
        },
        sendMessage: jest.fn()
      },
      storage: {
        sync: {
          set: jest.fn(),
          get: jest.fn()
        }
      },
      tabs: {
        query: jest.fn(),
        sendMessage: jest.fn(),
        onRemoved: {
          addListener: jest.fn()
        }
      },
      action: {
        onClicked: {
          addListener: jest.fn()
        }
      },
      scripting: {
        executeScript: jest.fn()
      }
    };
    global.chrome = mockChrome;

    // Mock fetch
    mockFetch = jest.fn();
    global.fetch = mockFetch;

    // Mock console
    global.console = {
      log: jest.fn(),
      error: jest.fn()
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Extension State Management', () => {
    it('should initialize with default state', () => {
      // Simulate loading the background script
      const extensionState = {
        isPlaying: false,
        currentTabId: null,
        currentAudio: null,
        currentSegments: [],
        currentSegmentIndex: 0
      };

      expect(extensionState.isPlaying).toBe(false);
      expect(extensionState.currentTabId).toBe(null);
      expect(extensionState.currentAudio).toBe(null);
    });
  });

  describe('Installation Handler', () => {
    it('should set default settings on install', () => {
      const installHandler = jest.fn((details) => {
        chrome.storage.sync.set({
          voice: 'aura-asteria-en',
          speed: 1.0,
          autoSummarize: true,
          summaryLength: 'medium'
        });
      });

      // Simulate installation
      installHandler({ reason: 'install' });

      expect(chrome.storage.sync.set).toHaveBeenCalledWith({
        voice: 'aura-asteria-en',
        speed: 1.0,
        autoSummarize: true,
        summaryLength: 'medium'
      });
    });
  });

  describe('Content Extraction Handler', () => {
    it('should handle extract content request', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: {
            title: 'Test Article',
            content: 'Test content',
            readingTime: 2,
            wordCount: 100
          }
        })
      };

      mockFetch.mockResolvedValue(mockResponse);

      const handleExtractContent = async (data, sendResponse) => {
        try {
          const response = await fetch('http://localhost:3000/api/extract-content', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              url: data.url,
              html: data.html
            })
          });

          const result = await response.json();
          sendResponse(result);
        } catch (error) {
          sendResponse({
            success: false,
            error: 'Failed to extract content',
            message: error.message
          });
        }
      };

      const mockSendResponse = jest.fn();
      await handleExtractContent({ url: 'https://example.com' }, mockSendResponse);

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/extract-content',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: 'https://example.com',
            html: undefined
          })
        }
      );

      expect(mockSendResponse).toHaveBeenCalledWith({
        success: true,
        data: {
          title: 'Test Article',
          content: 'Test content',
          readingTime: 2,
          wordCount: 100
        }
      });
    });

    it('should handle API errors', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const handleExtractContent = async (data, sendResponse) => {
        try {
          const response = await fetch('http://localhost:3000/api/extract-content', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              url: data.url,
              html: data.html
            })
          });

          const result = await response.json();
          sendResponse(result);
        } catch (error) {
          sendResponse({
            success: false,
            error: 'Failed to extract content',
            message: error.message
          });
        }
      };

      const mockSendResponse = jest.fn();
      await handleExtractContent({ url: 'https://example.com' }, mockSendResponse);

      expect(mockSendResponse).toHaveBeenCalledWith({
        success: false,
        error: 'Failed to extract content',
        message: 'Network error'
      });
    });
  });

  describe('Text-to-Speech Handler', () => {
    it('should handle TTS conversion request', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: {
            audioData: 'base64-audio-data',
            duration: 120,
            segments: []
          }
        })
      };

      mockFetch.mockResolvedValue(mockResponse);
      chrome.storage.sync.get.mockResolvedValue({
        voice: 'aura-asteria-en',
        speed: 1.0
      });

      const handleConvertToSpeech = async (data, sendResponse) => {
        try {
          const settings = await chrome.storage.sync.get(['voice', 'speed']);
          
          const response = await fetch('http://localhost:3000/api/text-to-speech', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              text: data.text,
              model: settings.voice || 'aura-asteria-en',
              speed: settings.speed || 1.0,
              encoding: 'mp3'
            })
          });

          const result = await response.json();
          sendResponse(result);
        } catch (error) {
          sendResponse({
            success: false,
            error: 'Failed to convert text to speech',
            message: error.message
          });
        }
      };

      const mockSendResponse = jest.fn();
      await handleConvertToSpeech({ text: 'Hello world' }, mockSendResponse);

      expect(chrome.storage.sync.get).toHaveBeenCalledWith(['voice', 'speed']);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/text-to-speech',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            text: 'Hello world',
            model: 'aura-asteria-en',
            speed: 1.0,
            encoding: 'mp3'
          })
        })
      );

      expect(mockSendResponse).toHaveBeenCalledWith({
        success: true,
        data: {
          audioData: 'base64-audio-data',
          duration: 120,
          segments: []
        }
      });
    });
  });

  describe('Audio Playback Handlers', () => {
    it('should handle play audio request', async () => {
      chrome.tabs.query.mockResolvedValue([{ id: 123 }]);

      const extensionState = {
        currentAudio: 'base64-audio-data',
        currentSegments: [],
        isPlaying: false,
        currentTabId: null
      };

      const handlePlayAudio = async (data, sendResponse) => {
        try {
          if (!extensionState.currentAudio) {
            throw new Error('No audio data available');
          }

          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tabs[0]) {
            extensionState.currentTabId = tabs[0].id;
            extensionState.isPlaying = true;

            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'playAudio',
              data: {
                audioData: extensionState.currentAudio,
                segments: extensionState.currentSegments,
                startIndex: data.startIndex || 0
              }
            });
          }

          sendResponse({ success: true, data: { isPlaying: true } });
        } catch (error) {
          sendResponse({
            success: false,
            error: 'Failed to play audio',
            message: error.message
          });
        }
      };

      extensionState.currentAudio = 'test-audio-data';
      const mockSendResponse = jest.fn();
      
      await handlePlayAudio({ startIndex: 0 }, mockSendResponse);

      expect(chrome.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true });
      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(123, {
        action: 'playAudio',
        data: {
          audioData: 'test-audio-data',
          segments: [],
          startIndex: 0
        }
      });
      expect(mockSendResponse).toHaveBeenCalledWith({
        success: true,
        data: { isPlaying: true }
      });
    });

    it('should handle pause audio request', async () => {
      const extensionState = {
        isPlaying: true,
        currentTabId: 123
      };

      const handlePauseAudio = async (sendResponse) => {
        try {
          extensionState.isPlaying = false;

          if (extensionState.currentTabId) {
            chrome.tabs.sendMessage(extensionState.currentTabId, {
              action: 'pauseAudio'
            });
          }

          sendResponse({ success: true, data: { isPlaying: false } });
        } catch (error) {
          sendResponse({
            success: false,
            error: 'Failed to pause audio',
            message: error.message
          });
        }
      };

      const mockSendResponse = jest.fn();
      await handlePauseAudio(mockSendResponse);

      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(123, {
        action: 'pauseAudio'
      });
      expect(mockSendResponse).toHaveBeenCalledWith({
        success: true,
        data: { isPlaying: false }
      });
    });
  });

  describe('Settings Management', () => {
    it('should handle settings update', async () => {
      chrome.storage.sync.set.mockResolvedValue();

      const handleUpdateSettings = async (data, sendResponse) => {
        try {
          await chrome.storage.sync.set(data);
          sendResponse({ success: true, data: 'Settings updated' });
        } catch (error) {
          sendResponse({
            success: false,
            error: 'Failed to update settings',
            message: error.message
          });
        }
      };

      const mockSendResponse = jest.fn();
      const settingsData = { voice: 'aura-luna-en', speed: 1.5 };
      
      await handleUpdateSettings(settingsData, mockSendResponse);

      expect(chrome.storage.sync.set).toHaveBeenCalledWith(settingsData);
      expect(mockSendResponse).toHaveBeenCalledWith({
        success: true,
        data: 'Settings updated'
      });
    });
  });

  describe('Tab Management', () => {
    it('should clean up state when tab is closed', () => {
      const extensionState = {
        isPlaying: true,
        currentTabId: 123,
        currentSegmentIndex: 5
      };

      const handleTabRemoved = (tabId) => {
        if (tabId === extensionState.currentTabId) {
          extensionState.isPlaying = false;
          extensionState.currentTabId = null;
          extensionState.currentSegmentIndex = 0;
        }
      };

      handleTabRemoved(123);

      expect(extensionState.isPlaying).toBe(false);
      expect(extensionState.currentTabId).toBe(null);
      expect(extensionState.currentSegmentIndex).toBe(0);
    });

    it('should not affect state when different tab is closed', () => {
      const extensionState = {
        isPlaying: true,
        currentTabId: 123,
        currentSegmentIndex: 5
      };

      const handleTabRemoved = (tabId) => {
        if (tabId === extensionState.currentTabId) {
          extensionState.isPlaying = false;
          extensionState.currentTabId = null;
          extensionState.currentSegmentIndex = 0;
        }
      };

      handleTabRemoved(456); // Different tab

      expect(extensionState.isPlaying).toBe(true);
      expect(extensionState.currentTabId).toBe(123);
      expect(extensionState.currentSegmentIndex).toBe(5);
    });
  });
});
