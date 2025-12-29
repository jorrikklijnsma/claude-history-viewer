export interface ConversationMeta {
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

export interface ConversationIndex {
  generated_at: string;
  total_conversations: number;
  total_messages: number;
  conversations: ConversationMeta[];
}

// Full Conversation (loaded on demand)
export interface Message {
  uuid: string;
  sender: "human" | "assistant";
  text: string;
  created_at: string;
  updated_at: string;
  attachments?: unknown[];
  files?: unknown[];
  citations?: Citation[];
}

export interface Citation {
  url: string;
  title?: string;
}

export interface Conversation {
  uuid: string;
  name: string;
  summary: string | null;
  created_at: string;
  updated_at: string;
  messages: Message[];
}

// Memories
export interface Memory {
  id: string;
  content: string;
  created_at: string | null;
  source_conversation: string | null;
  type: string;
}

export interface MemoriesData {
  generated_at: string;
  total_memories: number;
  memories: Memory[];
}

// Statistics
export interface MonthActivity {
  month: string;
  conversations: number;
  messages: number;
}

export interface DayActivity {
  day: string;
  count: number;
}

export interface HourActivity {
  hour: number;
  count: number;
}

export interface ConversationHighlight {
  uuid: string;
  name: string;
  message_count?: number;
  word_count?: number;
  updated_at?: string;
}

export interface Stats {
  generated_at: string;
  overview: {
    total_conversations: number;
    total_messages: number;
    total_words: number;
    human_messages: number;
    assistant_messages: number;
    avg_messages_per_conversation: number;
    avg_words_per_conversation: number;
    first_conversation: string;
    last_conversation: string;
  };
  activity: {
    by_month: MonthActivity[];
    by_day_of_week: DayActivity[];
    by_hour: HourActivity[];
  };
  distributions: {
    conversation_lengths: Record<string, number>;
  };
  highlights: {
    longest_conversations: ConversationHighlight[];
    recent_conversations: ConversationHighlight[];
  };
}
