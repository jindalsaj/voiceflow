// Content script for Article Reader extension

class ArticleReader {
  constructor() {
    this.isInitialized = false;
    this.audioPlayer = null;
    this.currentSegments = [];
    this.currentSegmentIndex = 0;
    this.highlightedElements = [];
    this.audioControls = null;
    this.isPlaying = false;
    
    this.init();
  }

  init() {
    if (this.isInitialized) return;
    
    console.log('Article Reader content script initialized');
    this.isInitialized = true;
    
    // Listen for messages from background script
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open
    });

    // Add keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'R') {
        e.preventDefault();
        this.startReading();
      }
    });
  }

  handleMessage(message, sender, sendResponse) {
    console.log('Content script received message:', message);

    switch (message.action) {
      case 'startReading':
        this.startReading().then(sendResponse);
        break;

      case 'playAudio':
        this.playAudio(message.data).then(sendResponse);
        break;

      case 'pauseAudio':
        this.pauseAudio().then(sendResponse);
        break;

      case 'stopAudio':
        this.stopAudio().then(sendResponse);
        break;

      case 'extractContent':
        this.extractContent().then(sendResponse);
        break;

      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  }

  async startReading() {
    try {
      // Show loading indicator
      this.showLoadingIndicator();

      // Extract content from current page
      const content = await this.extractContent();
      if (!content.success) {
        throw new Error(content.message || 'Failed to extract content');
      }

      // Create audio controls if not exists
      if (!this.audioControls) {
        this.createAudioControls();
      }

      // Convert to speech
      const ttsResult = await this.sendMessageToBackground('convertToSpeech', {
        text: content.data.content
      });

      if (!ttsResult.success) {
        throw new Error(ttsResult.message || 'Failed to convert to speech');
      }

      // Play audio
      await this.playAudio({
        audioData: ttsResult.data.audioData,
        segments: ttsResult.data.segments,
        startIndex: 0
      });

      this.hideLoadingIndicator();
      return { success: true };

    } catch (error) {
      console.error('Start reading error:', error);
      this.hideLoadingIndicator();
      this.showError(error.message);
      return { success: false, error: error.message };
    }
  }

  async extractContent() {
    try {
      // First try to extract content using readability on the client side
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

      // Fallback to server-side extraction
      return await this.sendMessageToBackground('extractContent', {
        url: window.location.href,
        html: document.documentElement.outerHTML
      });

    } catch (error) {
      console.error('Content extraction error:', error);
      return { success: false, error: error.message };
    }
  }

  extractContentClientSide() {
    // Simple client-side content extraction
    const contentSelectors = [
      'article',
      '[role="main"]',
      '.post-content',
      '.entry-content',
      '.article-content',
      '.content',
      'main',
      '#content',
      '.post-body',
      '.story-body'
    ];

    for (const selector of contentSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        const text = this.extractTextFromElement(element);
        if (text.length > 200) {
          return text;
        }
      }
    }

    // Fallback: get all paragraphs
    const paragraphs = Array.from(document.querySelectorAll('p'));
    const content = paragraphs
      .map(p => p.textContent?.trim())
      .filter(text => text && text.length > 50)
      .join('\n\n');

    return content;
  }

  extractTextFromElement(element) {
    // Clone element to avoid modifying original
    const clone = element.cloneNode(true);
    
    // Remove unwanted elements
    const unwantedSelectors = [
      'script', 'style', 'nav', 'header', 'footer', 
      '.advertisement', '.ads', '.social-share',
      '.comments', '.related-posts'
    ];
    
    unwantedSelectors.forEach(selector => {
      const elements = clone.querySelectorAll(selector);
      elements.forEach(el => el.remove());
    });

    return clone.textContent?.trim() || '';
  }

  async playAudio(data) {
    try {
      if (this.audioPlayer) {
        this.audioPlayer.pause();
      }

      // Convert base64 to blob
      const audioBlob = this.base64ToBlob(data.audioData, 'audio/mpeg');
      const audioUrl = URL.createObjectURL(audioBlob);

      // Create audio player
      this.audioPlayer = new Audio(audioUrl);
      this.currentSegments = data.segments || [];
      this.currentSegmentIndex = data.startIndex || 0;

      // Set up audio event listeners
      this.audioPlayer.addEventListener('loadeddata', () => {
        this.audioPlayer.play();
        this.isPlaying = true;
        this.updateAudioControls();
      });

      this.audioPlayer.addEventListener('timeupdate', () => {
        this.updateTextHighlight();
      });

      this.audioPlayer.addEventListener('ended', () => {
        this.isPlaying = false;
        this.clearTextHighlight();
        this.updateAudioControls();
      });

      this.audioPlayer.addEventListener('error', (e) => {
        console.error('Audio playback error:', e);
        this.showError('Audio playback failed');
      });

      return { success: true };

    } catch (error) {
      console.error('Play audio error:', error);
      return { success: false, error: error.message };
    }
  }

  async pauseAudio() {
    if (this.audioPlayer && !this.audioPlayer.paused) {
      this.audioPlayer.pause();
      this.isPlaying = false;
      this.updateAudioControls();
    }
    return { success: true };
  }

  async stopAudio() {
    if (this.audioPlayer) {
      this.audioPlayer.pause();
      this.audioPlayer.currentTime = 0;
      this.isPlaying = false;
      this.currentSegmentIndex = 0;
      this.clearTextHighlight();
      this.updateAudioControls();
    }
    return { success: true };
  }

  updateTextHighlight() {
    if (!this.audioPlayer || !this.currentSegments.length) return;

    const currentTime = this.audioPlayer.currentTime;
    
    // Find current segment
    const currentSegment = this.currentSegments.find(segment => 
      currentTime >= segment.start && currentTime <= segment.end
    );

    if (currentSegment && currentSegment !== this.lastHighlightedSegment) {
      this.highlightText(currentSegment.text);
      this.lastHighlightedSegment = currentSegment;
    }
  }

  highlightText(text) {
    // Clear previous highlights
    this.clearTextHighlight();

    // Find and highlight text in the page
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
      if (node.textContent.trim().length > 0) {
        textNodes.push(node);
      }
    }

    // Simple text matching (can be improved)
    const searchText = text.substring(0, 50).trim();
    
    for (const textNode of textNodes) {
      if (textNode.textContent.includes(searchText)) {
        const parent = textNode.parentElement;
        if (parent && !parent.classList.contains('article-reader-highlight')) {
          parent.classList.add('article-reader-highlight');
          this.highlightedElements.push(parent);
          
          // Scroll into view
          parent.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
          break;
        }
      }
    }
  }

  clearTextHighlight() {
    this.highlightedElements.forEach(element => {
      element.classList.remove('article-reader-highlight');
    });
    this.highlightedElements = [];
  }

  createAudioControls() {
    if (this.audioControls) return;

    const controls = document.createElement('div');
    controls.id = 'article-reader-controls';
    controls.innerHTML = `
      <div class="ar-controls-header">
        <span class="ar-title">Article Reader</span>
        <button class="ar-close" title="Close">×</button>
      </div>
      <div class="ar-controls-body">
        <button class="ar-play-pause" title="Play/Pause">▶</button>
        <button class="ar-stop" title="Stop">⏹</button>
        <div class="ar-progress">
          <div class="ar-progress-bar"></div>
        </div>
        <div class="ar-time">0:00 / 0:00</div>
      </div>
    `;

    // Add event listeners
    controls.querySelector('.ar-close').addEventListener('click', () => {
      this.removeAudioControls();
    });

    controls.querySelector('.ar-play-pause').addEventListener('click', () => {
      if (this.isPlaying) {
        this.pauseAudio();
      } else if (this.audioPlayer) {
        this.audioPlayer.play();
        this.isPlaying = true;
        this.updateAudioControls();
      }
    });

    controls.querySelector('.ar-stop').addEventListener('click', () => {
      this.stopAudio();
    });

    document.body.appendChild(controls);
    this.audioControls = controls;
  }

  updateAudioControls() {
    if (!this.audioControls) return;

    const playPauseBtn = this.audioControls.querySelector('.ar-play-pause');
    playPauseBtn.textContent = this.isPlaying ? '⏸' : '▶';

    if (this.audioPlayer) {
      const currentTime = this.formatTime(this.audioPlayer.currentTime);
      const duration = this.formatTime(this.audioPlayer.duration || 0);
      const timeDisplay = this.audioControls.querySelector('.ar-time');
      timeDisplay.textContent = `${currentTime} / ${duration}`;

      const progress = (this.audioPlayer.currentTime / this.audioPlayer.duration) * 100;
      const progressBar = this.audioControls.querySelector('.ar-progress-bar');
      progressBar.style.width = `${progress}%`;
    }
  }

  removeAudioControls() {
    if (this.audioControls) {
      this.audioControls.remove();
      this.audioControls = null;
    }
    this.stopAudio();
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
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

  showLoadingIndicator() {
    const indicator = document.createElement('div');
    indicator.id = 'article-reader-loading';
    indicator.innerHTML = `
      <div class="ar-loading-content">
        <div class="ar-spinner"></div>
        <div>Processing article...</div>
      </div>
    `;
    document.body.appendChild(indicator);
  }

  hideLoadingIndicator() {
    const indicator = document.getElementById('article-reader-loading');
    if (indicator) {
      indicator.remove();
    }
  }

  showError(message) {
    const error = document.createElement('div');
    error.id = 'article-reader-error';
    error.innerHTML = `
      <div class="ar-error-content">
        <div class="ar-error-title">Article Reader Error</div>
        <div class="ar-error-message">${message}</div>
        <button class="ar-error-close">Close</button>
      </div>
    `;

    error.querySelector('.ar-error-close').addEventListener('click', () => {
      error.remove();
    });

    document.body.appendChild(error);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (error.parentNode) {
        error.remove();
      }
    }, 5000);
  }

  sendMessageToBackground(action, data) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action, data }, resolve);
    });
  }
}

// Initialize the article reader
if (typeof window !== 'undefined' && !window.articleReader) {
  window.articleReader = new ArticleReader();
}
