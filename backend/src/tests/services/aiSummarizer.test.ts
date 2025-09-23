import { AISummarizerService } from '../../services/aiSummarizer';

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
    SUMMARY: jest.fn((textHash, length) => `summary:${textHash}:${length}`)
  }
}));

describe('AISummarizerService', () => {
  let summarizerService: AISummarizerService;

  beforeEach(() => {
    summarizerService = new AISummarizerService();
    jest.clearAllMocks();
  });

  describe('summarizeText', () => {
    const mockSummaryResponse = {
      data: [{
        summary_text: 'This is a test summary of the article content that provides a concise overview of the main points.'
      }]
    };

    beforeEach(() => {
      mockedAxios.post.mockResolvedValue(mockSummaryResponse);

      // Mock cache miss
      const { cache } = require('../../config/cache');
      cache.get.mockReturnValue(undefined);
    });

    it('should summarize text successfully', async () => {
      const request = {
        text: 'This is a long article text that needs to be summarized. '.repeat(20),
        length: 'medium' as const
      };

      const result = await summarizerService.summarizeText(request);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://api-inference.huggingface.co/models/facebook/bart-large-cnn',
        {
          inputs: request.text,
          parameters: {
            max_length: expect.any(Number),
            min_length: expect.any(Number),
            do_sample: false,
            early_stopping: true
          }
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 30000
        }
      );

      expect(result).toEqual({
        summary: expect.stringContaining('test summary'),
        keyPoints: expect.any(Array),
        originalLength: expect.any(Number),
        summaryLength: expect.any(Number)
      });
    });

    it('should use cached result when available', async () => {
      const cachedResult = {
        summary: 'Cached summary',
        keyPoints: ['Point 1', 'Point 2'],
        originalLength: 100,
        summaryLength: 20
      };

      const { cache } = require('../../config/cache');
      cache.get.mockReturnValue(cachedResult);

      const request = {
        text: 'This is a test article text that needs to be summarized.',
        length: 'medium' as const
      };

      const result = await summarizerService.summarizeText(request);

      expect(result).toEqual(cachedResult);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should validate text length', async () => {
      // Text too short
      await expect(
        summarizerService.summarizeText({ text: 'Short text' })
      ).rejects.toThrow('Text is too short for meaningful summarization');

      // Text too long
      const longText = 'word '.repeat(25000); // ~25k words
      await expect(
        summarizerService.summarizeText({ text: longText })
      ).rejects.toThrow('Text is too long for summarization');
    });

    it('should handle API errors and fallback to extractive summary', async () => {
      const error = new Error('API Error');
      (error as any).response = { status: 503 };
      mockedAxios.post.mockRejectedValue(error);

      const request = {
        text: 'This is a test sentence. This is another test sentence. This is a third test sentence with more content.',
        length: 'medium' as const
      };

      const result = await summarizerService.summarizeText(request);

      // Should still return a result using extractive summarization
      expect(result.summary).toBeTruthy();
      expect(result.keyPoints).toBeInstanceOf(Array);
    });

    it('should handle rate limit errors', async () => {
      const error = new Error('API Error');
      (error as any).response = { status: 429 };
      mockedAxios.post.mockRejectedValue(error);

      const request = {
        text: 'This is a test article text that needs to be summarized.',
        length: 'medium' as const
      };

      await expect(summarizerService.summarizeText(request)).rejects.toThrow(
        'Rate limit exceeded'
      );
    });
  });

  describe('extractive summarization fallback', () => {
    it('should create extractive summary when AI fails', async () => {
      const text = 'First sentence with important content. Second sentence with more details. Third sentence with additional information. Fourth sentence with final thoughts.';
      
      // Mock both API calls to fail
      mockedAxios.post.mockRejectedValue(new Error('API failed'));

      const request = { text, length: 'medium' as const };
      const result = await summarizerService.summarizeText(request);

      expect(result.summary).toBeTruthy();
      expect(result.summary.length).toBeGreaterThan(0);
      expect(result.keyPoints.length).toBeGreaterThan(0);
    });
  });
});
