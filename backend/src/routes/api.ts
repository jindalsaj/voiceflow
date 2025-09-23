import { Router } from 'express';
import { contentController } from '../controllers/contentController';
import { ttsController } from '../controllers/ttsController';
import { summaryController } from '../controllers/summaryController';
import { 
  validateExtractContent, 
  validateTextToSpeech, 
  validateSummarize 
} from '../middleware/validation';
import { ttsLimiter, summaryLimiter } from '../middleware/rateLimiter';

const router = Router();

// Content extraction routes
router.post('/extract-content', validateExtractContent, contentController.extractContent.bind(contentController));

// Text-to-speech routes
router.post('/text-to-speech', ttsLimiter, validateTextToSpeech, ttsController.convertTextToSpeech.bind(ttsController));
router.get('/voices', ttsController.getAvailableVoices.bind(ttsController));
router.post('/estimate-duration', ttsController.estimateDuration.bind(ttsController));

// Summarization routes
router.post('/summarize', summaryLimiter, validateSummarize, summaryController.summarizeText.bind(summaryController));

// Health check for API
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

export default router;
