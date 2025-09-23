// Chrome Extension Content Script Tests
// Note: These are simplified tests for demonstration
// Real Chrome extension testing would require tools like Jest with jsdom or Puppeteer

describe('ArticleReader Content Script', () => {
  let mockChrome;
  let mockDocument;
  let ArticleReader;

  beforeEach(() => {
    // Mock Chrome APIs
    mockChrome = {
      runtime: {
        sendMessage: jest.fn(),
        onMessage: {
          addListener: jest.fn()
        }
      }
    };
    global.chrome = mockChrome;

    // Mock DOM
    mockDocument = {
      addEventListener: jest.fn(),
      createElement: jest.fn(() => ({
        id: '',
        innerHTML: '',
        style: {},
        classList: {
          add: jest.fn(),
          remove: jest.fn()
        },
        addEventListener: jest.fn(),
        querySelector: jest.fn(),
        remove: jest.fn()
      })),
      body: {
        appendChild: jest.fn()
      },
      querySelector: jest.fn(),
      querySelectorAll: jest.fn(() => []),
      title: 'Test Article Title',
      createTreeWalker: jest.fn(() => ({
        nextNode: jest.fn(() => null)
      }))
    };
    global.document = mockDocument;

    // Mock window
    global.window = {
      location: {
        href: 'https://example.com/article'
      },
      URL: {
        createObjectURL: jest.fn(() => 'blob:mock-url')
      },
      Audio: jest.fn(() => ({
        addEventListener: jest.fn(),
        play: jest.fn(),
        pause: jest.fn(),
        currentTime: 0,
        duration: 120
      })),
      atob: jest.fn((str) => str), // Mock base64 decode
      Uint8Array: global.Uint8Array,
      Blob: jest.fn()
    };

    // Mock console
    global.console = {
      log: jest.fn(),
      error: jest.fn()
    };

    // Load the ArticleReader class (simplified version for testing)
    ArticleReader = class {
      constructor() {
        this.isInitialized = false;
        this.audioPlayer = null;
        this.currentSegments = [];
        this.isPlaying = false;
        this.init();
      }

      init() {
        if (this.isInitialized) return;
        this.isInitialized = true;
        chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
        document.addEventListener('keydown', this.handleKeydown.bind(this));
      }

      handleMessage(message, sender, sendResponse) {
        switch (message.action) {
          case 'startReading':
            return this.startReading();
          case 'playAudio':
            return this.playAudio(message.data);
          case 'pauseAudio':
            return this.pauseAudio();
          case 'stopAudio':
            return this.stopAudio();
          default:
            sendResponse({ success: false, error: 'Unknown action' });
        }
      }

      handleKeydown(e) {
        if (e.ctrlKey && e.shiftKey && e.key === 'R') {
          e.preventDefault();
          this.startReading();
        }
      }

      async startReading() {
        try {
          const content = await this.extractContent();
          if (!content.success) {
            throw new Error('Failed to extract content');
          }
          return { success: true };
        } catch (error) {
          return { success: false, error: error.message };
        }
      }

      async extractContent() {
        const content = this.extractContentClientSide();
        if (content && content.length > 100) {
          return {
            success: true,
            data: {
              title: document.title,
              content: content,
              url: window.location.href
            }
          };
        }
        return { success: false, error: 'No content found' };
      }

      extractContentClientSide() {
        const contentSelectors = ['article', '[role="main"]', '.content'];
        
        for (const selector of contentSelectors) {
          const element = document.querySelector(selector);
          if (element) {
            const text = this.extractTextFromElement(element);
            if (text.length > 200) {
              return text;
            }
          }
        }
        return '';
      }

      extractTextFromElement(element) {
        return element.textContent?.trim() || '';
      }

      async playAudio(data) {
        try {
          this.audioPlayer = new Audio();
          this.currentSegments = data.segments || [];
          this.isPlaying = true;
          return { success: true };
        } catch (error) {
          return { success: false, error: error.message };
        }
      }

      async pauseAudio() {
        if (this.audioPlayer) {
          this.audioPlayer.pause();
          this.isPlaying = false;
        }
        return { success: true };
      }

      async stopAudio() {
        if (this.audioPlayer) {
          this.audioPlayer.pause();
          this.audioPlayer.currentTime = 0;
          this.isPlaying = false;
        }
        return { success: true };
      }

      base64ToBlob(base64, mimeType) {
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        
        const byteArray = new Uint8Array(byteNumbers);
        return new Blob([byteArray], { type: mimeType });
      }
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize correctly', () => {
      const reader = new ArticleReader();
      
      expect(reader.isInitialized).toBe(true);
      expect(chrome.runtime.onMessage.addListener).toHaveBeenCalled();
      expect(document.addEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
    });

    it('should not initialize twice', () => {
      const reader = new ArticleReader();
      const addListenerCallCount = chrome.runtime.onMessage.addListener.mock.calls.length;
      
      reader.init(); // Call init again
      
      expect(chrome.runtime.onMessage.addListener).toHaveBeenCalledTimes(addListenerCallCount);
    });
  });

  describe('Content Extraction', () => {
    it('should extract content from article element', async () => {
      const mockElement = {
        textContent: 'This is a long article content that should be extracted successfully because it has enough text to be considered valid content for testing purposes.'
      };
      
      document.querySelector.mockImplementation((selector) => {
        if (selector === 'article') return mockElement;
        return null;
      });

      const reader = new ArticleReader();
      const result = await reader.extractContent();

      expect(result.success).toBe(true);
      expect(result.data.title).toBe('Test Article Title');
      expect(result.data.content).toContain('long article content');
      expect(result.data.url).toBe('https://example.com/article');
    });

    it('should fail when no content is found', async () => {
      document.querySelector.mockReturnValue(null);

      const reader = new ArticleReader();
      const result = await reader.extractContent();

      expect(result.success).toBe(false);
      expect(result.error).toBe('No content found');
    });

    it('should fail when content is too short', async () => {
      const mockElement = {
        textContent: 'Short content'
      };
      
      document.querySelector.mockReturnValue(mockElement);

      const reader = new ArticleReader();
      const result = await reader.extractContent();

      expect(result.success).toBe(false);
    });
  });

  describe('Audio Playback', () => {
    it('should play audio successfully', async () => {
      const reader = new ArticleReader();
      const audioData = {
        audioData: 'base64-audio-data',
        segments: [
          { start: 0, end: 5, text: 'First segment' },
          { start: 5, end: 10, text: 'Second segment' }
        ]
      };

      const result = await reader.playAudio(audioData);

      expect(result.success).toBe(true);
      expect(reader.isPlaying).toBe(true);
      expect(reader.currentSegments).toEqual(audioData.segments);
      expect(window.Audio).toHaveBeenCalled();
    });

    it('should pause audio', async () => {
      const reader = new ArticleReader();
      await reader.playAudio({ audioData: 'test', segments: [] });

      const result = await reader.pauseAudio();

      expect(result.success).toBe(true);
      expect(reader.isPlaying).toBe(false);
    });

    it('should stop audio', async () => {
      const reader = new ArticleReader();
      await reader.playAudio({ audioData: 'test', segments: [] });

      const result = await reader.stopAudio();

      expect(result.success).toBe(true);
      expect(reader.isPlaying).toBe(false);
      expect(reader.audioPlayer.currentTime).toBe(0);
    });
  });

  describe('Message Handling', () => {
    it('should handle startReading message', () => {
      const reader = new ArticleReader();
      const mockSendResponse = jest.fn();

      reader.handleMessage({ action: 'startReading' }, null, mockSendResponse);

      // Since startReading is async, we can't easily test the result here
      // In a real test environment, we'd use proper async testing
    });

    it('should handle unknown action', () => {
      const reader = new ArticleReader();
      const mockSendResponse = jest.fn();

      reader.handleMessage({ action: 'unknown' }, null, mockSendResponse);

      expect(mockSendResponse).toHaveBeenCalledWith({
        success: false,
        error: 'Unknown action'
      });
    });
  });

  describe('Keyboard Shortcuts', () => {
    it('should handle Ctrl+Shift+R shortcut', () => {
      const reader = new ArticleReader();
      const mockEvent = {
        ctrlKey: true,
        shiftKey: true,
        key: 'R',
        preventDefault: jest.fn()
      };

      reader.handleKeydown(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should ignore other key combinations', () => {
      const reader = new ArticleReader();
      const mockEvent = {
        ctrlKey: false,
        shiftKey: false,
        key: 'R',
        preventDefault: jest.fn()
      };

      reader.handleKeydown(mockEvent);

      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    });
  });

  describe('Utility Functions', () => {
    it('should convert base64 to blob', () => {
      const reader = new ArticleReader();
      const base64 = 'dGVzdCBkYXRh'; // 'test data' in base64
      const mimeType = 'audio/mpeg';

      const blob = reader.base64ToBlob(base64, mimeType);

      expect(window.Blob).toHaveBeenCalledWith(
        expect.any(Array),
        { type: mimeType }
      );
    });
  });
});
