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
    chunks?: number;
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
    readingTime: number;
    confidence: number;
    topics: string[];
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
export declare const DEEPGRAM_VOICES: Record<string, DeepgramVoice>;
//# sourceMappingURL=index.d.ts.map