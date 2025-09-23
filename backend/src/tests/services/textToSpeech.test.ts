import { TextToSpeechService } from '../../services/textToSpeech';

// Mock axios
jest.mock('axios');
const mockedAxios = jest.mocked(require('axios'));

// Mock cache
jest.mock('../../config/cache', () => ({
  cache: {
    get: jest.fn(),
    set: jest.fn()
  },
  cacheKeys: {
    TTS_AUDIO: jest.fn((textHash, voiceSettings) => `tts:${textHash}:${voiceSettings}`)
  }
}));

describe('TextToSpeechService', () => {
  let ttsService: TextToSpeechService;

  beforeEach(() => {
    // Set environment variable for testing
    process.env.DEEPGRAM_API_KEY = 'test_api_key';
    ttsService = new TextToSpeechService();
    jest.clearAllMocks();
  });

  afterEach(() => {
    delete process.env.DEEPGRAM_API_KEY;
  });

  describe('constructor', () => {
    it('should throw error if API key is not provided', () => {
      delete process.env.DEEPGRAM_API_KEY;
      
      expect(() => new TextToSpeechService()).toThrow(
        'DEEPGRAM_API_KEY environment variable is required'
      );
    });
  });

  describe('convertTextToSpeech', () => {
    const mockAudioBuffer = Buffer.from('fake audio data');
    const mockBase64Audio = mockAudioBuffer.toString('base64');

    beforeEach(() => {
      mockedAxios.post.mockResolvedValue({
        data: mockAudioBuffer
      });

      // Mock cache miss
      const { cache } = require('../../config/cache');
      cache.get.mockReturnValue(undefined);
    });

    it('should convert text to speech successfully', async () => {
      const request = {
        text: 'Hello, this is a test message for text-to-speech conversion.',
        model: 'aura-asteria-en',
        encoding: 'mp3',
        sample_rate: 24000,
        speed: 1.0
      };

      const result = await ttsService.convertTextToSpeech(request);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://api.deepgram.com/v1/speak',
        {
          text: request.text,
          model: request.model,
          encoding: request.encoding,
          sample_rate: request.sample_rate,
          speed: request.speed
        },
        {
          headers: {
            'Authorization': 'Token test_api_key',
            'Content-Type': 'application/json'
          },
          responseType: 'arraybuffer',
          timeout: 30000,
          maxContentLength: 50 * 1024 * 1024
        }
      );

      expect(result).toEqual({
        audioData: mockBase64Audio,
        duration: expect.any(Number),
        segments: expect.any(Array)
      });
    });

    it('should use default parameters when not provided', async () => {
      const request = {
        text: 'Hello, this is a test message.'
      };

      await ttsService.convertTextToSpeech(request);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://api.deepgram.com/v1/speak',
        {
          text: request.text,
          model: 'aura-asteria-en',
          encoding: 'mp3',
          sample_rate: 24000,
          speed: 1.0
        },
        expect.any(Object)
      );
    });

    it('should return cached result when available', async () => {
      const cachedResult = {
        audioData: 'cached_audio_data',
        duration: 120,
        segments: []
      };

      const { cache } = require('../../config/cache');
      cache.get.mockReturnValue(cachedResult);

      const request = {
        text: 'Hello, this is a test message.'
      };

      const result = await ttsService.convertTextToSpeech(request);

      expect(result).toEqual(cachedResult);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should cache the result after successful conversion', async () => {
      const request = {
        text: 'Hello, this is a test message.'
      };

      await ttsService.convertTextToSpeech(request);

      const { cache } = require('../../config/cache');
      expect(cache.set).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          audioData: mockBase64Audio,
          duration: expect.any(Number),
          segments: expect.any(Array)
        })
      );
    });

    it('should throw error for invalid voice model', async () => {
      const request = {
        text: 'Hello, this is a test message.',
        model: 'invalid-voice-model'
      };

      await expect(ttsService.convertTextToSpeech(request)).rejects.toThrow(
        'Invalid voice model: invalid-voice-model'
      );
    });

    it('should handle Deepgram API errors', async () => {
      const error = new Error('API Error');
      (error as any).response = { status: 401 };
      mockedAxios.post.mockRejectedValue(error);

      const request = {
        text: 'Hello, this is a test message.'
      };

      await expect(ttsService.convertTextToSpeech(request)).rejects.toThrow(
        'Invalid Deepgram API key'
      );
    });

    it('should handle rate limit errors', async () => {
      const error = new Error('API Error');
      (error as any).response = { status: 429 };
      mockedAxios.post.mockRejectedValue(error);

      const request = {
        text: 'Hello, this is a test message.'
      };

      await expect(ttsService.convertTextToSpeech(request)).rejects.toThrow(
        'Deepgram API rate limit exceeded'
      );
    });

    it('should handle timeout errors', async () => {
      const error = new Error('API Error');
      (error as any).code = 'ECONNABORTED';
      mockedAxios.post.mockRejectedValue(error);

      const request = {
        text: 'Hello, this is a test message.'
      };

      await expect(ttsService.convertTextToSpeech(request)).rejects.toThrow(
        'Deepgram API request timeout'
      );
    });
  });

  describe('validateTextLength', () => {
    it('should validate text length correctly', () => {
      expect(ttsService.validateTextLength('Hello')).toEqual({ valid: true });
      expect(ttsService.validateTextLength('')).toEqual({ 
        valid: false, 
        message: 'Text is too short' 
      });
      expect(ttsService.validateTextLength('a'.repeat(50001))).toEqual({ 
        valid: false, 
        message: 'Text is too long. Maximum 50000 characters allowed.' 
      });
    });
  });

  describe('splitTextIntoChunks', () => {
    it('should split long text into chunks', () => {
      const longText = 'This is a sentence. '.repeat(300); // ~6000 characters
      const chunks = ttsService.splitTextIntoChunks(longText, 5000);

      expect(chunks.length).toBeGreaterThan(1);
      expect(chunks.every(chunk => chunk.length <= 5000)).toBe(true);
    });

    it('should not split short text', () => {
      const shortText = 'This is a short text.';
      const chunks = ttsService.splitTextIntoChunks(shortText, 5000);

      expect(chunks).toEqual([shortText]);
    });

    it('should preserve sentence boundaries when splitting', () => {
      const text = 'First sentence. Second sentence. Third sentence.';
      const chunks = ttsService.splitTextIntoChunks(text, 30);

      chunks.forEach(chunk => {
        expect(chunk.endsWith('.')).toBe(true);
      });
    });
  });

  describe('estimateDuration', () => {
    it('should estimate duration correctly', async () => {
      const text = 'word '.repeat(150); // 150 words
      const duration = await ttsService.estimateDuration(text, 1.0);

      // 150 words at 150 words per minute = 1 minute = 60 seconds
      expect(duration).toBe(60);
    });

    it('should adjust duration for speed', async () => {
      const text = 'word '.repeat(150); // 150 words
      const duration = await ttsService.estimateDuration(text, 2.0);

      // 150 words at 150 words per minute at 2x speed = 30 seconds
      expect(duration).toBe(30);
    });
  });

  describe('getAvailableVoices', () => {
    it('should return available voices', async () => {
      const voices = await ttsService.getAvailableVoices();

      expect(voices).toHaveProperty('aura-asteria-en');
      expect(voices).toHaveProperty('aura-orion-en');
      expect(Object.keys(voices).length).toBeGreaterThan(0);
    });
  });

  describe('streamTextToSpeech', () => {
    it('should throw error for unimplemented streaming', async () => {
      await expect(ttsService.streamTextToSpeech('test')).rejects.toThrow(
        'Streaming TTS not yet implemented'
      );
    });
  });
});
