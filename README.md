# 🎧 Article Reader - AI-Powered Text-to-Speech

Transform any web article into high-quality audio with one click. Perfect for multitasking, accessibility, and learning on the go.

![Article Reader Demo](https://img.shields.io/badge/Status-Production%20Ready-brightgreen)
![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-blue)
![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![AWS](https://img.shields.io/badge/AWS-Free%20Tier-orange)

## ✨ Features

- 🎯 **Smart Content Extraction** - Automatically detects and extracts article content
- 🎙️ **AI-Powered Speech** - High-quality text-to-speech using Deepgram AI
- 📱 **One-Click Conversion** - Convert articles to audio instantly
- 💾 **Audio Management** - Save, organize, and replay converted articles
- 🌐 **Universal Compatibility** - Works on any website with article content
- 🔒 **Privacy-First** - Content processed securely, no data stored permanently
- ⚡ **Fast & Lightweight** - Minimal resource usage, quick processing

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Chrome         │    │  Backend API    │    │  Deepgram AI    │
│  Extension      │───▶│  (Node.js)      │───▶│  Text-to-Speech │
│                 │    │                 │    │                 │
│  • Content      │    │  • Content      │    │  • Audio        │
│    Extraction   │    │    Processing   │    │    Generation   │
│  • UI/UX        │    │  • Audio        │    │  • Voice        │
│  • Audio        │    │    Management   │    │    Synthesis    │
│    Playback     │    │  • Database     │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+** and npm
- **Chrome Browser** (for extension testing)
- **Git** for version control
- **AWS Account** (for production deployment)

### Local Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/article-reader.git
   cd article-reader
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install

   # Create environment file
   cp .env.example .env

   # Edit .env with your configuration
   nano .env
   ```

3. **Environment Configuration**
   ```bash
   # backend/.env
   NODE_ENV=development
   PORT=3000
   DATABASE_URL=sqlite://./database.sqlite
   DEEPGRAM_API_KEY=your-deepgram-api-key-here
   ALLOWED_ORIGINS=chrome-extension://,http://localhost:3000
   ```

4. **Start the Backend**
   ```bash
   # Development mode (with hot reload)
   npm run dev

   # Or build and start
   npm run build
   npm start
   ```

5. **Chrome Extension Setup**
   ```bash
   # Open Chrome and go to chrome://extensions/
   # Enable "Developer mode"
   # Click "Load unpacked" and select the chrome-extension folder
   ```

6. **Test the Setup**
   - Backend API: http://localhost:3000/health
   - Extension: Click the extension icon on any article page
   - Test conversion: Try converting a news article to audio

## 📁 Project Structure

```
article-reader/
├── 📂 backend/                 # Node.js API server
│   ├── 📂 src/
│   │   ├── 📄 server.ts        # Express server setup
│   │   ├── 📄 database.ts      # Database configuration
│   │   ├── 📄 deepgram.ts      # AI text-to-speech service
│   │   └── 📄 routes/          # API endpoints
│   ├── 📄 package.json         # Dependencies and scripts
│   ├── 📄 tsconfig.json        # TypeScript configuration
│   └── 📄 Dockerfile           # Container configuration
├── 📂 chrome-extension/        # Chrome extension
│   ├── 📄 manifest.json        # Extension configuration
│   ├── 📄 background.js        # Service worker
│   ├── 📄 content.js           # Content script
│   ├── 📄 popup.html           # Extension popup UI
│   └── 📄 popup.js             # Popup functionality
├── 📂 aws-deployment/          # AWS deployment files
│   ├── 📄 cloudformation-*.yaml # Infrastructure as Code
│   ├── 📄 deploy-commands.sh   # Deployment scripts
│   └── 📄 README.md            # Deployment guide
└── 📄 README.md                # This file
```

## 🛠️ API Endpoints

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check endpoint |
| `POST` | `/api/convert` | Convert text to speech |
| `GET` | `/api/audio/:id` | Retrieve generated audio |
| `GET` | `/api/articles` | List saved articles |
| `DELETE` | `/api/articles/:id` | Delete saved article |

### Example API Usage

```javascript
// Convert text to speech
const response = await fetch('http://localhost:3000/api/convert', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    text: 'Your article content here...',
    title: 'Article Title',
    url: 'https://example.com/article'
  })
});

const { audioId, audioUrl } = await response.json();
```

## 🧪 Testing

### Backend Testing

```bash
cd backend

# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

### Extension Testing

1. **Load extension in Chrome**
   - Go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" → select `chrome-extension` folder

2. **Test on sample articles**
   - Visit any news website (e.g., BBC, CNN, Medium)
   - Click the extension icon
   - Test audio conversion and playback

3. **Debug extension**
   - Right-click extension icon → "Inspect popup"
   - Check browser console for errors
   - Use Chrome DevTools for debugging

## 🚀 Production Deployment

### AWS Free Tier Deployment

Deploy to AWS using 100% free tier services:

```bash
# Deploy infrastructure
./aws-deployment/deploy-commands.sh

# Or manually:
aws cloudformation create-stack \
  --stack-name article-reader \
  --template-body file://aws-deployment/cloudformation-simple.yaml \
  --parameters ParameterKey=KeyName,ParameterValue=your-key-name
```

**Cost**: $0/month (AWS Free Tier)
- EC2 t2.micro: 750 hours/month
- 30GB EBS storage
- Data transfer: 15GB/month

### Manual Deployment

1. **Server Setup**
   ```bash
   # On your server
   git clone https://github.com/yourusername/article-reader.git
   cd article-reader/backend
   npm install
   npm run build
   ```

2. **Environment Configuration**
   ```bash
   # Create production environment
   cat > .env.production << EOF
   NODE_ENV=production
   PORT=3000
   DATABASE_URL=sqlite:///opt/article-reader/database.sqlite
   DEEPGRAM_API_KEY=your-production-key
   ALLOWED_ORIGINS=https://your-domain.com,chrome-extension://
   EOF
   ```

3. **Process Management**
   ```bash
   # Install PM2
   npm install -g pm2

   # Start application
   pm2 start dist/server.js --name article-reader
   pm2 save
   pm2 startup
   ```

## 🌐 Chrome Extension Publishing

### Prepare for Publishing

1. **Update manifest.json**
   ```json
   {
     "name": "Article Reader - Text to Speech AI",
     "version": "1.0.0",
     "description": "Transform any article into high-quality audio using advanced AI"
   }
   ```

2. **Create store assets**
   - Icon: 128x128 PNG
   - Screenshots: 1280x800 PNG
   - Promotional images: 440x280 PNG

3. **Package extension**
   ```bash
   cd chrome-extension
   zip -r article-reader-extension.zip . -x "*.git*" "node_modules/*"
   ```

### Publishing Steps

1. **Developer Account**
   - Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/)
   - Pay $5 one-time registration fee

2. **Upload Extension**
   - Click "New Item"
   - Upload ZIP file
   - Fill out store listing

3. **Review Process**
   - Review time: 1-3 days
   - Common issues: Privacy policy, permissions
   - Updates: Usually auto-approved after first review

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment mode | `development` | No |
| `PORT` | Server port | `3000` | No |
| `DATABASE_URL` | Database connection | `sqlite://./database.sqlite` | No |
| `DEEPGRAM_API_KEY` | Deepgram API key | - | Yes |
| `ALLOWED_ORIGINS` | CORS allowed origins | `*` | No |

### Deepgram API Setup

1. **Create Account**
   - Go to [Deepgram Console](https://console.deepgram.com/)
   - Sign up for free account
   - Get $200 free credits

2. **Generate API Key**
   - Navigate to API Keys section
   - Create new key with TTS permissions
   - Copy key to your `.env` file

3. **Voice Configuration**
   ```javascript
   // In backend/src/deepgram.ts
   const voiceOptions = {
     model: 'aura-asteria-en',  // High-quality voice
     encoding: 'mp3',
     sample_rate: 24000
   };
   ```

## 🐛 Troubleshooting

### Common Issues

#### Backend Issues

**Issue**: `Error: Cannot find module 'sqlite3'`
```bash
# Solution: Rebuild native dependencies
npm rebuild sqlite3
```

**Issue**: `CORS error in browser`
```bash
# Solution: Check ALLOWED_ORIGINS in .env
ALLOWED_ORIGINS=chrome-extension://,http://localhost:3000
```

**Issue**: `Deepgram API error`
```bash
# Solution: Verify API key and credits
curl -H "Authorization: Token YOUR_API_KEY" \
     https://api.deepgram.com/v1/projects
```

#### Extension Issues

**Issue**: Extension not loading
- Check `chrome://extensions/` for errors
- Verify manifest.json syntax
- Reload extension after changes

**Issue**: Content script not working
- Check website's Content Security Policy
- Verify permissions in manifest.json
- Test on different websites

**Issue**: Audio not playing
- Check browser audio permissions
- Verify backend API is running
- Check network requests in DevTools

### Debug Mode

Enable debug logging:

```bash
# Backend debug mode
DEBUG=article-reader:* npm run dev

# Extension debug mode
# Open DevTools → Console → Enable verbose logging
```

## 📊 Performance

### Benchmarks

- **Text Processing**: ~100ms for 1000 words
- **Audio Generation**: ~2-5 seconds for 1000 words
- **Memory Usage**: ~50MB backend, ~5MB extension
- **Storage**: ~1MB per 10-minute audio file

### Optimization Tips

1. **Backend Performance**
   ```javascript
   // Enable compression
   app.use(compression());

   // Cache static files
   app.use(express.static('public', { maxAge: '1d' }));
   ```

2. **Extension Performance**
   ```javascript
   // Lazy load content scripts
   chrome.scripting.executeScript({
     target: { tabId },
     files: ['content.js']
   });
   ```

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Workflow

1. **Fork the repository**
2. **Create feature branch**
   ```bash
   git checkout -b feature/amazing-feature
   ```
3. **Make changes and test**
4. **Commit with conventional commits**
   ```bash
   git commit -m "feat: add amazing feature"
   ```
5. **Push and create PR**

### Code Style

- **TypeScript** for backend
- **ESLint + Prettier** for formatting
- **Conventional Commits** for commit messages
- **Jest** for testing

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Deepgram** - AI-powered speech synthesis
- **Chrome Extensions API** - Browser integration
- **Node.js Community** - Backend framework
- **AWS** - Cloud infrastructure

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/article-reader/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/article-reader/discussions)
- **Email**: support@article-reader.com

---

**Made with ❤️ for better accessibility and learning**
