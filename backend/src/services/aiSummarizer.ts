import axios from 'axios';
import { SummarizeRequest, SummarizeResponse } from '../types';
import { calculateWordCount, createHash } from '../utils/helpers';
import { cache, cacheKeys } from '../config/cache';

export class AISummarizerService {
  private readonly huggingFaceUrl = 'https://api-inference.huggingface.co/models';
  private readonly apiKey: string;

  // Enhanced model selection for different use cases
  private readonly models = {
    summarization: 'facebook/bart-large-cnn',
    technical: 'microsoft/DialoGPT-medium',
    business: 'facebook/bart-large-cnn',
    academic: 'allenai/led-base-16384',
    fallback: 'sshleifer/distilbart-cnn-12-6',
    sentiment: 'cardiffnlp/twitter-roberta-base-sentiment-latest',
    topics: 'sentence-transformers/all-MiniLM-L6-v2'
  };

  constructor() {
    this.apiKey = process.env.HUGGINGFACE_API_KEY || '';
    // Note: Hugging Face Inference API can work without API key but with rate limits
    // With API key, you get higher rate limits
  }

  async summarizeText(request: SummarizeRequest): Promise<SummarizeResponse> {
    try {
      const { text, length = 'medium', style = 'paragraph', focus = 'general' } = request;

      // Validate text length
      const validation = this.validateTextForSummarization(text);
      if (!validation.valid) {
        throw new Error(validation.message);
      }

      // Create enhanced cache key including style and focus
      const textHash = createHash(text);
      const cacheKey = cacheKeys.SUMMARY(textHash, `${length}-${style}-${focus}`);

      // Check cache first
      const cached = cache.get<SummarizeResponse>(cacheKey);
      if (cached) {
        console.log('Enhanced summary cache hit for text hash:', textHash.substring(0, 8));
        return cached;
      }

      // Get summary parameters based on length and focus
      const summaryParams = this.getSummaryParameters(text, length, focus);

      // Generate enhanced summary with parallel processing
      const [summary, sentiment, topics] = await Promise.all([
        this.generateSummary(text, summaryParams, style, focus),
        this.analyzeSentiment(text),
        this.extractTopics(text)
      ]);

      // Extract key points based on style
      const keyPoints = this.extractKeyPoints(summary, style);

      // Calculate reading time (average 200 words per minute)
      const readingTime = Math.ceil(calculateWordCount(text) / 200);

      // Calculate confidence score based on text length and model performance
      const confidence = this.calculateConfidenceScore(text, summary);

      const result: SummarizeResponse = {
        summary,
        keyPoints,
        originalLength: calculateWordCount(text),
        summaryLength: calculateWordCount(summary),
        readingTime,
        confidence,
        topics,
        sentiment
      };

      // Cache the result with longer TTL for enhanced summaries
      cache.set(cacheKey, result, 3600); // 1 hour cache

      return result;
    } catch (error) {
      console.error('Enhanced text summarization error:', error);
      throw new Error(`Summarization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async generateSummary(
    text: string,
    params: { maxLength: number; minLength: number },
    style: string = 'paragraph',
    focus: string = 'general'
  ): Promise<string> {
    try {
      // Select appropriate model based on focus
      const model = this.selectModelForFocus(focus);

      // If text is too long, chunk it intelligently
      const chunks = this.chunkTextForSummarization(text);

      if (chunks.length === 1) {
        return await this.callHuggingFaceAPI(text, params, model, style);
      } else {
        // Summarize each chunk with context awareness
        const chunkSummaries = await Promise.all(
          chunks.map((chunk, index) => this.callHuggingFaceAPI(chunk, {
            maxLength: Math.floor(params.maxLength / chunks.length),
            minLength: Math.floor(params.minLength / chunks.length)
          }, model, style, index, chunks.length))
        );

        // Combine chunk summaries with style-aware joining
        const combinedSummary = this.combineChunkSummaries(chunkSummaries, style);

        // If combined summary is still too long, summarize it again
        if (calculateWordCount(combinedSummary) > params.maxLength) {
          return await this.callHuggingFaceAPI(combinedSummary, params, model, style);
        }

        return combinedSummary;
      }
    } catch (error) {
      console.error('Enhanced summary generation error:', error);

      // Enhanced fallback with style support
      return this.extractiveSummary(text, params.maxLength, style);
    }
  }

  private async callHuggingFaceAPI(
    text: string,
    params: { maxLength: number; minLength: number },
    model: string = this.models.summarization,
    style: string = 'paragraph',
    chunkIndex?: number,
    totalChunks?: number
  ): Promise<string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    try {
      // Enhance the prompt based on style and context
      let enhancedText = text;
      if (chunkIndex !== undefined && totalChunks !== undefined) {
        enhancedText = `Part ${chunkIndex + 1} of ${totalChunks}: ${text}`;
      }

      const response = await axios.post(
        `${this.huggingFaceUrl}/${model}`,
        {
          inputs: enhancedText,
          parameters: {
            max_length: params.maxLength,
            min_length: params.minLength,
            do_sample: style === 'highlights' ? true : false,
            early_stopping: true,
            temperature: style === 'highlights' ? 0.7 : 0.3,
            repetition_penalty: 1.1
          }
        },
        {
          headers,
          timeout: 30000, // 30 seconds
        }
      );

      if (response.data && Array.isArray(response.data) && response.data[0]?.summary_text) {
        let summary = response.data[0].summary_text.trim();

        // Post-process based on style
        if (style === 'bullet') {
          summary = this.formatAsBulletPoints(summary);
        } else if (style === 'highlights') {
          summary = this.formatAsHighlights(summary);
        }

        return summary;
      }

      throw new Error('Invalid response format from Hugging Face API');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 503) {
          // Model is loading, try fallback model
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

  private async callFallbackModel(text: string, params: { maxLength: number; minLength: number }, style: string = 'paragraph'): Promise<string> {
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
        let summary = response.data[0].summary_text.trim();

        // Apply style formatting
        if (style === 'bullet') {
          summary = this.formatAsBulletPoints(summary);
        } else if (style === 'highlights') {
          summary = this.formatAsHighlights(summary);
        }

        return summary;
      }

      throw new Error('Fallback model also failed');
    } catch (error) {
      console.error('Fallback model error:', error);
      throw new Error('Both primary and fallback summarization models failed');
    }
  }

  private formatAsBulletPoints(text: string): string {
    const sentences = text.split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 10);

    return sentences.map(s => `• ${s}`).join('\n');
  }

  private formatAsHighlights(text: string): string {
    const phrases = text.split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 5 && s.length < 80);

    return phrases.join(' | ');
  }

  private extractiveSummary(text: string, maxWords: number, style: string = 'paragraph'): string {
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

  private getSummaryParameters(text: string, length: 'short' | 'medium' | 'long', focus: string = 'general'): { maxLength: number; minLength: number } {
    const originalWords = calculateWordCount(text);

    // Adjust base parameters based on focus
    let multiplier = 1.0;
    if (focus === 'technical' || focus === 'academic') {
      multiplier = 1.2; // Technical content needs more detail
    } else if (focus === 'business') {
      multiplier = 0.9; // Business summaries can be more concise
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

  private extractKeyPoints(summary: string, style: string = 'paragraph'): string[] {
    if (style === 'bullet') {
      // For bullet style, create concise bullet points
      const sentences = summary.split(/[.!?]+/)
        .map(s => s.trim())
        .filter(s => s.length > 15 && s.length < 100);

      return sentences.slice(0, 7).map(s => `• ${s}`);
    } else if (style === 'highlights') {
      // For highlights, extract the most important phrases
      const phrases = summary.match(/\b[A-Z][^.!?]*[.!?]/g) || [];
      return phrases.slice(0, 5).map(p => p.trim());
    } else {
      // Default paragraph style - extract key sentences
      const sentences = summary.split(/[.!?]+/)
        .map(s => s.trim())
        .filter(s => s.length > 20);

      return sentences.slice(0, 5);
    }
  }

  private selectModelForFocus(focus: string): string {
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

  private async analyzeSentiment(text: string): Promise<'positive' | 'negative' | 'neutral'> {
    try {
      // Use a smaller sample for sentiment analysis to avoid API limits
      const sampleText = text.substring(0, 500);

      const response = await axios.post(
        `${this.huggingFaceUrl}/${this.models.sentiment}`,
        { inputs: sampleText },
        {
          headers: this.apiKey ? { 'Authorization': `Bearer ${this.apiKey}` } : {},
          timeout: 10000
        }
      );

      if (response.data && response.data[0] && response.data[0].label) {
        const label = response.data[0].label.toLowerCase();
        if (label.includes('positive')) return 'positive';
        if (label.includes('negative')) return 'negative';
      }

      return 'neutral';
    } catch (error) {
      console.warn('Sentiment analysis failed, defaulting to neutral:', error);
      return 'neutral';
    }
  }

  private async extractTopics(text: string): Promise<string[]> {
    try {
      // Simple topic extraction using keyword frequency
      const words = text.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 4);

      // Count word frequency
      const wordCount: { [key: string]: number } = {};
      words.forEach(word => {
        wordCount[word] = (wordCount[word] || 0) + 1;
      });

      // Get top words as topics
      const topics = Object.entries(wordCount)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
        .map(([word]) => word);

      return topics;
    } catch (error) {
      console.warn('Topic extraction failed:', error);
      return [];
    }
  }

  private calculateConfidenceScore(originalText: string, summary: string): number {
    try {
      const originalLength = calculateWordCount(originalText);
      const summaryLength = calculateWordCount(summary);

      // Base confidence on compression ratio and text quality indicators
      const compressionRatio = summaryLength / originalLength;
      let confidence = 0.7; // Base confidence

      // Adjust based on compression ratio (sweet spot is 0.1-0.3)
      if (compressionRatio >= 0.1 && compressionRatio <= 0.3) {
        confidence += 0.2;
      } else if (compressionRatio < 0.05 || compressionRatio > 0.5) {
        confidence -= 0.2;
      }

      // Adjust based on text length (longer texts generally summarize better)
      if (originalLength > 500) {
        confidence += 0.1;
      }

      // Ensure confidence is between 0 and 1
      return Math.max(0, Math.min(1, confidence));
    } catch (error) {
      return 0.5; // Default confidence
    }
  }

  private combineChunkSummaries(summaries: string[], style: string): string {
    if (style === 'bullet') {
      return summaries.map(s => `• ${s.trim()}`).join('\n');
    } else if (style === 'highlights') {
      return summaries.join(' | ');
    } else {
      // Paragraph style - join with proper spacing
      return summaries.join(' ');
    }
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
