import { useState, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import { format } from "date-fns";
import { User, Bot, ChevronDown, ChevronUp, Copy, Check } from "lucide-react";
import clsx from "clsx";
import type { Message } from "@/types";

interface MessageBubbleProps {
  message: Message;
  index: number;
  highlight?: boolean;
  isCurrentMatch?: boolean;
  searchQuery?: string;
  useRegex?: boolean;
}

export default function MessageBubble({
  message,
  index,
  highlight,
  isCurrentMatch,
  searchQuery,
  useRegex,
}: MessageBubbleProps) {
  const [expanded, setExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  const isHuman = message.sender === "human";
  const isEmpty = !message.text || message.text.trim() === "";
  const isLong = message.text.length > 2000;

  // Detect unsupported block placeholder from Claude export
  const unsupportedBlockPattern =
    /^```\nThis block is not supported on your current device yet\.\n```$/;
  const isUnsupportedBlock = unsupportedBlockPattern.test(message.text.trim());

  // Detect if it's a partial message (has unsupported block mixed with content)
  const hasUnsupportedBlock = message.text.includes(
    "This block is not supported on your current device yet.",
  );

  // Clean the text by removing unsupported block markers if mixed with other content
  const cleanedText =
    hasUnsupportedBlock && !isUnsupportedBlock
      ? message.text.replace(
          /```\nThis block is not supported on your current device yet\.\n```/g,
          "[Web search or tool use occurred here]",
        )
      : message.text;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Highlight matching text
  const highlightedText = useMemo(() => {
    if (!searchQuery || !highlight) return null;

    try {
      const regex = useRegex
        ? new RegExp(`(${searchQuery})`, "gi")
        : new RegExp(
            `(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
            "gi",
          );

      const parts = message.text.split(regex);

      return parts.map((part, i) => {
        if (regex.test(part)) {
          return (
            <mark
              key={i}
              className="bg-yellow-500/40 text-inherit rounded px-0.5"
            >
              {part}
            </mark>
          );
        }
        return part;
      });
    } catch {
      return null;
    }
  }, [message.text, searchQuery, highlight, useRegex]);

  return (
    <div
      className={clsx(
        "mb-4 animate-fade-in transition-all duration-200",
        isHuman ? "pr-8" : "pl-8",
        isCurrentMatch &&
          "ring-2 ring-claude-orange ring-offset-2 ring-offset-claude-bg-primary rounded-xl",
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-1.5">
        <div
          className={clsx(
            "w-6 h-6 rounded-full flex items-center justify-center",
            isHuman ? "bg-blue-600" : "bg-claude-orange",
          )}
        >
          {isHuman ? (
            <User size={12} className="text-white" />
          ) : (
            <Bot size={12} className="text-white" />
          )}
        </div>
        <span className="font-medium text-sm">
          {isHuman ? "You" : "Claude"}
        </span>
        <span className="text-xs text-claude-text-muted">
          {format(new Date(message.created_at), "MMM d, h:mm a")}
        </span>
        <span className="text-xs text-claude-text-muted">#{index + 1}</span>

        {/* Actions */}
        <div className="ml-auto flex items-center gap-0.5">
          <button
            onClick={handleCopy}
            className="p-1 hover:bg-claude-bg-tertiary rounded transition-colors text-claude-text-muted hover:text-claude-text-primary"
            title="Copy message"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          {isLong && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1 hover:bg-claude-bg-tertiary rounded transition-colors text-claude-text-muted hover:text-claude-text-primary"
              title={expanded ? "Collapse" : "Expand"}
            >
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div
        className={clsx(
          "rounded-xl p-3",
          isHuman ? "bg-claude-bg-tertiary" : "bg-claude-bg-secondary",
          highlight && "ring-1 ring-yellow-500/50",
          !expanded && "max-h-32 overflow-hidden relative",
        )}
      >
        {isEmpty ? (
          <p className="text-claude-text-muted italic text-sm">
            [Empty message - possibly interrupted]
          </p>
        ) : isUnsupportedBlock ? (
          <div className="flex items-center gap-2 text-claude-text-muted italic text-sm">
            <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-claude-bg-primary rounded-lg">
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
              Web search, tool use, or other action occurred here (not included
              in export)
            </span>
          </div>
        ) : highlightedText ? (
          <div className="message-content text-sm leading-relaxed whitespace-pre-wrap">
            {highlightedText}
          </div>
        ) : (
          <div className="message-content text-sm leading-relaxed">
            <ReactMarkdown
              components={{
                pre: ({ children }) => (
                  <pre className="bg-claude-bg-primary rounded-lg p-3 overflow-x-auto my-2 text-xs">
                    {children}
                  </pre>
                ),
                code: ({ className, children, ...props }) => {
                  const isInline = !className;
                  return isInline ? (
                    <code
                      className="bg-claude-bg-tertiary px-1 py-0.5 rounded text-claude-orange text-xs"
                      {...props}
                    >
                      {children}
                    </code>
                  ) : (
                    <code className={className} {...props}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {cleanedText}
            </ReactMarkdown>
          </div>
        )}

        {/* Gradient fade for collapsed */}
        {!expanded && isLong && (
          <div
            className={clsx(
              "absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t to-transparent",
              isHuman ? "from-claude-bg-tertiary" : "from-claude-bg-secondary",
            )}
          />
        )}
      </div>

      {/* Attachments indicator */}
      {(message.attachments?.length || message.files?.length) && (
        <div className="mt-1.5 text-xs text-claude-text-muted">
          📎 {(message.attachments?.length || 0) + (message.files?.length || 0)}{" "}
          attachment(s)
        </div>
      )}

      {/* Citations */}
      {message.citations?.length && (
        <div className="mt-1.5 text-xs text-claude-text-muted">
          🔗 {message.citations.length} citation(s)
        </div>
      )}
    </div>
  );
}
