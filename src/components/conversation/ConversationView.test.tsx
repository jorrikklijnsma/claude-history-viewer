import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ConversationView from "./ConversationView";
import { useAppStore } from "@/store/appStore";
import type { ConversationRecord, MessageRecord } from "@/lib/database";

// Mock the MessageBubble component to simplify testing
vi.mock("./MessageBubble", () => ({
  default: ({
    message,
    highlight,
    isCurrentMatch,
    index,
  }: {
    message: MessageRecord;
    highlight: boolean;
    isCurrentMatch: boolean;
    index: number;
  }) => (
    <div
      data-testid={`message-${index}`}
      data-highlight={highlight}
      data-current-match={isCurrentMatch}
      data-sender={message.sender}
    >
      {message.text}
    </div>
  ),
}));

// Test data factories
function createConversation(
  overrides: Partial<ConversationRecord> = {},
): ConversationRecord {
  return {
    uuid: "test-conv-1",
    name: "Test Conversation",
    summary: "A conversation about testing",
    preview: "Hello there",
    created_at: "2024-06-15T14:30:00Z",
    updated_at: "2024-06-15T16:45:00Z",
    message_count: 10,
    human_messages: 5,
    assistant_messages: 5,
    word_count: 500,
    ...overrides,
  };
}

function createMessage(overrides: Partial<MessageRecord> = {}): MessageRecord {
  return {
    uuid: `msg-${Math.random().toString(36).slice(2, 9)}`,
    conversation_uuid: "test-conv-1",
    index: 0,
    sender: "human",
    text: "Test message content",
    created_at: "2024-06-15T14:30:00Z",
    updated_at: "2024-06-15T14:30:00Z",
    ...overrides,
  };
}

// Helper to render with router
function renderWithRouter(uuid: string = "test-conv-1") {
  return render(
    <MemoryRouter initialEntries={[`/chat/${uuid}`]}>
      <Routes>
        <Route path="/chat/:uuid" element={<ConversationView />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ConversationView", () => {
  const mockLoadConversation = vi.fn();
  const mockLoadMoreMessages = vi.fn();
  const mockLoadAllMessages = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    // Reset store with mocked actions
    useAppStore.setState({
      activeConversationMeta: null,
      activeMessages: [],
      activeMessagesTotal: 0,
      activeMessagesLoading: false,
      loadedMessageRange: { start: 0, end: 0 },
      loadConversation: mockLoadConversation,
      loadMoreMessages: mockLoadMoreMessages,
      loadAllMessages: mockLoadAllMessages,
    });
  });

  describe("loading states", () => {
    it("shows loading spinner when loading with no conversation", () => {
      useAppStore.setState({
        activeConversationMeta: null,
        activeMessagesLoading: true,
      });

      const { container } = renderWithRouter();

      expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    });

    it("shows 'not found' when no conversation and not loading", () => {
      useAppStore.setState({
        activeConversationMeta: null,
        activeMessagesLoading: false,
      });

      renderWithRouter();

      expect(screen.getByText("Conversation not found")).toBeInTheDocument();
    });

    it("calls loadConversation with uuid from route params", () => {
      renderWithRouter("my-conversation-id");

      expect(mockLoadConversation).toHaveBeenCalledWith("my-conversation-id");
    });
  });

  describe("conversation display", () => {
    beforeEach(() => {
      const conv = createConversation({ name: "My Test Chat" });
      const messages = [
        createMessage({ index: 0, text: "Hello", sender: "human" }),
        createMessage({ index: 1, text: "Hi there!", sender: "assistant" }),
        createMessage({ index: 2, text: "How are you?", sender: "human" }),
      ];

      useAppStore.setState({
        activeConversationMeta: conv,
        activeMessages: messages,
        activeMessagesTotal: 3,
        loadedMessageRange: { start: 0, end: 3 },
      });
    });

    it("displays conversation name in header", () => {
      renderWithRouter();

      expect(screen.getByText("My Test Chat")).toBeInTheDocument();
    });

    it("displays message count", () => {
      renderWithRouter();

      expect(screen.getByText("3 messages")).toBeInTheDocument();
    });

    it("renders all messages", () => {
      renderWithRouter();

      expect(screen.getByTestId("message-0")).toHaveTextContent("Hello");
      expect(screen.getByTestId("message-1")).toHaveTextContent("Hi there!");
      expect(screen.getByTestId("message-2")).toHaveTextContent("How are you?");
    });

    it("shows 'Untitled' for conversations without name", () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ name: "" }),
      });

      renderWithRouter();

      expect(screen.getByText("Untitled")).toBeInTheDocument();
    });
  });

  describe("partial load indicator", () => {
    it("shows partial message count when not all messages loaded", () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ message_count: 500 }),
        activeMessages: Array.from({ length: 100 }, (_, i) =>
          createMessage({ index: i }),
        ),
        activeMessagesTotal: 500,
        loadedMessageRange: { start: 0, end: 100 },
      });

      renderWithRouter();

      expect(screen.getByText("100/500 messages")).toBeInTheDocument();
    });

    it("shows 'Load all messages' button when partially loaded", () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ message_count: 500 }),
        activeMessages: Array.from({ length: 100 }, (_, i) =>
          createMessage({ index: i }),
        ),
        activeMessagesTotal: 500,
        loadedMessageRange: { start: 0, end: 100 },
      });

      renderWithRouter();

      expect(screen.getByText("Load all messages")).toBeInTheDocument();
      expect(
        screen.getByText("Showing 100 of 500 messages"),
      ).toBeInTheDocument();
    });

    it("calls loadAllMessages when button clicked", async () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ message_count: 500 }),
        activeMessages: Array.from({ length: 100 }, (_, i) =>
          createMessage({ index: i }),
        ),
        activeMessagesTotal: 500,
        loadedMessageRange: { start: 0, end: 100 },
      });

      renderWithRouter();

      await userEvent.click(screen.getByText("Load all messages"));

      expect(mockLoadAllMessages).toHaveBeenCalled();
    });

    it("does not show load button when all messages loaded", () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ message_count: 10 }),
        activeMessages: Array.from({ length: 10 }, (_, i) =>
          createMessage({ index: i }),
        ),
        activeMessagesTotal: 10,
        loadedMessageRange: { start: 0, end: 10 },
      });

      renderWithRouter();

      expect(screen.queryByText("Load all messages")).not.toBeInTheDocument();
    });
  });

  describe("info panel", () => {
    beforeEach(() => {
      useAppStore.setState({
        activeConversationMeta: createConversation({
          summary: "This is a test summary",
        }),
        activeMessages: [
          createMessage({ index: 0, created_at: "2024-06-15T10:00:00Z" }),
          createMessage({ index: 1, created_at: "2024-06-15T14:30:00Z" }),
        ],
        activeMessagesTotal: 2,
        loadedMessageRange: { start: 0, end: 2 },
      });
    });

    it("toggles info panel when info button clicked", async () => {
      renderWithRouter();

      // Info panel should be hidden initially
      expect(
        screen.queryByText("This is a test summary"),
      ).not.toBeInTheDocument();

      // Click info button
      await userEvent.click(screen.getByTitle("Conversation info"));

      // Info panel should be visible - summary is rendered via ReactMarkdown so check for partial text
      await waitFor(() => {
        expect(screen.getByText(/test summary/)).toBeInTheDocument();
      });

      // Click again to hide
      await userEvent.click(screen.getByTitle("Conversation info"));

      await waitFor(() => {
        expect(screen.queryByText(/test summary/)).not.toBeInTheDocument();
      });
    });

    it("displays conversation dates", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Conversation info"));

      expect(screen.getByText("Started Jun 15, 2024")).toBeInTheDocument();
      // Use regex for time to handle timezone differences
      expect(
        screen.getByText(/Last: Jun 15, 2024 \d{1,2}:\d{2} [AP]M/),
      ).toBeInTheDocument();
    });
  });

  describe("search functionality", () => {
    beforeEach(() => {
      useAppStore.setState({
        activeConversationMeta: createConversation(),
        activeMessages: [
          createMessage({ index: 0, text: "Hello world" }),
          createMessage({ index: 1, text: "Testing is fun" }),
          createMessage({ index: 2, text: "Hello again" }),
          createMessage({ index: 3, text: "Goodbye world" }),
        ],
        activeMessagesTotal: 4,
        loadedMessageRange: { start: 0, end: 4 },
      });
    });

    it("opens search bar when search button clicked", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));

      expect(
        screen.getByPlaceholderText("Search in conversation..."),
      ).toBeInTheDocument();
    });

    it("opens search bar with Ctrl+F keyboard shortcut", async () => {
      renderWithRouter();

      fireEvent.keyDown(window, { key: "f", ctrlKey: true });

      expect(
        screen.getByPlaceholderText("Search in conversation..."),
      ).toBeInTheDocument();
    });

    it("opens search bar with Cmd+F keyboard shortcut", async () => {
      renderWithRouter();

      fireEvent.keyDown(window, { key: "f", metaKey: true });

      expect(
        screen.getByPlaceholderText("Search in conversation..."),
      ).toBeInTheDocument();
    });

    it("closes search bar with Escape", async () => {
      renderWithRouter();

      // Open search
      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      expect(
        screen.getByPlaceholderText("Search in conversation..."),
      ).toBeInTheDocument();

      // Press Escape
      fireEvent.keyDown(window, { key: "Escape" });

      expect(
        screen.queryByPlaceholderText("Search in conversation..."),
      ).not.toBeInTheDocument();
    });

    it("finds and highlights matching messages", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "Hello",
      );

      // Should show 2 matches (message 0 and 2)
      expect(screen.getByText("1/2")).toBeInTheDocument();

      // Check highlight attributes on messages
      expect(screen.getByTestId("message-0")).toHaveAttribute(
        "data-highlight",
        "true",
      );
      expect(screen.getByTestId("message-1")).toHaveAttribute(
        "data-highlight",
        "false",
      );
      expect(screen.getByTestId("message-2")).toHaveAttribute(
        "data-highlight",
        "true",
      );
    });

    it("shows 'No matches' when search has no results", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "nonexistent",
      );

      expect(screen.getByText("No matches")).toBeInTheDocument();
    });

    it("navigates between matches with arrow buttons", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "Hello",
      );

      // Initially on first match
      expect(screen.getByText("1/2")).toBeInTheDocument();
      expect(screen.getByTestId("message-0")).toHaveAttribute(
        "data-current-match",
        "true",
      );

      // Click next
      const buttons = screen.getAllByRole("button");
      const nextButton = buttons.find(
        (b) =>
          b.querySelector('[class*="lucide-chevron-down"]') ||
          b.innerHTML.includes("ChevronDown"),
      );

      // Find by position - next button comes after prev button
      const navButtons = buttons.filter((b) =>
        b.classList.contains("disabled:opacity-30"),
      );
      await userEvent.click(navButtons[1]); // Second nav button is "next"

      expect(screen.getByText("2/2")).toBeInTheDocument();
      expect(screen.getByTestId("message-2")).toHaveAttribute(
        "data-current-match",
        "true",
      );

      // Click next again - should wrap to first
      await userEvent.click(navButtons[1]);

      expect(screen.getByText("1/2")).toBeInTheDocument();
    });

    it("navigates matches with Enter and Shift+Enter", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "Hello",
      );

      expect(screen.getByText("1/2")).toBeInTheDocument();

      // Enter for next
      fireEvent.keyDown(window, { key: "Enter" });
      expect(screen.getByText("2/2")).toBeInTheDocument();

      // Shift+Enter for previous
      fireEvent.keyDown(window, { key: "Enter", shiftKey: true });
      expect(screen.getByText("1/2")).toBeInTheDocument();
    });

    it("clears search when close button clicked", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "Hello",
      );

      expect(screen.getByText("1/2")).toBeInTheDocument();

      // Find and click close button (X icon)
      const closeButtons = screen.getAllByRole("button");
      const closeButton = closeButtons.find(
        (b) => b.classList.contains("text-claude-text-muted") && !b.title,
      );
      await userEvent.click(closeButton!);

      expect(
        screen.queryByPlaceholderText("Search in conversation..."),
      ).not.toBeInTheDocument();
    });
  });

  describe("regex search", () => {
    beforeEach(() => {
      useAppStore.setState({
        activeConversationMeta: createConversation(),
        activeMessages: [
          createMessage({ index: 0, text: "test123" }),
          createMessage({ index: 1, text: "test456" }),
          createMessage({ index: 2, text: "hello world" }),
          createMessage({ index: 3, text: "TEST789" }),
        ],
        activeMessagesTotal: 4,
        loadedMessageRange: { start: 0, end: 4 },
      });
    });

    it("toggles regex mode", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));

      // Initially shows normal placeholder
      expect(
        screen.getByPlaceholderText("Search in conversation..."),
      ).toBeInTheDocument();

      // Click regex toggle
      await userEvent.click(screen.getByTitle("Toggle regex search"));

      // Placeholder changes
      expect(
        screen.getByPlaceholderText("Search with regex..."),
      ).toBeInTheDocument();
    });

    it("searches with regex pattern", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.click(screen.getByTitle("Toggle regex search"));
      await userEvent.type(
        screen.getByPlaceholderText("Search with regex..."),
        "test\\d+",
      );

      // Should match test123, test456, TEST789 (case insensitive)
      expect(screen.getByText("1/3")).toBeInTheDocument();
    });

    it("shows error for invalid regex", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.click(screen.getByTitle("Toggle regex search"));

      // Use fireEvent.change because userEvent.type interprets "[" as a special key modifier
      const input = screen.getByPlaceholderText("Search with regex...");
      fireEvent.change(input, { target: { value: "[invalid" } });

      await waitFor(() => {
        expect(screen.getByText(/Invalid regex:/)).toBeInTheDocument();
      });
    });

    it("applies red border to input on regex error", async () => {
      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.click(screen.getByTitle("Toggle regex search"));

      // Use fireEvent.change because userEvent.type interprets "[" as a special key modifier
      const input = screen.getByPlaceholderText("Search with regex...");
      fireEvent.change(input, { target: { value: "[invalid" } });

      await waitFor(() => {
        expect(input).toHaveClass("border-red-500");
      });
    });
  });

  describe("partial data warning", () => {
    it("shows warning when searching with partial data", async () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ message_count: 500 }),
        activeMessages: Array.from({ length: 100 }, (_, i) =>
          createMessage({ index: i, text: `Message ${i}` }),
        ),
        activeMessagesTotal: 500,
        loadedMessageRange: { start: 0, end: 100 },
      });

      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "Message",
      );

      expect(screen.getByText("Partial")).toBeInTheDocument();
    });

    it("does not show warning when all messages loaded", async () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ message_count: 10 }),
        activeMessages: Array.from({ length: 10 }, (_, i) =>
          createMessage({ index: i, text: `Message ${i}` }),
        ),
        activeMessagesTotal: 10,
        loadedMessageRange: { start: 0, end: 10 },
      });

      renderWithRouter();

      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "Message",
      );

      expect(screen.queryByText("Partial")).not.toBeInTheDocument();
    });
  });

  describe("scroll loading", () => {
    beforeEach(() => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ message_count: 500 }),
        activeMessages: Array.from({ length: 100 }, (_, i) =>
          createMessage({ index: i + 100 }),
        ),
        activeMessagesTotal: 500,
        loadedMessageRange: { start: 100, end: 200 },
      });
    });

    function triggerScroll(
      container: Element,
      scrollTop: number,
      scrollHeight: number,
      clientHeight: number,
    ) {
      // Mock the scroll properties
      Object.defineProperty(container, "scrollTop", {
        value: scrollTop,
        configurable: true,
      });
      Object.defineProperty(container, "scrollHeight", {
        value: scrollHeight,
        configurable: true,
      });
      Object.defineProperty(container, "clientHeight", {
        value: clientHeight,
        configurable: true,
      });

      fireEvent.scroll(container);
    }

    it("triggers loadMoreMessages down when scrolled near bottom", () => {
      renderWithRouter();

      const scrollContainer = document.querySelector(".overflow-y-auto")!;
      // scrollHeight - scrollTop - clientHeight < 500 triggers down load
      triggerScroll(scrollContainer, 9000, 10000, 800);

      expect(mockLoadMoreMessages).toHaveBeenCalledWith("down");
    });

    it("triggers loadMoreMessages up when scrolled near top", () => {
      renderWithRouter();

      const scrollContainer = document.querySelector(".overflow-y-auto")!;
      // scrollTop < 500 triggers up load (and start > 0)
      triggerScroll(scrollContainer, 100, 10000, 800);

      expect(mockLoadMoreMessages).toHaveBeenCalledWith("up");
    });

    it("does not trigger load when already loading", () => {
      useAppStore.setState({ activeMessagesLoading: true });

      renderWithRouter();

      const scrollContainer = document.querySelector(".overflow-y-auto")!;
      triggerScroll(scrollContainer, 9000, 10000, 800);

      expect(mockLoadMoreMessages).not.toHaveBeenCalled();
    });

    it("does not trigger load down when all messages loaded at end", () => {
      useAppStore.setState({
        loadedMessageRange: { start: 100, end: 500 },
        activeMessagesTotal: 500,
      });

      renderWithRouter();

      const scrollContainer = document.querySelector(".overflow-y-auto")!;
      triggerScroll(scrollContainer, 9000, 10000, 800);

      expect(mockLoadMoreMessages).not.toHaveBeenCalledWith("down");
    });

    it("does not trigger load up when already at start", () => {
      useAppStore.setState({
        loadedMessageRange: { start: 0, end: 100 },
      });

      renderWithRouter();

      const scrollContainer = document.querySelector(".overflow-y-auto")!;
      // Near top but start is already 0
      triggerScroll(scrollContainer, 100, 10000, 800);

      expect(mockLoadMoreMessages).not.toHaveBeenCalledWith("up");
    });
  });

  describe("conversation switching", () => {
    it("calls loadConversation when uuid changes", () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ uuid: "conv-1" }),
        activeMessages: [createMessage({ text: "Hello" })],
        activeMessagesTotal: 1,
        loadedMessageRange: { start: 0, end: 1 },
      });

      // Render with first conversation
      renderWithRouter("conv-1");

      expect(mockLoadConversation).toHaveBeenCalledWith("conv-1");
      expect(mockLoadConversation).toHaveBeenCalledTimes(1);

      // Render with different conversation (simulates navigation)
      renderWithRouter("conv-2");

      expect(mockLoadConversation).toHaveBeenCalledWith("conv-2");
      expect(mockLoadConversation).toHaveBeenCalledTimes(2);
    });

    it("resets search state on new conversation load", async () => {
      useAppStore.setState({
        activeConversationMeta: createConversation({ uuid: "conv-1" }),
        activeMessages: [createMessage({ text: "Hello searchable" })],
        activeMessagesTotal: 1,
        loadedMessageRange: { start: 0, end: 1 },
      });

      const { unmount } = renderWithRouter("conv-1");

      // Open search and type
      await userEvent.click(screen.getByTitle("Search in chat (Cmd/Ctrl+F)"));
      await userEvent.type(
        screen.getByPlaceholderText("Search in conversation..."),
        "searchable",
      );

      // Verify search is active
      expect(screen.getByText("1/1")).toBeInTheDocument();

      // Unmount and render new conversation
      unmount();

      useAppStore.setState({
        activeConversationMeta: createConversation({ uuid: "conv-2" }),
        activeMessages: [createMessage({ text: "Different content" })],
        activeMessagesTotal: 1,
        loadedMessageRange: { start: 0, end: 1 },
      });

      renderWithRouter("conv-2");

      // Search bar should be closed in new conversation
      expect(
        screen.queryByPlaceholderText("Search in conversation..."),
      ).not.toBeInTheDocument();
    });
  });
});
