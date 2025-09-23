"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.contentController = exports.ContentController = void 0;
const contentExtractor_1 = require("../services/contentExtractor");
class ContentController {
    async extractContent(req, res) {
        try {
            const request = {
                url: req.body.url,
                html: req.body.html
            };
            const result = await (0, contentExtractor_1.getContentExtractorService)().extractContent(request);
            res.json({
                success: true,
                data: result
            });
        }
        catch (error) {
            console.error('Content extraction controller error:', error);
            res.status(400).json({
                success: false,
                error: 'Content extraction failed',
                message: error instanceof Error ? error.message : 'Unknown error',
                statusCode: 400
            });
        }
    }
}
exports.ContentController = ContentController;
exports.contentController = new ContentController();
//# sourceMappingURL=contentController.js.map