import { Citation, Message } from "@/types";
import Dexie, { type Table } from "dexie";

// Database record types
export interface ConversationRecord {
  uuid: string;
  name: string;
  summary: string | null;
  preview: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  human_messages: number;
  assistant_messages: number;
  word_count: number;
}

export interface MessageRecord extends Message {
  conversation_uuid: string;
  index: number; // Position in conversation
  uuid: string;
  sender: "human" | "assistant";
  text: string;
  created_at: string;
  updated_at: string;
  attachments?: unknown[];
  files?: unknown[];
  citations?: Citation[];
}

export interface MemorySection {
  title: string;
  content: string;
}

export interface GeneralMemoryRecord {
  id: string; // 'general'
  content: string;
  sections: MemorySection[];
}

export interface ProjectMemoryRecord {
  uuid: string;
  name: string;
  content: string;
  sections: MemorySection[];
  char_count: number;
}

export interface MetaRecord {
  key: string;
  value: string | number | boolean;
}

// Dexie database class
class ClaudeHistoryDB extends Dexie {
  conversations!: Table<ConversationRecord, string>;
  messages!: Table<MessageRecord, string>;
  generalMemory!: Table<GeneralMemoryRecord, string>;
  projectMemories!: Table<ProjectMemoryRecord, string>;
  meta!: Table<MetaRecord, string>;

  constructor() {
    super("claude-history");

    this.version(2).stores({
      conversations: "uuid, name, created_at, updated_at, message_count",
      messages:
        "uuid, conversation_uuid, sender, created_at, index, [conversation_uuid+index]",
      generalMemory: "id",
      projectMemories: "uuid, name",
      meta: "key",
    });
  }
}

export const db = new ClaudeHistoryDB();

// Database operations
export async function isDatabaseInitialized(): Promise<boolean> {
  try {
    const meta = await db.meta.get("initialized");
    return meta?.value === true;
  } catch {
    return false;
  }
}

export async function getDatabaseVersion(): Promise<string | null> {
  try {
    const meta = await db.meta.get("version");
    return (meta?.value as string) || null;
  } catch {
    return null;
  }
}

export async function clearDatabase(): Promise<void> {
  await db.conversations.clear();
  await db.messages.clear();
  await db.generalMemory.clear();
  await db.projectMemories.clear();
  await db.meta.clear();
}

export interface ImportProgress {
  phase: "loading" | "conversations" | "messages" | "indexing" | "complete";
  current: number;
  total: number;
  message: string;
}

export async function importFromJSON(
  onProgress?: (progress: ImportProgress) => void,
): Promise<void> {
  const report = (
    phase: ImportProgress["phase"],
    current: number,
    total: number,
    message: string,
  ) => {
    onProgress?.({ phase, current, total, message });
  };

  try {
    // Load index.json
    report("loading", 0, 100, "Loading conversation index...");
    const indexRes = await fetch("/data/index.json");
    const indexData = await indexRes.json();

    const conversationMetas: ConversationRecord[] = indexData.conversations;
    const totalConversations = conversationMetas.length;

    // Clear existing data
    report("loading", 10, 100, "Preparing database...");
    await clearDatabase();

    // Import conversations metadata
    report(
      "conversations",
      0,
      totalConversations,
      "Importing conversations...",
    );
    await db.conversations.bulkAdd(conversationMetas);
    report(
      "conversations",
      totalConversations,
      totalConversations,
      "Conversations imported",
    );

    // Import messages from each conversation file
    let processedConversations = 0;
    let totalMessages = 0;

    // Process in batches to avoid overwhelming the browser
    const BATCH_SIZE = 10;

    for (let i = 0; i < conversationMetas.length; i += BATCH_SIZE) {
      const batch = conversationMetas.slice(i, i + BATCH_SIZE);

      const batchPromises = batch.map(async (conv) => {
        try {
          const res = await fetch(`/data/conversations/${conv.uuid}.json`);
          const convData = await res.json();

          const messages: MessageRecord[] = convData.messages.map(
            (msg: any, index: number) => ({
              uuid: msg.uuid,
              conversation_uuid: conv.uuid,
              sender: msg.sender,
              text: msg.text || "",
              created_at: msg.created_at,
              updated_at: msg.updated_at,
              index,
              attachments: msg.attachments,
              files: msg.files,
              citations: msg.citations,
            }),
          );

          await db.messages.bulkAdd(messages);
          return messages.length;
        } catch (e) {
          console.warn(`Failed to load conversation ${conv.uuid}:`, e);
          return 0;
        }
      });

      const results = await Promise.all(batchPromises);
      totalMessages += results.reduce((a, b) => a + b, 0);
      processedConversations += batch.length;

      report(
        "messages",
        processedConversations,
        totalConversations,
        `Importing messages... (${processedConversations}/${totalConversations} conversations)`,
      );
    }

    // Mark as initialized
    report("indexing", 0, 1, "Finalizing...");
    await db.meta.bulkPut([
      { key: "initialized", value: true },
      { key: "version", value: indexData.generated_at },
      { key: "total_conversations", value: totalConversations },
      { key: "total_messages", value: totalMessages },
      { key: "imported_at", value: new Date().toISOString() },
    ]);

    report(
      "complete",
      100,
      100,
      `Imported ${totalConversations} conversations with ${totalMessages} messages`,
    );
  } catch (error) {
    console.error("Import failed:", error);
    throw error;
  }
}

// Import memories separately (called after main import)
export async function importMemories(
  onProgress?: (message: string) => void,
): Promise<void> {
  try {
    onProgress?.("Loading memories...");

    const res = await fetch("/data/memories.json");
    if (!res.ok) {
      onProgress?.("No memories file found");
      return;
    }

    const data = await res.json();

    // Clear existing memories
    await db.generalMemory.clear();
    await db.projectMemories.clear();

    // Import general memory
    if (data.general_memory) {
      await db.generalMemory.put({
        id: "general",
        content: data.general_memory.content,
        sections: data.general_memory.sections || [],
      });
      onProgress?.("General memory imported");
    }

    // Import project memories
    if (data.project_memories?.length > 0) {
      await db.projectMemories.bulkAdd(data.project_memories);
      onProgress?.(`${data.project_memories.length} project memories imported`);
    }

    // Update meta
    await db.meta.put({ key: "memories_imported", value: true });
    await db.meta.put({
      key: "memories_imported_at",
      value: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Memory import failed:", error);
    // Don't throw - memories are optional
  }
}

// Query functions
export async function getConversations(
  options: {
    search?: string;
    sortBy?: "updated_at" | "created_at" | "name" | "message_count";
    sortOrder?: "asc" | "desc";
    limit?: number;
    offset?: number;
  } = {},
): Promise<{ conversations: ConversationRecord[]; total: number }> {
  const {
    search,
    sortBy = "updated_at",
    sortOrder = "desc",
    limit = 50,
    offset = 0,
  } = options;

  const collection = db.conversations.toCollection();

  // Get all for filtering/sorting (IndexedDB doesn't support complex queries well)
  let results = await collection.toArray();

  // Search filter
  if (search) {
    const q = search.toLowerCase();
    results = results.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.summary?.toLowerCase().includes(q) ||
        c.preview.toLowerCase().includes(q),
    );
  }

  // Sort
  results.sort((a, b) => {
    let aVal = a[sortBy];
    let bVal = b[sortBy];

    if (typeof aVal === "string") {
      aVal = aVal.toLowerCase();
      bVal = (bVal as string).toLowerCase();
    }

    if (sortOrder === "asc") {
      return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
    } else {
      return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
    }
  });

  const total = results.length;
  const paginated = results.slice(offset, offset + limit);

  return { conversations: paginated, total };
}

export async function getConversation(
  uuid: string,
): Promise<ConversationRecord | undefined> {
  return db.conversations.get(uuid);
}

export async function getMessages(
  conversationUuid: string,
  options: { offset?: number; limit?: number } = {},
): Promise<{ messages: MessageRecord[]; total: number }> {
  const { offset = 0, limit = 50 } = options;

  // Get total count
  const total = await db.messages
    .where("conversation_uuid")
    .equals(conversationUuid)
    .count();

  // Get paginated messages ordered by index
  const messages = await db.messages
    .where("[conversation_uuid+index]")
    .between(
      [conversationUuid, offset],
      [conversationUuid, offset + limit - 1],
      true,
      true,
    )
    .toArray();

  // Sort by index to ensure order
  messages.sort((a, b) => a.index - b.index);

  return { messages, total };
}

export async function getAllMessages(
  conversationUuid: string,
): Promise<MessageRecord[]> {
  const messages = await db.messages
    .where("conversation_uuid")
    .equals(conversationUuid)
    .toArray();

  messages.sort((a, b) => a.index - b.index);
  return messages;
}

export async function searchMessages(
  query: string,
  options: { conversationUuid?: string; limit?: number } = {},
): Promise<MessageRecord[]> {
  const { conversationUuid, limit = 100 } = options;

  const q = query.toLowerCase();

  const collection = conversationUuid
    ? db.messages.where("conversation_uuid").equals(conversationUuid)
    : db.messages.toCollection();

  const results: MessageRecord[] = [];

  await collection.each((msg) => {
    if (results.length >= limit) return;
    if (msg.text.toLowerCase().includes(q)) {
      results.push(msg);
    }
  });

  return results;
}

export async function getStats(): Promise<{
  totalConversations: number;
  totalMessages: number;
  importedAt: string | null;
}> {
  const [convCount, msgCount, importedAt] = await Promise.all([
    db.meta.get("total_conversations"),
    db.meta.get("total_messages"),
    db.meta.get("imported_at"),
  ]);

  return {
    totalConversations: (convCount?.value as number) || 0,
    totalMessages: (msgCount?.value as number) || 0,
    importedAt: (importedAt?.value as string) || null,
  };
}

// Memory queries
export async function getGeneralMemory(): Promise<GeneralMemoryRecord | null> {
  const memory = await db.generalMemory.get("general");
  return memory || null;
}

export async function getProjectMemories(): Promise<ProjectMemoryRecord[]> {
  return db.projectMemories.toArray();
}

export async function getProjectMemory(
  uuid: string,
): Promise<ProjectMemoryRecord | null> {
  const memory = await db.projectMemories.get(uuid);
  return memory || null;
}

export async function searchMemories(query: string): Promise<{
  generalMatches: MemorySection[];
  projectMatches: { project: ProjectMemoryRecord; sections: MemorySection[] }[];
}> {
  const q = query.toLowerCase();

  const generalMatches: MemorySection[] = [];
  const projectMatches: {
    project: ProjectMemoryRecord;
    sections: MemorySection[];
  }[] = [];

  // Search general memory
  const general = await getGeneralMemory();
  if (general) {
    for (const section of general.sections) {
      if (
        section.title.toLowerCase().includes(q) ||
        section.content.toLowerCase().includes(q)
      ) {
        generalMatches.push(section);
      }
    }
  }

  // Search project memories
  const projects = await getProjectMemories();
  for (const project of projects) {
    const matchingSections: MemorySection[] = [];
    for (const section of project.sections) {
      if (
        section.title.toLowerCase().includes(q) ||
        section.content.toLowerCase().includes(q)
      ) {
        matchingSections.push(section);
      }
    }
    if (matchingSections.length > 0) {
      projectMatches.push({ project, sections: matchingSections });
    }
  }

  return { generalMatches, projectMatches };
}
