"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheKeys = exports.cache = void 0;
const node_cache_1 = __importDefault(require("node-cache"));
const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS || '3600');
const MAX_CACHE_SIZE = parseInt(process.env.MAX_CACHE_SIZE || '1000');
exports.cache = new node_cache_1.default({
    stdTTL: CACHE_TTL,
    checkperiod: CACHE_TTL * 0.2,
    useClones: false,
    maxKeys: MAX_CACHE_SIZE
});
exports.cacheKeys = {
    CONTENT_EXTRACTION: (url) => `content:${url}`,
    TTS_AUDIO: (textHash, voiceSettings) => `tts:${textHash}:${voiceSettings}`,
    SUMMARY: (textHash, length) => `summary:${textHash}:${length}`,
};
exports.default = exports.cache;
//# sourceMappingURL=cache.js.map