import { useAppStore } from "@/store/appStore";
import { useDatabaseStatus } from "@/components/DatabaseProvider";
import {
  MessageSquare,
  Calendar,
  Hash,
  Database,
  RefreshCw,
} from "lucide-react";

export default function ConversationList() {
  const { conversations, conversationsLoading } = useAppStore();
  const { reimport } = useDatabaseStatus();

  const totalMessages = conversations.reduce(
    (sum, c) => sum + c.message_count,
    0,
  );
  const lastActive = conversations[0]?.updated_at;

  if (conversationsLoading || conversations.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full bg-claude-bg-secondary flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="text-claude-text-muted" size={24} />
          </div>
          <p className="text-claude-text-secondary">
            {conversationsLoading
              ? "Loading conversations..."
              : "No conversations found"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      <div className="text-center mb-12">
        <div className="w-16 h-16 rounded-2xl bg-claude-orange flex items-center justify-center mx-auto mb-4">
          <span className="text-white font-bold text-2xl">C</span>
        </div>
        <h1 className="text-2xl font-bold mb-2">Claude History Viewer</h1>
        <p className="text-claude-text-secondary">
          Browse through your conversation history with Claude
        </p>
      </div>

      {/* Stats summary */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-claude-bg-secondary rounded-xl p-4 text-center">
          <MessageSquare
            className="mx-auto mb-2 text-claude-orange"
            size={24}
          />
          <div className="text-2xl font-bold">{conversations.length}</div>
          <div className="text-sm text-claude-text-muted">Conversations</div>
        </div>
        <div className="bg-claude-bg-secondary rounded-xl p-4 text-center">
          <Hash className="mx-auto mb-2 text-claude-orange" size={24} />
          <div className="text-2xl font-bold">
            {totalMessages.toLocaleString()}
          </div>
          <div className="text-sm text-claude-text-muted">Messages</div>
        </div>
        <div className="bg-claude-bg-secondary rounded-xl p-4 text-center">
          <Calendar className="mx-auto mb-2 text-claude-orange" size={24} />
          <div className="text-2xl font-bold">
            {lastActive ? new Date(lastActive).toLocaleDateString() : "-"}
          </div>
          <div className="text-sm text-claude-text-muted">Last Active</div>
        </div>
      </div>

      <div className="text-center text-claude-text-secondary mb-8">
        <p>Select a conversation from the sidebar to get started</p>
        <p className="text-sm mt-2 text-claude-text-muted">
          Use the search bar to find specific conversations
        </p>
      </div>

      {/* Database info */}
      <div className="bg-claude-bg-secondary rounded-xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-claude-text-muted">
            <Database size={16} />
            <span>Data stored locally in IndexedDB</span>
          </div>
          <button
            onClick={reimport}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-claude-bg-tertiary hover:bg-claude-bg-primary rounded-lg transition-colors text-claude-text-secondary hover:text-claude-text-primary"
            title="Re-import data from JSON files"
          >
            <RefreshCw size={12} />
            Re-import
          </button>
        </div>
      </div>
    </div>
  );
}
