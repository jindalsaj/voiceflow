import axios from 'axios';
import { SummarizeRequest, SummarizeResponse } from '../types';
import { calculateWordCount, createHash } from '../utils/helpers';
import { cache, cacheKeys } from '../config/cache';

export class AISummarizerService {
  private readonly huggingFaceUrl = 'https://api-inference.huggingface.co/models';
  private readonly apiKey: string;
  
  // Using free models available on Hugging Face
  private readonly models = {
    summarization: 'facebook/bart-large-cnn',
    fallback: 'sshleifer/distilbart-cnn-12-6'
  };

  constructor() {
    this.apiKey = process.env.HUGGINGFACE_API_KEY || '';
    // Note: Hugging Face Inference API can work without API key but with rate limits
    // With API key, you get higher rate limits
  }

  async summarizeText(request: SummarizeRequest): Promise<SummarizeResponse> {
    try {
      const { text, length = 'medium' } = request;

      // Validate text length
      const validation = this.validateTextForSummarization(text);
      if (!validation.valid) {
        throw new Error(validation.message);
      }

      // Create cache key
      const textHash = createHash(text);
      const cacheKey = cacheKeys.SUMMARY(textHash, length);

      // Check cache first
      const cached = cache.get<SummarizeResponse>(cacheKey);
      if (cached) {
        console.log('Summary cache hit for text hash:', textHash.substring(0, 8));
        return cached;
      }

      // Get summary parameters based on length
      const summaryParams = this.getSummaryParameters(text, length);
      
      // Generate summary
      const summary = await this.generateSummary(text, summaryParams);
      
      // Extract key points (simple implementation)
      const keyPoints = this.extractKeyPoints(summary);

      const result: SummarizeResponse = {
        summary,
        keyPoints,
        originalLength: calculateWordCount(text),
        summaryLength: calculateWordCount(summary)
      };

      // Cache the result
      cache.set(cacheKey, result);

      return result;
    } catch (error) {
      console.error('Text summarization error:', error);
      throw new Error(`Summarization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async generateSummary(text: string, params: { maxLength: number; minLength: number }): Promise<string> {
    try {
      // If text is too long, chunk it
      const chunks = this.chunkTextForSummarization(text);
      
      if (chunks.length === 1) {
        return await this.callHuggingFaceAPI(text, params);
      } else {
        // Summarize each chunk and then combine
        const chunkSummaries = await Promise.all(
          chunks.map(chunk => this.callHuggingFaceAPI(chunk, {
            maxLength: Math.floor(params.maxLength / chunks.length),
            minLength: Math.floor(params.minLength / chunks.length)
          }))
        );
        
        // Combine chunk summaries
        const combinedSummary = chunkSummaries.join(' ');
        
        // If combined summary is still too long, summarize it again
        if (calculateWordCount(combinedSummary) > params.maxLength) {
          return await this.callHuggingFaceAPI(combinedSummary, params);
        }
        
        return combinedSummary;
      }
    } catch (error) {
      console.error('Summary generation error:', error);
      
      // Fallback to extractive summarization
      return this.extractiveSummary(text, params.maxLength);
    }
  }

  private async callHuggingFaceAPI(text: string, params: { maxLength: number; minLength: number }): Promise<string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    try {
      const response = await axios.post(
        `${this.huggingFaceUrl}/${this.models.summarization}`,
        {
          inputs: text,
          parameters: {
            max_length: params.maxLength,
            min_length: params.minLength,
            do_sample: false,
            early_stopping: true
          }
        },
        {
          headers,
          timeout: 30000, // 30 seconds
        }
      );

      if (response.data && Array.isArray(response.data) && response.data[0]?.summary_text) {
        return response.data[0].summary_text.trim();
      }

      throw new Error('Invalid response format from Hugging Face API');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 503) {
          // Model is loading, try fallback model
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

  private async callFallbackModel(text: string, params: { maxLength: number; minLength: number }): Promise<string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    try {
      const response = await axios.post(
        `${this.huggingFaceUrl}/${this.models.fallback}`,
        {
          inputs: text,
          parameters: {
            max_length: params.maxLength,
            min_length: params.minLength,
            do_sample: false
          }
        },
        {
          headers,
          timeout: 30000,
        }
      );

      if (response.data && Array.isArray(response.data) && response.data[0]?.summary_text) {
        return response.data[0].summary_text.trim();
      }

      throw new Error('Fallback model also failed');
    } catch (error) {
      console.error('Fallback model error:', error);
      throw new Error('Both primary and fallback summarization models failed');
    }
  }

  private extractiveSummary(text: string, maxWords: number): string {
    // Simple extractive summarization as last resort
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
    
    if (sentences.length <= 3) {
      return text;
    }

    // Score sentences by length and position (simple heuristic)
    const scoredSentences = sentences.map((sentence, index) => ({
      sentence: sentence.trim(),
      score: sentence.length * (1 - index / sentences.length) // Prefer longer sentences and earlier position
    }));

    // Sort by score and take top sentences
    scoredSentences.sort((a, b) => b.score - a.score);
    
    let summary = '';
    let wordCount = 0;
    
    for (const item of scoredSentences) {
      const sentenceWords = calculateWordCount(item.sentence);
      if (wordCount + sentenceWords <= maxWords) {
        summary += (summary ? '. ' : '') + item.sentence;
        wordCount += sentenceWords;
      } else {
        break;
      }
    }

    return summary + '.';
  }

  private getSummaryParameters(text: string, length: 'short' | 'medium' | 'long'): { maxLength: number; minLength: number } {
    const originalWords = calculateWordCount(text);
    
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

  private chunkTextForSummarization(text: string, maxChunkSize: number = 1000): string[] {
    const words = text.split(' ');
    
    if (words.length <= maxChunkSize) {
      return [text];
    }

    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += maxChunkSize) {
      chunks.push(words.slice(i, i + maxChunkSize).join(' '));
    }
    
    return chunks;
  }

  private extractKeyPoints(summary: string): string[] {
    // Simple key point extraction - split by sentences and filter
    const sentences = summary.split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 20);
    
    // Return up to 5 key points
    return sentences.slice(0, 5);
  }

  private validateTextForSummarization(text: string): { valid: boolean; message?: string } {
    const minLength = 100;
    const maxLength = 100000;
    const wordCount = calculateWordCount(text);

    if (wordCount < minLength / 5) { // Roughly 20 words minimum
      return { valid: false, message: 'Text is too short for meaningful summarization' };
    }

    if (wordCount > maxLength / 5) { // Roughly 20k words maximum
      return { valid: false, message: 'Text is too long for summarization' };
    }

    return { valid: true };
  }
}

let _aiSummarizerService: AISummarizerService | null = null;

export const getAISummarizerService = (): AISummarizerService => {
  if (!_aiSummarizerService) {
    _aiSummarizerService = new AISummarizerService();
  }
  return _aiSummarizerService;
};
