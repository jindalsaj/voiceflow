import { Request, Response } from 'express';
import { getAISummarizerService } from '../services/aiSummarizer';
import { SummarizeRequest } from '../types';

export class SummaryController {
  async summarizeText(req: Request, res: Response): Promise<void> {
    try {
      const request: SummarizeRequest = {
        text: req.body.text,
        length: req.body.length || 'medium'
      };

      const result = await getAISummarizerService().summarizeText(request);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Summary controller error:', error);
      
      let statusCode = 500;
      let errorType = 'Summarization failed';
      
      if (error instanceof Error) {
        if (error.message.includes('too short') || error.message.includes('too long')) {
          statusCode = 400;
          errorType = 'Invalid text length';
        } else if (error.message.includes('Rate limit')) {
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

export const summaryController = new SummaryController();
