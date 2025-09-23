import { TextToSpeechRequest, TextToSpeechResponse, DEEPGRAM_VOICES } from '../types';
export declare class TextToSpeechService {
    private readonly apiKey;
    private readonly baseUrl;
    constructor();
    convertTextToSpeech(request: TextToSpeechRequest): Promise<TextToSpeechResponse>;
    private callDeepgramAPI;
    getAvailableVoices(): Promise<typeof DEEPGRAM_VOICES>;
    estimateDuration(text: string, speed?: number): Promise<number>;
    streamTextToSpeech(text: string, options?: Partial<TextToSpeechRequest>): Promise<NodeJS.ReadableStream>;
    validateTextLength(text: string): {
        valid: boolean;
        message?: string;
    };
    private splitTextIntoChunks;
    private convertTextToSpeechWithChunking;
}
export declare const getTextToSpeechService: () => TextToSpeechService;
//# sourceMappingURL=textToSpeech.d.ts.map