import request from 'supertest';
import app from '../../server';

// Mock services
jest.mock('../../services/contentExtractor', () => ({
  getContentExtractorService: jest.fn(() => ({
    extractContent: jest.fn()
  }))
}));

jest.mock('../../services/textToSpeech', () => ({
  getTextToSpeechService: jest.fn(() => ({
    convertTextToSpeech: jest.fn(),
    getAvailableVoices: jest.fn(),
    estimateDuration: jest.fn(),
    validateTextLength: jest.fn()
  }))
}));

jest.mock('../../services/aiSummarizer', () => ({
  getAISummarizerService: jest.fn(() => ({
    summarizeText: jest.fn()
  }))
}));

describe('API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toEqual({
        status: 'OK',
        timestamp: expect.any(String),
        version: '1.0.0'
      });
    });
  });

  describe('GET /api/health', () => {
    it('should return API health status', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body).toEqual({
        status: 'OK',
        timestamp: expect.any(String),
        services: {
          contentExtraction: 'available',
          textToSpeech: 'available',
          summarization: 'available'
        }
      });
    });
  });

  describe('POST /api/extract-content', () => {
    const { getContentExtractorService } = require('../../services/contentExtractor');

    it('should extract content from URL', async () => {
      const mockResult = {
        title: 'Test Article',
        content: 'This is test content',
        readingTime: 2,
        wordCount: 100
      };

      getContentExtractorService().extractContent.mockResolvedValue(mockResult);

      const response = await request(app)
        .post('/api/extract-content')
        .send({ url: 'https://example.com/article' })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: mockResult
      });

      expect(contentExtractorService.extractContent).toHaveBeenCalledWith({
        url: 'https://example.com/article',
        html: undefined
      });
    });

    it('should extract content from HTML', async () => {
      const mockResult = {
        title: 'Test Article',
        content: 'This is test content',
        readingTime: 2,
        wordCount: 100
      };

      contentExtractorService.extractContent.mockResolvedValue(mockResult);

      const response = await request(app)
        .post('/api/extract-content')
        .send({ html: '<html><body>Test content</body></html>' })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: mockResult
      });
    });

    it('should return 400 when neither URL nor HTML is provided', async () => {
      const response = await request(app)
        .post('/api/extract-content')
        .send({})
        .expect(400);

      expect(response.body).toEqual({
        error: 'Validation failed',
        message: 'Invalid request data',
        details: expect.any(Array),
        statusCode: 400
      });
    });

    it('should return 400 for invalid URL', async () => {
      const response = await request(app)
        .post('/api/extract-content')
        .send({ url: 'invalid-url' })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should handle service errors', async () => {
      contentExtractorService.extractContent.mockRejectedValue(
        new Error('Content extraction failed')
      );

      const response = await request(app)
        .post('/api/extract-content')
        .send({ url: 'https://example.com/article' })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        error: 'Content extraction failed',
        message: 'Content extraction failed',
        statusCode: 400
      });
    });
  });

  describe('POST /api/text-to-speech', () => {
    const { textToSpeechService } = require('../../services/textToSpeech');

    beforeEach(() => {
      textToSpeechService.validateTextLength.mockReturnValue({ valid: true });
    });

    it('should convert text to speech', async () => {
      const mockResult = {
        audioData: 'base64-audio-data',
        duration: 120,
        segments: []
      };

      textToSpeechService.convertTextToSpeech.mockResolvedValue(mockResult);

      const response = await request(app)
        .post('/api/text-to-speech')
        .send({ text: 'Hello, this is a test message.' })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: mockResult
      });

      expect(textToSpeechService.convertTextToSpeech).toHaveBeenCalledWith({
        text: 'Hello, this is a test message.',
        model: 'aura-asteria-en',
        encoding: 'mp3',
        sample_rate: 24000,
        speed: 1.0,
        streaming: false
      });
    });

    it('should return 400 for invalid text length', async () => {
      textToSpeechService.validateTextLength.mockReturnValue({
        valid: false,
        message: 'Text is too short'
      });

      const response = await request(app)
        .post('/api/text-to-speech')
        .send({ text: '' })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        error: 'Invalid text length',
        message: 'Text is too short',
        statusCode: 400
      });
    });

    it('should return 400 for missing text', async () => {
      const response = await request(app)
        .post('/api/text-to-speech')
        .send({})
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should handle service errors', async () => {
      textToSpeechService.convertTextToSpeech.mockRejectedValue(
        new Error('TTS conversion failed')
      );

      const response = await request(app)
        .post('/api/text-to-speech')
        .send({ text: 'Hello, this is a test message.' })
        .expect(500);

      expect(response.body.error).toBe('TTS conversion failed');
    });

    it('should handle rate limit errors', async () => {
      textToSpeechService.convertTextToSpeech.mockRejectedValue(
        new Error('rate limit exceeded')
      );

      const response = await request(app)
        .post('/api/text-to-speech')
        .send({ text: 'Hello, this is a test message.' })
        .expect(429);

      expect(response.body.error).toBe('Rate limit exceeded');
    });
  });

  describe('GET /api/voices', () => {
    const { textToSpeechService } = require('../../services/textToSpeech');

    it('should return available voices', async () => {
      const mockVoices = {
        'aura-asteria-en': { id: 'aura-asteria-en', name: 'Asteria', language: 'English', gender: 'Female' },
        'aura-orion-en': { id: 'aura-orion-en', name: 'Orion', language: 'English', gender: 'Male' }
      };

      textToSpeechService.getAvailableVoices.mockResolvedValue(mockVoices);

      const response = await request(app)
        .get('/api/voices')
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: {
          voices: Object.values(mockVoices),
          count: 2
        }
      });
    });
  });

  describe('POST /api/estimate-duration', () => {
    const { textToSpeechService } = require('../../services/textToSpeech');

    it('should estimate audio duration', async () => {
      textToSpeechService.estimateDuration.mockResolvedValue(120);

      const response = await request(app)
        .post('/api/estimate-duration')
        .send({ text: 'Hello, this is a test message.', speed: 1.0 })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: {
          estimatedDuration: 120,
          text: 'Hello, this is a test message.',
          speed: 1.0
        }
      });
    });

    it('should return 400 for missing text', async () => {
      const response = await request(app)
        .post('/api/estimate-duration')
        .send({})
        .expect(400);

      expect(response.body.error).toBe('Invalid text');
    });
  });

  describe('POST /api/summarize', () => {
    const { aiSummarizerService } = require('../../services/aiSummarizer');

    it('should summarize text', async () => {
      const mockResult = {
        summary: 'This is a test summary',
        keyPoints: ['Point 1', 'Point 2'],
        originalLength: 100,
        summaryLength: 20
      };

      aiSummarizerService.summarizeText.mockResolvedValue(mockResult);

      const response = await request(app)
        .post('/api/summarize')
        .send({ 
          text: 'This is a long article text that needs to be summarized. '.repeat(10),
          length: 'medium'
        })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: mockResult
      });
    });

    it('should return 400 for text that is too short', async () => {
      const response = await request(app)
        .post('/api/summarize')
        .send({ text: 'Short text' })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should handle service errors', async () => {
      aiSummarizerService.summarizeText.mockRejectedValue(
        new Error('Summarization failed')
      );

      const response = await request(app)
        .post('/api/summarize')
        .send({ 
          text: 'This is a long article text that needs to be summarized. '.repeat(10)
        })
        .expect(500);

      expect(response.body.error).toBe('Summarization failed');
    });
  });

  describe('404 handler', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await request(app)
        .get('/unknown-route')
        .expect(404);

      expect(response.body).toEqual({
        error: 'Not Found',
        message: 'The requested resource was not found',
        statusCode: 404
      });
    });
  });
});
