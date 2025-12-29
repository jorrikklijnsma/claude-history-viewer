import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useParams } from "react-router-dom";
import { useAppStore } from "@/store/appStore";
import {
  Loader2,
  Calendar,
  MessageSquare,
  Clock,
  Info,
  X,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsDown,
  AlertCircle,
} from "lucide-react";
import { format } from "date-fns";
import clsx from "clsx";
import MessageBubble from "./MessageBubble";
import ReactMarkdown from "react-markdown";

export default function ConversationView() {
  const { uuid } = useParams<{ uuid: string }>();
  const {
    activeConversationMeta: conv,
    activeMessages: messages,
    activeMessagesTotal: totalMessages,
    activeMessagesLoading: loading,
    loadedMessageRange,
    loadConversation,
    loadMoreMessages,
    loadAllMessages,
  } = useAppStore();

  // UI State
  const [showInfo, setShowInfo] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [useRegex, setUseRegex] = useState(false);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [regexError, setRegexError] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (uuid) {
      loadConversation(uuid);
      setSearchQuery("");
      setCurrentMatchIndex(0);
      setSearchOpen(false);
    }
  }, [uuid, loadConversation]);

  // Scroll detection for lazy loading
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;

      // Load more when near bottom
      if (scrollHeight - scrollTop - clientHeight < 500) {
        if (loadedMessageRange.end < totalMessages && !loading) {
          loadMoreMessages("down");
        }
      }

      // Load more when near top
      if (scrollTop < 500 && loadedMessageRange.start > 0 && !loading) {
        loadMoreMessages("up");
      }
    },
    [loadedMessageRange, totalMessages, loading, loadMoreMessages],
  );

  // Search logic with regex support
  const searchMatches = useMemo(() => {
    if (!searchQuery.trim()) return [];

    const matches: number[] = [];
    setRegexError(null);

    let searchFn: (text: string) => boolean;

    if (useRegex) {
      try {
        const regex = new RegExp(searchQuery, "i");
        searchFn = (text) => regex.test(text);
      } catch (e) {
        setRegexError((e as Error).message);
        return [];
      }
    } else {
      const q = searchQuery.toLowerCase();
      searchFn = (text) => text.toLowerCase().includes(q);
    }

    messages.forEach((msg, index) => {
      if (searchFn(msg.text)) {
        matches.push(index);
      }
    });

    return matches;
  }, [messages, searchQuery, useRegex]);

  useEffect(() => {
    setCurrentMatchIndex(0);
  }, [searchMatches.length]);

  const scrollToMatch = useCallback(
    (matchIndex: number) => {
      const messageIndex = searchMatches[matchIndex];
      const element = messageRefs.current.get(messageIndex);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    },
    [searchMatches],
  );

  const goToNextMatch = () => {
    if (searchMatches.length === 0) return;
    const next = (currentMatchIndex + 1) % searchMatches.length;
    setCurrentMatchIndex(next);
    scrollToMatch(next);
  };

  const goToPrevMatch = () => {
    if (searchMatches.length === 0) return;
    const prev =
      (currentMatchIndex - 1 + searchMatches.length) % searchMatches.length;
    setCurrentMatchIndex(prev);
    scrollToMatch(prev);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "f") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setSearchQuery("");
      }
      if (searchOpen && searchMatches.length > 0) {
        if (e.key === "Enter" && e.shiftKey) {
          e.preventDefault();
          goToPrevMatch();
        } else if (e.key === "Enter") {
          e.preventDefault();
          goToNextMatch();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchOpen, searchMatches.length, currentMatchIndex]);

  if (!conv && loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-claude-orange" size={32} />
      </div>
    );
  }

  if (!conv) {
    return (
      <div className="flex items-center justify-center h-full text-claude-text-muted">
        Conversation not found
      </div>
    );
  }

  const firstDate = messages[0]?.created_at;
  const lastDate = messages[messages.length - 1]?.created_at;
  const currentHighlight = searchMatches[currentMatchIndex];
  const hasMoreMessages = loadedMessageRange.end < totalMessages;
  const isPartiallyLoaded = messages.length < totalMessages;

  return (
    <div className="h-full flex flex-col">
      {/* Compact Header Bar */}
      <div className="border-b border-claude-border px-4 py-2 flex items-center justify-between flex-shrink-0 bg-claude-bg-secondary">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <h1 className="font-medium truncate">{conv.name || "Untitled"}</h1>
          <span className="text-xs text-claude-text-muted flex-shrink-0">
            {messages.length}
            {isPartiallyLoaded && `/${totalMessages}`} messages
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setSearchOpen(!searchOpen)}
            className={clsx(
              "p-1.5 rounded-lg transition-colors",
              searchOpen
                ? "bg-claude-orange text-white"
                : "hover:bg-claude-bg-tertiary text-claude-text-secondary hover:text-claude-text-primary",
            )}
            title="Search in chat (Cmd/Ctrl+F)"
          >
            <Search size={16} />
          </button>

          <button
            onClick={() => setShowInfo(!showInfo)}
            className={clsx(
              "p-1.5 rounded-lg transition-colors",
              showInfo
                ? "bg-claude-bg-tertiary text-claude-text-primary"
                : "hover:bg-claude-bg-tertiary text-claude-text-secondary hover:text-claude-text-primary",
            )}
            title="Conversation info"
          >
            <Info size={16} />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      {searchOpen && (
        <div className="border-b border-claude-border px-4 py-2 bg-claude-bg-secondary flex items-center gap-2 animate-fade-in">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-claude-text-muted"
              size={14}
            />
            <input
              type="text"
              placeholder={
                useRegex ? "Search with regex..." : "Search in conversation..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
              className={clsx(
                "w-full pl-8 pr-3 py-1.5 bg-claude-bg-primary border rounded-lg text-sm placeholder:text-claude-text-muted focus:outline-none",
                regexError
                  ? "border-red-500"
                  : "border-claude-border focus:border-claude-orange",
              )}
            />
          </div>

          <button
            onClick={() => setUseRegex(!useRegex)}
            className={clsx(
              "px-2 py-1.5 rounded-lg text-xs font-mono transition-colors",
              useRegex
                ? "bg-claude-orange text-white"
                : "bg-claude-bg-tertiary text-claude-text-secondary hover:text-claude-text-primary",
            )}
            title="Toggle regex search"
          >
            .*
          </button>

          {searchQuery && (
            <div className="flex items-center gap-1">
              <span className="text-xs text-claude-text-muted min-w-[60px]">
                {searchMatches.length > 0
                  ? `${currentMatchIndex + 1}/${searchMatches.length}`
                  : "No matches"}
              </span>
              <button
                onClick={goToPrevMatch}
                disabled={searchMatches.length === 0}
                className="p-1 hover:bg-claude-bg-tertiary rounded disabled:opacity-30"
              >
                <ChevronUp size={16} />
              </button>
              <button
                onClick={goToNextMatch}
                disabled={searchMatches.length === 0}
                className="p-1 hover:bg-claude-bg-tertiary rounded disabled:opacity-30"
              >
                <ChevronDown size={16} />
              </button>
            </div>
          )}

          {/* Warning if searching partial data */}
          {isPartiallyLoaded && searchQuery && (
            <div className="flex items-center gap-1 text-xs text-yellow-500">
              <AlertCircle size={12} />
              <span>Partial</span>
            </div>
          )}

          <button
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery("");
            }}
            className="p-1 hover:bg-claude-bg-tertiary rounded text-claude-text-muted"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {regexError && (
        <div className="px-4 py-1.5 bg-red-500/10 text-red-400 text-xs">
          Invalid regex: {regexError}
        </div>
      )}

      {/* Info Panel */}
      {showInfo && (
        <div className="border-b border-claude-border px-4 py-3 bg-claude-bg-secondary animate-fade-in">
          {conv.summary && (
            <ReactMarkdown className="text-sm text-claude-text-secondary mb-3">
              {conv.summary}
            </ReactMarkdown>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-claude-text-muted">
            <div className="flex items-center gap-1.5">
              <MessageSquare size={12} />
              <span>{totalMessages} messages</span>
            </div>
            {firstDate && (
              <div className="flex items-center gap-1.5">
                <Calendar size={12} />
                <span>
                  Started {format(new Date(firstDate), "MMM d, yyyy")}
                </span>
              </div>
            )}
            {lastDate && (
              <div className="flex items-center gap-1.5">
                <Clock size={12} />
                <span>
                  Last: {format(new Date(lastDate), "MMM d, yyyy h:mm a")}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto"
        onScroll={handleScroll}
      >
        {/* Load all button for partial loads */}
        {isPartiallyLoaded && (
          <div className="sticky top-0 z-10 bg-claude-bg-primary/90 backdrop-blur-sm border-b border-claude-border px-4 py-2">
            <div className="max-w-4xl mx-auto flex items-center justify-between">
              <span className="text-xs text-claude-text-muted">
                Showing {messages.length} of {totalMessages} messages
              </span>
              <button
                onClick={loadAllMessages}
                disabled={loading}
                className="flex items-center gap-1.5 px-3 py-1 text-xs bg-claude-bg-tertiary hover:bg-claude-bg-secondary rounded-lg transition-colors disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <ChevronsDown size={12} />
                )}
                Load all messages
              </button>
            </div>
          </div>
        )}

        <div className="max-w-4xl mx-auto py-4 px-4">
          {messages.map((message, i) => (
            <div
              key={message.uuid}
              ref={(el) => {
                if (el) messageRefs.current.set(i, el);
              }}
            >
              <MessageBubble
                message={message}
                index={loadedMessageRange.start + i}
                highlight={searchQuery.length > 0 && searchMatches.includes(i)}
                isCurrentMatch={i === currentHighlight}
                searchQuery={searchQuery}
                useRegex={useRegex}
              />
            </div>
          ))}

          {/* Loading indicator at bottom */}
          {loading && hasMoreMessages && (
            <div className="flex justify-center py-4">
              <Loader2
                className="animate-spin text-claude-text-muted"
                size={20}
              />
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}
