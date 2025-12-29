import { describe, it, expect, beforeEach, vi, type Mock } from "vitest";
import { useAppStore } from "./appStore";
import * as database from "@/lib/database";
import type { ConversationRecord, MessageRecord } from "@/lib/database";
import type { Stats, MemoriesData } from "@/types";

// Mock the database module
vi.mock("@/lib/database", () => ({
  getConversations: vi.fn(),
  getConversation: vi.fn(),
  getMessages: vi.fn(),
  getAllMessages: vi.fn(),
}));

// Mock fetch for stats/memories
const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

// Test data factories
function createConversation(
  overrides: Partial<ConversationRecord> = {},
): ConversationRecord {
  return {
    uuid: `conv-${Math.random().toString(36).slice(2, 9)}`,
    name: "Test Conversation",
    summary: "A test conversation",
    preview: "Hello, world!",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-02T00:00:00Z",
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
    conversation_uuid: "conv-1",
    index: 0,
    sender: "human",
    text: "Test message",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

function createStats(): Stats {
  return {
    generated_at: "2024-01-01T00:00:00Z",
    overview: {
      total_conversations: 100,
      total_messages: 1000,
      total_words: 50000,
      human_messages: 500,
      assistant_messages: 500,
      avg_messages_per_conversation: 10,
      avg_words_per_conversation: 500,
      first_conversation: "2023-01-01T00:00:00Z",
      last_conversation: "2024-01-01T00:00:00Z",
    },
    activity: { by_month: [], by_day_of_week: [], by_hour: [] },
    distributions: { conversation_lengths: {} },
    highlights: { longest_conversations: [], recent_conversations: [] },
  };
}

function createMemories(): MemoriesData {
  return {
    generated_at: "2024-01-01T00:00:00Z",
    total_memories: 5,
    memories: [
      {
        id: "1",
        content: "Test memory",
        created_at: null,
        source_conversation: null,
        type: "general",
      },
    ],
  };
}

describe("appStore", () => {
  beforeEach(() => {
    // Reset store to initial state
    useAppStore.setState({
      conversations: [],
      conversationsTotal: 0,
      conversationsLoading: false,
      activeConversationMeta: null,
      activeMessages: [],
      activeMessagesTotal: 0,
      activeMessagesLoading: false,
      loadedMessageRange: { start: 0, end: 0 },
      stats: null,
      memories: null,
      statsLoading: false,
      memoriesLoading: false,
      sidebarOpen: true,
      searchQuery: "",
    });

    // Clear all mocks
    vi.clearAllMocks();
  });

  describe("initial state", () => {
    it("has correct default values", () => {
      const state = useAppStore.getState();

      expect(state.conversations).toEqual([]);
      expect(state.conversationsTotal).toBe(0);
      expect(state.conversationsLoading).toBe(false);
      expect(state.activeConversationMeta).toBeNull();
      expect(state.activeMessages).toEqual([]);
      expect(state.activeMessagesTotal).toBe(0);
      expect(state.activeMessagesLoading).toBe(false);
      expect(state.loadedMessageRange).toEqual({ start: 0, end: 0 });
      expect(state.stats).toBeNull();
      expect(state.memories).toBeNull();
      expect(state.sidebarOpen).toBe(true);
      expect(state.searchQuery).toBe("");
    });
  });

  describe("UI actions", () => {
    it("toggleSidebar flips sidebarOpen state", () => {
      const { toggleSidebar } = useAppStore.getState();

      expect(useAppStore.getState().sidebarOpen).toBe(true);
      toggleSidebar();
      expect(useAppStore.getState().sidebarOpen).toBe(false);
      toggleSidebar();
      expect(useAppStore.getState().sidebarOpen).toBe(true);
    });

    it("setSidebarOpen sets specific value", () => {
      const { setSidebarOpen } = useAppStore.getState();

      setSidebarOpen(false);
      expect(useAppStore.getState().sidebarOpen).toBe(false);
      setSidebarOpen(false); // Setting same value
      expect(useAppStore.getState().sidebarOpen).toBe(false);
      setSidebarOpen(true);
      expect(useAppStore.getState().sidebarOpen).toBe(true);
    });

    it("setSearchQuery updates search query", () => {
      const { setSearchQuery } = useAppStore.getState();

      setSearchQuery("test query");
      expect(useAppStore.getState().searchQuery).toBe("test query");
      setSearchQuery("");
      expect(useAppStore.getState().searchQuery).toBe("");
    });
  });

  describe("loadConversations", () => {
    it("loads conversations successfully", async () => {
      const mockConversations = [createConversation(), createConversation()];
      (database.getConversations as Mock).mockResolvedValue({
        conversations: mockConversations,
        total: 2,
      });

      await useAppStore.getState().loadConversations();

      expect(database.getConversations).toHaveBeenCalledWith({
        search: undefined,
        sortBy: "updated_at",
        sortOrder: "desc",
        limit: 1000,
      });
      expect(useAppStore.getState().conversations).toEqual(mockConversations);
      expect(useAppStore.getState().conversationsTotal).toBe(2);
      expect(useAppStore.getState().conversationsLoading).toBe(false);
    });

    it("loads conversations with search filter", async () => {
      (database.getConversations as Mock).mockResolvedValue({
        conversations: [],
        total: 0,
      });

      await useAppStore.getState().loadConversations("react hooks");

      expect(database.getConversations).toHaveBeenCalledWith({
        search: "react hooks",
        sortBy: "updated_at",
        sortOrder: "desc",
        limit: 1000,
      });
    });

    it("sets loading state during fetch", async () => {
      let resolvePromise: (value: unknown) => void;
      const promise = new Promise((resolve) => {
        resolvePromise = resolve;
      });
      (database.getConversations as Mock).mockReturnValue(promise);

      const loadPromise = useAppStore.getState().loadConversations();
      expect(useAppStore.getState().conversationsLoading).toBe(true);

      resolvePromise!({ conversations: [], total: 0 });
      await loadPromise;

      expect(useAppStore.getState().conversationsLoading).toBe(false);
    });

    it("handles errors gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      (database.getConversations as Mock).mockRejectedValue(
        new Error("DB error"),
      );

      await useAppStore.getState().loadConversations();

      expect(useAppStore.getState().conversationsLoading).toBe(false);
      expect(useAppStore.getState().conversations).toEqual([]);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("loadConversation", () => {
    it("loads small conversation with all messages at once", async () => {
      const conv = createConversation({ uuid: "conv-1", message_count: 50 });
      const messages = Array.from({ length: 50 }, (_, i) =>
        createMessage({
          uuid: `msg-${i}`,
          index: i,
          conversation_uuid: "conv-1",
        }),
      );

      (database.getConversation as Mock).mockResolvedValue(conv);
      (database.getAllMessages as Mock).mockResolvedValue(messages);

      await useAppStore.getState().loadConversation("conv-1");

      expect(database.getConversation).toHaveBeenCalledWith("conv-1");
      expect(database.getAllMessages).toHaveBeenCalledWith("conv-1");
      expect(database.getMessages).not.toHaveBeenCalled();

      const state = useAppStore.getState();
      expect(state.activeConversationMeta).toEqual(conv);
      expect(state.activeMessages).toEqual(messages);
      expect(state.activeMessagesTotal).toBe(50);
      expect(state.loadedMessageRange).toEqual({ start: 0, end: 50 });
      expect(state.activeMessagesLoading).toBe(false);
    });

    it("loads large conversation with pagination", async () => {
      const conv = createConversation({ uuid: "conv-1", message_count: 500 });
      const firstBatch = Array.from({ length: 100 }, (_, i) =>
        createMessage({
          uuid: `msg-${i}`,
          index: i,
          conversation_uuid: "conv-1",
        }),
      );

      (database.getConversation as Mock).mockResolvedValue(conv);
      (database.getMessages as Mock).mockResolvedValue({
        messages: firstBatch,
        total: 500,
      });

      await useAppStore.getState().loadConversation("conv-1");

      expect(database.getMessages).toHaveBeenCalledWith("conv-1", {
        offset: 0,
        limit: 100,
      });
      expect(database.getAllMessages).not.toHaveBeenCalled();

      const state = useAppStore.getState();
      expect(state.activeMessages).toHaveLength(100);
      expect(state.activeMessagesTotal).toBe(500);
      expect(state.loadedMessageRange).toEqual({ start: 0, end: 100 });
    });

    it("clears previous conversation data before loading", async () => {
      // Set up existing state
      useAppStore.setState({
        activeConversationMeta: createConversation({ uuid: "old-conv" }),
        activeMessages: [createMessage()],
        activeMessagesTotal: 10,
      });

      const conv = createConversation({ uuid: "new-conv", message_count: 5 });
      (database.getConversation as Mock).mockResolvedValue(conv);
      (database.getAllMessages as Mock).mockResolvedValue([]);

      await useAppStore.getState().loadConversation("new-conv");

      expect(useAppStore.getState().activeConversationMeta?.uuid).toBe(
        "new-conv",
      );
    });

    it("handles conversation not found", async () => {
      (database.getConversation as Mock).mockResolvedValue(undefined);

      await useAppStore.getState().loadConversation("nonexistent");

      expect(useAppStore.getState().activeConversationMeta).toBeNull();
      expect(useAppStore.getState().activeMessagesLoading).toBe(false);
    });

    it("handles errors gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      (database.getConversation as Mock).mockRejectedValue(
        new Error("DB error"),
      );

      await useAppStore.getState().loadConversation("conv-1");

      expect(useAppStore.getState().activeMessagesLoading).toBe(false);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("loadMoreMessages", () => {
    beforeEach(() => {
      // Set up a conversation with partial messages loaded
      useAppStore.setState({
        activeConversationMeta: createConversation({
          uuid: "conv-1",
          message_count: 500,
        }),
        activeMessages: Array.from({ length: 100 }, (_, i) =>
          createMessage({ index: i + 100, conversation_uuid: "conv-1" }),
        ),
        activeMessagesTotal: 500,
        loadedMessageRange: { start: 100, end: 200 },
      });
    });

    it("loads more messages going down", async () => {
      const newMessages = Array.from({ length: 100 }, (_, i) =>
        createMessage({ index: i + 200, conversation_uuid: "conv-1" }),
      );
      (database.getMessages as Mock).mockResolvedValue({
        messages: newMessages,
        total: 500,
      });

      await useAppStore.getState().loadMoreMessages("down");

      expect(database.getMessages).toHaveBeenCalledWith("conv-1", {
        offset: 200,
        limit: 100,
      });

      const state = useAppStore.getState();
      expect(state.activeMessages).toHaveLength(200);
      expect(state.loadedMessageRange).toEqual({ start: 100, end: 300 });
    });

    it("loads more messages going up", async () => {
      const newMessages = Array.from({ length: 100 }, (_, i) =>
        createMessage({ index: i, conversation_uuid: "conv-1" }),
      );
      (database.getMessages as Mock).mockResolvedValue({
        messages: newMessages,
        total: 500,
      });

      await useAppStore.getState().loadMoreMessages("up");

      expect(database.getMessages).toHaveBeenCalledWith("conv-1", {
        offset: 0,
        limit: 100,
      });

      const state = useAppStore.getState();
      expect(state.activeMessages).toHaveLength(200);
      expect(state.loadedMessageRange).toEqual({ start: 0, end: 200 });
    });

    it("does nothing when already at the end (down)", async () => {
      useAppStore.setState({
        loadedMessageRange: { start: 400, end: 500 },
        activeMessagesTotal: 500,
      });

      await useAppStore.getState().loadMoreMessages("down");

      expect(database.getMessages).not.toHaveBeenCalled();
    });

    it("does nothing when already at the start (up)", async () => {
      useAppStore.setState({
        loadedMessageRange: { start: 0, end: 100 },
      });

      await useAppStore.getState().loadMoreMessages("up");

      expect(database.getMessages).not.toHaveBeenCalled();
    });

    it("does nothing when no active conversation", async () => {
      useAppStore.setState({ activeConversationMeta: null });

      await useAppStore.getState().loadMoreMessages("down");

      expect(database.getMessages).not.toHaveBeenCalled();
    });

    it("prevents concurrent loads", async () => {
      useAppStore.setState({ activeMessagesLoading: true });

      await useAppStore.getState().loadMoreMessages("down");

      expect(database.getMessages).not.toHaveBeenCalled();
    });

    it("handles errors gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      (database.getMessages as Mock).mockRejectedValue(new Error("DB error"));

      await useAppStore.getState().loadMoreMessages("down");

      expect(useAppStore.getState().activeMessagesLoading).toBe(false);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("loadAllMessages", () => {
    it("loads all messages for active conversation", async () => {
      const conv = createConversation({ uuid: "conv-1", message_count: 500 });
      const allMessages = Array.from({ length: 500 }, (_, i) =>
        createMessage({ index: i, conversation_uuid: "conv-1" }),
      );

      useAppStore.setState({
        activeConversationMeta: conv,
        activeMessages: allMessages.slice(0, 100),
        loadedMessageRange: { start: 0, end: 100 },
      });

      (database.getAllMessages as Mock).mockResolvedValue(allMessages);

      await useAppStore.getState().loadAllMessages();

      expect(database.getAllMessages).toHaveBeenCalledWith("conv-1");

      const state = useAppStore.getState();
      expect(state.activeMessages).toHaveLength(500);
      expect(state.activeMessagesTotal).toBe(500);
      expect(state.loadedMessageRange).toEqual({ start: 0, end: 500 });
    });

    it("does nothing when no active conversation", async () => {
      useAppStore.setState({ activeConversationMeta: null });

      await useAppStore.getState().loadAllMessages();

      expect(database.getAllMessages).not.toHaveBeenCalled();
    });

    it("handles errors gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      useAppStore.setState({
        activeConversationMeta: createConversation({ uuid: "conv-1" }),
      });
      (database.getAllMessages as Mock).mockRejectedValue(
        new Error("DB error"),
      );

      await useAppStore.getState().loadAllMessages();

      expect(useAppStore.getState().activeMessagesLoading).toBe(false);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("loadStats", () => {
    it("loads stats from JSON file", async () => {
      const stats = createStats();
      mockFetch.mockResolvedValue({
        json: () => Promise.resolve(stats),
      });

      await useAppStore.getState().loadStats();

      expect(mockFetch).toHaveBeenCalledWith("/data/stats.json");
      expect(useAppStore.getState().stats).toEqual(stats);
      expect(useAppStore.getState().statsLoading).toBe(false);
    });

    it("only loads stats once (caching)", async () => {
      const stats = createStats();
      useAppStore.setState({ stats });

      await useAppStore.getState().loadStats();

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("prevents concurrent loads", async () => {
      useAppStore.setState({ statsLoading: true });

      await useAppStore.getState().loadStats();

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("handles errors gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValue(new Error("Network error"));

      await useAppStore.getState().loadStats();

      expect(useAppStore.getState().statsLoading).toBe(false);
      expect(useAppStore.getState().stats).toBeNull();
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("loadMemories", () => {
    it("loads memories from JSON file", async () => {
      const memories = createMemories();
      mockFetch.mockResolvedValue({
        json: () => Promise.resolve(memories),
      });

      await useAppStore.getState().loadMemories();

      expect(mockFetch).toHaveBeenCalledWith("/data/memories.json");
      expect(useAppStore.getState().memories).toEqual(memories);
      expect(useAppStore.getState().memoriesLoading).toBe(false);
    });

    it("only loads memories once (caching)", async () => {
      const memories = createMemories();
      useAppStore.setState({ memories });

      await useAppStore.getState().loadMemories();

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("prevents concurrent loads", async () => {
      useAppStore.setState({ memoriesLoading: true });

      await useAppStore.getState().loadMemories();

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("handles errors gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValue(new Error("Network error"));

      await useAppStore.getState().loadMemories();

      expect(useAppStore.getState().memoriesLoading).toBe(false);
      expect(useAppStore.getState().memories).toBeNull();
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });
});
