import NodeCache from 'node-cache';
export declare const cache: NodeCache;
export declare const cacheKeys: {
    readonly CONTENT_EXTRACTION: (url: string) => string;
    readonly TTS_AUDIO: (textHash: string, voiceSettings: string) => string;
    readonly SUMMARY: (textHash: string, length: string) => string;
};
export default cache;
//# sourceMappingURL=cache.d.ts.map