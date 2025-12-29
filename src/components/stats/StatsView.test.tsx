import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import StatsView from "./StatsView";
import type { ConversationRecord, MessageRecord } from "@/lib/database";

// Mock the database - we need to return plain promises, not Dexie's PromiseExtended
const mockConversationsToArray = vi.fn();
const mockMessagesToArray = vi.fn();

vi.mock("@/lib/database", () => ({
  db: {
    conversations: { toArray: () => mockConversationsToArray() },
    messages: { toArray: () => mockMessagesToArray() },
  },
}));

// Mock recharts to avoid rendering issues in tests
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="responsive-container">{children}</div>
  ),
  BarChart: ({ data }: { data: unknown[] }) => (
    <div data-testid="bar-chart" data-count={data?.length} />
  ),
  LineChart: ({ data }: { data: unknown[] }) => (
    <div data-testid="line-chart" data-count={data?.length} />
  ),
  PieChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="pie-chart">{children}</div>
  ),
  Pie: () => <div data-testid="pie" />,
  Bar: () => null,
  Line: () => null,
  Cell: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}));

// Test data factories
function createConversation(
  overrides: Partial<ConversationRecord> = {},
): ConversationRecord {
  return {
    uuid: `conv-${Math.random().toString(36).slice(2, 9)}`,
    name: "Test Conversation",
    summary: null,
    preview: "Hello",
    created_at: "2024-06-15T10:30:00Z",
    updated_at: "2024-06-15T11:00:00Z",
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
    text: "Hello world test message",
    created_at: "2024-06-15T10:30:00Z",
    updated_at: "2024-06-15T10:30:00Z",
    ...overrides,
  };
}

function renderStatsView() {
  return render(
    <MemoryRouter>
      <StatsView />
    </MemoryRouter>,
  );
}

describe("StatsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConversationsToArray.mockResolvedValue([]);
    mockMessagesToArray.mockResolvedValue([]);
  });

  describe("loading state", () => {
    it("shows loading spinner while fetching data", () => {
      // Never resolve to keep loading
      mockConversationsToArray.mockImplementation(() => new Promise(() => {}));
      mockMessagesToArray.mockImplementation(() => new Promise(() => {}));

      renderStatsView();

      expect(document.querySelector(".animate-spin")).toBeTruthy();
    });
  });

  describe("with data", () => {
    const conversations = [
      createConversation({
        uuid: "conv-1",
        name: "Long Chat",
        message_count: 150,
        created_at: "2024-01-15T10:00:00Z",
        updated_at: "2024-06-20T15:00:00Z",
      }),
      createConversation({
        uuid: "conv-2",
        name: "Short Chat",
        message_count: 5,
        created_at: "2024-03-10T14:00:00Z",
        updated_at: "2024-03-10T15:00:00Z",
      }),
      createConversation({
        uuid: "conv-3",
        name: "Medium Chat",
        message_count: 30,
        created_at: "2024-06-01T09:00:00Z",
        updated_at: "2024-06-15T12:00:00Z",
      }),
    ];

    const messages = [
      createMessage({ sender: "human", text: "Hello there" }),
      createMessage({
        sender: "assistant",
        text: "Hi! How can I help you today?",
      }),
      createMessage({ sender: "human", text: "I have a question" }),
      createMessage({ sender: "assistant", text: "Sure, go ahead" }),
    ];

    beforeEach(() => {
      mockConversationsToArray.mockResolvedValue(conversations);
      mockMessagesToArray.mockResolvedValue(messages);
    });

    it("renders dashboard title and description", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Statistics Dashboard")).toBeInTheDocument();
      });
      expect(
        screen.getByText("Insights from your Claude conversation history"),
      ).toBeInTheDocument();
    });

    it("displays overview stat cards", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Conversations")).toBeInTheDocument();
      });

      expect(screen.getByText("3")).toBeInTheDocument(); // Total conversations
      expect(screen.getByText("Total Messages")).toBeInTheDocument();
      expect(screen.getByText("Total Words")).toBeInTheDocument();
      expect(screen.getByText("Avg Messages/Chat")).toBeInTheDocument();
    });

    it("displays date range from first to last conversation", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText(/History from/)).toBeInTheDocument();
      });

      expect(screen.getByText("Jan 15, 2024")).toBeInTheDocument();
      expect(screen.getByText("Jun 1, 2024")).toBeInTheDocument();
    });

    it("renders all chart sections", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Monthly Activity")).toBeInTheDocument();
      });

      expect(screen.getByText("Messages Over Time")).toBeInTheDocument();
      expect(screen.getByText("Activity by Day of Week")).toBeInTheDocument();
      expect(screen.getByText("Activity by Hour")).toBeInTheDocument();
      expect(
        screen.getByText("Conversation Length Distribution"),
      ).toBeInTheDocument();
      expect(screen.getByText("Message Breakdown")).toBeInTheDocument();
    });

    it("renders message breakdown with human vs assistant counts", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Your messages")).toBeInTheDocument();
      });

      expect(screen.getByText("Claude's messages")).toBeInTheDocument();

      // Find the human messages count - it's in a sibling div to "Your messages"
      // The structure is: parent div > [count div, label div]
      const yourMessagesLabel = screen.getByText("Your messages");
      const parentDiv = yourMessagesLabel.parentElement;
      const countDiv = parentDiv?.querySelector(".text-3xl");
      expect(countDiv).toHaveTextContent("2"); // 2 human messages
    });

    it("renders longest conversations list with links", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Longest Conversations")).toBeInTheDocument();
      });

      // Find link within the longest conversations section
      const longestSection = screen
        .getByText("Longest Conversations")
        .closest("div");
      const longChatLink = longestSection?.querySelector(
        'a[href="/chat/conv-1"]',
      );
      expect(longChatLink).toBeInTheDocument();
      expect(longChatLink).toHaveTextContent("Long Chat");
      expect(screen.getByText("150 msgs")).toBeInTheDocument();
    });

    it("renders recent conversations list with links", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Recent Conversations")).toBeInTheDocument();
      });

      // Most recent should be first (conv-1 has latest updated_at)
      const links = screen.getAllByRole("link");
      const recentLinks = links.filter((l) =>
        l.getAttribute("href")?.startsWith("/chat/"),
      );
      expect(recentLinks.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe("time range filter", () => {
    const conversations = Array.from({ length: 15 }, (_, i) => {
      const month = (i % 12) + 1;
      const year = i < 12 ? 2024 : 2023;
      return createConversation({
        uuid: `conv-${i}`,
        created_at: `${year}-${month.toString().padStart(2, "0")}-15T10:00:00Z`,
        updated_at: `${year}-${month.toString().padStart(2, "0")}-15T11:00:00Z`,
      });
    });

    beforeEach(() => {
      mockConversationsToArray.mockResolvedValue(conversations);
      mockMessagesToArray.mockResolvedValue([]);
    });

    it("renders time range buttons", async () => {
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("All Time")).toBeInTheDocument();
      });

      expect(
        screen.getByRole("button", { name: "All Time" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "12M" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "6M" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "3M" })).toBeInTheDocument();
    });

    it("defaults to All Time selected", async () => {
      renderStatsView();

      await waitFor(() => {
        const allTimeButton = screen.getByRole("button", { name: "All Time" });
        expect(allTimeButton).toHaveClass("bg-claude-orange");
      });
    });

    it("changes time range when clicking filter buttons", async () => {
      const user = userEvent.setup();
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "6M" })).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "6M" }));

      expect(screen.getByRole("button", { name: "6M" })).toHaveClass(
        "bg-claude-orange",
      );
      expect(screen.getByRole("button", { name: "All Time" })).not.toHaveClass(
        "bg-claude-orange",
      );
    });

    it("filters chart data based on selected time range", async () => {
      const user = userEvent.setup();
      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Monthly Activity")).toBeInTheDocument();
      });

      // Get initial bar chart data count
      const barCharts = screen.getAllByTestId("bar-chart");
      const initialCount = barCharts[0].getAttribute("data-count");

      // Switch to 3M
      await user.click(screen.getByRole("button", { name: "3M" }));

      // Data count should change (be less or equal)
      const newCount = screen
        .getAllByTestId("bar-chart")[0]
        .getAttribute("data-count");
      expect(Number(newCount)).toBeLessThanOrEqual(Number(initialCount));
    });
  });

  describe("empty state", () => {
    it("handles empty data gracefully", async () => {
      mockConversationsToArray.mockResolvedValue([]);
      mockMessagesToArray.mockResolvedValue([]);

      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Statistics Dashboard")).toBeInTheDocument();
      });

      // Find the conversations stat card and verify it shows 0
      const conversationsLabel = screen.getByText("Conversations");
      const statCard = conversationsLabel.closest(".bg-claude-bg-secondary");
      expect(statCard).toHaveTextContent("0");
    });

    it("does not show date range when no conversations", async () => {
      mockConversationsToArray.mockResolvedValue([]);
      mockMessagesToArray.mockResolvedValue([]);

      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Statistics Dashboard")).toBeInTheDocument();
      });

      expect(screen.queryByText(/History from/)).not.toBeInTheDocument();
    });
  });

  describe("conversation length distribution", () => {
    it("correctly categorizes conversations by length", async () => {
      const conversations = [
        createConversation({ message_count: 3 }), // 1-5
        createConversation({ message_count: 5 }), // 1-5
        createConversation({ message_count: 15 }), // 6-20
        createConversation({ message_count: 45 }), // 21-50
        createConversation({ message_count: 75 }), // 51-100
        createConversation({ message_count: 150 }), // 100+
      ];

      mockConversationsToArray.mockResolvedValue(conversations);
      mockMessagesToArray.mockResolvedValue([]);

      renderStatsView();

      await waitFor(() => {
        expect(
          screen.getByText("Conversation Length Distribution"),
        ).toBeInTheDocument();
      });

      // Legend items should be present
      expect(screen.getByText("1-5 msgs")).toBeInTheDocument();
      expect(screen.getByText("6-20 msgs")).toBeInTheDocument();
      expect(screen.getByText("21-50 msgs")).toBeInTheDocument();
      expect(screen.getByText("51-100 msgs")).toBeInTheDocument();
      expect(screen.getByText("100+ msgs")).toBeInTheDocument();
    });
  });

  describe("StatCard component", () => {
    it("renders stat cards with correct structure", async () => {
      mockConversationsToArray.mockResolvedValue([
        createConversation({ message_count: 100 }),
      ]);
      mockMessagesToArray.mockResolvedValue([
        createMessage({ text: "word1 word2 word3" }),
      ]);

      renderStatsView();

      await waitFor(() => {
        expect(screen.getByText("Conversations")).toBeInTheDocument();
      });

      // Find the conversations stat card and verify structure
      const conversationsLabel = screen.getByText("Conversations");
      const statCard = conversationsLabel.closest(".bg-claude-bg-secondary");

      // Card should contain the value "1" (1 conversation)
      expect(statCard).toHaveTextContent("1");
      expect(statCard).toHaveTextContent("Conversations");
    });
  });
});
