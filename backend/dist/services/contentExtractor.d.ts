import { ExtractContentRequest, ExtractContentResponse } from '../types';
export declare class ContentExtractorService {
    private static readonly USER_AGENT;
    private static readonly TIMEOUT;
    extractContent(request: ExtractContentRequest): Promise<ExtractContentResponse>;
    private fetchHtml;
    private extractWithReadability;
    private fallbackExtraction;
    private extractTitleFallback;
    private extractAuthor;
    private extractPublishedDate;
    private cleanContent;
    private removeMetadataPatterns;
    private isMetadataLine;
    private cleanTitle;
}
export declare const getContentExtractorService: () => ContentExtractorService;
//# sourceMappingURL=contentExtractor.d.ts.map