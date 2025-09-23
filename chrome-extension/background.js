// Background service worker for Article Reader extension

const API_BASE_URL = 'http://localhost:3000/api';

// Extension state management
let extensionState = {
  isPlaying: false,
  currentTabId: null,
  currentAudio: null,
  currentSegments: [],
  currentSegmentIndex: 0,
  serverHealthy: null,
  lastHealthCheck: 0
};

// Check server health
async function checkServerHealth() {
  const now = Date.now();

  // Only check every 30 seconds
  if (extensionState.serverHealthy !== null && (now - extensionState.lastHealthCheck) < 30000) {
    return extensionState.serverHealthy;
  }

  try {
    const response = await fetch(`${API_BASE_URL.replace('/api', '')}/health`, {
      method: 'GET',
      timeout: 5000
    });

    extensionState.serverHealthy = response.ok;
    extensionState.lastHealthCheck = now;

    if (!response.ok) {
      console.warn('Server health check failed:', response.status);
    }

    return extensionState.serverHealthy;
  } catch (error) {
    console.error('Server health check error:', error);
    extensionState.serverHealthy = false;
    extensionState.lastHealthCheck = now;
    return false;
  }
}

// Install/update handler
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Article Reader extension installed/updated:', details.reason);
  
  // Set default settings
  chrome.storage.sync.set({
    voice: 'aura-asteria-en',
    speed: 1.0,
    autoSummarize: true,
    summaryLength: 'medium',
    summaryStyle: 'paragraph',
    summaryFocus: 'general',
    saveProgress: true
  });
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message);

  switch (message.action) {
    case 'extractContent':
      handleExtractContent(message.data, sendResponse);
      return true; // Keep message channel open for async response

    case 'convertToSpeech':
      handleConvertToSpeech(message.data, sendResponse);
      return true;

    case 'summarizeText':
      handleSummarizeText(message.data, sendResponse);
      return true;

    case 'playAudio':
      handlePlayAudio(message.data, sendResponse);
      return true;

    case 'pauseAudio':
      handlePauseAudio(sendResponse);
      return true;

    case 'stopAudio':
      handleStopAudio(sendResponse);
      return true;

    case 'getState':
      sendResponse({ success: true, data: extensionState });
      return false;

    case 'previewVoice':
      handlePreviewVoice(message.data, sendResponse);
      return true;

    case 'resumeReading':
      handleResumeReading(message.data, sendResponse);
      return true;

    case 'saveProgress':
      handleSaveProgress(message.data, sendResponse);
      return true;

    case 'readSummaryOnly':
      handleReadSummaryOnly(message.data, sendResponse);
      return true;

    case 'updateSettings':
      handleUpdateSettings(message.data, sendResponse);
      return true;

    default:
      sendResponse({ success: false, error: 'Unknown action' });
      return false;
  }
});

// Extract content from webpage
async function handleExtractContent(data, sendResponse) {
  try {
    const response = await fetch(`${API_BASE_URL}/extract-content`, {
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
    console.error('Content extraction error:', error);
    sendResponse({
      success: false,
      error: 'Failed to extract content',
      message: error.message
    });
  }
}

// Convert text to speech
async function handleConvertToSpeech(data, sendResponse) {
  try {
    console.log('Converting text to speech:', {
      textLength: data.text ? data.text.length : 0,
      summaryMode: data.summaryMode || false
    });

    if (!data.text || data.text.trim().length === 0) {
      throw new Error('No text provided for conversion');
    }

    // Check server health first
    const isHealthy = await checkServerHealth();
    if (!isHealthy) {
      throw new Error('Backend server is not running. Please start the server with "npm run dev" in the backend directory.');
    }

    const settings = await chrome.storage.sync.get(['voice', 'speed']);

    const requestBody = {
      text: data.text,
      model: settings.voice || 'aura-asteria-en',
      speed: settings.speed || 1.0,
      encoding: 'mp3'
    };

    console.log('TTS request:', requestBody);

    const response = await fetch(`${API_BASE_URL}/text-to-speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    console.log('TTS response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('TTS API error:', errorText);
      throw new Error(`TTS API error (${response.status}): ${errorText}`);
    }

    const result = await response.json();
    console.log('TTS result:', {
      success: result.success,
      hasData: !!result.data,
      hasAudioData: !!(result.data && result.data.audioData),
      audioDataLength: result.data && result.data.audioData ? result.data.audioData.length : 0
    });

    if (result.success && result.data && result.data.audioData) {
      // Store audio data and segments for playback
      extensionState.currentAudio = result.data.audioData;
      extensionState.currentSegments = result.data.segments || [];
      extensionState.currentSegmentIndex = 0;

      // Return the audio data directly for immediate playback
      sendResponse({
        success: true,
        audioData: result.data.audioData,
        segments: result.data.segments || [],
        duration: result.data.duration
      });
    } else {
      throw new Error(result.error || 'TTS conversion failed - no audio data received');
    }
  } catch (error) {
    console.error('TTS conversion error:', error);
    sendResponse({
      success: false,
      error: `Failed to convert text to speech: ${error.message}`,
      message: error.message
    });
  }
}

// Enhanced summarize text with new options
async function handleSummarizeText(data, sendResponse) {
  try {
    console.log('Summarizing text:', {
      textLength: data.text ? data.text.length : 0,
      textPreview: data.text ? data.text.substring(0, 100) + '...' : 'null'
    });

    if (!data.text || data.text.trim().length === 0) {
      throw new Error('No text provided for summarization');
    }

    if (data.text.length < 100) {
      throw new Error('Text too short for meaningful summarization');
    }

    // Check server health first
    const isHealthy = await checkServerHealth();
    if (!isHealthy) {
      throw new Error('Backend server is not running. Please start the server with "npm run dev" in the backend directory.');
    }

    const settings = await chrome.storage.sync.get([
      'summaryLength', 'summaryStyle', 'summaryFocus'
    ]);

    const requestBody = {
      text: data.text,
      length: data.length || settings.summaryLength || 'medium',
      style: data.style || settings.summaryStyle || 'paragraph',
      focus: settings.summaryFocus || 'general'
    };

    console.log('Summary request:', requestBody);

    const response = await fetch(`${API_BASE_URL}/summarize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    console.log('Summary response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Summary API error:', errorText);
      throw new Error(`Summary API error (${response.status}): ${errorText}`);
    }

    const result = await response.json();
    console.log('Summary result:', {
      success: result.success,
      hasSummary: !!result.summary,
      summaryLength: result.summary ? result.summary.length : 0,
      summaryPreview: result.summary ? result.summary.substring(0, 100) + '...' : 'null'
    });

    if (result.success && result.summary && result.summary.trim().length > 0) {
      sendResponse(result);
    } else {
      throw new Error(result.error || 'Summary generation returned empty result');
    }
  } catch (error) {
    console.error('Enhanced summarization error:', error);
    sendResponse({
      success: false,
      error: `Failed to summarize text: ${error.message}`,
      message: error.message
    });
  }
}

// Play audio
async function handlePlayAudio(data, sendResponse) {
  try {
    if (!extensionState.currentAudio) {
      throw new Error('No audio data available');
    }

    // Send audio data to content script for playback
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
    console.error('Play audio error:', error);
    sendResponse({
      success: false,
      error: 'Failed to play audio',
      message: error.message
    });
  }
}

// Pause audio
async function handlePauseAudio(sendResponse) {
  try {
    extensionState.isPlaying = false;

    if (extensionState.currentTabId) {
      chrome.tabs.sendMessage(extensionState.currentTabId, {
        action: 'pauseAudio'
      });
    }

    sendResponse({ success: true, data: { isPlaying: false } });
  } catch (error) {
    console.error('Pause audio error:', error);
    sendResponse({
      success: false,
      error: 'Failed to pause audio',
      message: error.message
    });
  }
}

// Stop audio
async function handleStopAudio(sendResponse) {
  try {
    extensionState.isPlaying = false;
    extensionState.currentSegmentIndex = 0;

    if (extensionState.currentTabId) {
      chrome.tabs.sendMessage(extensionState.currentTabId, {
        action: 'stopAudio'
      });
    }

    sendResponse({ success: true, data: { isPlaying: false } });
  } catch (error) {
    console.error('Stop audio error:', error);
    sendResponse({
      success: false,
      error: 'Failed to stop audio',
      message: error.message
    });
  }
}

// Update settings
async function handleUpdateSettings(data, sendResponse) {
  try {
    await chrome.storage.sync.set(data);
    sendResponse({ success: true, data: 'Settings updated' });
  } catch (error) {
    console.error('Update settings error:', error);
    sendResponse({
      success: false,
      error: 'Failed to update settings',
      message: error.message
    });
  }
}

// Handle tab updates (cleanup when tab is closed)
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === extensionState.currentTabId) {
    extensionState.isPlaying = false;
    extensionState.currentTabId = null;
    extensionState.currentSegmentIndex = 0;
  }
});

// Enhanced voice preview handler
async function handlePreviewVoice(data, sendResponse) {
  try {
    const response = await fetch(`${API_BASE_URL}/text-to-speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: data.text,
        model: data.voice || 'aura-asteria-en',
        encoding: 'mp3'
      })
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }

    const result = await response.json();
    sendResponse({ success: true, audioData: result.audioData });
  } catch (error) {
    console.error('Voice preview error:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Resume reading handler
async function handleResumeReading(data, sendResponse) {
  try {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      throw new Error('No active tab found');
    }

    // Get saved progress
    const progressKey = `progress_${hashUrl(tab.url)}`;
    const result = await chrome.storage.local.get([progressKey]);
    const progress = result[progressKey];

    if (!progress) {
      throw new Error('No saved progress found');
    }

    // Resume from saved position
    extensionState.currentSegmentIndex = progress.segmentIndex || 0;
    extensionState.currentTabId = tab.id;

    // Send resume command to content script
    await chrome.tabs.sendMessage(tab.id, {
      action: 'resumeFromPosition',
      position: progress.position,
      segmentIndex: progress.segmentIndex
    });

    extensionState.isPlaying = true;
    sendResponse({ success: true });
  } catch (error) {
    console.error('Resume reading error:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Save progress handler
async function handleSaveProgress(data, sendResponse) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      throw new Error('No active tab found');
    }

    const progressKey = `progress_${hashUrl(tab.url)}`;
    const progressData = {
      url: tab.url,
      title: tab.title,
      position: data.position,
      segmentIndex: data.segmentIndex,
      percentage: data.percentage,
      timestamp: Date.now()
    };

    await chrome.storage.local.set({ [progressKey]: progressData });
    sendResponse({ success: true });
  } catch (error) {
    console.error('Save progress error:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Read summary only handler
async function handleReadSummaryOnly(data, sendResponse) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      throw new Error('No active tab found');
    }

    // Send message to content script to read summary only
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'readSummaryOnly'
    });

    sendResponse(response);
  } catch (error) {
    console.error('Read summary only error:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Utility function to hash URLs
function hashUrl(url) {
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    const char = url.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString();
}

// Handle extension icon click (fallback if popup fails)
chrome.action.onClicked.addListener(async (tab) => {
  console.log('Extension icon clicked for tab:', tab.id);
  
  // Inject content script if not already present
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
  } catch (error) {
    console.error('Failed to inject content script:', error);
  }
});
