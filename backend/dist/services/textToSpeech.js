"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTextToSpeechService = exports.TextToSpeechService = void 0;
const axios_1 = __importDefault(require("axios"));
const types_1 = require("../types");
const helpers_1 = require("../utils/helpers");
const cache_1 = require("../config/cache");
class TextToSpeechService {
    constructor() {
        this.baseUrl = 'https://api.deepgram.com/v1/speak';
        this.apiKey = process.env.DEEPGRAM_API_KEY || '';
        console.log('TextToSpeechService initializing...');
        console.log('API Key present:', !!this.apiKey);
        console.log('API Key length:', this.apiKey.length);
        if (!this.apiKey) {
            console.warn('⚠️ DEEPGRAM_API_KEY environment variable is missing - TTS will fail at runtime');
        }
        else {
            console.log('✅ TextToSpeechService initialized successfully');
        }
    }
    async convertTextToSpeech(request) {
        try {
            if (!this.apiKey) {
                throw new Error('DEEPGRAM_API_KEY environment variable is required but not set');
            }
            const { text, model = 'aura-asteria-en', encoding = 'mp3', sample_rate = 24000, speed = 1.0, streaming = false } = request;
            if (!types_1.DEEPGRAM_VOICES[model]) {
                throw new Error(`Invalid voice model: ${model}`);
            }
            if (text.length < 1) {
                throw new Error('Text is too short');
            }
            if (text.length > 2000) {
                console.log(`Text too long (${text.length} chars), splitting into chunks...`);
                return await this.convertTextToSpeechWithChunking(text, {
                    model,
                    encoding,
                    sample_rate,
                    speed
                });
            }
            const textHash = (0, helpers_1.createHash)(text);
            const voiceSettings = JSON.stringify({ model, encoding, sample_rate, speed });
            const cacheKey = cache_1.cacheKeys.TTS_AUDIO(textHash, (0, helpers_1.createHash)(voiceSettings));
            const cached = cache_1.cache.get(cacheKey);
            if (cached) {
                console.log('TTS cache hit for text hash:', textHash.substring(0, 8));
                return cached;
            }
            console.log('Calling Deepgram API for single text conversion...');
            const audioData = await this.callDeepgramAPI(text, {
                model,
                encoding,
                sample_rate,
                speed
            });
            console.log('Deepgram API call successful, audio data length:', audioData.length);
            const duration = (0, helpers_1.calculateDuration)(text, speed);
            const segments = (0, helpers_1.createAudioSegments)(text, duration);
            const result = {
                audioData,
                duration,
                segments
            };
            console.log('TTS conversion complete:', {
                audioDataLength: audioData.length,
                duration,
                segmentsCount: segments.length
            });
            cache_1.cache.set(cacheKey, result);
            return result;
        }
        catch (error) {
            console.error('Text-to-speech conversion error:', error);
            throw new Error(`TTS conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async callDeepgramAPI(text, options) {
        try {
            const params = new URLSearchParams({
                model: options.model,
                encoding: options.encoding
            });
            if (options.encoding === 'mp3') {
            }
            else if (options.encoding === 'linear16') {
                params.append('container', 'wav');
            }
            else if (options.encoding === 'ogg') {
                params.append('container', 'ogg');
            }
            if (options.sample_rate !== 24000) {
                params.append('sample_rate', options.sample_rate.toString());
            }
            if (options.speed !== 1.0) {
                params.append('speed', options.speed.toString());
            }
            const response = await axios_1.default.post(`${this.baseUrl}?${params.toString()}`, {
                text: text
            }, {
                headers: {
                    'Authorization': `Token ${this.apiKey}`,
                    'Content-Type': 'application/json'
                },
                responseType: 'arraybuffer',
                timeout: 30000,
                maxContentLength: 50 * 1024 * 1024,
            });
            const audioBuffer = Buffer.from(response.data);
            return audioBuffer.toString('base64');
        }
        catch (error) {
            if (axios_1.default.isAxiosError(error)) {
                console.error('Deepgram API Error Details:', {
                    status: error.response?.status,
                    statusText: error.response?.statusText,
                    data: error.response?.data,
                    headers: error.response?.headers,
                    url: error.config?.url,
                    method: error.config?.method
                });
                if (error.response?.status === 401) {
                    throw new Error('Invalid Deepgram API key - Authentication failed');
                }
                if (error.response?.status === 402) {
                    throw new Error('Deepgram API payment required - Please check your account balance and billing information');
                }
                if (error.response?.status === 400) {
                    const errorData = error.response?.data;
                    const errorMessage = typeof errorData === 'string' ? errorData :
                        errorData?.message || 'Invalid request parameters for Deepgram API';
                    throw new Error(`Invalid request parameters for Deepgram API: ${errorMessage}`);
                }
                if (error.response?.status === 413) {
                    throw new Error('Text is too long for Deepgram API. Please try with shorter text or enable text chunking.');
                }
                if (error.response?.status === 429) {
                    throw new Error('Deepgram API rate limit exceeded');
                }
                if (error.response?.status && error.response.status >= 500) {
                    throw new Error('Deepgram API server error');
                }
                if (error.code === 'ECONNABORTED') {
                    throw new Error('Deepgram API request timeout');
                }
            }
            throw new Error(`Deepgram API error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async getAvailableVoices() {
        return types_1.DEEPGRAM_VOICES;
    }
    async estimateDuration(text, speed = 1.0) {
        return (0, helpers_1.calculateDuration)(text, speed);
    }
    async streamTextToSpeech(text, options = {}) {
        throw new Error('Streaming TTS not yet implemented');
    }
    validateTextLength(text) {
        const maxLength = 2000;
        const minLength = 1;
        if (text.length < minLength) {
            return { valid: false, message: 'Text is too short' };
        }
        if (text.length > maxLength) {
            return { valid: false, message: `Text is too long. Maximum ${maxLength} characters allowed.` };
        }
        return { valid: true };
    }
    splitTextIntoChunks(text, maxChunkSize = 1800) {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
        const chunks = [];
        let currentChunk = '';
        for (const sentence of sentences) {
            const trimmedSentence = sentence.trim();
            if (!trimmedSentence)
                continue;
            if (currentChunk.length + trimmedSentence.length + 1 > maxChunkSize) {
                if (currentChunk) {
                    chunks.push(currentChunk.trim());
                    currentChunk = '';
                }
            }
            if (trimmedSentence.length > maxChunkSize) {
                const words = trimmedSentence.split(' ');
                let wordChunk = '';
                for (const word of words) {
                    if (wordChunk.length + word.length + 1 > maxChunkSize) {
                        if (wordChunk) {
                            chunks.push(wordChunk.trim());
                            wordChunk = '';
                        }
                    }
                    wordChunk += (wordChunk ? ' ' : '') + word;
                }
                if (wordChunk) {
                    currentChunk = wordChunk;
                }
            }
            else {
                currentChunk += (currentChunk ? '. ' : '') + trimmedSentence;
            }
        }
        if (currentChunk) {
            chunks.push(currentChunk.trim());
        }
        return chunks.filter(chunk => chunk.length > 0);
    }
    async convertTextToSpeechWithChunking(text, options) {
        const chunks = this.splitTextIntoChunks(text);
        console.log(`Split text into ${chunks.length} chunks`);
        const firstChunk = chunks[0];
        console.log(`Processing first chunk only (${firstChunk.length} chars) to avoid payload size limits`);
        try {
            console.log('Calling Deepgram API for first chunk...');
            const audioData = await this.callDeepgramAPI(firstChunk, options);
            console.log('Deepgram API call successful, audio data length:', audioData.length);
            const duration = (0, helpers_1.calculateDuration)(firstChunk, options.speed);
            const segments = (0, helpers_1.createAudioSegments)(firstChunk, duration);
            console.log('TTS chunk processing complete:', {
                audioDataLength: audioData.length,
                duration,
                segmentsCount: segments.length,
                totalChunks: chunks.length
            });
            return {
                audioData,
                duration,
                segments,
                chunks: chunks.length
            };
        }
        catch (error) {
            console.error('Failed to process text chunk:', error);
            throw new Error(`Failed to process text chunk: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
}
exports.TextToSpeechService = TextToSpeechService;
let _textToSpeechService = null;
const getTextToSpeechService = () => {
    if (!_textToSpeechService) {
        console.log('Creating new TextToSpeechService instance...');
        try {
            _textToSpeechService = new TextToSpeechService();
            console.log('✅ TextToSpeechService instance created successfully');
        }
        catch (error) {
            console.error('❌ Failed to create TextToSpeechService:', error);
            throw error;
        }
    }
    return _textToSpeechService;
};
exports.getTextToSpeechService = getTextToSpeechService;
//# sourceMappingURL=textToSpeech.js.map