"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const contentController_1 = require("../controllers/contentController");
const ttsController_1 = require("../controllers/ttsController");
const summaryController_1 = require("../controllers/summaryController");
const validation_1 = require("../middleware/validation");
const rateLimiter_1 = require("../middleware/rateLimiter");
const router = (0, express_1.Router)();
router.post('/extract-content', validation_1.validateExtractContent, contentController_1.contentController.extractContent.bind(contentController_1.contentController));
router.post('/text-to-speech', rateLimiter_1.ttsLimiter, validation_1.validateTextToSpeech, ttsController_1.ttsController.convertTextToSpeech.bind(ttsController_1.ttsController));
router.get('/voices', ttsController_1.ttsController.getAvailableVoices.bind(ttsController_1.ttsController));
router.post('/estimate-duration', ttsController_1.ttsController.estimateDuration.bind(ttsController_1.ttsController));
router.post('/summarize', rateLimiter_1.summaryLimiter, validation_1.validateSummarize, summaryController_1.summaryController.summarizeText.bind(summaryController_1.summaryController));
router.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        services: {
            contentExtraction: 'available',
            textToSpeech: 'available',
            summarization: 'available'
        }
    });
});
exports.default = router;
//# sourceMappingURL=api.js.map