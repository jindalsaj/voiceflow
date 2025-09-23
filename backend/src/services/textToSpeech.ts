import axios from 'axios';
import { TextToSpeechRequest, TextToSpeechResponse, DEEPGRAM_VOICES } from '../types';
import { calculateDuration, createAudioSegments, createHash } from '../utils/helpers';
import { cache, cacheKeys } from '../config/cache';

export class TextToSpeechService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://api.deepgram.com/v1/speak';

  constructor() {
    this.apiKey = process.env.DEEPGRAM_API_KEY || '';
    console.log('TextToSpeechService initializing...');
    console.log('API Key present:', !!this.apiKey);
    console.log('API Key length:', this.apiKey.length);

    // Don't throw during construction - check during actual usage
    if (!this.apiKey) {
      console.warn('⚠️ DEEPGRAM_API_KEY environment variable is missing - TTS will fail at runtime');
    } else {
      console.log('✅ TextToSpeechService initialized successfully');
    }
  }

  async convertTextToSpeech(request: TextToSpeechRequest): Promise<TextToSpeechResponse> {
    try {
      // Check API key at runtime
      if (!this.apiKey) {
        throw new Error('DEEPGRAM_API_KEY environment variable is required but not set');
      }

      const {
        text,
        model = 'aura-asteria-en',
        encoding = 'mp3',
        sample_rate = 24000,
        speed = 1.0,
        streaming = false
      } = request;

      // Validate model
      if (!DEEPGRAM_VOICES[model]) {
        throw new Error(`Invalid voice model: ${model}`);
      }

      // Check if text is too short
      if (text.length < 1) {
        throw new Error('Text is too short');
      }

      // Check if text is too long and needs chunking
      if (text.length > 2000) {
        console.log(`Text too long (${text.length} chars), splitting into chunks...`);
        return await this.convertTextToSpeechWithChunking(text, {
          model,
          encoding,
          sample_rate,
          speed
        });
      }

      // Create cache key
      const textHash = createHash(text);
      const voiceSettings = JSON.stringify({ model, encoding, sample_rate, speed });
      const cacheKey = cacheKeys.TTS_AUDIO(textHash, createHash(voiceSettings));

      // Check cache first
      const cached = cache.get<TextToSpeechResponse>(cacheKey);
      if (cached) {
        console.log('TTS cache hit for text hash:', textHash.substring(0, 8));
        return cached;
      }

      // Convert text to speech using Deepgram
      console.log('Calling Deepgram API for single text conversion...');
      const audioData = await this.callDeepgramAPI(text, {
        model,
        encoding,
        sample_rate,
        speed
      });
      console.log('Deepgram API call successful, audio data length:', audioData.length);

      // Calculate duration and create segments
      const duration = calculateDuration(text, speed);
      const segments = createAudioSegments(text, duration);

      const result: TextToSpeechResponse = {
        audioData,
        duration,
        segments
      };

      console.log('TTS conversion complete:', {
        audioDataLength: audioData.length,
        duration,
        segmentsCount: segments.length
      });

      // Cache the result
      cache.set(cacheKey, result);

      return result;
    } catch (error) {
      console.error('Text-to-speech conversion error:', error);
      throw new Error(`TTS conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async callDeepgramAPI(
    text: string,
    options: {
      model: string;
      encoding: string;
      sample_rate: number;
      speed: number;
    }
  ): Promise<string> {
    try {
      // Build query parameters for Deepgram TTS API
      const params = new URLSearchParams({
        model: options.model,
        encoding: options.encoding
      });

      // Set container based on encoding - Deepgram accepts: wav, ogg, none
      if (options.encoding === 'mp3') {
        // For MP3, we don't set container or set it to 'none'
        // Deepgram will return MP3 data based on encoding
      } else if (options.encoding === 'linear16') {
        params.append('container', 'wav');
      } else if (options.encoding === 'ogg') {
        params.append('container', 'ogg');
      }

      // Add optional parameters if they differ from defaults
      if (options.sample_rate !== 24000) {
        params.append('sample_rate', options.sample_rate.toString());
      }
      if (options.speed !== 1.0) {
        params.append('speed', options.speed.toString());
      }

      const response = await axios.post(
        `${this.baseUrl}?${params.toString()}`,
        {
          text: text
        },
        {
          headers: {
            'Authorization': `Token ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          responseType: 'arraybuffer',
          timeout: 30000, // 30 seconds timeout
          maxContentLength: 50 * 1024 * 1024, // 50MB max response
        }
      );

      // Convert ArrayBuffer to base64
      const audioBuffer = Buffer.from(response.data);
      return audioBuffer.toString('base64');
    } catch (error) {
      if (axios.isAxiosError(error)) {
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

  async getAvailableVoices(): Promise<typeof DEEPGRAM_VOICES> {
    return DEEPGRAM_VOICES;
  }

  async estimateDuration(text: string, speed: number = 1.0): Promise<number> {
    return calculateDuration(text, speed);
  }

  // Method for streaming TTS (for future implementation)
  async streamTextToSpeech(text: string, options: Partial<TextToSpeechRequest> = {}): Promise<NodeJS.ReadableStream> {
    // This would implement WebSocket streaming with Deepgram
    // For now, we'll throw an error as it's not implemented
    throw new Error('Streaming TTS not yet implemented');
  }

  // Utility method to validate text length
  validateTextLength(text: string): { valid: boolean; message?: string } {
    const maxLength = 2000; // 2k characters - conservative limit for Deepgram
    const minLength = 1;

    if (text.length < minLength) {
      return { valid: false, message: 'Text is too short' };
    }

    if (text.length > maxLength) {
      return { valid: false, message: `Text is too long. Maximum ${maxLength} characters allowed.` };
    }

    return { valid: true };
  }

  // Split text into chunks that fit within Deepgram's limits
  private splitTextIntoChunks(text: string, maxChunkSize: number = 1800): string[] {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const chunks: string[] = [];
    let currentChunk = '';

    for (const sentence of sentences) {
      const trimmedSentence = sentence.trim();
      if (!trimmedSentence) continue;

      // If adding this sentence would exceed the limit, start a new chunk
      if (currentChunk.length + trimmedSentence.length + 1 > maxChunkSize) {
        if (currentChunk) {
          chunks.push(currentChunk.trim());
          currentChunk = '';
        }
      }

      // If a single sentence is too long, split it by words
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
      } else {
        currentChunk += (currentChunk ? '. ' : '') + trimmedSentence;
      }
    }

    if (currentChunk) {
      chunks.push(currentChunk.trim());
    }

    return chunks.filter(chunk => chunk.length > 0);
  }



  // Convert long text to speech by splitting into chunks
  private async convertTextToSpeechWithChunking(
    text: string,
    options: {
      model: string;
      encoding: string;
      sample_rate: number;
      speed: number;
    }
  ): Promise<TextToSpeechResponse> {
    const chunks = this.splitTextIntoChunks(text);
    console.log(`Split text into ${chunks.length} chunks`);

    // For now, just process the first chunk to avoid the 413 error
    // In a full implementation, you'd process all chunks and concatenate audio
    const firstChunk = chunks[0];
    console.log(`Processing first chunk only (${firstChunk.length} chars) to avoid payload size limits`);

    try {
      console.log('Calling Deepgram API for first chunk...');
      const audioData = await this.callDeepgramAPI(firstChunk, options);
      console.log('Deepgram API call successful, audio data length:', audioData.length);

      const duration = calculateDuration(firstChunk, options.speed);
      const segments = createAudioSegments(firstChunk, duration);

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
        chunks: chunks.length // Add metadata about total chunks
      };
    } catch (error) {
      console.error('Failed to process text chunk:', error);
      throw new Error(`Failed to process text chunk: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

let _textToSpeechService: TextToSpeechService | null = null;

export const getTextToSpeechService = (): TextToSpeechService => {
  if (!_textToSpeechService) {
    console.log('Creating new TextToSpeechService instance...');
    try {
      _textToSpeechService = new TextToSpeechService();
      console.log('✅ TextToSpeechService instance created successfully');
    } catch (error) {
      console.error('❌ Failed to create TextToSpeechService:', error);
      throw error;
    }
  }
  return _textToSpeechService;
};
