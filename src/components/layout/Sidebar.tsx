import { useMemo, useEffect } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { useAppStore } from "@/store/appStore";
import { Search, MessageSquare, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import clsx from "clsx";

export default function Sidebar() {
  const {
    conversations,
    conversationsLoading,
    searchQuery,
    setSearchQuery,
    sidebarOpen,
  } = useAppStore();
  const { uuid: activeUuid } = useParams();
  const location = useLocation();

  // Only show sidebar on chat pages
  const showSidebar =
    location.pathname === "/" || location.pathname.startsWith("/chat");

  // Filter conversations based on search
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;

    const q = searchQuery.toLowerCase();
    return conversations.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.summary?.toLowerCase().includes(q) ||
        c.preview.toLowerCase().includes(q),
    );
  }, [conversations, searchQuery]);

  // Reload conversations when search changes (debounced via the filter above)
  useEffect(() => {
    // The filtering is done client-side since we load all conversations
    // For very large datasets, you could search via IndexedDB instead
  }, [searchQuery]);

  if (!showSidebar) return null;

  return (
    <aside
      className={clsx(
        "border-r border-claude-border bg-claude-bg-secondary flex flex-col transition-all duration-200 overflow-hidden flex-shrink-0",
        sidebarOpen ? "w-72" : "w-0",
      )}
    >
      {/* Search */}
      <div className="p-2 border-b border-claude-border flex-shrink-0">
        <div className="relative">
          <Search
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-claude-text-muted"
            size={14}
          />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-claude-bg-primary border border-claude-border rounded-lg text-sm placeholder:text-claude-text-muted focus:outline-none focus:border-claude-orange"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto">
        {conversationsLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2
              className="animate-spin text-claude-text-muted"
              size={20}
            />
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="text-center py-8 text-claude-text-muted text-sm">
            {searchQuery ? "No matches" : "No conversations"}
          </div>
        ) : (
          <div className="py-1">
            {filteredConversations.map((conv) => (
              <Link
                key={conv.uuid}
                to={`/chat/${conv.uuid}`}
                className={clsx(
                  "block px-2 py-2 mx-1 rounded-lg transition-colors",
                  activeUuid === conv.uuid
                    ? "bg-claude-bg-tertiary"
                    : "hover:bg-claude-bg-primary",
                )}
              >
                <div className="flex items-start gap-2">
                  <MessageSquare
                    className="text-claude-text-muted flex-shrink-0 mt-0.5"
                    size={14}
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-sm truncate leading-tight">
                      {conv.name || "Untitled"}
                    </h3>
                    <p className="text-xs text-claude-text-muted truncate mt-0.5">
                      {conv.preview || "No preview"}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-claude-text-muted">
                      <span>{conv.message_count} msgs</span>
                      <span>•</span>
                      <span>
                        {formatDistanceToNow(new Date(conv.updated_at), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-2 border-t border-claude-border text-xs text-claude-text-muted flex-shrink-0">
        {filteredConversations.length} of {conversations.length} chats
      </div>
    </aside>
  );
}
