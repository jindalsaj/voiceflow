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
    private extractiveSummary;
    private getSummaryParameters;
    private chunkTextForSummarization;
    private extractKeyPoints;
    private validateTextForSummarization;
}
export declare const getAISummarizerService: () => AISummarizerService;
//# sourceMappingURL=aiSummarizer.d.ts.map