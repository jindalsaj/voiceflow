# Article Reader - Text-to-Speech Chrome Extension

A comprehensive text-to-speech solution that converts web articles to natural-sounding audio with AI-powered summarization. Built with Node.js backend, Chrome extension frontend, and powered by Deepgram Aura TTS.

## 🚀 Features

### Core Functionality
- **One-Click Reading**: Convert any web article to speech instantly
- **Smart Content Extraction**: Automatically identifies main article content using Mozilla Readability
- **High-Quality TTS**: Powered by Deepgram Aura with 12 natural-sounding voices
- **AI Summarization**: Generate article summaries using Hugging Face transformers
- **Text Highlighting**: Visual feedback showing currently spoken text
- **Audio Controls**: Play, pause, stop, speed control, and progress tracking

### Advanced Features
- **Multiple Voice Options**: Choose from 12 Deepgram Aura voices (male/female)
- **Speed Control**: Adjust reading speed from 0.5x to 2.0x
- **Smart Caching**: Efficient caching for improved performance
- **Keyboard Shortcuts**: Quick access with Ctrl+Shift+R
- **Responsive Design**: Works on all screen sizes
- **Cross-Site Compatibility**: Works on most news sites, blogs, and articles

## 📁 Project Structure

```
article-reader/
├── backend/                 # Node.js/Express API server
│   ├── src/
│   │   ├── controllers/     # API route handlers
│   │   ├── services/        # Business logic (TTS, content extraction, AI)
│   │   ├── middleware/      # Validation, rate limiting, etc.
│   │   ├── config/          # Database and cache configuration
│   │   ├── types/           # TypeScript type definitions
│   │   ├── utils/           # Helper functions
│   │   └── tests/           # Unit and integration tests
│   ├── package.json
│   └── README.md
├── chrome-extension/        # Chrome extension
│   ├── manifest.json        # Extension configuration
│   ├── background.js        # Service worker
│   ├── content.js           # Content script
│   ├── content.css          # Content script styles
│   ├── popup/               # Extension popup interface
│   ├── options/             # Settings page
│   ├── assets/              # Icons and images
│   ├── tests/               # Extension unit tests
│   └── README.md
└── README.md               # This file
```

## 🛠 Technology Stack

### Backend
- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Express.js
- **Database**: SQLite (development) / PostgreSQL (production)
- **Caching**: In-memory caching with node-cache
- **TTS**: Deepgram Aura API
- **AI**: Hugging Face Transformers (free tier)
- **Content Extraction**: Mozilla Readability
- **Testing**: Jest with supertest

### Frontend (Chrome Extension)
- **Manifest**: Version 3
- **Languages**: JavaScript, HTML5, CSS3
- **APIs**: Chrome Extensions API, Web Audio API
- **Testing**: Jest with Chrome API mocks

## 🚀 Quick Start

### Prerequisites
- Node.js 18 or higher
- Chrome browser (version 88+)
- Deepgram API key (free tier available)

### 1. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your Deepgram API key

# Build the project
npm run build

# Start development server
npm run dev
```

The backend will be running at `http://localhost:3000`

### 2. Chrome Extension Setup

```bash
# Navigate to extension directory
cd chrome-extension

# Generate icons (optional)
# Open create-icons.html in browser and download icons to assets/icons/

# Load extension in Chrome
# 1. Open Chrome and go to chrome://extensions/
# 2. Enable "Developer mode"
# 3. Click "Load unpacked"
# 4. Select the chrome-extension folder
```

### 3. Test the Application

1. **Start the backend server** (must be running on localhost:3000)
2. **Navigate to any article** (e.g., news site, blog post)
3. **Click the extension icon** or use `Ctrl+Shift+R`
4. **Press "Start Reading"** to begin text-to-speech

## 📖 API Documentation

### Base URL
```
http://localhost:3000/api
```

### Endpoints

#### Content Extraction
```http
POST /api/extract-content
Content-Type: application/json

{
  "url": "https://example.com/article",  // Optional
  "html": "<html>...</html>"             // Optional (one required)
}
```

#### Text-to-Speech
```http
POST /api/text-to-speech
Content-Type: application/json

{
  "text": "Text to convert to speech",
  "model": "aura-asteria-en",           // Optional
  "encoding": "mp3",                    // Optional
  "sample_rate": 24000,                 // Optional
  "speed": 1.0                          // Optional
}
```

#### Summarization
```http
POST /api/summarize
Content-Type: application/json

{
  "text": "Long article text to summarize",
  "length": "medium"                    // short, medium, long
}
```

#### Available Voices
```http
GET /api/voices
```

## 🧪 Testing

### Backend Tests
```bash
cd backend

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Extension Tests
```bash
cd chrome-extension

# Install test dependencies (if using Jest)
npm install --save-dev jest

# Run extension tests
npm test
```

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the backend directory:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# API Keys
DEEPGRAM_API_KEY=your_deepgram_api_key_here
HUGGINGFACE_API_KEY=your_huggingface_api_key_here  # Optional

# Database
DATABASE_PATH=./data/database.sqlite

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS
ALLOWED_ORIGINS=http://localhost:3000,chrome-extension://

# Cache Settings
CACHE_TTL_SECONDS=3600
MAX_CACHE_SIZE=1000
```

## 🔧 Development

### Adding New Features

1. **Backend**: Add new services in `backend/src/services/`
2. **API**: Add new endpoints in `backend/src/routes/`
3. **Extension**: Modify content script or popup as needed
4. **Tests**: Add corresponding unit tests

## 🚀 Deployment

### Backend Deployment

The backend can be deployed to any Node.js hosting platform:

- **Railway**: `railway up`
- **Render**: Connect GitHub repository
- **Heroku**: `git push heroku main`
- **AWS/GCP**: Use Docker or direct deployment

### Extension Distribution

1. **Development**: Load unpacked extension
2. **Beta**: Distribute via direct download
3. **Production**: Submit to Chrome Web Store

## 🐛 Troubleshooting

### Common Issues

**Backend not starting:**
- Check Node.js version (18+)
- Verify environment variables
- Check port availability

**Extension not working:**
- Ensure backend is running on localhost:3000
- Check Chrome developer console for errors
- Verify extension permissions

**No audio playback:**
- Check system volume
- Verify Deepgram API key
- Try different voice in settings

**Content extraction fails:**
- Some sites may block content extraction
- Try refreshing the page
- Check if page has readable content

## 📄 License

This project is licensed under the MIT License.

## 🙏 Credits

- **TTS**: Powered by [Deepgram Aura](https://deepgram.com/)
- **AI Summarization**: Powered by [Hugging Face](https://huggingface.co/)
- **Content Extraction**: [Mozilla Readability](https://github.com/mozilla/readability)

---

**Built with ❤️ for better web accessibility and hands-free content consumption.**
