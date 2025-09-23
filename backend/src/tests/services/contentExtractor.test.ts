import { ContentExtractorService } from '../../services/contentExtractor';

// Mock axios
jest.mock('axios');
const mockedAxios = jest.mocked(require('axios'));

// Mock JSDOM
jest.mock('jsdom', () => ({
  JSDOM: jest.fn().mockImplementation((html, options) => ({
    window: {
      document: {
        querySelector: jest.fn(),
        querySelectorAll: jest.fn(() => []),
        title: 'Test Article Title'
      }
    }
  }))
}));

// Mock Readability
jest.mock('@mozilla/readability', () => ({
  Readability: jest.fn().mockImplementation(() => ({
    parse: jest.fn(() => ({
      title: 'Test Article Title',
      textContent: 'This is a test article content with enough text to be considered valid content for extraction testing purposes.',
      content: '<p>This is a test article content with enough text to be considered valid content for extraction testing purposes.</p>'
    }))
  }))
}));

describe('ContentExtractorService', () => {
  let contentExtractor: ContentExtractorService;

  beforeEach(() => {
    contentExtractor = new ContentExtractorService();
    jest.clearAllMocks();
  });

  describe('extractContent', () => {
    it('should extract content from HTML string', async () => {
      const htmlContent = `
        <html>
          <head><title>Test Article</title></head>
          <body>
            <article>
              <h1>Test Article Title</h1>
              <p>This is a test article content with enough text to be considered valid content for extraction testing purposes.</p>
            </article>
          </body>
        </html>
      `;

      const result = await contentExtractor.extractContent({ html: htmlContent });

      expect(result).toEqual({
        title: 'Test Article Title',
        content: expect.stringContaining('This is a test article content'),
        readingTime: expect.any(Number),
        wordCount: expect.any(Number),
        author: undefined,
        publishedDate: undefined
      });
    });

    it('should extract content from URL', async () => {
      const mockHtml = `
        <html>
          <head><title>Test Article</title></head>
          <body>
            <article>
              <h1>Test Article Title</h1>
              <p>This is a test article content with enough text to be considered valid content for extraction testing purposes.</p>
            </article>
          </body>
        </html>
      `;

      mockedAxios.get.mockResolvedValueOnce({ data: mockHtml });

      const result = await contentExtractor.extractContent({ 
        url: 'https://example.com/article' 
      });

      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://example.com/article',
        expect.objectContaining({
          timeout: 10000,
          headers: expect.objectContaining({
            'User-Agent': expect.stringContaining('Mozilla')
          })
        })
      );

      expect(result).toEqual({
        title: 'Test Article Title',
        content: expect.stringContaining('This is a test article content'),
        readingTime: expect.any(Number),
        wordCount: expect.any(Number),
        author: undefined,
        publishedDate: undefined
      });
    });

    it('should throw error when neither URL nor HTML is provided', async () => {
      await expect(contentExtractor.extractContent({})).rejects.toThrow(
        'Either URL or HTML content must be provided'
      );
    });

    it('should handle network errors gracefully', async () => {
      mockedAxios.get.mockRejectedValueOnce(new Error('Network error'));

      await expect(
        contentExtractor.extractContent({ url: 'https://example.com/article' })
      ).rejects.toThrow('Failed to extract content');
    });

    it('should handle 404 errors', async () => {
      const error = new Error('Request failed');
      (error as any).response = { status: 404 };
      mockedAxios.get.mockRejectedValueOnce(error);

      await expect(
        contentExtractor.extractContent({ url: 'https://example.com/article' })
      ).rejects.toThrow('Page not found');
    });

    it('should handle 403 errors', async () => {
      const error = new Error('Request failed');
      (error as any).response = { status: 403 };
      mockedAxios.get.mockRejectedValueOnce(error);

      await expect(
        contentExtractor.extractContent({ url: 'https://example.com/article' })
      ).rejects.toThrow('Access forbidden');
    });

    it('should handle timeout errors', async () => {
      const error = new Error('Request failed');
      (error as any).code = 'ECONNABORTED';
      mockedAxios.get.mockRejectedValueOnce(error);

      await expect(
        contentExtractor.extractContent({ url: 'https://example.com/article' })
      ).rejects.toThrow('Request timeout');
    });
  });

  describe('content validation', () => {
    it('should calculate reading time correctly', async () => {
      const longContent = 'word '.repeat(400); // 400 words
      const htmlContent = `<article><p>${longContent}</p></article>`;

      const result = await contentExtractor.extractContent({ html: htmlContent });

      // 400 words at 200 words per minute = 2 minutes
      expect(result.readingTime).toBe(2);
    });

    it('should calculate word count correctly', async () => {
      const content = 'This is exactly five words';
      const htmlContent = `<article><p>${content}</p></article>`;

      const result = await contentExtractor.extractContent({ html: htmlContent });

      expect(result.wordCount).toBe(5);
    });

    it('should clean content properly', async () => {
      const htmlContent = `
        <article>
          <p>This   has    multiple     spaces</p>
          <p>And\t\ttabs\t\there</p>
          <p>And


          multiple


          line breaks</p>
        </article>
      `;

      const result = await contentExtractor.extractContent({ html: htmlContent });

      expect(result.content).not.toMatch(/\s{2,}/); // No multiple spaces
      expect(result.content).not.toMatch(/\t/); // No tabs
      expect(result.content).not.toMatch(/\n{3,}/); // No excessive line breaks
    });
  });

  describe('fallback extraction', () => {
    beforeEach(() => {
      // Mock Readability to return null to trigger fallback
      const { Readability } = require('@mozilla/readability');
      Readability.mockImplementation(() => ({
        parse: jest.fn(() => null)
      }));
    });

    it('should use fallback extraction when Readability fails', async () => {
      const htmlContent = `
        <html>
          <body>
            <h1>Fallback Title</h1>
            <p>This is fallback content that should be extracted when Readability fails to parse the content properly.</p>
          </body>
        </html>
      `;

      // Mock document methods for fallback
      const { JSDOM } = require('jsdom');
      JSDOM.mockImplementation(() => ({
        window: {
          document: {
            querySelector: jest.fn((selector) => {
              if (selector === 'h1') {
                return { textContent: 'Fallback Title' };
              }
              if (selector === 'article') {
                return { textContent: 'This is fallback content that should be extracted when Readability fails to parse the content properly.' };
              }
              return null;
            }),
            querySelectorAll: jest.fn((selector) => {
              if (selector === 'p') {
                return [
                  { textContent: 'This is fallback content that should be extracted when Readability fails to parse the content properly.' }
                ];
              }
              return [];
            }),
            title: 'Fallback Title'
          }
        }
      }));

      const result = await contentExtractor.extractContent({ html: htmlContent });

      expect(result.title).toBe('Fallback Title');
      expect(result.content).toContain('fallback content');
    });

    it('should throw error when content is too short even with fallback', async () => {
      const htmlContent = '<html><body><p>Short</p></body></html>';

      // Mock to return very short content
      const { JSDOM } = require('jsdom');
      JSDOM.mockImplementation(() => ({
        window: {
          document: {
            querySelector: jest.fn(() => ({ textContent: 'Short' })),
            querySelectorAll: jest.fn(() => [{ textContent: 'Short' }]),
            title: 'Short'
          }
        }
      }));

      await expect(
        contentExtractor.extractContent({ html: htmlContent })
      ).rejects.toThrow('Could not extract meaningful content');
    });
  });
});
