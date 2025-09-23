"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createHash = createHash;
exports.calculateReadingTime = calculateReadingTime;
exports.calculateWordCount = calculateWordCount;
exports.calculateDuration = calculateDuration;
exports.chunkText = chunkText;
exports.createAudioSegments = createAudioSegments;
exports.sanitizeText = sanitizeText;
exports.isValidUrl = isValidUrl;
const crypto_1 = __importDefault(require("crypto"));
function createHash(text) {
    return crypto_1.default.createHash('sha256').update(text).digest('hex');
}
function calculateReadingTime(text) {
    const wordsPerMinute = 200;
    const words = text.split(/\s+/).length;
    return Math.ceil(words / wordsPerMinute);
}
function calculateWordCount(text) {
    return text.split(/\s+/).filter(word => word.length > 0).length;
}
function calculateDuration(text, speed = 1.0) {
    const words = calculateWordCount(text);
    const baseDurationSeconds = (words / 150) * 60;
    return Math.round(baseDurationSeconds / speed);
}
function chunkText(text, maxWords = 100) {
    const words = text.split(' ');
    const chunks = [];
    for (let i = 0; i < words.length; i += maxWords) {
        chunks.push(words.slice(i, i + maxWords).join(' '));
    }
    return chunks;
}
function createAudioSegments(text, duration) {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const segments = [];
    const avgTimePerSentence = duration / sentences.length;
    let currentTime = 0;
    for (const sentence of sentences) {
        const sentenceDuration = avgTimePerSentence * (sentence.length / (text.length / sentences.length));
        segments.push({
            start: Math.round(currentTime * 10) / 10,
            end: Math.round((currentTime + sentenceDuration) * 10) / 10,
            text: sentence.trim()
        });
        currentTime += sentenceDuration;
    }
    return segments;
}
function sanitizeText(text) {
    return text
        .replace(/\s+/g, ' ')
        .replace(/[^\w\s.,!?;:'"()-]/g, '')
        .trim();
}
function isValidUrl(url) {
    try {
        new URL(url);
        return true;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=helpers.js.map