# Screenshot Guide

This guide helps you capture screenshots for the repository.

## Required Screenshots

Place all screenshots in `docs/screenshots/`:

| Filename | Description | Dimensions |
|----------|-------------|------------|
| `hero.png` | Main hero image for README | 1600×900 |
| `conversation-browser.png` | Home page with sidebar | 1400×800 |
| `chat-view.png` | Chat view with search open | 1400×800 |
| `stats-dashboard.png` | Statistics page | 1400×900 |
| `memories.png` | Memory viewer | 1400×800 |

## How to Capture

### macOS

1. Open the app at full size
2. Press `Cmd + Shift + 4`
3. Press `Space` to capture window
4. Click on the browser window

Or use the Screenshot app (`Cmd + Shift + 5`) for more control.

### Browser DevTools

1. Open DevTools (`F12` or `Cmd + Option + I`)
2. Click the device toolbar icon (or `Cmd + Shift + M`)
3. Set a custom resolution (e.g., 1400×800)
4. Click the three dots menu → "Capture screenshot"

### Tips

- Use **sample data** that doesn't contain sensitive information
- Ensure the UI shows **interesting content** (not empty states)
- Capture in **dark mode** (default theme)
- Remove any **personal identifiers** from visible text

## Creating the Hero Image

The hero image should be visually striking:

1. Capture the main interface
2. Optionally add a subtle shadow or browser frame
3. Consider showing multiple views in a composite
4. Keep file size reasonable (<500KB)

Tools:

- [Figma](https://figma.com) - Free design tool
- [CleanShot X](https://cleanshot.com) - macOS screenshot tool
- [Screenshot.rocks](https://screenshot.rocks) - Add device frames

## Optimizing Images

Before committing, optimize screenshots:

```bash
# Using ImageOptim (macOS)
imageoptim docs/screenshots/*.png

# Using pngquant (cross-platform)
pngquant --force --quality=65-80 docs/screenshots/*.png
```

## Folder Structure

```
docs/
├── screenshots/
│   ├── hero.png
│   ├── conversation-browser.png
│   ├── chat-view.png
│   ├── stats-dashboard.png
│   └── memories.png
└── SCREENSHOTS.md
```

## Placeholder Images

If you don't have screenshots yet, you can create placeholders:

```bash
# Create placeholder directory
mkdir -p docs/screenshots

# Create placeholder files (update README to note these are placeholders)
echo "TODO: Add screenshot" > docs/screenshots/.gitkeep
```

Then update the README to use placeholder badges or remove image references until real screenshots are available.
