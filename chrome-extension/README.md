# Article Reader Chrome Extension

A Chrome extension that converts web articles to speech with one click, featuring smart content extraction and AI-powered summarization.

## Features

- **One-Click Reading**: Start reading any article with a single click
- **Smart Content Extraction**: Automatically identifies and extracts main article content
- **High-Quality TTS**: Powered by Deepgram Aura voices for natural-sounding speech
- **Text Highlighting**: Visual feedback showing currently spoken text
- **AI Summarization**: Generate article summaries using Hugging Face AI
- **Customizable Settings**: Choose voice, speed, and summary preferences
- **Keyboard Shortcuts**: Quick access with Ctrl+Shift+R

## Installation

### Development Installation

1. **Clone or download** this extension folder
2. **Start the backend server** (see backend README)
3. **Open Chrome** and navigate to `chrome://extensions/`
4. **Enable Developer mode** (toggle in top right)
5. **Click "Load unpacked"** and select the `chrome-extension` folder
6. **Pin the extension** to your toolbar for easy access

### Production Installation

The extension will be available on the Chrome Web Store once published.

## Usage

### Quick Start

1. **Navigate** to any article or blog post
2. **Click** the Article Reader extension icon
3. **Press "Start Reading"** or use keyboard shortcut `Ctrl+Shift+R`
4. **Enjoy** hands-free article consumption!

### Features

#### Audio Controls
- **Play/Pause**: Control playback
- **Stop**: Stop and reset to beginning
- **Speed Control**: Adjust reading speed (0.5x to 2.0x)
- **Progress Tracking**: Visual progress bar and time display

#### Voice Options
Choose from 12 high-quality Deepgram Aura voices:
- **Female**: Asteria, Luna, Stella, Athena, Hera
- **Male**: Orion, Arcas, Perseus, Angus, Orpheus, Helios, Zeus

#### Smart Features
- **Auto-Summary**: Automatically generate article summaries
- **Text Highlighting**: Follow along with visual text highlighting
- **Content Detection**: Works on most news sites, blogs, and articles

### Keyboard Shortcuts

- `Ctrl + Shift + R` - Start/Stop reading
- `Space` - Play/Pause (when audio controls are visible)

## Settings

Access settings through:
1. **Extension popup** → Settings button (⚙️)
2. **Chrome Extensions page** → Article Reader → Options

### Available Settings

- **Voice Selection**: Choose your preferred voice
- **Reading Speed**: Adjust playback speed
- **Summary Length**: Short, Medium, or Long summaries
- **Auto-Summarize**: Automatically generate summaries
- **Text Highlighting**: Enable/disable text highlighting

## Supported Websites

The extension works on most websites with article content, including:

- News sites (CNN, BBC, Reuters, etc.)
- Blogs and personal websites
- Medium articles
- Wikipedia pages
- Documentation sites
- Academic papers
- And many more!

## Technical Requirements

- **Chrome Browser**: Version 88 or higher
- **Backend Server**: Must be running on localhost:3000
- **Internet Connection**: Required for TTS and summarization

## Privacy & Security

- **No Data Storage**: Article content is not permanently stored
- **Local Processing**: Content extraction happens locally when possible
- **Secure Communication**: All API calls use HTTPS
- **No Tracking**: We don't track your reading habits

## Troubleshooting

### Common Issues

**Extension not working on a page:**
- Check if the page has readable article content
- Try refreshing the page
- Ensure the backend server is running

**No audio playback:**
- Check your system volume
- Verify the backend server is accessible
- Try a different voice in settings

**Content extraction fails:**
- Some sites may block content extraction
- Try copying text manually if needed
- Report problematic sites for improvement

**Settings not saving:**
- Check Chrome storage permissions
- Try disabling and re-enabling the extension

### Getting Help

1. **Check the console**: Open Developer Tools → Console for error messages
2. **Restart the extension**: Disable and re-enable in chrome://extensions/
3. **Restart the backend**: Stop and restart the backend server
4. **Report issues**: Use the feedback option in extension settings

## Development

### File Structure

```
chrome-extension/
├── manifest.json          # Extension configuration
├── background.js          # Service worker
├── content.js            # Content script
├── content.css           # Content script styles
├── popup/               # Extension popup
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── options/             # Settings page
│   ├── options.html
│   ├── options.css
│   └── options.js
└── assets/              # Icons and images
    └── icons/
```

### Key Components

- **Background Script**: Handles API communication and state management
- **Content Script**: Manages page content extraction and audio playback
- **Popup Interface**: Quick controls and settings
- **Options Page**: Detailed settings and preferences

## Version History

### v1.0.0 (Current)
- Initial release
- Basic TTS functionality
- Content extraction
- AI summarization
- Voice selection
- Speed control
- Text highlighting

## License

This project is licensed under the MIT License.

## Credits

- **TTS**: Powered by Deepgram Aura
- **AI Summarization**: Powered by Hugging Face
- **Content Extraction**: Mozilla Readability
- **Icons**: Custom designed for Article Reader
