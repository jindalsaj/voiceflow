"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getContentExtractorService = exports.ContentExtractorService = void 0;
const jsdom_1 = require("jsdom");
const readability_1 = require("@mozilla/readability");
const axios_1 = __importDefault(require("axios"));
const helpers_1 = require("../utils/helpers");
const cache_1 = require("../config/cache");
class ContentExtractorService {
    async extractContent(request) {
        try {
            let html;
            let url = request.url;
            if (url) {
                const cacheKey = cache_1.cacheKeys.CONTENT_EXTRACTION(url);
                const cached = cache_1.cache.get(cacheKey);
                if (cached) {
                    console.log('Content extraction cache hit for:', url);
                    return cached;
                }
            }
            if (request.html) {
                html = request.html;
            }
            else if (request.url) {
                html = await this.fetchHtml(request.url);
                url = request.url;
            }
            else {
                throw new Error('Either URL or HTML content must be provided');
            }
            const result = this.extractWithReadability(html, url);
            if (url) {
                const cacheKey = cache_1.cacheKeys.CONTENT_EXTRACTION(url);
                cache_1.cache.set(cacheKey, result);
            }
            return result;
        }
        catch (error) {
            console.error('Content extraction error:', error);
            throw new Error(`Failed to extract content: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async fetchHtml(url) {
        try {
            const response = await axios_1.default.get(url, {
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
        }
        catch (error) {
            if (axios_1.default.isAxiosError(error)) {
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
    extractWithReadability(html, url) {
        try {
            const dom = new jsdom_1.JSDOM(html, { url });
            const document = dom.window.document;
            const reader = new readability_1.Readability(document, {
                debug: false,
                maxElemsToParse: 0,
                nbTopCandidates: 5,
                charThreshold: 500,
                classesToPreserve: ['caption', 'credit'],
            });
            const article = reader.parse();
            if (!article) {
                return this.fallbackExtraction(document, url);
            }
            const cleanContent = this.cleanContent(article.textContent || '');
            if (cleanContent.length < 100) {
                return this.fallbackExtraction(document, url);
            }
            const wordCount = (0, helpers_1.calculateWordCount)(cleanContent);
            const readingTime = (0, helpers_1.calculateReadingTime)(cleanContent);
            return {
                title: this.cleanTitle(article.title || this.extractTitleFallback(document)),
                content: cleanContent,
                readingTime,
                wordCount,
                author: this.extractAuthor(document),
                publishedDate: this.extractPublishedDate(document),
            };
        }
        catch (error) {
            console.error('Readability extraction error:', error);
            throw new Error('Failed to parse HTML content');
        }
    }
    fallbackExtraction(document, url) {
        console.log('Using fallback extraction method');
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
        title = this.extractTitleFallback(document);
        for (const selector of contentSelectors) {
            const element = document.querySelector(selector);
            if (element) {
                content = element.textContent || '';
                if (content.length > 200) {
                    break;
                }
            }
        }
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
        const wordCount = (0, helpers_1.calculateWordCount)(cleanContent);
        const readingTime = (0, helpers_1.calculateReadingTime)(cleanContent);
        return {
            title: this.cleanTitle(title),
            content: cleanContent,
            readingTime,
            wordCount,
            author: this.extractAuthor(document),
            publishedDate: this.extractPublishedDate(document),
        };
    }
    extractTitleFallback(document) {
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
                    ? element.content
                    : element.textContent;
                if (title && title.trim().length > 0) {
                    return title.trim();
                }
            }
        }
        return 'Untitled Article';
    }
    extractAuthor(document) {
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
                    ? element.content
                    : element.textContent;
                if (author && author.trim().length > 0) {
                    return author.trim();
                }
            }
        }
        return undefined;
    }
    extractPublishedDate(document) {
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
    cleanContent(content) {
        let cleaned = (0, helpers_1.sanitizeText)(content);
        cleaned = this.removeMetadataPatterns(cleaned);
        return cleaned
            .replace(/\n\s*\n\s*\n/g, '\n\n')
            .replace(/\t+/g, ' ')
            .trim();
    }
    removeMetadataPatterns(content) {
        const lines = content.split('\n');
        const filteredLines = [];
        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) {
                filteredLines.push('');
                continue;
            }
            if (this.isMetadataLine(trimmedLine)) {
                continue;
            }
            filteredLines.push(line);
        }
        return filteredLines.join('\n');
    }
    isMetadataLine(line) {
        const lowerLine = line.toLowerCase();
        const datePatterns = [
            /^\s*(published|posted|updated|created|modified|last updated|date)[\s:]*\d+/i,
            /^\s*\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/,
            /^\s*(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}/i,
            /^\s*\d{1,2}\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}/i,
            /^\s*\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/,
            /^\s*\w+,?\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}/i
        ];
        const authorPatterns = [
            /^\s*by\s+[\w\s]+$/i,
            /^\s*author[\s:]+[\w\s]+$/i,
            /^\s*written by\s+[\w\s]+$/i,
            /^\s*posted by\s+[\w\s]+$/i
        ];
        const timePatterns = [
            /^\s*\d+\s+(min|minute|minutes|hour|hours)\s+(read|reading|ago)$/i,
            /^\s*reading time[\s:]*\d+/i,
            /^\s*\d+\s+(min|minute|minutes)\s+read$/i
        ];
        const socialPatterns = [
            /^\s*(share|tweet|like|follow|subscribe|comment|comments)[\s:]*$/i,
            /^\s*(facebook|twitter|linkedin|instagram|youtube|tiktok|pinterest)[\s:]*$/i,
            /^\s*\d+\s+(shares|likes|comments|views)$/i
        ];
        const uiPatterns = [
            /^\s*(home|menu|search|login|register|sign up|sign in|logout)[\s:]*$/i,
            /^\s*(next|previous|back|continue|read more|show more|load more)[\s:]*$/i,
            /^\s*(tags|categories|related|popular|trending)[\s:]*$/i,
            /^\s*advertisement$/i,
            /^\s*sponsored content$/i
        ];
        const legalPatterns = [
            /^\s*(copyright|©|\(c\))\s+\d{4}/i,
            /^\s*all rights reserved/i,
            /^\s*(privacy policy|terms of service|cookie policy)/i
        ];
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
        if (line.length < 10 && !/[.!?]$/.test(line)) {
            return true;
        }
        if (/^[\d\s\-\/\.\,\:]+$/.test(line) && line.length < 20) {
            return true;
        }
        return false;
    }
    cleanTitle(title) {
        return title
            .replace(/\s+/g, ' ')
            .replace(/[|•·–—]/g, '-')
            .trim();
    }
}
exports.ContentExtractorService = ContentExtractorService;
ContentExtractorService.USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
ContentExtractorService.TIMEOUT = 10000;
let _contentExtractorService = null;
const getContentExtractorService = () => {
    if (!_contentExtractorService) {
        _contentExtractorService = new ContentExtractorService();
    }
    return _contentExtractorService;
};
exports.getContentExtractorService = getContentExtractorService;
//# sourceMappingURL=contentExtractor.js.map