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
            technical: 'microsoft/DialoGPT-medium',
            business: 'facebook/bart-large-cnn',
            academic: 'allenai/led-base-16384',
            fallback: 'sshleifer/distilbart-cnn-12-6',
            sentiment: 'cardiffnlp/twitter-roberta-base-sentiment-latest',
            topics: 'sentence-transformers/all-MiniLM-L6-v2'
        };
        this.apiKey = process.env.HUGGINGFACE_API_KEY || '';
    }
    async summarizeText(request) {
        try {
            const { text, length = 'medium', style = 'paragraph', focus = 'general' } = request;
            const validation = this.validateTextForSummarization(text);
            if (!validation.valid) {
                throw new Error(validation.message);
            }
            const textHash = (0, helpers_1.createHash)(text);
            const cacheKey = cache_1.cacheKeys.SUMMARY(textHash, `${length}-${style}-${focus}`);
            const cached = cache_1.cache.get(cacheKey);
            if (cached) {
                console.log('Enhanced summary cache hit for text hash:', textHash.substring(0, 8));
                return cached;
            }
            const summaryParams = this.getSummaryParameters(text, length, focus);
            const [summary, sentiment, topics] = await Promise.all([
                this.generateSummary(text, summaryParams, style, focus),
                this.analyzeSentiment(text),
                this.extractTopics(text)
            ]);
            const keyPoints = this.extractKeyPoints(summary, style);
            const readingTime = Math.ceil((0, helpers_1.calculateWordCount)(text) / 200);
            const confidence = this.calculateConfidenceScore(text, summary);
            const result = {
                summary,
                keyPoints,
                originalLength: (0, helpers_1.calculateWordCount)(text),
                summaryLength: (0, helpers_1.calculateWordCount)(summary),
                readingTime,
                confidence,
                topics,
                sentiment
            };
            cache_1.cache.set(cacheKey, result, 3600);
            return result;
        }
        catch (error) {
            console.error('Enhanced text summarization error:', error);
            throw new Error(`Summarization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async generateSummary(text, params, style = 'paragraph', focus = 'general') {
        try {
            const model = this.selectModelForFocus(focus);
            const chunks = this.chunkTextForSummarization(text);
            if (chunks.length === 1) {
                return await this.callHuggingFaceAPI(text, params, model, style);
            }
            else {
                const chunkSummaries = await Promise.all(chunks.map((chunk, index) => this.callHuggingFaceAPI(chunk, {
                    maxLength: Math.floor(params.maxLength / chunks.length),
                    minLength: Math.floor(params.minLength / chunks.length)
                }, model, style, index, chunks.length)));
                const combinedSummary = this.combineChunkSummaries(chunkSummaries, style);
                if ((0, helpers_1.calculateWordCount)(combinedSummary) > params.maxLength) {
                    return await this.callHuggingFaceAPI(combinedSummary, params, model, style);
                }
                return combinedSummary;
            }
        }
        catch (error) {
            console.error('Enhanced summary generation error:', error);
            return this.extractiveSummary(text, params.maxLength, style);
        }
    }
    async callHuggingFaceAPI(text, params, model = this.models.summarization, style = 'paragraph', chunkIndex, totalChunks) {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (this.apiKey) {
            headers['Authorization'] = `Bearer ${this.apiKey}`;
        }
        try {
            let enhancedText = text;
            if (chunkIndex !== undefined && totalChunks !== undefined) {
                enhancedText = `Part ${chunkIndex + 1} of ${totalChunks}: ${text}`;
            }
            const response = await axios_1.default.post(`${this.huggingFaceUrl}/${model}`, {
                inputs: enhancedText,
                parameters: {
                    max_length: params.maxLength,
                    min_length: params.minLength,
                    do_sample: style === 'highlights' ? true : false,
                    early_stopping: true,
                    temperature: style === 'highlights' ? 0.7 : 0.3,
                    repetition_penalty: 1.1
                }
            }, {
                headers,
                timeout: 30000,
            });
            if (response.data && Array.isArray(response.data) && response.data[0]?.summary_text) {
                let summary = response.data[0].summary_text.trim();
                if (style === 'bullet') {
                    summary = this.formatAsBulletPoints(summary);
                }
                else if (style === 'highlights') {
                    summary = this.formatAsHighlights(summary);
                }
                return summary;
            }
            throw new Error('Invalid response format from Hugging Face API');
        }
        catch (error) {
            if (axios_1.default.isAxiosError(error)) {
                if (error.response?.status === 503) {
                    console.log('Primary model loading, trying fallback...');
                    return await this.callFallbackModel(text, params, style);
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
    async callFallbackModel(text, params, style = 'paragraph') {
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
                let summary = response.data[0].summary_text.trim();
                if (style === 'bullet') {
                    summary = this.formatAsBulletPoints(summary);
                }
                else if (style === 'highlights') {
                    summary = this.formatAsHighlights(summary);
                }
                return summary;
            }
            throw new Error('Fallback model also failed');
        }
        catch (error) {
            console.error('Fallback model error:', error);
            throw new Error('Both primary and fallback summarization models failed');
        }
    }
    formatAsBulletPoints(text) {
        const sentences = text.split(/[.!?]+/)
            .map(s => s.trim())
            .filter(s => s.length > 10);
        return sentences.map(s => `• ${s}`).join('\n');
    }
    formatAsHighlights(text) {
        const phrases = text.split(/[.!?]+/)
            .map(s => s.trim())
            .filter(s => s.length > 5 && s.length < 80);
        return phrases.join(' | ');
    }
    extractiveSummary(text, maxWords, style = 'paragraph') {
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
    getSummaryParameters(text, length, focus = 'general') {
        const originalWords = (0, helpers_1.calculateWordCount)(text);
        let multiplier = 1.0;
        if (focus === 'technical' || focus === 'academic') {
            multiplier = 1.2;
        }
        else if (focus === 'business') {
            multiplier = 0.9;
        }
        switch (length) {
            case 'short':
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.15 * multiplier), 120),
                    minLength: Math.min(Math.floor(originalWords * 0.05 * multiplier), 25)
                };
            case 'medium':
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.25 * multiplier), 250),
                    minLength: Math.min(Math.floor(originalWords * 0.1 * multiplier), 40)
                };
            case 'long':
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.4 * multiplier), 500),
                    minLength: Math.min(Math.floor(originalWords * 0.15 * multiplier), 80)
                };
            default:
                return {
                    maxLength: Math.min(Math.floor(originalWords * 0.25 * multiplier), 250),
                    minLength: Math.min(Math.floor(originalWords * 0.1 * multiplier), 40)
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
    extractKeyPoints(summary, style = 'paragraph') {
        if (style === 'bullet') {
            const sentences = summary.split(/[.!?]+/)
                .map(s => s.trim())
                .filter(s => s.length > 15 && s.length < 100);
            return sentences.slice(0, 7).map(s => `• ${s}`);
        }
        else if (style === 'highlights') {
            const phrases = summary.match(/\b[A-Z][^.!?]*[.!?]/g) || [];
            return phrases.slice(0, 5).map(p => p.trim());
        }
        else {
            const sentences = summary.split(/[.!?]+/)
                .map(s => s.trim())
                .filter(s => s.length > 20);
            return sentences.slice(0, 5);
        }
    }
    selectModelForFocus(focus) {
        switch (focus) {
            case 'technical':
                return this.models.technical;
            case 'business':
                return this.models.business;
            case 'academic':
                return this.models.academic;
            default:
                return this.models.summarization;
        }
    }
    async analyzeSentiment(text) {
        try {
            const sampleText = text.substring(0, 500);
            const response = await axios_1.default.post(`${this.huggingFaceUrl}/${this.models.sentiment}`, { inputs: sampleText }, {
                headers: this.apiKey ? { 'Authorization': `Bearer ${this.apiKey}` } : {},
                timeout: 10000
            });
            if (response.data && response.data[0] && response.data[0].label) {
                const label = response.data[0].label.toLowerCase();
                if (label.includes('positive'))
                    return 'positive';
                if (label.includes('negative'))
                    return 'negative';
            }
            return 'neutral';
        }
        catch (error) {
            console.warn('Sentiment analysis failed, defaulting to neutral:', error);
            return 'neutral';
        }
    }
    async extractTopics(text) {
        try {
            const words = text.toLowerCase()
                .replace(/[^\w\s]/g, ' ')
                .split(/\s+/)
                .filter(word => word.length > 4);
            const wordCount = {};
            words.forEach(word => {
                wordCount[word] = (wordCount[word] || 0) + 1;
            });
            const topics = Object.entries(wordCount)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 5)
                .map(([word]) => word);
            return topics;
        }
        catch (error) {
            console.warn('Topic extraction failed:', error);
            return [];
        }
    }
    calculateConfidenceScore(originalText, summary) {
        try {
            const originalLength = (0, helpers_1.calculateWordCount)(originalText);
            const summaryLength = (0, helpers_1.calculateWordCount)(summary);
            const compressionRatio = summaryLength / originalLength;
            let confidence = 0.7;
            if (compressionRatio >= 0.1 && compressionRatio <= 0.3) {
                confidence += 0.2;
            }
            else if (compressionRatio < 0.05 || compressionRatio > 0.5) {
                confidence -= 0.2;
            }
            if (originalLength > 500) {
                confidence += 0.1;
            }
            return Math.max(0, Math.min(1, confidence));
        }
        catch (error) {
            return 0.5;
        }
    }
    combineChunkSummaries(summaries, style) {
        if (style === 'bullet') {
            return summaries.map(s => `• ${s.trim()}`).join('\n');
        }
        else if (style === 'highlights') {
            return summaries.join(' | ');
        }
        else {
            return summaries.join(' ');
        }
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