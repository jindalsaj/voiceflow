"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.summaryController = exports.SummaryController = void 0;
const aiSummarizer_1 = require("../services/aiSummarizer");
class SummaryController {
    async summarizeText(req, res) {
        try {
            const request = {
                text: req.body.text,
                length: req.body.length || 'medium'
            };
            const result = await (0, aiSummarizer_1.getAISummarizerService)().summarizeText(request);
            res.json({
                success: true,
                data: result
            });
        }
        catch (error) {
            console.error('Summary controller error:', error);
            let statusCode = 500;
            let errorType = 'Summarization failed';
            if (error instanceof Error) {
                if (error.message.includes('too short') || error.message.includes('too long')) {
                    statusCode = 400;
                    errorType = 'Invalid text length';
                }
                else if (error.message.includes('Rate limit')) {
                    statusCode = 429;
                    errorType = 'Rate limit exceeded';
                }
            }
            res.status(statusCode).json({
                success: false,
                error: errorType,
                message: error instanceof Error ? error.message : 'Unknown error',
                statusCode
            });
        }
    }
}
exports.SummaryController = SummaryController;
exports.summaryController = new SummaryController();
//# sourceMappingURL=summaryController.js.map