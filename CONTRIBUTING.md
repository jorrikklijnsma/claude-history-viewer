# Contributing to Claude History Viewer

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing.

## Code of Conduct

Be kind, respectful, and constructive. We're all here to build something useful together.

## How to Contribute

### Reporting Bugs

1. **Search existing issues** to avoid duplicates
2. **Create a new issue** with:
   - Clear, descriptive title
   - Steps to reproduce
   - Expected vs actual behavior
   - Browser and OS information
   - Screenshots if applicable

### Suggesting Features

1. **Search existing issues** for similar suggestions
2. **Create a feature request** with:
   - Clear description of the feature
   - Use case / why it's needed
   - Possible implementation approach (optional)

### Submitting Code

#### Setup Development Environment

```bash
# Fork and clone
git clone https://github.com/jorrikklijnsma/claude-history-viewer.git
cd claude-history-viewer

# Install dependencies
npm install

# Create sample data for development
mkdir -p data
# Add your conversations.json or create test data

# Run ETL
npm run etl

# Start dev server
npm run dev
```

#### Development Workflow

1. **Create a branch**

   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/bug-description
   ```

2. **Make your changes**
   - Follow the code style (enforced by ESLint/Prettier)
   - Add tests if applicable
   - Update documentation if needed

3. **Test your changes**

   ```bash
   npm run lint        # Check for linting errors
   npm run format      # Format code
   npm run build       # Ensure it builds
   ```

4. **Commit with clear messages**

   ```bash
   git commit -m "feat: add conversation export feature"
   git commit -m "fix: resolve search highlighting issue"
   git commit -m "docs: update setup instructions"
   ```

   Follow [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat:` New feature
   - `fix:` Bug fix
   - `docs:` Documentation
   - `style:` Formatting (no code change)
   - `refactor:` Code restructuring
   - `test:` Adding tests
   - `chore:` Maintenance

5. **Push and create PR**

   ```bash
   git push origin feature/your-feature-name
   ```

   Then open a Pull Request on GitHub.

#### Pull Request Guidelines

- **Title**: Clear, descriptive summary
- **Description**: Explain what and why
- **Screenshots**: For UI changes
- **Testing**: Describe how you tested
- **Breaking changes**: Note if any

## Code Style

### TypeScript

```typescript
// Use explicit types
function processMessage(message: Message): ProcessedMessage {
  // ...
}

// Prefer const over let
const messages = await loadMessages();

// Use optional chaining
const preview = message?.content?.slice(0, 100);
```

### React Components

```tsx
// Use functional components with TypeScript
interface MessageBubbleProps {
  message: Message;
  highlight?: boolean;
}

export default function MessageBubble({ message, highlight = false }: MessageBubbleProps) {
  // Hooks at the top
  const [expanded, setExpanded] = useState(false);
  
  // Early returns for edge cases
  if (!message.text) {
    return <EmptyMessage />;
  }
  
  // Main render
  return (
    <div className={clsx('message', highlight && 'highlighted')}>
      {/* ... */}
    </div>
  );
}
```

### CSS / Tailwind

```tsx
// Use Tailwind utilities
<div className="flex items-center gap-2 p-4 bg-claude-bg-secondary rounded-xl">

// Group related classes
<button className={clsx(
  // Layout
  'flex items-center gap-2',
  // Spacing
  'px-4 py-2',
  // Colors
  'bg-claude-orange text-white',
  // Interactive
  'hover:bg-claude-orange/90 transition-colors',
  // Conditional
  isActive && 'ring-2 ring-offset-2'
)}>
```

### File Organization

```
src/
├── components/
│   ├── layout/           # App shell components
│   ├── conversation/     # Chat-related components
│   ├── stats/           # Statistics components
│   └── memories/        # Memory viewer components
├── lib/                 # Utilities and database
├── store/               # Zustand store
├── types/               # TypeScript type definitions
└── hooks/               # Custom React hooks (if any)
```

## Testing

Currently, the project doesn't have automated tests. Contributions to add testing are welcome!

Suggested testing stack:

- [Vitest](https://vitest.dev/) for unit tests
- [React Testing Library](https://testing-library.com/react) for component tests
- [Playwright](https://playwright.dev/) for E2E tests

## Documentation

- Update `README.md` for user-facing changes
- Update `SETUP.md` for installation/config changes
- Add JSDoc comments for complex functions
- Update this file for contribution process changes

## Questions?

- Open a [Discussion](https://github.com/jorrikklijnsma/claude-history-viewer/discussions) for general questions
- Open an [Issue](https://github.com/jorrikklijnsma/claude-history-viewer/issues) for bugs or features

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing! 🎉
