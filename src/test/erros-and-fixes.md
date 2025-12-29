## Test Errors & Fixes Summary

### 1. TypeScript error: `Property 'timeout' is missing in type 'Promise<unknown>' but required in type 'PromiseExtended<unknown>'`

**Fix:** Instead of mocking `db.conversations.toArray` directly with `vi.fn()`, create separate mock functions and have the mock module return those functions.

### 2. `Found multiple elements with the text: 0`

**Fix:** Instead of `screen.getByText("0")`, find a unique label first (e.g., "Conversations"), then navigate to its parent container and assert on that container's text content.

### 3. `toHaveTextContent()` failing - received only "Conversations" instead of "0"

**Fix:** `.closest("div")` was too narrow; use `.closest(".bg-claude-bg-secondary")` to get the full stat card container that includes both the label and value.

### 4. `Found multiple elements with the text: 1`

**Fix:** Same as #2 - scope queries to a specific container first rather than searching globally for numeric values.

### 5. `toHaveTextContent("2")` failing - received only "Your messages"

**Fix:** The count is a sibling element, not a parent. Use `.parentElement` to go up, then `.querySelector(".text-3xl")` to find the sibling count div.

### 6. `toHaveClass("bg-claude-bg-tertiary")` failing - useParams() returning undefined

**Fix:** Wildcard routes (`/*`) don't extract URL parameters. Use explicit route patterns with named params (e.g., `/chat/:uuid`) so `useParams()` can populate values correctly.

### 7. `Unable to find an element with the role "status"` - Lucide icons have no ARIA roles

**Fix:** Lucide React icons render as plain SVGs without accessibility roles. Instead of `screen.getByRole("status")`, use `container.querySelector(".animate-spin")` to find the spinner by its CSS class. Alternatively, use `.lucide-check` or `.lucide-copy` class names that Lucide adds to its icons.

### 8. Timestamp test failing due to timezone differences

**Fix:** Don't test for exact timestamp strings like `"Jun 15, 2:30 PM"`. Use regex patterns instead: `/Jun 15, \d{1,2}:\d{2} [AP]M/` to match any valid time on that date regardless of test runner timezone.

### 9. `navigator.clipboard.writeText` mock not being called

**Fix:** Global mocks with `Object.assign(navigator, {...})` or top-level `vi.stubGlobal()` don't reliably override `navigator.clipboard`. Instead, mock it **inside each test** before rendering.
---

## Key Lessons

- **Never search globally for generic values** (numbers, common words) - always scope to a container first.
- **Understand the DOM structure** before writing selectors - use `.parentElement`, `.closest()`, and `.querySelector()` appropriately.
- **Dexie mocks need plain promises** - wrap mock functions to avoid `PromiseExtended` type requirements.
- **React Router params need explicit routes** - wildcard routes don't populate `useParams()`; define routes with `:paramName` syntax.
- **Third-party icons lack ARIA roles** - Lucide and similar icon libraries render plain SVGs; query by class name (`.lucide-copy`, `.lucide-check`) or wrap with accessible elements if needed.
- **Timestamps are timezone-sensitive** - use regex patterns for date/time assertions to avoid CI/local environment mismatches.
- **Browser API mocks (clipboard, etc.) need per-test setup** - mock inside individual tests with `Object.defineProperty` rather than global setup, especially for APIs that are read-only or have complex prototypes.