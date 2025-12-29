import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MessageBubble from "./MessageBubble";
import type { Message } from "@/types";

// Factory for creating test messages
function createMessage(overrides: Partial<Message> = {}): Message {
  return {
    uuid: "msg-123",
    sender: "human",
    text: "Hello, this is a test message.",
    created_at: "2024-06-15T14:30:00Z",
    updated_at: "2024-06-15T14:30:00Z",
    ...overrides,
  };
}

describe("MessageBubble", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering basics", () => {
    it("renders human message with correct sender label", () => {
      render(<MessageBubble message={createMessage()} index={0} />);

      expect(screen.getByText("You")).toBeInTheDocument();
      expect(
        screen.getByText("Hello, this is a test message."),
      ).toBeInTheDocument();
    });

    it("renders assistant message with correct sender label", () => {
      render(
        <MessageBubble
          message={createMessage({ sender: "assistant" })}
          index={0}
        />,
      );

      expect(screen.getByText("Claude")).toBeInTheDocument();
    });

    it("displays formatted timestamp", () => {
      render(<MessageBubble message={createMessage()} index={0} />);

      // Check for date format pattern rather than exact time (timezone-independent)
      // Format is "MMM d, h:mm a" -> e.g., "Jun 15, 2:30 PM"
      const timestamp = screen.getByText(/Jun 15, \d{1,2}:\d{2} [AP]M/);
      expect(timestamp).toBeInTheDocument();
    });

    it("displays message index (1-based)", () => {
      render(<MessageBubble message={createMessage()} index={4} />);

      expect(screen.getByText("#5")).toBeInTheDocument();
    });

    it("renders markdown content", () => {
      const message = createMessage({
        sender: "assistant",
        text: "Here is some **bold** text and `inline code`.",
      });

      render(<MessageBubble message={message} index={0} />);

      // Check that bold text is rendered as <strong>
      const boldText = screen.getByText("bold");
      expect(boldText.tagName).toBe("STRONG");

      // Check that inline code is rendered with code styling
      const codeText = screen.getByText("inline code");
      expect(codeText.tagName).toBe("CODE");
    });
  });

  describe("empty messages", () => {
    it("shows placeholder for empty message", () => {
      render(<MessageBubble message={createMessage({ text: "" })} index={0} />);

      expect(
        screen.getByText("[Empty message - possibly interrupted]"),
      ).toBeInTheDocument();
    });

    it("shows placeholder for whitespace-only message", () => {
      render(
        <MessageBubble
          message={createMessage({ text: "   \n  " })}
          index={0}
        />,
      );

      expect(
        screen.getByText("[Empty message - possibly interrupted]"),
      ).toBeInTheDocument();
    });
  });

  describe("unsupported blocks", () => {
    it("shows unsupported block indicator for web search placeholder", () => {
      const unsupportedText =
        "```\nThis block is not supported on your current device yet.\n```";

      render(
        <MessageBubble
          message={createMessage({ text: unsupportedText })}
          index={0}
        />,
      );

      expect(
        screen.getByText(/Web search, tool use, or other action occurred here/),
      ).toBeInTheDocument();
    });

    it("replaces inline unsupported blocks with readable placeholder", () => {
      const mixedText =
        "Here is some context.\n```\nThis block is not supported on your current device yet.\n```\nAnd more text.";

      render(
        <MessageBubble
          message={createMessage({ sender: "assistant", text: mixedText })}
          index={0}
        />,
      );

      expect(
        screen.getByText(/\[Web search or tool use occurred here\]/),
      ).toBeInTheDocument();
      expect(screen.getByText(/Here is some context/)).toBeInTheDocument();
    });
  });

  describe("long messages (collapse/expand)", () => {
    const longText = "A".repeat(2500); // Over 2000 chars triggers collapse button

    it("shows expand/collapse button for long messages", () => {
      render(
        <MessageBubble message={createMessage({ text: longText })} index={0} />,
      );

      const collapseButton = screen.getByTitle("Collapse");
      expect(collapseButton).toBeInTheDocument();
    });

    it("does not show expand/collapse button for short messages", () => {
      render(
        <MessageBubble
          message={createMessage({ text: "Short text" })}
          index={0}
        />,
      );

      expect(screen.queryByTitle("Collapse")).not.toBeInTheDocument();
      expect(screen.queryByTitle("Expand")).not.toBeInTheDocument();
    });

    it("toggles between expanded and collapsed states", async () => {
      const user = userEvent.setup();

      render(
        <MessageBubble message={createMessage({ text: longText })} index={0} />,
      );

      // Initially expanded
      expect(screen.getByTitle("Collapse")).toBeInTheDocument();

      // Click to collapse
      await user.click(screen.getByTitle("Collapse"));
      expect(screen.getByTitle("Expand")).toBeInTheDocument();

      // Click to expand again
      await user.click(screen.getByTitle("Expand"));
      expect(screen.getByTitle("Collapse")).toBeInTheDocument();
    });
  });

  describe("copy functionality", () => {
    it("copies message text to clipboard", async () => {
      const user = userEvent.setup();
      const writeTextSpy = vi.fn(() => Promise.resolve());

      // Mock clipboard on the window object for this test
      const originalClipboard = navigator.clipboard;
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: writeTextSpy },
        configurable: true,
      });

      const message = createMessage({ text: "Copy this text" });
      render(<MessageBubble message={message} index={0} />);

      const copyButton = screen.getByTitle("Copy message");
      await user.click(copyButton);

      expect(writeTextSpy).toHaveBeenCalledWith("Copy this text");

      // Restore
      Object.defineProperty(navigator, "clipboard", {
        value: originalClipboard,
        configurable: true,
      });
    });

    it("shows check icon after copying", async () => {
      const user = userEvent.setup();

      // Mock clipboard for this test
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: vi.fn(() => Promise.resolve()) },
        configurable: true,
      });

      const { container } = render(
        <MessageBubble message={createMessage()} index={0} />,
      );

      const copyButton = screen.getByTitle("Copy message");

      // Before clicking - should have copy icon (lucide-copy class)
      expect(container.querySelector(".lucide-copy")).toBeInTheDocument();
      expect(container.querySelector(".lucide-check")).not.toBeInTheDocument();

      await user.click(copyButton);

      // After clicking - check icon should appear
      await vi.waitFor(() => {
        expect(container.querySelector(".lucide-check")).toBeInTheDocument();
      });
    });
  });

  describe("search highlighting", () => {
    it("highlights matching text when highlight prop is true", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ text: "Find the needle in the haystack" })}
          index={0}
          highlight={true}
          searchQuery="needle"
        />,
      );

      const mark = container.querySelector("mark");
      expect(mark).toBeInTheDocument();
      expect(mark).toHaveTextContent("needle");
      expect(mark).toHaveClass("bg-yellow-500/40");
    });

    it("does not highlight when highlight prop is false", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ text: "Find the needle in the haystack" })}
          index={0}
          highlight={false}
          searchQuery="needle"
        />,
      );

      expect(container.querySelector("mark")).not.toBeInTheDocument();
    });

    it("highlights multiple matches", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ text: "test one test two test three" })}
          index={0}
          highlight={true}
          searchQuery="test"
        />,
      );

      const marks = container.querySelectorAll("mark");
      expect(marks).toHaveLength(3);
    });

    it("supports regex search patterns", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ text: "cat car cab" })}
          index={0}
          highlight={true}
          searchQuery="ca[rt]"
          useRegex={true}
        />,
      );

      const marks = container.querySelectorAll("mark");
      expect(marks).toHaveLength(2); // "cat" and "car" match, "cab" doesn't
    });

    it("escapes special regex characters in non-regex mode", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ text: "What is (1+1)?" })}
          index={0}
          highlight={true}
          searchQuery="(1+1)"
          useRegex={false}
        />,
      );

      const mark = container.querySelector("mark");
      expect(mark).toHaveTextContent("(1+1)");
    });

    it("handles invalid regex gracefully", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ text: "Some text here" })}
          index={0}
          highlight={true}
          searchQuery="[invalid("
          useRegex={true}
        />,
      );

      // Should not crash, just render without highlighting
      expect(container.querySelector("mark")).not.toBeInTheDocument();
      expect(screen.getByText("Some text here")).toBeInTheDocument();
    });
  });

  describe("current match indicator", () => {
    it("applies ring styling when isCurrentMatch is true", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage()}
          index={0}
          isCurrentMatch={true}
        />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("ring-2", "ring-claude-orange");
    });

    it("does not apply ring styling when isCurrentMatch is false", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage()}
          index={0}
          isCurrentMatch={false}
        />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).not.toHaveClass("ring-2");
    });
  });

  describe("attachments and citations", () => {
    it("displays attachment count", () => {
      const message = createMessage({
        attachments: [{}, {}, {}], // 3 attachments
      });

      render(<MessageBubble message={message} index={0} />);

      expect(screen.getByText(/3 attachment\(s\)/)).toBeInTheDocument();
    });

    it("displays file count", () => {
      const message = createMessage({
        files: [{}, {}], // 2 files
      });

      render(<MessageBubble message={message} index={0} />);

      expect(screen.getByText(/2 attachment\(s\)/)).toBeInTheDocument();
    });

    it("combines attachments and files count", () => {
      const message = createMessage({
        attachments: [{}],
        files: [{}, {}],
      });

      render(<MessageBubble message={message} index={0} />);

      expect(screen.getByText(/3 attachment\(s\)/)).toBeInTheDocument();
    });

    it("displays citation count", () => {
      const message = createMessage({
        citations: [
          { url: "https://example.com", title: "Example" },
          { url: "https://test.com" },
        ],
      });

      render(<MessageBubble message={message} index={0} />);

      expect(screen.getByText(/2 citation\(s\)/)).toBeInTheDocument();
    });

    it("does not show attachment indicator when no attachments", () => {
      render(<MessageBubble message={createMessage()} index={0} />);

      expect(screen.queryByText(/attachment/)).not.toBeInTheDocument();
    });

    it("does not show citation indicator when no citations", () => {
      render(<MessageBubble message={createMessage()} index={0} />);

      expect(screen.queryByText(/citation/)).not.toBeInTheDocument();
    });
  });

  describe("styling based on sender", () => {
    it("applies human message styling (right-aligned padding)", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ sender: "human" })}
          index={0}
        />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("pr-8");
      expect(wrapper).not.toHaveClass("pl-8");
    });

    it("applies assistant message styling (left-aligned padding)", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ sender: "assistant" })}
          index={0}
        />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("pl-8");
      expect(wrapper).not.toHaveClass("pr-8");
    });

    it("uses blue avatar for human messages", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ sender: "human" })}
          index={0}
        />,
      );

      const avatar = container.querySelector(".bg-blue-600");
      expect(avatar).toBeInTheDocument();
    });

    it("uses orange avatar for assistant messages", () => {
      const { container } = render(
        <MessageBubble
          message={createMessage({ sender: "assistant" })}
          index={0}
        />,
      );

      const avatar = container.querySelector(".bg-claude-orange");
      expect(avatar).toBeInTheDocument();
    });
  });
});
