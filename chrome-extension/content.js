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
    this.progressTracker = null;
    this.totalWords = 0;
    this.wordsRead = 0;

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

      case 'resumeFromPosition':
        this.resumeFromPosition(message.position, message.segmentIndex).then(sendResponse);
        break;

      case 'updateProgress':
        this.updateProgress(message.data).then(sendResponse);
        break;

      case 'readSummaryOnly':
        this.readSummaryOnly().then(sendResponse);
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
      console.log('TTS Result received in content script:', {
        success: ttsResult.success,
        hasAudioData: !!ttsResult.audioData,
        audioDataLength: ttsResult.audioData ? ttsResult.audioData.length : 0,
        segmentsCount: ttsResult.segments ? ttsResult.segments.length : 0
      });

      await this.playAudio({
        audioData: ttsResult.audioData,
        segments: ttsResult.segments,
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

  // Enhanced progress tracking
  async startProgressTracking() {
    // Calculate total words for progress calculation
    const content = this.extractContentClientSide();
    this.totalWords = content.split(/\s+/).length;
    this.wordsRead = 0;

    // Start progress tracking interval
    this.progressTracker = setInterval(() => {
      this.trackReadingProgress();
    }, 2000); // Update every 2 seconds
  }

  stopProgressTracking() {
    if (this.progressTracker) {
      clearInterval(this.progressTracker);
      this.progressTracker = null;
    }
  }

  async trackReadingProgress() {
    if (!this.isPlaying || !this.currentSegments.length) return;

    try {
      // Calculate words read based on current segment
      let wordsRead = 0;
      for (let i = 0; i < this.currentSegmentIndex; i++) {
        if (this.currentSegments[i]) {
          wordsRead += this.currentSegments[i].text.split(/\s+/).length;
        }
      }

      // Add partial progress from current segment if audio is playing
      if (this.audioPlayer && !this.audioPlayer.paused) {
        const currentSegment = this.currentSegments[this.currentSegmentIndex];
        if (currentSegment) {
          const segmentProgress = this.audioPlayer.currentTime / this.audioPlayer.duration;
          const segmentWords = currentSegment.text.split(/\s+/).length;
          wordsRead += Math.floor(segmentWords * segmentProgress);
        }
      }

      this.wordsRead = wordsRead;
      const percentage = Math.min((wordsRead / this.totalWords) * 100, 100);

      // Save progress if enabled
      const settings = await chrome.storage.sync.get(['saveProgress']);
      if (settings.saveProgress !== false) {
        await this.sendMessageToBackground('saveProgress', {
          position: this.audioPlayer ? this.audioPlayer.currentTime : 0,
          segmentIndex: this.currentSegmentIndex,
          percentage: percentage,
          wordsRead: wordsRead,
          totalWords: this.totalWords
        });
      }
    } catch (error) {
      console.error('Progress tracking error:', error);
    }
  }

  // Resume from saved position
  async resumeFromPosition(position, segmentIndex) {
    try {
      this.currentSegmentIndex = segmentIndex || 0;

      if (this.audioPlayer) {
        this.audioPlayer.currentTime = position || 0;
        await this.audioPlayer.play();
        this.isPlaying = true;
        this.startProgressTracking();

        // Update UI
        this.updateAudioControls();
        this.highlightCurrentSegment();
      }

      return { success: true };
    } catch (error) {
      console.error('Resume from position error:', error);
      return { success: false, error: error.message };
    }
  }

  // Update progress from external source
  async updateProgress(data) {
    try {
      if (data.segmentIndex !== undefined) {
        this.currentSegmentIndex = data.segmentIndex;
      }

      if (data.position !== undefined && this.audioPlayer) {
        this.audioPlayer.currentTime = data.position;
      }

      return { success: true };
    } catch (error) {
      console.error('Update progress error:', error);
      return { success: false, error: error.message };
    }
  }

  // Enhanced audio event handlers with progress tracking
  setupAudioEventListeners() {
    if (!this.audioPlayer) return;

    this.audioPlayer.addEventListener('play', () => {
      this.isPlaying = true;
      this.startProgressTracking();
    });

    this.audioPlayer.addEventListener('pause', () => {
      this.isPlaying = false;
      this.stopProgressTracking();
    });

    this.audioPlayer.addEventListener('ended', () => {
      this.isPlaying = false;
      this.stopProgressTracking();
      this.moveToNextSegment();
    });

    this.audioPlayer.addEventListener('timeupdate', () => {
      // Update progress more frequently during playback
      if (this.isPlaying) {
        this.trackReadingProgress();
      }
    });
  }

  // Read summary only functionality
  async readSummaryOnly() {
    try {
      console.log('Starting summary-only reading...');

      // Extract content first
      const content = this.extractContentClientSide();
      console.log('Extracted content length:', content ? content.length : 0);
      console.log('Extracted content preview:', content ? content.substring(0, 200) + '...' : 'null');

      if (!content || content.trim().length === 0) {
        throw new Error('No readable content found on this page');
      }

      if (content.length < 100) {
        throw new Error('Content too short for meaningful summary');
      }

      // Generate summary
      console.log('Requesting summary for content...');
      let summaryText = '';

      try {
        const summaryResponse = await this.sendMessageToBackground('summarizeText', {
          text: content,
          length: 'medium',
          style: 'paragraph'
        });

        console.log('Summary response:', {
          success: summaryResponse.success,
          hasSummary: !!summaryResponse.summary,
          summaryLength: summaryResponse.summary ? summaryResponse.summary.length : 0,
          error: summaryResponse.error,
          fullResponse: summaryResponse
        });

        if (summaryResponse.success && summaryResponse.summary && summaryResponse.summary.trim().length > 0) {
          summaryText = summaryResponse.summary;
          console.log('Generated AI summary:', summaryText.substring(0, 200) + '...');
        } else {
          console.warn('AI summary failed:', summaryResponse.error || 'No summary in response');
          throw new Error('AI summary failed, using fallback');
        }
      } catch (summaryError) {
        console.warn('AI summarization failed, using fallback method:', summaryError);

        // Fallback: Create a simple summary from first few sentences
        summaryText = this.createFallbackSummary(content);
        console.log('Generated fallback summary:', summaryText);
      }

      if (!summaryText || summaryText.trim().length === 0) {
        throw new Error('Both AI and fallback summary generation failed');
      }

      // Convert summary to speech
      console.log('Converting summary to speech...');
      const ttsResponse = await this.sendMessageToBackground('convertToSpeech', {
        text: summaryText,
        summaryMode: true
      });

      console.log('TTS response:', ttsResponse);

      if (!ttsResponse.success) {
        throw new Error(ttsResponse.error || 'Failed to convert summary to speech');
      }

      if (!ttsResponse.audioData) {
        throw new Error('TTS conversion returned no audio data');
      }

      // Play the summary audio using segments from TTS response
      console.log('Using TTS segments for summary playback:', ttsResponse.segments?.length || 0);
      await this.playAudioData(ttsResponse.audioData, ttsResponse.segments || [{
        start: 0,
        end: ttsResponse.duration || 30,
        text: summaryText
      }]);

      return { success: true, message: 'Summary reading started' };
    } catch (error) {
      console.error('Read summary only error:', error);
      this.showError(`Summary reading failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Enhanced audio playback with better error handling
  async playAudioData(audioData, segments = []) {
    try {
      console.log('Playing audio data, segments:', segments.length);
      console.log('Audio data length:', audioData ? audioData.length : 'null');

      if (!audioData) {
        throw new Error('No audio data provided');
      }

      // Validate audio data format
      if (typeof audioData !== 'string' || audioData.length === 0) {
        throw new Error('Invalid audio data format');
      }

      // Validate base64 format
      if (!this.isValidBase64(audioData)) {
        throw new Error('Invalid base64 audio data');
      }

      // Stop any existing audio
      if (this.audioPlayer) {
        this.audioPlayer.pause();
        this.audioPlayer.src = '';
        this.audioPlayer = null;
      }

      // Create audio element with enhanced error handling
      this.audioPlayer = new Audio();

      // Set up comprehensive error handling
      this.audioPlayer.addEventListener('error', (e) => {
        console.error('Audio element error:', e);
        const error = this.audioPlayer.error;
        let errorMessage = 'Audio playback failed';

        if (error) {
          console.error('Audio error details:', {
            code: error.code,
            message: error.message,
            MEDIA_ERR_ABORTED: error.MEDIA_ERR_ABORTED,
            MEDIA_ERR_NETWORK: error.MEDIA_ERR_NETWORK,
            MEDIA_ERR_DECODE: error.MEDIA_ERR_DECODE,
            MEDIA_ERR_SRC_NOT_SUPPORTED: error.MEDIA_ERR_SRC_NOT_SUPPORTED
          });

          switch (error.code) {
            case error.MEDIA_ERR_ABORTED:
              errorMessage = 'Audio playback was aborted';
              break;
            case error.MEDIA_ERR_NETWORK:
              errorMessage = 'Network error during audio playback';
              break;
            case error.MEDIA_ERR_DECODE:
              errorMessage = 'Audio decoding error - invalid audio format';
              break;
            case error.MEDIA_ERR_SRC_NOT_SUPPORTED:
              errorMessage = 'Audio format not supported by browser';
              break;
            default:
              errorMessage = `Audio error: ${error.message || 'Unknown error'}`;
          }
        }

        this.showError(errorMessage);
      });

      // Set audio source with proper MIME type
      this.audioPlayer.src = `data:audio/mpeg;base64,${audioData}`;

      this.currentSegments = segments;
      this.currentSegmentIndex = 0;
      this.totalWords = segments.reduce((total, segment) => {
        return total + (segment.text ? segment.text.split(/\s+/).length : 0);
      }, 0);

      // Setup event listeners
      this.setupAudioEventListeners();

      // Load and play with timeout
      await this.playWithTimeout();

      console.log('Audio playback started successfully');
    } catch (error) {
      console.error('Audio playback error:', error);
      this.showError(`Audio playback failed: ${error.message}`);
      throw error;
    }
  }

  // Validate base64 format
  isValidBase64(str) {
    try {
      // Basic base64 validation
      if (str.length % 4 !== 0) {
        return false;
      }

      // Check for valid base64 characters
      const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
      return base64Regex.test(str);
    } catch (error) {
      return false;
    }
  }

  // Play audio with timeout to prevent hanging
  async playWithTimeout(timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      let isResolved = false;

      const cleanup = () => {
        if (this.audioPlayer) {
          this.audioPlayer.removeEventListener('canplay', onCanPlay);
          this.audioPlayer.removeEventListener('canplaythrough', onCanPlayThrough);
          this.audioPlayer.removeEventListener('error', onError);
          this.audioPlayer.removeEventListener('loadstart', onLoadStart);
          this.audioPlayer.removeEventListener('loadeddata', onLoadedData);
        }
      };

      const timeout = setTimeout(() => {
        if (!isResolved) {
          isResolved = true;
          cleanup();
          reject(new Error('Audio playback timeout - audio took too long to load'));
        }
      }, timeoutMs);

      const resolveOnce = (result) => {
        if (!isResolved) {
          isResolved = true;
          clearTimeout(timeout);
          cleanup();
          resolve(result);
        }
      };

      const rejectOnce = (error) => {
        if (!isResolved) {
          isResolved = true;
          clearTimeout(timeout);
          cleanup();
          reject(error);
        }
      };

      const onCanPlay = () => {
        console.log('Audio can play - attempting playback');
        this.audioPlayer.play()
          .then(() => resolveOnce('Audio started playing'))
          .catch((playError) => {
            console.error('Play error:', playError);
            rejectOnce(new Error(`Audio play failed: ${playError.message}`));
          });
      };

      const onCanPlayThrough = () => {
        console.log('Audio can play through - attempting playback');
        this.audioPlayer.play()
          .then(() => resolveOnce('Audio started playing'))
          .catch((playError) => {
            console.error('Play error:', playError);
            rejectOnce(new Error(`Audio play failed: ${playError.message}`));
          });
      };

      const onError = (e) => {
        console.error('Audio loading error:', e);
        const error = this.audioPlayer.error;
        let errorMessage = 'Audio loading failed';

        if (error) {
          errorMessage = `Audio loading failed: ${error.message || `Error code ${error.code}`}`;
        }

        rejectOnce(new Error(errorMessage));
      };

      const onLoadStart = () => {
        console.log('Audio loading started');
      };

      const onLoadedData = () => {
        console.log('Audio data loaded');
      };

      // Add event listeners
      this.audioPlayer.addEventListener('canplay', onCanPlay);
      this.audioPlayer.addEventListener('canplaythrough', onCanPlayThrough);
      this.audioPlayer.addEventListener('error', onError);
      this.audioPlayer.addEventListener('loadstart', onLoadStart);
      this.audioPlayer.addEventListener('loadeddata', onLoadedData);

      // Start loading
      console.log('Starting audio load...');
      try {
        this.audioPlayer.load();
      } catch (loadError) {
        rejectOnce(new Error(`Audio load failed: ${loadError.message}`));
      }
    });
  }

  // Create a simple fallback summary when AI summarization fails
  createFallbackSummary(content) {
    try {
      // Split into sentences
      const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 20);

      if (sentences.length === 0) {
        return content.substring(0, 300) + '...';
      }

      // Take first 3-5 sentences depending on length
      let summary = '';
      let sentenceCount = 0;
      const maxLength = 500;

      for (const sentence of sentences) {
        const trimmedSentence = sentence.trim();
        if (trimmedSentence.length > 10) {
          if (summary.length + trimmedSentence.length > maxLength && sentenceCount >= 2) {
            break;
          }

          summary += trimmedSentence + '. ';
          sentenceCount++;

          if (sentenceCount >= 5) {
            break;
          }
        }
      }

      // Ensure we have some content
      if (summary.trim().length < 50) {
        summary = content.substring(0, 300) + '...';
      }

      return summary.trim();
    } catch (error) {
      console.error('Fallback summary creation error:', error);
      // Last resort: just take first 300 characters
      return content.substring(0, 300) + '...';
    }
  }
}

// Initialize the article reader
if (typeof window !== 'undefined' && !window.articleReader) {
  window.articleReader = new ArticleReader();
}
