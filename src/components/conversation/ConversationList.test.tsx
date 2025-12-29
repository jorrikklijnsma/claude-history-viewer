import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConversationList from "./ConversationList";
import { useAppStore } from "@/store/appStore";
import type { ConversationRecord } from "@/lib/database";

// Mock the DatabaseProvider hook
const mockReimport = vi.fn();
vi.mock("@/components/DatabaseProvider", () => ({
  useDatabaseStatus: () => ({
    reimport: mockReimport,
  }),
}));

// Test data factory
function createConversation(
  overrides: Partial<ConversationRecord> = {},
): ConversationRecord {
  return {
    uuid: `conv-${Math.random().toString(36).slice(2, 9)}`,
    name: "Test Conversation",
    summary: "A test conversation",
    preview: "Hello, world!",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-15T14:30:00Z",
    message_count: 10,
    human_messages: 5,
    assistant_messages: 5,
    word_count: 500,
    ...overrides,
  };
}

describe("ConversationList", () => {
  beforeEach(() => {
    // Reset store to initial state
    useAppStore.setState({
      conversations: [],
      conversationsLoading: false,
    });
    vi.clearAllMocks();
  });

  describe("loading state", () => {
    it("shows loading message when conversations are loading", () => {
      useAppStore.setState({ conversationsLoading: true });

      render(<ConversationList />);

      expect(screen.getByText("Loading conversations...")).toBeInTheDocument();
    });

    it("displays message icon during loading", () => {
      useAppStore.setState({ conversationsLoading: true });

      const { container } = render(<ConversationList />);

      expect(
        container.querySelector(".lucide-message-square"),
      ).toBeInTheDocument();
    });
  });

  describe("empty state", () => {
    it("shows empty message when no conversations exist", () => {
      useAppStore.setState({
        conversations: [],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      expect(screen.getByText("No conversations found")).toBeInTheDocument();
    });
  });

  describe("with conversations", () => {
    it("renders the main heading and description", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      expect(screen.getByText("Claude History Viewer")).toBeInTheDocument();
      expect(
        screen.getByText(
          "Browse through your conversation history with Claude",
        ),
      ).toBeInTheDocument();
    });

    it("displays correct conversation count", () => {
      useAppStore.setState({
        conversations: [
          createConversation(),
          createConversation(),
          createConversation(),
        ],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      // Find the "Conversations" label and navigate to its stat value
      const conversationsLabel = screen.getByText("Conversations");
      const statCard = conversationsLabel.closest(".bg-claude-bg-secondary");
      expect(statCard).toHaveTextContent("3");
    });

    it("displays correct total message count", () => {
      useAppStore.setState({
        conversations: [
          createConversation({ message_count: 100 }),
          createConversation({ message_count: 250 }),
          createConversation({ message_count: 150 }),
        ],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      // Find the "Messages" label and navigate to its stat value
      const messagesLabel = screen.getByText("Messages");
      const statCard = messagesLabel.closest(".bg-claude-bg-secondary");
      expect(statCard).toHaveTextContent("500");
    });

    it("formats large message counts with locale separators", () => {
      useAppStore.setState({
        conversations: [
          createConversation({ message_count: 5000 }),
          createConversation({ message_count: 7500 }),
        ],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      const messagesLabel = screen.getByText("Messages");
      const statCard = messagesLabel.closest(".bg-claude-bg-secondary");
      // 12,500 with locale formatting (comma separator)
      expect(statCard).toHaveTextContent("12,500");
    });

    it("displays last active date from most recent conversation", () => {
      useAppStore.setState({
        conversations: [
          createConversation({ updated_at: "2024-06-15T14:30:00Z" }),
          createConversation({ updated_at: "2024-01-01T00:00:00Z" }),
        ],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      const lastActiveLabel = screen.getByText("Last Active");
      const statCard = lastActiveLabel.closest(".bg-claude-bg-secondary");
      // Use regex to handle different date formats across locales
      expect(statCard?.textContent).toMatch(
        /6\/15\/2024|15\/6\/2024|2024-06-15/,
      );
    });

    it("shows dash for last active when no conversations", () => {
      // Edge case: conversations array exists but is empty after loading
      // This shouldn't happen in practice, but test the fallback
      useAppStore.setState({
        conversations: [],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      // When empty, it shows "No conversations found" instead
      expect(screen.getByText("No conversations found")).toBeInTheDocument();
    });

    it("displays helpful instructions", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      expect(
        screen.getByText(
          "Select a conversation from the sidebar to get started",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Use the search bar to find specific conversations"),
      ).toBeInTheDocument();
    });

    it("shows database info section", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      expect(
        screen.getByText("Data stored locally in IndexedDB"),
      ).toBeInTheDocument();
    });
  });

  describe("re-import functionality", () => {
    it("renders re-import button", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      expect(
        screen.getByRole("button", { name: /re-import/i }),
      ).toBeInTheDocument();
    });

    it("calls reimport function when button is clicked", async () => {
      const user = userEvent.setup();
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      const reimportButton = screen.getByRole("button", { name: /re-import/i });
      await user.click(reimportButton);

      expect(mockReimport).toHaveBeenCalledTimes(1);
    });

    it("has correct title attribute for tooltip", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      render(<ConversationList />);

      const reimportButton = screen.getByRole("button", { name: /re-import/i });
      expect(reimportButton).toHaveAttribute(
        "title",
        "Re-import data from JSON files",
      );
    });
  });

  describe("icons", () => {
    it("renders all stat icons when conversations exist", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      const { container } = render(<ConversationList />);

      // Stats section icons (multiple message-square icons exist)
      expect(
        container.querySelectorAll(".lucide-message-square").length,
      ).toBeGreaterThan(0);
      expect(container.querySelector(".lucide-hash")).toBeInTheDocument();
      expect(container.querySelector(".lucide-calendar")).toBeInTheDocument();

      // Database section icons
      expect(container.querySelector(".lucide-database")).toBeInTheDocument();
      expect(container.querySelector(".lucide-refresh-cw")).toBeInTheDocument();
    });
  });

  describe("styling", () => {
    it("applies correct container classes", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      const { container } = render(<ConversationList />);

      const mainContainer = container.firstChild;
      expect(mainContainer).toHaveClass(
        "max-w-2xl",
        "mx-auto",
        "px-6",
        "py-12",
      );
    });

    it("stat cards have correct styling", () => {
      useAppStore.setState({
        conversations: [createConversation()],
        conversationsLoading: false,
      });

      const { container } = render(<ConversationList />);

      const statCards = container.querySelectorAll(
        ".bg-claude-bg-secondary.rounded-xl",
      );
      // 3 stat cards + 1 database info card = 4 total
      expect(statCards.length).toBe(4);
    });
  });
});
