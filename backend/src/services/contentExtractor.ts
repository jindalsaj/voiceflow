import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';
import axios from 'axios';
import { ExtractContentRequest, ExtractContentResponse } from '../types';
import { calculateReadingTime, calculateWordCount, sanitizeText } from '../utils/helpers';
import { cache, cacheKeys } from '../config/cache';

export class ContentExtractorService {
  private static readonly USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
  private static readonly TIMEOUT = 10000; // 10 seconds

  async extractContent(request: ExtractContentRequest): Promise<ExtractContentResponse> {
    try {
      let html: string;
      let url: string | undefined = request.url;

      // Check cache first if URL is provided
      if (url) {
        const cacheKey = cacheKeys.CONTENT_EXTRACTION(url);
        const cached = cache.get<ExtractContentResponse>(cacheKey);
        if (cached) {
          console.log('Content extraction cache hit for:', url);
          return cached;
        }
      }

      // Get HTML content
      if (request.html) {
        html = request.html;
      } else if (request.url) {
        html = await this.fetchHtml(request.url);
        url = request.url;
      } else {
        throw new Error('Either URL or HTML content must be provided');
      }

      // Extract content using Readability
      const result = this.extractWithReadability(html, url);

      // Cache the result if URL is provided
      if (url) {
        const cacheKey = cacheKeys.CONTENT_EXTRACTION(url);
        cache.set(cacheKey, result);
      }

      return result;
    } catch (error) {
      console.error('Content extraction error:', error);
      throw new Error(`Failed to extract content: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async fetchHtml(url: string): Promise<string> {
    try {
      const response = await axios.get(url, {
        timeout: ContentExtractorService.TIMEOUT,
        headers: {
          'User-Agent': ContentExtractorService.USER_AGENT,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
        },
        maxRedirects: 5,
        validateStatus: (status) => status < 400,
      });

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          throw new Error('Request timeout - the website took too long to respond');
        }
        if (error.response?.status === 403) {
          throw new Error('Access forbidden - the website blocked our request');
        }
        if (error.response?.status === 404) {
          throw new Error('Page not found');
        }
        if (error.response?.status && error.response.status >= 500) {
          throw new Error('Website server error');
        }
      }
      throw new Error(`Failed to fetch content from URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private extractWithReadability(html: string, url?: string): ExtractContentResponse {
    try {
      // Create a DOM from the HTML
      const dom = new JSDOM(html, { url });
      const document = dom.window.document;

      // Use Readability to extract the main content
      const reader = new Readability(document, {
        debug: false,
        maxElemsToParse: 0, // No limit
        nbTopCandidates: 5,
        charThreshold: 500,
        classesToPreserve: ['caption', 'credit'],
      });

      const article = reader.parse();

      if (!article) {
        // Fallback extraction method
        return this.fallbackExtraction(document, url);
      }

      // Clean and sanitize the content
      const cleanContent = this.cleanContent(article.textContent || '');
      
      if (cleanContent.length < 100) {
        // If content is too short, try fallback
        return this.fallbackExtraction(document, url);
      }

      const wordCount = calculateWordCount(cleanContent);
      const readingTime = calculateReadingTime(cleanContent);

      return {
        title: this.cleanTitle(article.title || this.extractTitleFallback(document)),
        content: cleanContent,
        readingTime,
        wordCount,
        author: this.extractAuthor(document),
        publishedDate: this.extractPublishedDate(document),
      };
    } catch (error) {
      console.error('Readability extraction error:', error);
      throw new Error('Failed to parse HTML content');
    }
  }

  private fallbackExtraction(document: Document, url?: string): ExtractContentResponse {
    console.log('Using fallback extraction method');

    // Try to find main content using common selectors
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
      '.story-body',
    ];

    let content = '';
    let title = '';

    // Extract title
    title = this.extractTitleFallback(document);

    // Extract content
    for (const selector of contentSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        content = element.textContent || '';
        if (content.length > 200) {
          break;
        }
      }
    }

    // If still no good content, get all paragraphs
    if (content.length < 200) {
      const paragraphs = Array.from(document.querySelectorAll('p'));
      content = paragraphs
        .map(p => p.textContent || '')
        .filter(text => text.length > 50)
        .join('\n\n');
    }

    const cleanContent = this.cleanContent(content);
    
    if (cleanContent.length < 100) {
      throw new Error('Could not extract meaningful content from the page');
    }

    const wordCount = calculateWordCount(cleanContent);
    const readingTime = calculateReadingTime(cleanContent);

    return {
      title: this.cleanTitle(title),
      content: cleanContent,
      readingTime,
      wordCount,
      author: this.extractAuthor(document),
      publishedDate: this.extractPublishedDate(document),
    };
  }

  private extractTitleFallback(document: Document): string {
    // Try multiple title extraction methods
    const titleSelectors = [
      'h1',
      '.post-title',
      '.entry-title',
      '.article-title',
      '[property="og:title"]',
      'title',
    ];

    for (const selector of titleSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        const title = selector === '[property="og:title"]' 
          ? (element as HTMLMetaElement).content
          : element.textContent;
        
        if (title && title.trim().length > 0) {
          return title.trim();
        }
      }
    }

    return 'Untitled Article';
  }

  private extractAuthor(document: Document): string | undefined {
    const authorSelectors = [
      '[rel="author"]',
      '.author',
      '.byline',
      '[property="article:author"]',
      '[name="author"]',
      '.post-author',
    ];

    for (const selector of authorSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        const author = selector.includes('[') && selector.includes('content')
          ? (element as HTMLMetaElement).content
          : element.textContent;
        
        if (author && author.trim().length > 0) {
          return author.trim();
        }
      }
    }

    return undefined;
  }

  private extractPublishedDate(document: Document): string | undefined {
    const dateSelectors = [
      '[property="article:published_time"]',
      '[property="article:modified_time"]',
      'time[datetime]',
      '.published',
      '.date',
      '.post-date',
    ];

    for (const selector of dateSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        const date = element.getAttribute('datetime') || 
                    element.getAttribute('content') || 
                    element.textContent;
        
        if (date && date.trim().length > 0) {
          return date.trim();
        }
      }
    }

    return undefined;
  }

  private cleanContent(content: string): string {
    let cleaned = sanitizeText(content);

    // Remove common metadata patterns
    cleaned = this.removeMetadataPatterns(cleaned);

    return cleaned
      .replace(/\n\s*\n\s*\n/g, '\n\n') // Remove excessive line breaks
      .replace(/\t+/g, ' ') // Replace tabs with spaces
      .trim();
  }

  private removeMetadataPatterns(content: string): string {
    // Split into lines for processing
    const lines = content.split('\n');
    const filteredLines: string[] = [];

    for (const line of lines) {
      const trimmedLine = line.trim();

      // Skip empty lines
      if (!trimmedLine) {
        filteredLines.push('');
        continue;
      }

      // Skip lines that are likely metadata
      if (this.isMetadataLine(trimmedLine)) {
        continue;
      }

      filteredLines.push(line);
    }

    return filteredLines.join('\n');
  }

  private isMetadataLine(line: string): boolean {
    const lowerLine = line.toLowerCase();

    // Date patterns (various formats)
    const datePatterns = [
      /^\s*(published|posted|updated|created|modified|last updated|date)[\s:]*\d+/i,
      /^\s*\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/,
      /^\s*(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}/i,
      /^\s*\d{1,2}\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}/i,
      /^\s*\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/,
      /^\s*\w+,?\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}/i
    ];

    // Author patterns
    const authorPatterns = [
      /^\s*by\s+[\w\s]+$/i,
      /^\s*author[\s:]+[\w\s]+$/i,
      /^\s*written by\s+[\w\s]+$/i,
      /^\s*posted by\s+[\w\s]+$/i
    ];

    // Time/reading patterns
    const timePatterns = [
      /^\s*\d+\s+(min|minute|minutes|hour|hours)\s+(read|reading|ago)$/i,
      /^\s*reading time[\s:]*\d+/i,
      /^\s*\d+\s+(min|minute|minutes)\s+read$/i
    ];

    // Social/sharing patterns
    const socialPatterns = [
      /^\s*(share|tweet|like|follow|subscribe|comment|comments)[\s:]*$/i,
      /^\s*(facebook|twitter|linkedin|instagram|youtube|tiktok|pinterest)[\s:]*$/i,
      /^\s*\d+\s+(shares|likes|comments|views)$/i
    ];

    // Navigation/UI patterns
    const uiPatterns = [
      /^\s*(home|menu|search|login|register|sign up|sign in|logout)[\s:]*$/i,
      /^\s*(next|previous|back|continue|read more|show more|load more)[\s:]*$/i,
      /^\s*(tags|categories|related|popular|trending)[\s:]*$/i,
      /^\s*advertisement$/i,
      /^\s*sponsored content$/i
    ];

    // Copyright/legal patterns
    const legalPatterns = [
      /^\s*(copyright|©|\(c\))\s+\d{4}/i,
      /^\s*all rights reserved/i,
      /^\s*(privacy policy|terms of service|cookie policy)/i
    ];

    // Check all patterns
    const allPatterns = [
      ...datePatterns,
      ...authorPatterns,
      ...timePatterns,
      ...socialPatterns,
      ...uiPatterns,
      ...legalPatterns
    ];

    for (const pattern of allPatterns) {
      if (pattern.test(line)) {
        return true;
      }
    }

    // Skip very short lines that are likely navigation or metadata
    if (line.length < 10 && !/[.!?]$/.test(line)) {
      return true;
    }

    // Skip lines that are mostly numbers or special characters
    if (/^[\d\s\-\/\.\,\:]+$/.test(line) && line.length < 20) {
      return true;
    }

    return false;
  }

  private cleanTitle(title: string): string {
    return title
      .replace(/\s+/g, ' ')
      .replace(/[|•·–—]/g, '-')
      .trim();
  }
}

let _contentExtractorService: ContentExtractorService | null = null;

export const getContentExtractorService = (): ContentExtractorService => {
  if (!_contentExtractorService) {
    _contentExtractorService = new ContentExtractorService();
  }
  return _contentExtractorService;
};
