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
}
export interface SummarizeResponse {
    summary: string;
    keyPoints: string[];
    originalLength: number;
    summaryLength: number;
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