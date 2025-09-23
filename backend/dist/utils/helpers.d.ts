export declare function createHash(text: string): string;
export declare function calculateReadingTime(text: string): number;
export declare function calculateWordCount(text: string): number;
export declare function calculateDuration(text: string, speed?: number): number;
export declare function chunkText(text: string, maxWords?: number): string[];
export declare function createAudioSegments(text: string, duration: number): Array<{
    start: number;
    end: number;
    text: string;
}>;
export declare function sanitizeText(text: string): string;
export declare function isValidUrl(url: string): boolean;
//# sourceMappingURL=helpers.d.ts.map