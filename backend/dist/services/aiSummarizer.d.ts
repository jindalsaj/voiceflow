import { SummarizeRequest, SummarizeResponse } from '../types';
export declare class AISummarizerService {
    private readonly huggingFaceUrl;
    private readonly apiKey;
    private readonly models;
    constructor();
    summarizeText(request: SummarizeRequest): Promise<SummarizeResponse>;
    private generateSummary;
    private callHuggingFaceAPI;
    private callFallbackModel;
    private formatAsBulletPoints;
    private formatAsHighlights;
    private extractiveSummary;
    private getSummaryParameters;
    private chunkTextForSummarization;
    private extractKeyPoints;
    private selectModelForFocus;
    private analyzeSentiment;
    private extractTopics;
    private calculateConfidenceScore;
    private combineChunkSummaries;
    private validateTextForSummarization;
}
export declare const getAISummarizerService: () => AISummarizerService;
//# sourceMappingURL=aiSummarizer.d.ts.map