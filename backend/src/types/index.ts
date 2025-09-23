export interface ExtractContentRequest {
  url?: string;
  html?: string;
}

export interface ExtractContentResponse {
  title: string;
  content: string;
  readingTime: number;
  wordCount: number;
  author?: string;
  publishedDate?: string;
}

export interface TextToSpeechRequest {
  text: string;
  model?: string;
  encoding?: string;
  sample_rate?: number;
  speed?: number;
  streaming?: boolean;
}

export interface TextToSpeechResponse {
  audioData: string;
  audioUrl?: string;
  duration: number;
  segments: AudioSegment[];
  chunks?: number; // Optional: number of chunks when text was split
}

export interface AudioSegment {
  start: number;
  end: number;
  text: string;
}

export interface SummarizeRequest {
  text: string;
  length?: 'short' | 'medium' | 'long';
  style?: 'bullet' | 'paragraph' | 'highlights';
  focus?: 'general' | 'technical' | 'business' | 'academic';
}

export interface SummarizeResponse {
  summary: string;
  keyPoints: string[];
  originalLength: number;
  summaryLength: number;
  readingTime: number; // estimated reading time in minutes
  confidence: number; // AI confidence score 0-1
  topics: string[]; // extracted topics/themes
  sentiment?: 'positive' | 'negative' | 'neutral';
}

export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
}

export interface DeepgramVoice {
  id: string;
  name: string;
  language: string;
  gender: string;
}

export const DEEPGRAM_VOICES: Record<string, DeepgramVoice> = {
  'aura-asteria-en': { id: 'aura-asteria-en', name: 'Asteria', language: 'English', gender: 'Female' },
  'aura-luna-en': { id: 'aura-luna-en', name: 'Luna', language: 'English', gender: 'Female' },
  'aura-stella-en': { id: 'aura-stella-en', name: 'Stella', language: 'English', gender: 'Female' },
  'aura-athena-en': { id: 'aura-athena-en', name: 'Athena', language: 'English', gender: 'Female' },
  'aura-hera-en': { id: 'aura-hera-en', name: 'Hera', language: 'English', gender: 'Female' },
  'aura-orion-en': { id: 'aura-orion-en', name: 'Orion', language: 'English', gender: 'Male' },
  'aura-arcas-en': { id: 'aura-arcas-en', name: 'Arcas', language: 'English', gender: 'Male' },
  'aura-perseus-en': { id: 'aura-perseus-en', name: 'Perseus', language: 'English', gender: 'Male' },
  'aura-angus-en': { id: 'aura-angus-en', name: 'Angus', language: 'English', gender: 'Male' },
  'aura-orpheus-en': { id: 'aura-orpheus-en', name: 'Orpheus', language: 'English', gender: 'Male' },
  'aura-helios-en': { id: 'aura-helios-en', name: 'Helios', language: 'English', gender: 'Male' },
  'aura-zeus-en': { id: 'aura-zeus-en', name: 'Zeus', language: 'English', gender: 'Male' }
};
