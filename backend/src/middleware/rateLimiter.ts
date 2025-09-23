import rateLimit from 'express-rate-limit';

const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'); // 15 minutes
const maxRequests = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100');

export const generalLimiter = rateLimit({
  windowMs,
  max: maxRequests,
  message: {
    error: 'Too many requests',
    message: 'Too many requests from this IP, please try again later.',
    statusCode: 429
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const ttsLimiter = rateLimit({
  windowMs,
  max: 50, // More restrictive for TTS
  message: {
    error: 'TTS rate limit exceeded',
    message: 'Too many text-to-speech requests, please try again later.',
    statusCode: 429
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const summaryLimiter = rateLimit({
  windowMs,
  max: 30, // More restrictive for AI summarization
  message: {
    error: 'Summarization rate limit exceeded',
    message: 'Too many summarization requests, please try again later.',
    statusCode: 429
  },
  standardHeaders: true,
  legacyHeaders: false,
});
