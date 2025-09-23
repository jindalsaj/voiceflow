import { body, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';

export const handleValidationErrors = (req: Request, res: Response, next: NextFunction): void => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      error: 'Validation failed',
      message: 'Invalid request data',
      details: errors.array(),
      statusCode: 400
    });
    return;
  }
  next();
};

export const validateExtractContent = [
  body('url')
    .optional()
    .isURL()
    .withMessage('URL must be a valid URL'),
  body('html')
    .optional()
    .isString()
    .isLength({ min: 10 })
    .withMessage('HTML must be a string with at least 10 characters'),
  body()
    .custom((value, { req }) => {
      if (!req.body.url && !req.body.html) {
        throw new Error('Either url or html must be provided');
      }
      return true;
    }),
  handleValidationErrors
];

export const validateTextToSpeech = [
  body('text')
    .isString()
    .isLength({ min: 1, max: 50000 })
    .withMessage('Text must be between 1 and 50,000 characters'),
  body('model')
    .optional()
    .isString()
    .matches(/^aura-[a-z]+-en$/)
    .withMessage('Model must be a valid Deepgram Aura model'),
  body('encoding')
    .optional()
    .isIn(['mp3', 'wav', 'flac'])
    .withMessage('Encoding must be mp3, wav, or flac'),
  body('sample_rate')
    .optional()
    .isInt({ min: 8000, max: 48000 })
    .withMessage('Sample rate must be between 8000 and 48000'),
  body('speed')
    .optional()
    .isFloat({ min: 0.5, max: 2.0 })
    .withMessage('Speed must be between 0.5 and 2.0'),
  body('streaming')
    .optional()
    .isBoolean()
    .withMessage('Streaming must be a boolean'),
  handleValidationErrors
];

export const validateSummarize = [
  body('text')
    .isString()
    .isLength({ min: 100, max: 100000 })
    .withMessage('Text must be between 100 and 100,000 characters'),
  body('length')
    .optional()
    .isIn(['short', 'medium', 'long'])
    .withMessage('Length must be short, medium, or long'),
  handleValidationErrors
];
