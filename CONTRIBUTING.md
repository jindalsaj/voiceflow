# 🤝 Contributing to Article Reader

Thank you for your interest in contributing to Article Reader! This document provides guidelines and information for contributors.

## 🚀 Quick Start

1. **Fork the repository**
2. **Clone your fork**
   ```bash
   git clone https://github.com/yourusername/article-reader.git
   cd article-reader
   ```
3. **Set up development environment**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your configuration
   npm run dev
   ```

## 🛠️ Development Guidelines

### Code Style

- **TypeScript** for all backend code
- **ESLint + Prettier** for code formatting
- **Conventional Commits** for commit messages
- **Jest** for testing

### Commit Message Format

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

**Examples:**
```bash
feat(extension): add audio playback controls
fix(backend): resolve CORS issue with Chrome extension
docs(readme): update installation instructions
```

### Branch Naming

- `feature/description` - New features
- `fix/description` - Bug fixes
- `docs/description` - Documentation updates
- `refactor/description` - Code refactoring

## 🧪 Testing

### Backend Tests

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

1. Load extension in Chrome developer mode
2. Test on various websites
3. Check console for errors
4. Verify audio playback functionality

## 📝 Pull Request Process

1. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Write clean, documented code
   - Add tests for new functionality
   - Update documentation as needed

3. **Test your changes**
   ```bash
   npm test
   npm run lint
   npm run build
   ```

4. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add your feature description"
   ```

5. **Push to your fork**
   ```bash
   git push origin feature/your-feature-name
   ```

6. **Create a Pull Request**
   - Use a clear, descriptive title
   - Provide detailed description of changes
   - Reference any related issues
   - Include screenshots for UI changes

## 🐛 Bug Reports

When reporting bugs, please include:

- **Environment details** (OS, browser, Node.js version)
- **Steps to reproduce** the issue
- **Expected behavior**
- **Actual behavior**
- **Screenshots** (if applicable)
- **Console logs** or error messages

## 💡 Feature Requests

For feature requests, please provide:

- **Clear description** of the feature
- **Use case** and motivation
- **Proposed implementation** (if you have ideas)
- **Alternatives considered**

## 🏗️ Architecture Overview

### Backend Structure
```
backend/src/
├── server.ts          # Express server setup
├── database.ts        # Database configuration
├── deepgram.ts        # AI text-to-speech service
└── routes/            # API endpoints
    ├── convert.ts     # Text-to-speech conversion
    ├── articles.ts    # Article management
    └── health.ts      # Health check
```

### Extension Structure
```
chrome-extension/
├── manifest.json      # Extension configuration
├── background.js      # Service worker
├── content.js         # Content script
├── popup.html         # Extension popup UI
└── popup.js           # Popup functionality
```

## 🔧 Development Setup

### Prerequisites

- Node.js 18+
- Chrome browser
- Git
- Code editor (VS Code recommended)

### Environment Setup

1. **Backend Environment**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your Deepgram API key
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```

4. **Load Chrome Extension**
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `chrome-extension` folder

## 📚 Resources

- [Chrome Extension Documentation](https://developer.chrome.com/docs/extensions/)
- [Deepgram API Documentation](https://developers.deepgram.com/)
- [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

## 🎯 Areas for Contribution

We welcome contributions in these areas:

### High Priority
- **Performance optimizations**
- **Error handling improvements**
- **Test coverage expansion**
- **Documentation updates**

### Medium Priority
- **New voice options**
- **UI/UX improvements**
- **Accessibility features**
- **Internationalization**

### Low Priority
- **Code refactoring**
- **Development tooling**
- **CI/CD improvements**

## 🤔 Questions?

If you have questions about contributing:

- Check existing [Issues](https://github.com/yourusername/article-reader/issues)
- Start a [Discussion](https://github.com/yourusername/article-reader/discussions)
- Reach out to maintainers

## 📄 License

By contributing to Article Reader, you agree that your contributions will be licensed under the MIT License.

---

**Thank you for contributing to Article Reader! 🎉**
