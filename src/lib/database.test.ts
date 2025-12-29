import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  db,
  clearDatabase,
  isDatabaseInitialized,
  getDatabaseVersion,
  getConversations,
  getConversation,
  getMessages,
  getAllMessages,
  searchMessages,
  getStats,
  getGeneralMemory,
  getProjectMemories,
  getProjectMemory,
  searchMemories,
  importFromJSON,
  importMemories,
  type ConversationRecord,
  type MessageRecord,
  type GeneralMemoryRecord,
  type ProjectMemoryRecord,
} from "./database";

// Test data factories
function createConversation(
  overrides: Partial<ConversationRecord> = {},
): ConversationRecord {
  const id = Math.random().toString(36).slice(2, 9);
  return {
    uuid: `conv-${id}`,
    name: "Test Conversation",
    summary: "A test conversation summary",
    preview: "Hello, this is a preview",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-02T00:00:00Z",
    message_count: 10,
    human_messages: 5,
    assistant_messages: 5,
    word_count: 500,
    ...overrides,
  };
}

function createMessage(
  conversationUuid: string,
  index: number,
  overrides: Partial<MessageRecord> = {},
): MessageRecord {
  return {
    uuid: `msg-${Math.random().toString(36).slice(2, 9)}`,
    conversation_uuid: conversationUuid,
    index,
    sender: index % 2 === 0 ? "human" : "assistant",
    text: `Message ${index} content`,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

function createGeneralMemory(
  overrides: Partial<GeneralMemoryRecord> = {},
): GeneralMemoryRecord {
  return {
    id: "general",
    content: "General memory content",
    sections: [
      { title: "Work", content: "User works at Acme Corp" },
      { title: "Preferences", content: "User prefers dark mode" },
    ],
    ...overrides,
  };
}

function createProjectMemory(
  overrides: Partial<ProjectMemoryRecord> = {},
): ProjectMemoryRecord {
  return {
    uuid: `proj-${Math.random().toString(36).slice(2, 9)}`,
    name: "Test Project",
    content: "Project memory content",
    sections: [
      { title: "Goals", content: "Build a webapp" },
      { title: "Stack", content: "React, TypeScript, Vite" },
    ],
    char_count: 100,
    ...overrides,
  };
}

describe("database", () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterEach(async () => {
    await clearDatabase();
  });

  describe("isDatabaseInitialized", () => {
    it("returns false when not initialized", async () => {
      const result = await isDatabaseInitialized();
      expect(result).toBe(false);
    });

    it("returns true when initialized", async () => {
      await db.meta.put({ key: "initialized", value: true });
      const result = await isDatabaseInitialized();
      expect(result).toBe(true);
    });

    it("returns false when initialized is not true", async () => {
      await db.meta.put({ key: "initialized", value: false });
      const result = await isDatabaseInitialized();
      expect(result).toBe(false);
    });
  });

  describe("getDatabaseVersion", () => {
    it("returns null when no version set", async () => {
      const result = await getDatabaseVersion();
      expect(result).toBeNull();
    });

    it("returns version string when set", async () => {
      await db.meta.put({ key: "version", value: "2024-01-15T10:30:00Z" });
      const result = await getDatabaseVersion();
      expect(result).toBe("2024-01-15T10:30:00Z");
    });
  });

  describe("clearDatabase", () => {
    it("clears all tables", async () => {
      // Add data to all tables
      await db.conversations.add(createConversation({ uuid: "conv-1" }));
      await db.messages.add(createMessage("conv-1", 0));
      await db.generalMemory.add(createGeneralMemory());
      await db.projectMemories.add(createProjectMemory({ uuid: "proj-1" }));
      await db.meta.put({ key: "test", value: "data" });

      await clearDatabase();

      expect(await db.conversations.count()).toBe(0);
      expect(await db.messages.count()).toBe(0);
      expect(await db.generalMemory.count()).toBe(0);
      expect(await db.projectMemories.count()).toBe(0);
      expect(await db.meta.count()).toBe(0);
    });
  });

  describe("getConversations", () => {
    beforeEach(async () => {
      // Seed with test data
      await db.conversations.bulkAdd([
        createConversation({
          uuid: "conv-1",
          name: "React Hooks Discussion",
          summary: "Learning about useState",
          preview: "How do I use hooks?",
          updated_at: "2024-01-03T00:00:00Z",
          message_count: 20,
        }),
        createConversation({
          uuid: "conv-2",
          name: "TypeScript Types",
          summary: "Generic types explained",
          preview: "What are generics?",
          updated_at: "2024-01-01T00:00:00Z",
          message_count: 5,
        }),
        createConversation({
          uuid: "conv-3",
          name: "Vue.js Components",
          summary: null,
          preview: "Building components",
          updated_at: "2024-01-02T00:00:00Z",
          message_count: 15,
        }),
      ]);
    });

    it("returns all conversations with defaults", async () => {
      const { conversations, total } = await getConversations();

      expect(total).toBe(3);
      expect(conversations).toHaveLength(3);
    });

    it("sorts by updated_at desc by default", async () => {
      const { conversations } = await getConversations();

      expect(conversations[0].uuid).toBe("conv-1"); // Most recent
      expect(conversations[2].uuid).toBe("conv-2"); // Oldest
    });

    it("sorts by updated_at asc", async () => {
      const { conversations } = await getConversations({
        sortBy: "updated_at",
        sortOrder: "asc",
      });

      expect(conversations[0].uuid).toBe("conv-2"); // Oldest first
      expect(conversations[2].uuid).toBe("conv-1"); // Most recent last
    });

    it("sorts by name", async () => {
      const { conversations } = await getConversations({
        sortBy: "name",
        sortOrder: "asc",
      });

      expect(conversations[0].name).toBe("React Hooks Discussion");
      expect(conversations[1].name).toBe("TypeScript Types");
      expect(conversations[2].name).toBe("Vue.js Components");
    });

    it("sorts by message_count", async () => {
      const { conversations } = await getConversations({
        sortBy: "message_count",
        sortOrder: "desc",
      });

      expect(conversations[0].message_count).toBe(20);
      expect(conversations[1].message_count).toBe(15);
      expect(conversations[2].message_count).toBe(5);
    });

    it("filters by search in name", async () => {
      const { conversations, total } = await getConversations({
        search: "react",
      });

      expect(total).toBe(1);
      expect(conversations[0].uuid).toBe("conv-1");
    });

    it("filters by search in summary", async () => {
      const { conversations, total } = await getConversations({
        search: "generic",
      });

      expect(total).toBe(1);
      expect(conversations[0].uuid).toBe("conv-2");
    });

    it("filters by search in preview", async () => {
      const { conversations, total } = await getConversations({
        search: "components",
      });

      expect(total).toBe(1);
      expect(conversations[0].uuid).toBe("conv-3");
    });

    it("search is case-insensitive", async () => {
      const { total } = await getConversations({ search: "REACT" });
      expect(total).toBe(1);
    });

    it("handles null summary in search", async () => {
      const { conversations } = await getConversations({ search: "vue" });
      expect(conversations[0].uuid).toBe("conv-3");
    });

    it("paginates with limit and offset", async () => {
      const { conversations, total } = await getConversations({
        limit: 2,
        offset: 0,
      });

      expect(total).toBe(3); // Total count unchanged
      expect(conversations).toHaveLength(2);
    });

    it("handles offset correctly", async () => {
      const { conversations } = await getConversations({
        limit: 2,
        offset: 1,
      });

      expect(conversations).toHaveLength(2);
      expect(conversations[0].uuid).toBe("conv-3"); // Second item
    });

    it("returns empty when no matches", async () => {
      const { conversations, total } = await getConversations({
        search: "nonexistent",
      });

      expect(total).toBe(0);
      expect(conversations).toEqual([]);
    });
  });

  describe("getConversation", () => {
    it("returns conversation by uuid", async () => {
      const conv = createConversation({ uuid: "conv-123" });
      await db.conversations.add(conv);

      const result = await getConversation("conv-123");

      expect(result).toEqual(conv);
    });

    it("returns undefined for non-existent uuid", async () => {
      const result = await getConversation("nonexistent");
      expect(result).toBeUndefined();
    });
  });

  describe("getMessages", () => {
    beforeEach(async () => {
      // Add 25 messages to a conversation
      const messages = Array.from({ length: 25 }, (_, i) =>
        createMessage("conv-1", i, { text: `Message ${i}` }),
      );
      await db.messages.bulkAdd(messages);
    });

    it("returns paginated messages with total", async () => {
      const { messages, total } = await getMessages("conv-1", {
        offset: 0,
        limit: 10,
      });

      expect(total).toBe(25);
      expect(messages).toHaveLength(10);
    });

    it("returns messages in index order", async () => {
      const { messages } = await getMessages("conv-1", { offset: 0, limit: 5 });

      expect(messages[0].index).toBe(0);
      expect(messages[1].index).toBe(1);
      expect(messages[4].index).toBe(4);
    });

    it("handles offset correctly", async () => {
      const { messages } = await getMessages("conv-1", {
        offset: 10,
        limit: 5,
      });

      expect(messages[0].index).toBe(10);
      expect(messages[4].index).toBe(14);
    });

    it("uses default limit of 50", async () => {
      const { messages } = await getMessages("conv-1");

      expect(messages).toHaveLength(25); // All 25 messages (less than default 50)
    });

    it("returns empty for non-existent conversation", async () => {
      const { messages, total } = await getMessages("nonexistent");

      expect(total).toBe(0);
      expect(messages).toEqual([]);
    });
  });

  describe("getAllMessages", () => {
    it("returns all messages for conversation in order", async () => {
      const messages = Array.from({ length: 10 }, (_, i) =>
        createMessage("conv-1", i),
      );
      // Add in random order to test sorting
      await db.messages.bulkAdd([
        messages[5],
        messages[2],
        messages[8],
        messages[0],
        messages[3],
        messages[7],
        messages[1],
        messages[9],
        messages[4],
        messages[6],
      ]);

      const result = await getAllMessages("conv-1");

      expect(result).toHaveLength(10);
      result.forEach((msg, i) => {
        expect(msg.index).toBe(i);
      });
    });

    it("returns empty array for non-existent conversation", async () => {
      const result = await getAllMessages("nonexistent");
      expect(result).toEqual([]);
    });
  });

  describe("searchMessages", () => {
    beforeEach(async () => {
      await db.messages.bulkAdd([
        createMessage("conv-1", 0, { text: "Hello world" }),
        createMessage("conv-1", 1, { text: "React is great" }),
        createMessage("conv-1", 2, { text: "TypeScript types" }),
        createMessage("conv-2", 0, { text: "React hooks tutorial" }),
        createMessage("conv-2", 1, { text: "Something else" }),
      ]);
    });

    it("searches across all conversations", async () => {
      const results = await searchMessages("react");

      expect(results).toHaveLength(2);
    });

    it("is case-insensitive", async () => {
      const results = await searchMessages("REACT");

      expect(results).toHaveLength(2);
    });

    it("filters by conversation when specified", async () => {
      const results = await searchMessages("react", {
        conversationUuid: "conv-1",
      });

      expect(results).toHaveLength(1);
      expect(results[0].conversation_uuid).toBe("conv-1");
    });

    it("respects limit", async () => {
      const results = await searchMessages("", { limit: 2 });

      expect(results).toHaveLength(2);
    });

    it("returns empty for no matches", async () => {
      const results = await searchMessages("nonexistent");

      expect(results).toEqual([]);
    });
  });

  describe("getStats", () => {
    it("returns stats from meta table", async () => {
      await db.meta.bulkPut([
        { key: "total_conversations", value: 100 },
        { key: "total_messages", value: 5000 },
        { key: "imported_at", value: "2024-01-15T10:00:00Z" },
      ]);

      const stats = await getStats();

      expect(stats).toEqual({
        totalConversations: 100,
        totalMessages: 5000,
        importedAt: "2024-01-15T10:00:00Z",
      });
    });

    it("returns defaults when no stats exist", async () => {
      const stats = await getStats();

      expect(stats).toEqual({
        totalConversations: 0,
        totalMessages: 0,
        importedAt: null,
      });
    });
  });

  describe("Memory functions", () => {
    describe("getGeneralMemory", () => {
      it("returns general memory when exists", async () => {
        const memory = createGeneralMemory();
        await db.generalMemory.add(memory);

        const result = await getGeneralMemory();

        expect(result).toEqual(memory);
      });

      it("returns null when no general memory", async () => {
        const result = await getGeneralMemory();
        expect(result).toBeNull();
      });
    });

    describe("getProjectMemories", () => {
      it("returns all project memories", async () => {
        await db.projectMemories.bulkAdd([
          createProjectMemory({ uuid: "proj-1", name: "Project A" }),
          createProjectMemory({ uuid: "proj-2", name: "Project B" }),
        ]);

        const result = await getProjectMemories();

        expect(result).toHaveLength(2);
      });

      it("returns empty array when none exist", async () => {
        const result = await getProjectMemories();
        expect(result).toEqual([]);
      });
    });

    describe("getProjectMemory", () => {
      it("returns specific project memory", async () => {
        const project = createProjectMemory({ uuid: "proj-123" });
        await db.projectMemories.add(project);

        const result = await getProjectMemory("proj-123");

        expect(result).toEqual(project);
      });

      it("returns null for non-existent project", async () => {
        const result = await getProjectMemory("nonexistent");
        expect(result).toBeNull();
      });
    });

    describe("searchMemories", () => {
      beforeEach(async () => {
        await db.generalMemory.add(
          createGeneralMemory({
            sections: [
              { title: "Work Context", content: "Senior developer at Acme" },
              { title: "Skills", content: "React, TypeScript, Node.js" },
            ],
          }),
        );
        await db.projectMemories.bulkAdd([
          createProjectMemory({
            uuid: "proj-1",
            name: "Web App",
            sections: [
              { title: "Stack", content: "React and TypeScript" },
              { title: "Goals", content: "Build dashboard" },
            ],
          }),
          createProjectMemory({
            uuid: "proj-2",
            name: "CLI Tool",
            sections: [{ title: "Stack", content: "Node.js and Commander" }],
          }),
        ]);
      });

      it("searches in general memory sections", async () => {
        const { generalMatches, projectMatches } =
          await searchMemories("developer");

        expect(generalMatches).toHaveLength(1);
        expect(generalMatches[0].title).toBe("Work Context");
        expect(projectMatches).toHaveLength(0);
      });

      it("searches in project memory sections", async () => {
        const { generalMatches, projectMatches } =
          await searchMemories("dashboard");

        expect(generalMatches).toHaveLength(0);
        expect(projectMatches).toHaveLength(1);
        expect(projectMatches[0].project.name).toBe("Web App");
      });

      it("searches across both general and project memories", async () => {
        const { generalMatches, projectMatches } =
          await searchMemories("react");

        expect(generalMatches).toHaveLength(1); // Skills section
        expect(projectMatches).toHaveLength(1); // Web App project
      });

      it("matches section titles", async () => {
        const { generalMatches } = await searchMemories("skills");

        expect(generalMatches).toHaveLength(1);
        expect(generalMatches[0].title).toBe("Skills");
      });

      it("is case-insensitive", async () => {
        const { generalMatches } = await searchMemories("REACT");

        expect(generalMatches).toHaveLength(1);
      });

      it("returns empty when no matches", async () => {
        const { generalMatches, projectMatches } =
          await searchMemories("python");

        expect(generalMatches).toEqual([]);
        expect(projectMatches).toEqual([]);
      });
    });
  });

  describe("importFromJSON", () => {
    const mockFetch = vi.fn();

    beforeEach(() => {
      globalThis.fetch = mockFetch;
      mockFetch.mockReset();
    });

    it("imports conversations and messages from JSON files", async () => {
      // Mock index.json
      mockFetch.mockImplementation((url: string) => {
        if (url === "/data/index.json") {
          return Promise.resolve({
            json: () =>
              Promise.resolve({
                generated_at: "2024-01-15T00:00:00Z",
                conversations: [
                  createConversation({ uuid: "conv-1", message_count: 2 }),
                  createConversation({ uuid: "conv-2", message_count: 1 }),
                ],
              }),
          });
        }
        if (url === "/data/conversations/conv-1.json") {
          return Promise.resolve({
            json: () =>
              Promise.resolve({
                messages: [
                  {
                    uuid: "msg-1",
                    sender: "human",
                    text: "Hi",
                    created_at: "2024-01-01",
                    updated_at: "2024-01-01",
                  },
                  {
                    uuid: "msg-2",
                    sender: "assistant",
                    text: "Hello!",
                    created_at: "2024-01-01",
                    updated_at: "2024-01-01",
                  },
                ],
              }),
          });
        }
        if (url === "/data/conversations/conv-2.json") {
          return Promise.resolve({
            json: () =>
              Promise.resolve({
                messages: [
                  {
                    uuid: "msg-3",
                    sender: "human",
                    text: "Test",
                    created_at: "2024-01-01",
                    updated_at: "2024-01-01",
                  },
                ],
              }),
          });
        }
        return Promise.reject(new Error(`Unexpected fetch: ${url}`));
      });

      await importFromJSON();

      // Verify conversations imported
      const convCount = await db.conversations.count();
      expect(convCount).toBe(2);

      // Verify messages imported
      const msgCount = await db.messages.count();
      expect(msgCount).toBe(3);

      // Verify meta data set
      const initialized = await isDatabaseInitialized();
      expect(initialized).toBe(true);
    });

    it("reports progress during import", async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url === "/data/index.json") {
          return Promise.resolve({
            json: () =>
              Promise.resolve({
                generated_at: "2024-01-15T00:00:00Z",
                conversations: [createConversation({ uuid: "conv-1" })],
              }),
          });
        }
        if (url.includes("/data/conversations/")) {
          return Promise.resolve({
            json: () => Promise.resolve({ messages: [] }),
          });
        }
        return Promise.reject(new Error(`Unexpected fetch: ${url}`));
      });

      const progressUpdates: string[] = [];
      await importFromJSON((progress) => {
        progressUpdates.push(progress.phase);
      });

      expect(progressUpdates).toContain("loading");
      expect(progressUpdates).toContain("conversations");
      expect(progressUpdates).toContain("messages");
      expect(progressUpdates).toContain("complete");
    });

    it("handles failed conversation fetch gracefully", async () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      mockFetch.mockImplementation((url: string) => {
        if (url === "/data/index.json") {
          return Promise.resolve({
            json: () =>
              Promise.resolve({
                generated_at: "2024-01-15T00:00:00Z",
                conversations: [
                  createConversation({ uuid: "conv-1" }),
                  createConversation({ uuid: "conv-fail" }),
                ],
              }),
          });
        }
        if (url === "/data/conversations/conv-1.json") {
          return Promise.resolve({
            json: () =>
              Promise.resolve({
                messages: [
                  {
                    uuid: "msg-1",
                    sender: "human",
                    text: "Hi",
                    created_at: "",
                    updated_at: "",
                  },
                ],
              }),
          });
        }
        if (url === "/data/conversations/conv-fail.json") {
          return Promise.reject(new Error("Network error"));
        }
        return Promise.reject(new Error(`Unexpected fetch: ${url}`));
      });

      await importFromJSON();

      // Should still complete with partial data
      const initialized = await isDatabaseInitialized();
      expect(initialized).toBe(true);

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it("throws on index.json fetch failure", async () => {
      mockFetch.mockRejectedValue(new Error("Network error"));

      await expect(importFromJSON()).rejects.toThrow("Network error");
    });
  });

  describe("importMemories", () => {
    const mockFetch = vi.fn();

    beforeEach(() => {
      globalThis.fetch = mockFetch;
      mockFetch.mockReset();
    });

    it("imports general and project memories", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            general_memory: {
              content: "General content",
              sections: [{ title: "Work", content: "Developer" }],
            },
            project_memories: [
              createProjectMemory({ uuid: "proj-1" }),
              createProjectMemory({ uuid: "proj-2" }),
            ],
          }),
      });

      await importMemories();

      const general = await getGeneralMemory();
      expect(general).not.toBeNull();
      expect(general?.content).toBe("General content");

      const projects = await getProjectMemories();
      expect(projects).toHaveLength(2);

      const memImported = await db.meta.get("memories_imported");
      expect(memImported?.value).toBe(true);
    });

    it("handles missing memories file gracefully", async () => {
      mockFetch.mockResolvedValue({ ok: false });

      const progressMessages: string[] = [];
      await importMemories((msg) => progressMessages.push(msg));

      expect(progressMessages).toContain("No memories file found");
    });

    it("handles fetch error gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValue(new Error("Network error"));

      // Should not throw
      await importMemories();

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it("reports progress during import", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            general_memory: { content: "Test", sections: [] },
            project_memories: [createProjectMemory({ uuid: "proj-1" })],
          }),
      });

      const messages: string[] = [];
      await importMemories((msg) => messages.push(msg));

      expect(messages).toContain("Loading memories...");
      expect(messages).toContain("General memory imported");
      expect(
        messages.some((m) => m.includes("project memories imported")),
      ).toBe(true);
    });
  });
});
