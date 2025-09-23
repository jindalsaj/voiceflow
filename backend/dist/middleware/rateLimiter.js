"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.summaryLimiter = exports.ttsLimiter = exports.generalLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000');
const maxRequests = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100');
exports.generalLimiter = (0, express_rate_limit_1.default)({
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
exports.ttsLimiter = (0, express_rate_limit_1.default)({
    windowMs,
    max: 50,
    message: {
        error: 'TTS rate limit exceeded',
        message: 'Too many text-to-speech requests, please try again later.',
        statusCode: 429
    },
    standardHeaders: true,
    legacyHeaders: false,
});
exports.summaryLimiter = (0, express_rate_limit_1.default)({
    windowMs,
    max: 30,
    message: {
        error: 'Summarization rate limit exceeded',
        message: 'Too many summarization requests, please try again later.',
        statusCode: 429
    },
    standardHeaders: true,
    legacyHeaders: false,
});
//# sourceMappingURL=rateLimiter.js.map