import { Request, Response } from 'express';
import { getContentExtractorService } from '../services/contentExtractor';
import { ExtractContentRequest } from '../types';

export class ContentController {
  async extractContent(req: Request, res: Response): Promise<void> {
    try {
      const request: ExtractContentRequest = {
        url: req.body.url,
        html: req.body.html
      };

      const result = await getContentExtractorService().extractContent(request);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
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

export const contentController = new ContentController();
