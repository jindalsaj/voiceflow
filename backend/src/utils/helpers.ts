import crypto from 'crypto';

export function createHash(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function calculateReadingTime(text: string): number {
  const wordsPerMinute = 200;
  const words = text.split(/\s+/).length;
  return Math.ceil(words / wordsPerMinute);
}

export function calculateWordCount(text: string): number {
  return text.split(/\s+/).filter(word => word.length > 0).length;
}

export function calculateDuration(text: string, speed: number = 1.0): number {
  // Approximate: 150-160 words per minute for average speech
  const words = calculateWordCount(text);
  const baseDurationSeconds = (words / 150) * 60;
  return Math.round(baseDurationSeconds / speed);
}

export function chunkText(text: string, maxWords: number = 100): string[] {
  const words = text.split(' ');
  const chunks: string[] = [];
  
  for (let i = 0; i < words.length; i += maxWords) {
    chunks.push(words.slice(i, i + maxWords).join(' '));
  }
  
  return chunks;
}

export function createAudioSegments(text: string, duration: number): Array<{start: number, end: number, text: string}> {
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

export function sanitizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s.,!?;:'"()-]/g, '')
    .trim();
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
