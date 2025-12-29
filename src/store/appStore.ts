import { create } from "zustand";
import type { Stats, MemoriesData, Message } from "@/types";
import {
  getConversations,
  getConversation,
  getMessages,
  getAllMessages,
  type ConversationRecord,
} from "@/lib/database";

interface AppState {
  // Conversation list
  conversations: ConversationRecord[];
  conversationsTotal: number;
  conversationsLoading: boolean;

  // Active conversation
  activeConversationMeta: ConversationRecord | null;
  activeMessages: Message[];
  activeMessagesTotal: number;
  activeMessagesLoading: boolean;
  loadedMessageRange: { start: number; end: number };

  // Other data
  stats: Stats | null;
  memories: MemoriesData | null;
  statsLoading: boolean;
  memoriesLoading: boolean;

  // UI state
  sidebarOpen: boolean;
  searchQuery: string;

  // Actions
  loadConversations: (search?: string) => Promise<void>;
  loadConversation: (uuid: string) => Promise<void>;
  loadMoreMessages: (direction: "up" | "down") => Promise<void>;
  loadAllMessages: () => Promise<void>;
  loadStats: () => Promise<void>;
  loadMemories: () => Promise<void>;
  setSearchQuery: (query: string) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
}

const MESSAGES_PAGE_SIZE = 100;

export const useAppStore = create<AppState>((set, get) => ({
  // Initial state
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

  // Actions
  loadConversations: async (search?: string) => {
    set({ conversationsLoading: true });
    try {
      const { conversations, total } = await getConversations({
        search,
        sortBy: "updated_at",
        sortOrder: "desc",
        limit: 1000, // Load all for sidebar
      });
      set({
        conversations,
        conversationsTotal: total,
        conversationsLoading: false,
      });
    } catch (e) {
      console.error("Failed to load conversations:", e);
      set({ conversationsLoading: false });
    }
  },

  loadConversation: async (uuid: string) => {
    set({
      activeMessagesLoading: true,
      activeMessages: [],
      activeMessagesTotal: 0,
    });

    try {
      // Load conversation metadata
      const meta = await getConversation(uuid);
      if (!meta) {
        set({ activeMessagesLoading: false });
        return;
      }

      // For small conversations, load all messages at once
      if (meta.message_count <= MESSAGES_PAGE_SIZE * 2) {
        const messages = await getAllMessages(uuid);
        set({
          activeConversationMeta: meta,
          activeMessages: messages,
          activeMessagesTotal: messages.length,
          loadedMessageRange: { start: 0, end: messages.length },
          activeMessagesLoading: false,
        });
      } else {
        // For large conversations, load initial batch from the beginning
        const { messages, total } = await getMessages(uuid, {
          offset: 0,
          limit: MESSAGES_PAGE_SIZE,
        });
        set({
          activeConversationMeta: meta,
          activeMessages: messages,
          activeMessagesTotal: total,
          loadedMessageRange: { start: 0, end: messages.length },
          activeMessagesLoading: false,
        });
      }
    } catch (e) {
      console.error("Failed to load conversation:", e);
      set({ activeMessagesLoading: false });
    }
  },

  loadMoreMessages: async (direction: "up" | "down") => {
    const {
      activeConversationMeta,
      activeMessages,
      loadedMessageRange,
      activeMessagesTotal,
    } = get();
    if (!activeConversationMeta || get().activeMessagesLoading) return;

    set({ activeMessagesLoading: true });

    try {
      if (direction === "down") {
        // Load more messages after current range
        const offset = loadedMessageRange.end;
        if (offset >= activeMessagesTotal) {
          set({ activeMessagesLoading: false });
          return;
        }

        const { messages: newMessages } = await getMessages(
          activeConversationMeta.uuid,
          {
            offset,
            limit: MESSAGES_PAGE_SIZE,
          },
        );

        set({
          activeMessages: [...activeMessages, ...newMessages],
          loadedMessageRange: {
            start: loadedMessageRange.start,
            end: offset + newMessages.length,
          },
          activeMessagesLoading: false,
        });
      } else {
        // Load more messages before current range
        const newStart = Math.max(
          0,
          loadedMessageRange.start - MESSAGES_PAGE_SIZE,
        );
        if (newStart === loadedMessageRange.start) {
          set({ activeMessagesLoading: false });
          return;
        }

        const { messages: newMessages } = await getMessages(
          activeConversationMeta.uuid,
          {
            offset: newStart,
            limit: loadedMessageRange.start - newStart,
          },
        );

        set({
          activeMessages: [...newMessages, ...activeMessages],
          loadedMessageRange: {
            start: newStart,
            end: loadedMessageRange.end,
          },
          activeMessagesLoading: false,
        });
      }
    } catch (e) {
      console.error("Failed to load more messages:", e);
      set({ activeMessagesLoading: false });
    }
  },

  loadAllMessages: async () => {
    const { activeConversationMeta } = get();
    if (!activeConversationMeta) return;

    set({ activeMessagesLoading: true });

    try {
      const messages = await getAllMessages(activeConversationMeta.uuid);
      set({
        activeMessages: messages,
        activeMessagesTotal: messages.length,
        loadedMessageRange: { start: 0, end: messages.length },
        activeMessagesLoading: false,
      });
    } catch (e) {
      console.error("Failed to load all messages:", e);
      set({ activeMessagesLoading: false });
    }
  },

  loadStats: async () => {
    if (get().stats || get().statsLoading) return;
    set({ statsLoading: true });
    try {
      const res = await fetch("/data/stats.json");
      const data: Stats = await res.json();
      set({ stats: data, statsLoading: false });
    } catch (e) {
      console.error("Failed to load stats:", e);
      set({ statsLoading: false });
    }
  },

  loadMemories: async () => {
    if (get().memories || get().memoriesLoading) return;
    set({ memoriesLoading: true });
    try {
      const res = await fetch("/data/memories.json");
      const data: MemoriesData = await res.json();
      set({ memories: data, memoriesLoading: false });
    } catch (e) {
      console.error("Failed to load memories:", e);
      set({ memoriesLoading: false });
    }
  },

  setSearchQuery: (query: string) => set({ searchQuery: query }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open: boolean) => set({ sidebarOpen: open }),
}));
