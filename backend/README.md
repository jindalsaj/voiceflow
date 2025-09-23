# Article Reader Backend API

Backend API for the Article Reader Chrome Extension that provides content extraction, text-to-speech conversion, and AI summarization services.

## Features

- **Content Extraction**: Extract clean article content from web pages using Mozilla Readability
- **Text-to-Speech**: Convert text to speech using Deepgram Aura TTS API
- **AI Summarization**: Generate article summaries using Hugging Face transformers (free tier)
- **Caching**: In-memory caching for improved performance
- **Rate Limiting**: Protect against abuse with configurable rate limits

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env with your API keys
   ```

3. **Start development server**:
   ```bash
   npm run dev
   ```

4. **Run tests**:
   ```bash
   npm test
   ```

## API Endpoints

### Content Extraction
- `POST /api/extract-content` - Extract article content from URL or HTML

### Text-to-Speech
- `POST /api/text-to-speech` - Convert text to speech
- `GET /api/voices` - Get available voice models
- `POST /api/estimate-duration` - Estimate audio duration

### Summarization
- `POST /api/summarize` - Generate article summary

### Health Check
- `GET /health` - Server health check
- `GET /api/health` - API services health check

## Environment Variables

See `.env.example` for all available configuration options.

Required:
- `DEEPGRAM_API_KEY` - Your Deepgram API key for TTS

Optional:
- `HUGGINGFACE_API_KEY` - Hugging Face API key (improves rate limits)

## Development

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Start production server
- `npm test` - Run unit tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run tests with coverage report
