# Claude History Viewer

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Claude History Viewer" width="800">
</p>

<p align="center">
  <strong>A beautiful, privacy-first viewer for your Claude conversation history</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#screenshots">Screenshots</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="SETUP.md">Setup Guide</a> •
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License">
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome">
  <img src="https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg" alt="Node Version">
</p>

---

## Why Claude History Viewer?

Your conversations with Claude contain valuable insights, code snippets, creative writing, and problem-solving sessions. But Claude's export gives you a massive JSON file that's nearly impossible to navigate.

**Claude History Viewer** transforms that export into a searchable, browsable archive — all running locally in your browser with **zero data sent to any server**.

## Features

✨ **Privacy First** — All data stays on your device. Uses IndexedDB for local storage.

🔍 **Powerful Search** — Full-text search across all conversations with regex support.

📊 **Statistics Dashboard** — Visualize your Claude usage patterns over time.

🧠 **Memory Viewer** — Browse Claude's memories about you.

⚡ **Blazing Fast** — IndexedDB enables instant loading, even with thousands of conversations.

📱 **Responsive Design** — Works on desktop, tablet, and mobile.

🌙 **Dark Mode** — Easy on the eyes, matching Claude's aesthetic.

## Screenshots

<details>
<summary>📸 Click to view screenshots</summary>

### Conversation Browser

![Conversation Browser](docs/screenshots/conversation-browser.png)

### Chat View with Search

![Chat View](docs/screenshots/chat-view.png)

### Statistics Dashboard

![Statistics](docs/screenshots/stats-dashboard.png)

### Memory Viewer

![Memories](docs/screenshots/memories.png)

</details>

## Quick Start

### 1. Export Your Claude Data

1. Go to [claude.ai](https://claude.ai)
2. Click your profile icon → **Settings**
3. Scroll to **Account** → Click **Export Data**
4. Wait for the email with your download link
5. Download and unzip the export

You'll get files like:

```
claude-export/
├── conversations.json    # Your conversations (required)
├── memories.json         # Claude's memories (optional)
└── ...
```

### 2. Set Up the Viewer

```bash
# Clone the repository
git clone https://github.com/jorrikklijnsma/claude-history-viewer.git
cd claude-history-viewer

# Install dependencies
npm install

# Copy your Claude export files
mkdir -p data
cp ~/Downloads/claude-export/conversations.json ./data/
cp ~/Downloads/claude-export/memories.json ./data/  # optional

# Run the ETL pipeline to process your data
npm run etl

# Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and enjoy!

### 3. First Load

On first load, the app imports your data into IndexedDB. This happens once and enables instant loading afterwards.

## Tech Stack

| Technology | Purpose |
|------------|---------|
| [React 18](https://react.dev) | UI framework |
| [TypeScript](https://www.typescriptlang.org) | Type safety |
| [Vite](https://vitejs.dev) | Build tool |
| [Tailwind CSS](https://tailwindcss.com) | Styling |
| [Dexie.js](https://dexie.org) | IndexedDB wrapper |
| [Zustand](https://zustand-demo.pmnd.rs) | State management |
| [Recharts](https://recharts.org) | Charts & visualizations |
| [React Router](https://reactrouter.com) | Routing |

## Project Structure

```
claude-history-viewer/
├── data/                    # Your Claude export (gitignored)
├── etl/                     # Data processing scripts
│   ├── etl-1-split-conversations.js
│   ├── etl-2-process-memories.js
│   └── etl-3-generate-stats.js
├── public/data/             # Processed data (gitignored)
├── src/
│   ├── components/          # React components
│   ├── lib/                 # Database & utilities
│   ├── store/               # Zustand store
│   └── types/               # TypeScript types
├── docs/                    # Documentation & screenshots
└── ...config files
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run etl` | Process Claude export files |
| `npm run lint` | Run ESLint |
| `npm run format` | Format code with Prettier |

## Roadmap

- [ ] Virtual scrolling for very long conversations
- [ ] Export individual conversations
- [ ] Conversation tagging & favorites
- [ ] Advanced filters (date range, message count)
- [ ] Standalone desktop app (macOS, Windows, Linux)
- [ ] Import new exports (incremental update)

## Privacy & Security

- **100% Local** — No data leaves your machine
- **No Analytics** — No tracking, no telemetry
- **No Backend** — Pure static frontend
- **Open Source** — Audit the code yourself

Your conversation history stays in your browser's IndexedDB storage.

## Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) for details.

## License

MIT License — see [LICENSE](LICENSE) for details.

## Acknowledgments

- Built for the Claude community
- Inspired by the need to search through years of AI conversations
- Thanks to Anthropic for providing data export functionality

---

<p align="center">
  Made with ❤️ for Claude users everywhere
</p>