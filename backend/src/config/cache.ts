import NodeCache from 'node-cache';

const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS || '3600');
const MAX_CACHE_SIZE = parseInt(process.env.MAX_CACHE_SIZE || '1000');

export const cache = new NodeCache({
  stdTTL: CACHE_TTL,
  checkperiod: CACHE_TTL * 0.2,
  useClones: false,
  maxKeys: MAX_CACHE_SIZE
});

export const cacheKeys = {
  CONTENT_EXTRACTION: (url: string) => `content:${url}`,
  TTS_AUDIO: (textHash: string, voiceSettings: string) => `tts:${textHash}:${voiceSettings}`,
  SUMMARY: (textHash: string, length: string) => `summary:${textHash}:${length}`,
} as const;

export default cache;
