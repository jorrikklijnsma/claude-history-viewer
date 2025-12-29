# Setup Guide

Complete instructions for setting up Claude History Viewer.

## Prerequisites

- **Node.js** 18.0.0 or higher
- **npm** 9.0.0 or higher
- A Claude data export (see below)

## Step 1: Export Your Claude Data

### How to Export

1. Log in to [claude.ai](https://claude.ai)
2. Click your **profile icon** in the bottom-left corner
3. Select **Settings**
4. Go to the **Account** section
5. Click **Export Data**
6. Confirm the export request

### What You'll Receive

Anthropic will email you a download link (usually within a few hours). The export contains:

| File | Description | Required |
|------|-------------|----------|
| `conversations.json` | All your conversations and messages | ✅ Yes |
| `memories.json` | Claude's memories about you | Optional |
| `projects.json` | Project metadata | Not used |
| Other files | Various metadata | Not used |

### Export File Sizes

Typical sizes based on usage:

- Light user: 5-20 MB
- Regular user: 20-100 MB
- Heavy user: 100-500 MB

## Step 2: Clone & Install

```bash
# Clone the repository
git clone https://github.com/jorrikklijnsma/claude-history-viewer.git
cd claude-history-viewer

# Install dependencies
npm install
```

## Step 3: Add Your Data

```bash
# Create the data directory
mkdir -p data

# Copy your export files
cp /path/to/your/export/conversations.json ./data/
cp /path/to/your/export/memories.json ./data/  # optional
```

### Directory Structure After This Step

```
claude-history-viewer/
├── data/
│   ├── conversations.json    ← Your main export
│   └── memories.json         ← Optional
├── etl/
├── src/
└── ...
```

## Step 4: Process Your Data (ETL)

The ETL (Extract, Transform, Load) pipeline processes your raw export into optimized files:

```bash
npm run etl
```

This runs three scripts:

1. **Split conversations** — Creates individual JSON files per conversation
2. **Process memories** — Formats memories for the UI
3. **Generate stats** — Pre-computes statistics

### ETL Output

```
public/data/
├── index.json              # Conversation manifest
├── stats.json              # Pre-computed statistics
├── memories.json           # Formatted memories
└── conversations/
    ├── uuid-1.json
    ├── uuid-2.json
    └── ... (one per conversation)
```

### Troubleshooting ETL

**"Cannot find module" error:**

```bash
# Make sure you're in the project root
cd claude-history-viewer
npm run etl
```

**"ENOENT: no such file" error:**

```bash
# Ensure data files exist
ls -la data/
# Should show conversations.json
```

**Memory issues with large exports:**

```bash
# Increase Node.js memory limit
NODE_OPTIONS="--max-old-space-size=4096" npm run etl
```

## Step 5: Start the App

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### First Load

On first load, the app imports data into IndexedDB:

1. You'll see a progress bar
2. This takes 30 seconds to a few minutes depending on data size
3. **This only happens once** — subsequent loads are instant

## Step 6: Build for Production (Optional)

```bash
# Build optimized production version
npm run build

# Preview the build
npm run preview
```

The built files will be in `dist/`. You can deploy these to any static hosting.

## Updating Your Data

When you get a new Claude export:

```bash
# Replace data files
cp /path/to/new/export/conversations.json ./data/
cp /path/to/new/export/memories.json ./data/

# Re-run ETL
npm run etl

# In the app, click "Re-import" on the home page
# Or clear your browser's IndexedDB for this site
```

## Configuration

### Environment Variables

Currently none required. The app runs entirely in the browser.

### Customization

**Change theme colors:**
Edit `tailwind.config.js`:

```js
theme: {
  extend: {
    colors: {
      claude: {
        orange: '#d97706',  // Change accent color
        // ...
      }
    }
  }
}
```

## Hosting Options

### Local Only (Default)

Just run `npm run dev` when you want to use it.

### Self-Hosted Static Site

Build and deploy to:

- GitHub Pages
- Netlify
- Vercel
- Any static file server

**Note:** Your data is still stored in the browser, not on the server.

### Docker (Coming Soon)

Docker support is on the roadmap.

## FAQ

### Is my data sent anywhere?

**No.** Everything runs locally in your browser. The app is a static site with no backend.

### Why IndexedDB?

IndexedDB enables fast queries across thousands of conversations without loading everything into memory.

### Can I use this offline?

Yes, once the initial load is complete. The app and data are stored locally.

### How do I clear my data?

1. Open browser DevTools (F12)
2. Go to Application → Storage → IndexedDB
3. Delete `claude-history` database

### The app is slow on first load

This is normal for large exports. The progress bar shows import status. Subsequent loads will
