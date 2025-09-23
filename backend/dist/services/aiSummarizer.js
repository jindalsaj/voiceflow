"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAISummarizerService = exports.AISummarizerService = void 0;
const axios_1 = __importDefault(require("axios"));
const helpers_1 = require("../utils/helpers");
const cache_1 = require("../config/cache");
class AISummarizerService {
    constructor() {
        this.huggingFaceUrl = 'https://api-inference.huggingface.co/models';
        this.models = {
            summarization: 'facebook/bart-large-cnn',
            fallback: 'sshleifer/distilbart-cnn-12-6'
        };
        this.apiKey = process.env.HUGGINGFACE_API_KEY || '';
    }
    async summarizeText(request) {
        try {
            const { text, length = 'medium' } = request;
            const validation = this.validateTextForSummarization(text);
            if (!validation.valid) {
                throw new Error(validation.message);
            }
            const textHash = (0, helpers_1.createHash)(text);
            const cacheKey = cache_1.cacheKeys.SUMMARY(textHash, length);
            const cached = cache_1.cache.get(cacheKey);
            if (cached) {
                console.log('Summary cache hit for text hash:', textHash.substring(0, 8));
                return cached;
            }
            const summaryParams = this.getSummaryParameters(text, length);
            const summary = await this.generateSummary(text, summaryParams);
            const keyPoints = this.extractKeyPoints(summary);
            const result = {
                summary,
                keyPoints,
                originalLength: (0, helpers_1.calculateWordCount)(text),
                summaryLength: (0, helpers_1.calculateWordCount)(summary)
            };
            cache_1.cache.set(cacheKey, result);
            return result;
        }
        catch (error) {
            console.error('Text summarization error:', error);
            throw new Error(`Summarization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async generateSummary(text, params) {
        try {
            const chunks = this.chunkTextForSummarization(text);
            if (chunks.length === 1) {
                return await this.callHuggingFaceAPI(text, params);
            }
            else {
                const chunkSummaries = await Promise.all(chunks.map(chunk => this.callHuggingFaceAPI(chunk, {
                    maxLength: Math.floor(params.maxLength / chunks.length),
                    minLength: Math.floor(params.minLength / chunks.length)
                })));
                const combinedSummary = chunkSummaries.join(' ');
                if ((0, helpers_1.calculateWordCount)(combinedSummary) > params.maxLength) {
                    return await this.callHuggingFaceAPI(combinedSummary, params);
                }
                return combinedSummary;
            }
        }
        catch (error) {
            console.error('Summary generation error:', error);
            return this.extractiveSummary(text, params.maxLength);
        }
    }
    async callHuggingFaceAPI(text, params) {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (this.apiKey) {
            headers['Authorization'] = `Bearer ${this.apiKey}`;
        }
        try {
            const response = await axios_1.default.post(`${this.huggingFaceUrl}/${this.models.summarization}`, {
                inputs: text,
                parameters: {
                    max_length: params.maxLength,
                    min_length: params.minLength,
                    do_sample: false,
                    early_stopping: true
                }
            }, {
                headers,
                timeout: 30000,
            });
            if (response.data && Array.isArray(response.data) && response.data[0]?.summary_text) {
                return response.data[0].summary_text.trim();
            }
            throw new Error('Invalid response format from Hugging Face API');
        }
        catch (error) {
            if (axios_1.default.isAxiosError(error)) {
                if (error.response?.status === 503) {
                    console.log('Primary model loading, trying fallback...');
                    return await this.callFallbackModel(text, params);
                }
                if (error.response?.status === 429) {
                    throw new Error('Rate limit exceeded. Please try again later.');
                }
                if (error.response?.status === 400) {
                    throw new Error('Invalid text format for summarization');
                }
            }
            throw error;
        }
    }
    async callFallbackModel(text, params) {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (this.apiKey) {
            headers['Authorization'] = `Bearer ${this.apiKey}`;
        }
        try {
            const response = await axios_1.default.post(`${this.huggingFaceUrl}/${this.models.fallback}`, {
                inputs: text,
                parameters: {
                    max_length: params.maxLength,
                    min_length: params.minLength,
                    do_sample: false
                }
            }, {
                headers,
                timeout: 30000,
            });
            if (response.data && Array.isArray(response.data) && response.data[0]?.summary_text) {
                return response.data[0].summary_text.trim();
            }
            throw new Error('Fallback model also failed');
        }
        catch (error) {
            console.error('Fallback model error:', error);
            throw new Error('Both primary and fallback summarization models failed');
        }
    }
    extractiveSummary(text, maxWords) {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
        if (sentences.length <= 3) {
            return text;
        }
        const scoredSentences = sentences.map((sentence, index) => ({
            sentence: sentence.trim(),
            score: sentence.length * (1 - index / sentences.length)
        }));
        scoredSentences.sort((a, b) => b.score - a.score);
        let summary = '';
        let wordCount = 0;
        for (const item of scoredSentences) {
            const sentenceWords = (0, helpers_1.calculateWordCount)(item.sentence);
            if (wordCount + sentenceWords <= maxWords) {
                summary += (summary ? '. ' : '') + item.sentence;
                wordCount += sentenceWords;
            }
            else {
                break;
            }
        }
        return summary + '.';
    }
    getSummaryParameters(text, length) {
        const originalWords = (0, helpers_1.calculateWordCount)(text);
        switch (length) {
            case 'short':
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.15), 100),
                    minLength: Math.min(Math.floor(originalWords * 0.05), 30)
                };
            case 'medium':
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.25), 200),
                    minLength: Math.min(Math.floor(originalWords * 0.1), 50)
                };
            case 'long':
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.4), 400),
                    minLength: Math.min(Math.floor(originalWords * 0.15), 100)
                };
            default:
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.25), 200),
                    minLength: Math.min(Math.floor(originalWords * 0.1), 50)
                };
        }
    }
    chunkTextForSummarization(text, maxChunkSize = 1000) {
        const words = text.split(' ');
        if (words.length <= maxChunkSize) {
            return [text];
        }
        const chunks = [];
        for (let i = 0; i < words.length; i += maxChunkSize) {
            chunks.push(words.slice(i, i + maxChunkSize).join(' '));
        }
        return chunks;
    }
    extractKeyPoints(summary) {
        const sentences = summary.split(/[.!?]+/)
            .map(s => s.trim())
            .filter(s => s.length > 20);
        return sentences.slice(0, 5);
    }
    validateTextForSummarization(text) {
        const minLength = 100;
        const maxLength = 100000;
        const wordCount = (0, helpers_1.calculateWordCount)(text);
        if (wordCount < minLength / 5) {
            return { valid: false, message: 'Text is too short for meaningful summarization' };
        }
        if (wordCount > maxLength / 5) {
            return { valid: false, message: 'Text is too long for summarization' };
        }
        return { valid: true };
    }
}
exports.AISummarizerService = AISummarizerService;
let _aiSummarizerService = null;
const getAISummarizerService = () => {
    if (!_aiSummarizerService) {
        _aiSummarizerService = new AISummarizerService();
    }
    return _aiSummarizerService;
};
exports.getAISummarizerService = getAISummarizerService;
//# sourceMappingURL=aiSummarizer.js.map