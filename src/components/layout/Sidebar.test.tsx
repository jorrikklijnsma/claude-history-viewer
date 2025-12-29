import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useAppStore } from "@/store/appStore";
import type { ConversationRecord } from "@/lib/database";
import Sidebar from "./Sidebar";

// Factory for test conversations
function createConversation(
  overrides: Partial<ConversationRecord> = {},
): ConversationRecord {
  const id = Math.random().toString(36).slice(2, 9);
  return {
    uuid: `conv-${id}`,
    name: "Test Conversation",
    summary: "A test summary",
    preview: "Hello, this is a preview",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-15T12:00:00Z",
    message_count: 10,
    human_messages: 5,
    assistant_messages: 5,
    word_count: 500,
    ...overrides,
  };
}

// Helper to render Sidebar with routing context
function renderSidebar(
  options: {
    initialPath?: string;
    conversations?: ConversationRecord[];
    loading?: boolean;
    searchQuery?: string;
    sidebarOpen?: boolean;
  } = {},
) {
  const {
    initialPath = "/",
    conversations = [],
    loading = false,
    searchQuery = "",
    sidebarOpen = true,
  } = options;

  // Set store state
  useAppStore.setState({
    conversations,
    conversationsLoading: loading,
    searchQuery,
    sidebarOpen,
    setSearchQuery: vi.fn((query: string) => {
      useAppStore.setState({ searchQuery: query });
    }),
  });

  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        {/* Need explicit route with :uuid param for useParams to work */}
        <Route path="/" element={<Sidebar />} />
        <Route path="/chat/:uuid" element={<Sidebar />} />
        <Route path="/stats" element={<Sidebar />} />
        <Route path="/memories" element={<Sidebar />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Sidebar", () => {
  beforeEach(() => {
    // Reset store
    useAppStore.setState({
      conversations: [],
      conversationsLoading: false,
      searchQuery: "",
      sidebarOpen: true,
    });
  });

  describe("visibility", () => {
    it("renders on home page", () => {
      renderSidebar({ initialPath: "/" });
      expect(
        screen.getByPlaceholderText("Search conversations..."),
      ).toBeInTheDocument();
    });

    it("renders on chat pages", () => {
      renderSidebar({ initialPath: "/chat/some-uuid" });
      expect(
        screen.getByPlaceholderText("Search conversations..."),
      ).toBeInTheDocument();
    });

    it("does not render on stats page", () => {
      renderSidebar({ initialPath: "/stats" });
      expect(
        screen.queryByPlaceholderText("Search conversations..."),
      ).not.toBeInTheDocument();
    });

    it("does not render on memories page", () => {
      renderSidebar({ initialPath: "/memories" });
      expect(
        screen.queryByPlaceholderText("Search conversations..."),
      ).not.toBeInTheDocument();
    });

    it("collapses when sidebarOpen is false", () => {
      renderSidebar({ sidebarOpen: false });
      const aside = screen.getByRole("complementary");
      expect(aside).toHaveClass("w-0");
    });

    it("expands when sidebarOpen is true", () => {
      renderSidebar({ sidebarOpen: true });
      const aside = screen.getByRole("complementary");
      expect(aside).toHaveClass("w-72");
    });
  });

  describe("loading state", () => {
    it("shows loading spinner when loading", () => {
      renderSidebar({ loading: true });
      // Loader2 has animate-spin class
      const spinner = document.querySelector(".animate-spin");
      expect(spinner).toBeInTheDocument();
    });

    it("hides loading spinner when not loading", () => {
      renderSidebar({ loading: false, conversations: [] });
      const spinner = document.querySelector(".animate-spin");
      expect(spinner).not.toBeInTheDocument();
    });
  });

  describe("empty states", () => {
    it("shows 'No conversations' when list is empty and no search", () => {
      renderSidebar({ conversations: [], searchQuery: "" });
      expect(screen.getByText("No conversations")).toBeInTheDocument();
    });

    it("shows 'No matches' when search yields no results", () => {
      const conversations = [createConversation({ name: "React Hooks" })];
      renderSidebar({ conversations, searchQuery: "python" });
      expect(screen.getByText("No matches")).toBeInTheDocument();
    });
  });

  describe("conversation list", () => {
    it("renders conversation names", () => {
      const conversations = [
        createConversation({ name: "Building a REST API" }),
        createConversation({ name: "React Best Practices" }),
      ];
      renderSidebar({ conversations });

      expect(screen.getByText("Building a REST API")).toBeInTheDocument();
      expect(screen.getByText("React Best Practices")).toBeInTheDocument();
    });

    it("shows 'Untitled' for conversations without name", () => {
      const conversations = [createConversation({ name: "" })];
      renderSidebar({ conversations });

      expect(screen.getByText("Untitled")).toBeInTheDocument();
    });

    it("renders conversation previews", () => {
      const conversations = [
        createConversation({ preview: "How do I implement authentication?" }),
      ];
      renderSidebar({ conversations });

      expect(
        screen.getByText("How do I implement authentication?"),
      ).toBeInTheDocument();
    });

    it("shows 'No preview' for conversations without preview", () => {
      const conversations = [createConversation({ preview: "" })];
      renderSidebar({ conversations });

      expect(screen.getByText("No preview")).toBeInTheDocument();
    });

    it("renders message count", () => {
      const conversations = [createConversation({ message_count: 42 })];
      renderSidebar({ conversations });

      expect(screen.getByText("42 msgs")).toBeInTheDocument();
    });

    it("renders relative time", () => {
      const recentDate = new Date();
      recentDate.setHours(recentDate.getHours() - 2);

      const conversations = [
        createConversation({ updated_at: recentDate.toISOString() }),
      ];
      renderSidebar({ conversations });

      expect(screen.getByText(/about 2 hours ago/i)).toBeInTheDocument();
    });

    it("links to correct chat URL", () => {
      const conversations = [createConversation({ uuid: "test-uuid-123" })];
      renderSidebar({ conversations });

      const link = screen.getByRole("link");
      expect(link).toHaveAttribute("href", "/chat/test-uuid-123");
    });

    it("highlights active conversation", () => {
      const conversations = [
        createConversation({ uuid: "active-conv" }),
        createConversation({ uuid: "other-conv" }),
      ];
      renderSidebar({ conversations, initialPath: "/chat/active-conv" });

      const links = screen.getAllByRole("link");
      const activeLink = links.find(
        (l) => l.getAttribute("href") === "/chat/active-conv",
      );
      const otherLink = links.find(
        (l) => l.getAttribute("href") === "/chat/other-conv",
      );

      expect(activeLink).toHaveClass("bg-claude-bg-tertiary");
      expect(otherLink).not.toHaveClass("bg-claude-bg-tertiary");
    });
  });

  describe("search filtering", () => {
    const conversations = [
      createConversation({
        uuid: "1",
        name: "React Hooks Tutorial",
        summary: "Learning hooks",
        preview: "useState example",
      }),
      createConversation({
        uuid: "2",
        name: "Python Basics",
        summary: "Python intro",
        preview: "Hello world",
      }),
      createConversation({
        uuid: "3",
        name: "TypeScript Guide",
        summary: "Types in React",
        preview: "Interface vs Type",
      }),
    ];

    it("filters by name", () => {
      renderSidebar({ conversations, searchQuery: "python" });

      expect(
        screen.queryByText("React Hooks Tutorial"),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Python Basics")).toBeInTheDocument();
      expect(screen.queryByText("TypeScript Guide")).not.toBeInTheDocument();
    });

    it("filters by summary", () => {
      renderSidebar({ conversations, searchQuery: "types in react" });

      expect(
        screen.queryByText("React Hooks Tutorial"),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("Python Basics")).not.toBeInTheDocument();
      expect(screen.getByText("TypeScript Guide")).toBeInTheDocument();
    });

    it("filters by preview", () => {
      renderSidebar({ conversations, searchQuery: "usestate" });

      expect(screen.getByText("React Hooks Tutorial")).toBeInTheDocument();
      expect(screen.queryByText("Python Basics")).not.toBeInTheDocument();
    });

    it("search is case-insensitive", () => {
      renderSidebar({ conversations, searchQuery: "REACT" });

      expect(screen.getByText("React Hooks Tutorial")).toBeInTheDocument();
      expect(screen.getByText("TypeScript Guide")).toBeInTheDocument(); // has "React" in summary
    });

    it("shows all conversations when search is empty", () => {
      renderSidebar({ conversations, searchQuery: "" });

      expect(screen.getByText("React Hooks Tutorial")).toBeInTheDocument();
      expect(screen.getByText("Python Basics")).toBeInTheDocument();
      expect(screen.getByText("TypeScript Guide")).toBeInTheDocument();
    });

    it("shows all conversations when search is only whitespace", () => {
      renderSidebar({ conversations, searchQuery: "   " });

      expect(screen.getByText("React Hooks Tutorial")).toBeInTheDocument();
      expect(screen.getByText("Python Basics")).toBeInTheDocument();
      expect(screen.getByText("TypeScript Guide")).toBeInTheDocument();
    });
  });

  describe("search input", () => {
    it("displays current search query", () => {
      renderSidebar({ searchQuery: "existing query" });

      const input = screen.getByPlaceholderText("Search conversations...");
      expect(input).toHaveValue("existing query");
    });

    it("calls setSearchQuery on input change", async () => {
      const user = userEvent.setup();
      renderSidebar();

      const input = screen.getByPlaceholderText("Search conversations...");
      await user.type(input, "test");

      expect(useAppStore.getState().searchQuery).toBe("test");
    });
  });

  describe("footer", () => {
    it("shows count of filtered vs total conversations", () => {
      const conversations = [
        createConversation({ name: "React" }),
        createConversation({ name: "Python" }),
        createConversation({ name: "TypeScript" }),
      ];
      renderSidebar({ conversations, searchQuery: "react" });

      // Footer shows "1 of 3 chats"
      expect(screen.getByText("1 of 3 chats")).toBeInTheDocument();
    });

    it("shows equal counts when no filter applied", () => {
      const conversations = [createConversation(), createConversation()];
      renderSidebar({ conversations });

      expect(screen.getByText("2 of 2 chats")).toBeInTheDocument();
    });

    it("shows zero counts when empty", () => {
      renderSidebar({ conversations: [] });

      expect(screen.getByText("0 of 0 chats")).toBeInTheDocument();
    });
  });
});
