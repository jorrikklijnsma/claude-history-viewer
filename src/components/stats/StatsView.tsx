// src/components/stats/StatsView.tsx
import { useEffect, useState, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { db } from "@/lib/database";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Loader2,
  MessageSquare,
  Hash,
  FileText,
  Calendar,
  TrendingUp,
  Download,
  Copy,
  Check,
  Moon,
  BedDouble,
  Sun,
  Coffee,
  Zap,
  Brain,
  Clock,
  Target,
  Flame,
  Share2,
  Popcorn,
  Sunset,
  CloudSun,
} from "lucide-react";
import { format, differenceInDays, parseISO } from "date-fns";
import clsx from "clsx";

const COLORS = ["#d97706", "#f59e0b", "#fbbf24", "#fcd34d", "#fef3c7"];

interface StatsData {
  overview: {
    totalConversations: number;
    totalMessages: number;
    totalWords: number;
    humanMessages: number;
    assistantMessages: number;
    avgMessagesPerConversation: number;
    firstConversation: string | null;
    lastConversation: string | null;
  };
  activity: {
    byMonth: {
      month: string;
      label: string;
      conversations: number;
      messages: number;
    }[];
    byDayOfWeek: { day: string; count: number }[];
    byHour: { hour: number; count: number; label: string }[];
  };
  distributions: {
    conversationLengths: { name: string; value: number }[];
  };
  highlights: {
    longestConversations: {
      uuid: string;
      name: string;
      messageCount: number;
    }[];
    recentConversations: { uuid: string; name: string; updatedAt: string }[];
  };
  // New stats
  personality: {
    timeOfDay:
      | "night-owl"
      | "early-bird"
      | "nine-to-five"
      | "all-rounder"
      | "afternoon-grinder"
      | "evening-thinker";
    dayType: "weekend-warrior" | "weekday-worker" | "balanced";
    peakHour: number;
    peakDay: string;
  };
  patterns: {
    quickQuestions: number; // 1-2 messages
    shortChats: number; // 3-10 messages
    deepDives: number; // 11-50 messages
    marathons: number; // 50+ messages
    oneShotRatio: number;
    avgUserMessageLength: number;
    avgClaudeMessageLength: number;
    longestUserMessage: number;
    conversationsWithAttachments: number;
    conversationsWithCitations: number;
  };
  memories: {
    totalMemories: number;
    generalMemorySections: number;
    projectMemoriesCount: number;
  };
  wrapped: {
    totalDaysActive: number;
    mostActiveMonth: string;
    mostActiveMonthCount: number;
    booksEquivalent: number; // words / 50000
    moviesEquivalent: number; // hours of reading at 200wpm
  };
}

// Add this interface before computeStats
interface YearFilteredStats {
  overview: StatsData["overview"];
  personality: StatsData["personality"];
  patterns: StatsData["patterns"];
  memories: StatsData["memories"];
  wrapped: StatsData["wrapped"];
  yearLabel: string;
}

// Add this function after computeStats
function filterStatsByYear(
  conversations: any[],
  messages: any[],
  memories: StatsData["memories"],
  year: "all" | "ytd" | number,
): YearFilteredStats {
  const now = new Date();
  const currentYear = now.getFullYear();

  let yearLabel = "All Time";
  let filteredConvos = conversations;
  let filteredMsgs = messages;

  if (year === "ytd") {
    // Last 365 days
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    filteredConvos = conversations.filter(
      (c) => new Date(c.created_at) >= oneYearAgo,
    );
    filteredMsgs = messages.filter((m) => {
      const conv = filteredConvos.find((c) => c.uuid === m.conversation_uuid);
      return !!conv;
    });
    yearLabel = "Past 12 Months";
  } else if (typeof year === "number") {
    filteredConvos = conversations.filter(
      (c) => new Date(c.created_at).getFullYear() === year,
    );
    filteredMsgs = messages.filter((m) => {
      const conv = filteredConvos.find((c) => c.uuid === m.conversation_uuid);
      return !!conv;
    });
    yearLabel = `${year}`;
  }

  const totalConversations = filteredConvos.length;
  const totalMessages = filteredMsgs.length;
  const humanMsgs = filteredMsgs.filter((m: any) => m.sender === "human");
  const assistantMsgs = filteredMsgs.filter(
    (m: any) => m.sender === "assistant",
  );
  const humanMessages = humanMsgs.length;
  const assistantMessages = assistantMsgs.length;

  const totalHumanWords = humanMsgs.reduce(
    (sum: number, m: any) =>
      sum + (m.text?.split(/\s+/).filter(Boolean).length || 0),
    0,
  );
  const totalAssistantWords = assistantMsgs.reduce(
    (sum: number, m: any) =>
      sum + (m.text?.split(/\s+/).filter(Boolean).length || 0),
    0,
  );
  const totalWords = totalHumanWords + totalAssistantWords;

  // Find longest user message
  let longestUserMessage = 0;
  humanMsgs.forEach((m: any) => {
    const len = m.text?.length || 0;
    if (len > longestUserMessage) longestUserMessage = len;
  });

  const sortedByDate = [...filteredConvos].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  // Activity by month for most active month
  const monthMap = new Map<string, number>();
  filteredConvos.forEach((c: any) => {
    const month = c.created_at.slice(0, 7);
    monthMap.set(month, (monthMap.get(month) || 0) + 1);
  });

  let mostActiveMonth = "";
  let mostActiveMonthCount = 0;
  monthMap.forEach((count, month) => {
    if (count > mostActiveMonthCount) {
      mostActiveMonthCount = count;
      mostActiveMonth = format(new Date(month + "-01"), "MMM yyyy");
    }
  });

  // Day of week
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  filteredConvos.forEach((c: any) => {
    const day = new Date(c.created_at).getDay();
    dayCounts[day]++;
  });

  let peakDayIdx = 0;
  dayCounts.forEach((count, i) => {
    if (count > dayCounts[peakDayIdx]) peakDayIdx = i;
  });

  const weekendCount = dayCounts[0] + dayCounts[6];
  const weekendRatio =
    totalConversations > 0 ? weekendCount / totalConversations : 0;

  // Hour distribution
  const hourCounts = new Array(24).fill(0);
  filteredConvos.forEach((c: any) => {
    const hour = new Date(c.created_at).getHours();
    hourCounts[hour]++;
  });

  let peakHour = 0;
  hourCounts.forEach((count, hour) => {
    if (count > hourCounts[peakHour]) peakHour = hour;
  });

  const nightCount =
    hourCounts.slice(22, 24).reduce((a, b) => a + b, 0) +
    hourCounts.slice(0, 6).reduce((a, b) => a + b, 0);
  const morningCount = hourCounts.slice(6, 12).reduce((a, b) => a + b, 0);
  const afternoonCount = hourCounts.slice(12, 18).reduce((a, b) => a + b, 0);
  const eveningCount = hourCounts.slice(18, 22).reduce((a, b) => a + b, 0);
  const nineToFiveCount = hourCounts.slice(9, 17).reduce((a, b) => a + b, 0);

  let timeOfDay: StatsData["personality"]["timeOfDay"] = "all-rounder";
  const total = totalConversations || 1;
  if (nightCount / total > 0.25) timeOfDay = "night-owl";
  else if (morningCount / total > 0.35) timeOfDay = "early-bird";
  else if (afternoonCount / total > 0.4) timeOfDay = "afternoon-grinder";
  else if (eveningCount / total > 0.35) timeOfDay = "evening-thinker";
  else if (nineToFiveCount / total > 0.55) timeOfDay = "nine-to-five";

  let dayType: StatsData["personality"]["dayType"] = "balanced";
  if (weekendRatio > 0.4) dayType = "weekend-warrior";
  else if (weekendRatio < 0.2) dayType = "weekday-worker";

  // Conversation patterns
  let quickQuestions = 0,
    shortChats = 0,
    deepDives = 0,
    marathons = 0;
  filteredConvos.forEach((c: any) => {
    const count = c.message_count;
    if (count <= 2) quickQuestions++;
    else if (count <= 10) shortChats++;
    else if (count <= 50) deepDives++;
    else marathons++;
  });

  // Days active
  const firstDate = sortedByDate[0]?.created_at;
  const lastDate = sortedByDate[sortedByDate.length - 1]?.created_at;
  const totalDaysActive =
    firstDate && lastDate
      ? differenceInDays(parseISO(lastDate), parseISO(firstDate)) + 1
      : 0;

  const booksEquivalent = Math.round((totalWords / 50000) * 10) / 10;
  const readingMinutes = totalWords / 200;
  const moviesEquivalent = Math.round((readingMinutes / 120) * 10) / 10;

  return {
    overview: {
      totalConversations,
      totalMessages,
      totalWords,
      humanMessages,
      assistantMessages,
      avgMessagesPerConversation:
        totalConversations > 0
          ? Math.round(totalMessages / totalConversations)
          : 0,
      firstConversation: sortedByDate[0]?.created_at || null,
      lastConversation:
        sortedByDate[sortedByDate.length - 1]?.created_at || null,
    },
    personality: {
      timeOfDay,
      dayType,
      peakHour,
      peakDay: dayNames[peakDayIdx],
    },
    patterns: {
      quickQuestions,
      shortChats,
      deepDives,
      marathons,
      oneShotRatio:
        totalConversations > 0
          ? Math.round((quickQuestions / totalConversations) * 100)
          : 0,
      avgUserMessageLength:
        humanMessages > 0 ? Math.round(totalHumanWords / humanMessages) : 0,
      avgClaudeMessageLength:
        assistantMessages > 0
          ? Math.round(totalAssistantWords / assistantMessages)
          : 0,
      longestUserMessage,
      conversationsWithAttachments: 0,
      conversationsWithCitations: 0,
    },
    memories,
    wrapped: {
      totalDaysActive,
      mostActiveMonth,
      mostActiveMonthCount,
      booksEquivalent,
      moviesEquivalent,
    },
    yearLabel,
  };
}

async function computeStats(): Promise<StatsData> {
  const conversations = await db.conversations.toArray();
  const messages = await db.messages.toArray();

  // Overview
  const totalConversations = conversations.length;
  const totalMessages = messages.length;
  const humanMessages = messages.filter((m) => m.sender === "human").length;
  const assistantMessages = messages.filter(
    (m) => m.sender === "assistant",
  ).length;

  const humanMsgs = messages.filter((m) => m.sender === "human");
  const assistantMsgs = messages.filter((m) => m.sender === "assistant");

  const totalHumanWords = humanMsgs.reduce(
    (sum, m) => sum + (m.text?.split(/\s+/).filter(Boolean).length || 0),
    0,
  );
  const totalAssistantWords = assistantMsgs.reduce(
    (sum, m) => sum + (m.text?.split(/\s+/).filter(Boolean).length || 0),
    0,
  );
  const totalWords = totalHumanWords + totalAssistantWords;

  // Find longest user message
  let longestUserMessage = 0;
  humanMsgs.forEach((m) => {
    const len = m.text?.length || 0;
    if (len > longestUserMessage) longestUserMessage = len;
  });

  const sortedByDate = [...conversations].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  // Activity by month
  const monthMap = new Map<
    string,
    { conversations: number; messages: number }
  >();
  conversations.forEach((c) => {
    const month = c.created_at.slice(0, 7);
    const existing = monthMap.get(month) || { conversations: 0, messages: 0 };
    existing.conversations++;
    existing.messages += c.message_count;
    monthMap.set(month, existing);
  });

  const byMonth = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({
      month,
      label: format(new Date(month + "-01"), "MMM yy"),
      ...data,
    }));

  // Find most active month
  let mostActiveMonth = "";
  let mostActiveMonthCount = 0;
  byMonth.forEach((m) => {
    if (m.conversations > mostActiveMonthCount) {
      mostActiveMonthCount = m.conversations;
      mostActiveMonth = m.label;
    }
  });

  // Activity by day of week
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  conversations.forEach((c) => {
    const day = new Date(c.created_at).getDay();
    dayCounts[day]++;
  });
  const byDayOfWeek = dayNames.map((day, i) => ({ day, count: dayCounts[i] }));

  // Find peak day
  let peakDayIdx = 0;
  dayCounts.forEach((count, i) => {
    if (count > dayCounts[peakDayIdx]) peakDayIdx = i;
  });

  // Weekend vs weekday
  const weekendCount = dayCounts[0] + dayCounts[6];
  const weekendRatio =
    totalConversations > 0 ? weekendCount / totalConversations : 0;

  // Activity by hour
  const hourCounts = new Array(24).fill(0);
  conversations.forEach((c) => {
    const hour = new Date(c.created_at).getHours();
    hourCounts[hour]++;
  });
  const byHour = hourCounts.map((count, hour) => ({
    hour,
    count,
    label: `${hour.toString().padStart(2, "0")}:00`,
  }));

  // Find peak hour and time personality
  let peakHour = 0;
  hourCounts.forEach((count, hour) => {
    if (count > hourCounts[peakHour]) peakHour = hour;
  });

  const nightCount =
    hourCounts.slice(22, 24).reduce((a, b) => a + b, 0) +
    hourCounts.slice(0, 6).reduce((a, b) => a + b, 0);
  const morningCount = hourCounts.slice(6, 12).reduce((a, b) => a + b, 0);
  const afternoonCount = hourCounts.slice(12, 18).reduce((a, b) => a + b, 0);
  const eveningCount = hourCounts.slice(18, 22).reduce((a, b) => a + b, 0);
  const nineToFiveCount = hourCounts.slice(9, 17).reduce((a, b) => a + b, 0);

  let timeOfDay: StatsData["personality"]["timeOfDay"] = "all-rounder";
  const total = totalConversations || 1;
  if (nightCount / total > 0.25) timeOfDay = "night-owl";
  else if (morningCount / total > 0.35) timeOfDay = "early-bird";
  else if (afternoonCount / total > 0.4) timeOfDay = "afternoon-grinder";
  else if (eveningCount / total > 0.35) timeOfDay = "evening-thinker";
  else if (nineToFiveCount / total > 0.55) timeOfDay = "nine-to-five";

  let dayType: StatsData["personality"]["dayType"] = "balanced";
  if (weekendRatio > 0.4) dayType = "weekend-warrior";
  else if (weekendRatio < 0.2) dayType = "weekday-worker";

  // Conversation length distribution
  const lengthBuckets: Record<string, number> = {
    "1-5": 0,
    "6-20": 0,
    "21-50": 0,
    "51-100": 0,
    "100+": 0,
  };

  let quickQuestions = 0;
  let shortChats = 0;
  let deepDives = 0;
  let marathons = 0;

  conversations.forEach((c) => {
    const count = c.message_count;
    if (count <= 5) lengthBuckets["1-5"]++;
    else if (count <= 20) lengthBuckets["6-20"]++;
    else if (count <= 50) lengthBuckets["21-50"]++;
    else if (count <= 100) lengthBuckets["51-100"]++;
    else lengthBuckets["100+"]++;

    if (count <= 2) quickQuestions++;
    else if (count <= 10) shortChats++;
    else if (count <= 50) deepDives++;
    else marathons++;
  });

  // Check for attachments and citations
  let conversationsWithAttachments = 0;
  let conversationsWithCitations = 0;
  const convosChecked = new Set<string>();

  messages.forEach((m) => {
    if (!convosChecked.has(m.conversation_uuid)) {
      if (m.attachments && m.attachments.length > 0) {
        conversationsWithAttachments++;
        convosChecked.add(m.conversation_uuid);
      }
      if (m.citations && m.citations.length > 0) {
        conversationsWithCitations++;
      }
    }
  });

  // Highlights
  const longestConversations = [...conversations]
    .sort((a, b) => b.message_count - a.message_count)
    .slice(0, 5)
    .map((c) => ({
      uuid: c.uuid,
      name: c.name,
      messageCount: c.message_count,
    }));

  const recentConversations = [...conversations]
    .sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
    )
    .slice(0, 5)
    .map((c) => ({ uuid: c.uuid, name: c.name, updatedAt: c.updated_at }));

  // Memory stats
  let totalMemories = 0;
  let generalMemorySections = 0;
  let projectMemoriesCount = 0;

  try {
    const generalMemory = await db.generalMemory.get("general");
    if (generalMemory) {
      generalMemorySections = generalMemory.sections?.length || 0;
      totalMemories += generalMemorySections;
    }
    const projectMemories = await db.projectMemories.toArray();
    projectMemoriesCount = projectMemories.length;
    projectMemories.forEach((p) => {
      totalMemories += p.sections?.length || 0;
    });
  } catch {
    // Memories might not exist
  }

  // Calculate days active
  const firstDate = sortedByDate[0]?.created_at;
  const lastDate = sortedByDate[sortedByDate.length - 1]?.created_at;
  const totalDaysActive =
    firstDate && lastDate
      ? differenceInDays(parseISO(lastDate), parseISO(firstDate)) + 1
      : 0;

  // Fun equivalents
  const booksEquivalent = Math.round((totalWords / 50000) * 10) / 10;
  const readingMinutes = totalWords / 200;
  const moviesEquivalent = Math.round((readingMinutes / 120) * 10) / 10;

  return {
    overview: {
      totalConversations,
      totalMessages,
      totalWords,
      humanMessages,
      assistantMessages,
      avgMessagesPerConversation:
        totalConversations > 0
          ? Math.round(totalMessages / totalConversations)
          : 0,
      firstConversation: sortedByDate[0]?.created_at || null,
      lastConversation:
        sortedByDate[sortedByDate.length - 1]?.created_at || null,
    },
    activity: { byMonth: byMonth.slice(-12), byDayOfWeek, byHour },
    distributions: {
      conversationLengths: Object.entries(lengthBuckets).map(
        ([name, value]) => ({ name, value }),
      ),
    },
    highlights: { longestConversations, recentConversations },
    personality: {
      timeOfDay,
      dayType,
      peakHour,
      peakDay: dayNames[peakDayIdx],
    },
    patterns: {
      quickQuestions,
      shortChats,
      deepDives,
      marathons,
      oneShotRatio:
        totalConversations > 0
          ? Math.round((quickQuestions / totalConversations) * 100)
          : 0,
      avgUserMessageLength:
        humanMessages > 0 ? Math.round(totalHumanWords / humanMessages) : 0,
      avgClaudeMessageLength:
        assistantMessages > 0
          ? Math.round(totalAssistantWords / assistantMessages)
          : 0,
      longestUserMessage,
      conversationsWithAttachments,
      conversationsWithCitations,
    },
    memories: {
      totalMemories,
      generalMemorySections,
      projectMemoriesCount,
    },
    wrapped: {
      totalDaysActive,
      mostActiveMonth,
      mostActiveMonthCount,
      booksEquivalent,
      moviesEquivalent,
    },
  };
}

// Time personality config
const TIME_PERSONALITIES = {
  "night-owl": {
    icon: Moon,
    label: "Night Owl",
    desc: "You burn the midnight oil",
    color: "text-indigo-400",
  },
  "early-bird": {
    icon: Sun,
    label: "Early Bird",
    desc: "Up with the sun",
    color: "text-yellow-400",
  },
  "nine-to-five": {
    icon: Coffee,
    label: "9-to-5er",
    desc: "Peak productivity hours",
    color: "text-amber-500",
  },
  "afternoon-grinder": {
    icon: CloudSun,
    label: "Afternoon Grinder",
    desc: "Post-lunch productivity",
    color: "text-orange-400",
  },
  "evening-thinker": {
    icon: Sunset,
    label: "Evening Thinker",
    desc: "Creative after dinner",
    color: "text-pink-400",
  },
  "all-rounder": {
    icon: Clock,
    label: "All-Rounder",
    desc: "Active around the clock",
    color: "text-emerald-400",
  },
};

const DAY_PERSONALITIES = {
  "weekend-warrior": {
    icon: Flame,
    label: "Weekend Warrior",
    desc: "Weekends are for Claude",
  },
  "weekday-worker": {
    icon: Target,
    label: "Weekday Worker",
    desc: "Business hours focused",
  },
  balanced: { icon: Zap, label: "Balanced", desc: "Consistent throughout" },
};

export default function StatsView() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"all" | "12m" | "6m" | "3m">(
    "all",
  );
  const [copied, setCopied] = useState(false);
  const [showWrapped, setShowWrapped] = useState(false);
  const [wrappedYear, setWrappedYear] = useState<"all" | "ytd" | number>("all");
  const [rawConversations, setRawConversations] = useState<any[]>([]);
  const [rawMessages, setRawMessages] = useState<any[]>([]);
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const wrappedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadStats() {
      const convos = await db.conversations.toArray();
      const msgs = await db.messages.toArray();
      setRawConversations(convos);
      setRawMessages(msgs);

      // Determine available years
      const years = new Set<number>();
      convos.forEach((c) => years.add(new Date(c.created_at).getFullYear()));
      setAvailableYears(Array.from(years).sort((a, b) => b - a));

      const data = await computeStats();
      setStats(data);
      setLoading(false);
    }
    loadStats();
  }, []);

  const filteredActivity = useMemo(() => {
    if (!stats) return null;
    let monthsToShow = stats.activity.byMonth.length;
    if (timeRange === "12m") monthsToShow = 12;
    else if (timeRange === "6m") monthsToShow = 6;
    else if (timeRange === "3m") monthsToShow = 3;
    return {
      ...stats.activity,
      byMonth: stats.activity.byMonth.slice(-monthsToShow),
    };
  }, [stats, timeRange]);

  const wrappedStats = useMemo(() => {
    if (!stats || rawConversations.length === 0) return null;
    return filterStatsByYear(
      rawConversations,
      rawMessages,
      stats.memories,
      wrappedYear,
    );
  }, [stats, rawConversations, rawMessages, wrappedYear]);

  const generateTextSummary = () => {
    if (!stats) return "";
    const { overview, personality, patterns, wrapped, memories } = stats;
    const timeP = TIME_PERSONALITIES[personality.timeOfDay];
    const dayP = DAY_PERSONALITIES[personality.dayType];

    return `🤖 My Claude Stats

📊 Overview
• ${overview.totalConversations.toLocaleString()} conversations
• ${overview.totalMessages.toLocaleString()} messages
• ${overview.totalWords.toLocaleString()} words exchanged
• Active for ${wrapped.totalDaysActive} days

⏰ Personality
• ${timeP.label}: ${timeP.desc}
• ${dayP.label}: ${dayP.desc}
• Peak hour: ${personality.peakHour}:00
• Peak day: ${personality.peakDay}

💬 Conversation Style
• Quick questions (1-2 msgs): ${patterns.quickQuestions} (${patterns.oneShotRatio}%)
• Short chats (3-10 msgs): ${patterns.shortChats}
• Deep dives (11-50 msgs): ${patterns.deepDives}
• Marathons (50+ msgs): ${patterns.marathons}

📝 Message Stats
• Avg words per message (you): ${patterns.avgUserMessageLength}
• Avg words per message (Claude): ${patterns.avgClaudeMessageLength}
• Longest message: ${patterns.longestUserMessage.toLocaleString()} chars

🧠 Memory
• ${memories.totalMemories} memory sections
• ${memories.projectMemoriesCount} project memories

📚 Fun Facts
• Words = ${wrapped.booksEquivalent} books worth
• Reading time = ${wrapped.moviesEquivalent} movies worth
• Most active: ${wrapped.mostActiveMonth} (${wrapped.mostActiveMonthCount} chats)

Generated with Claude History Viewer
https://github.com/jorrikklijnsma/claude-history-viewer`;
  };

  const copyTextSummary = async () => {
    const text = generateTextSummary();
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadJSON = () => {
    if (!stats) return;
    const blob = new Blob([JSON.stringify(stats, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `claude-stats-${format(new Date(), "yyyy-MM-dd")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadWrappedPNG = async () => {
    if (!wrappedRef.current) return;

    // Dynamic import for html-to-image
    const { toPng } = await import("html-to-image");

    try {
      const dataUrl = await toPng(wrappedRef.current, {
        backgroundColor: "#1a1a1a",
        pixelRatio: 2,
      });

      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `claude-wrapped-${format(new Date(), "yyyy-MM-dd")}.png`;
      a.click();
    } catch (err) {
      console.error("Failed to generate image:", err);
    }
  };

  if (loading || !stats || !filteredActivity) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-claude-orange" size={32} />
      </div>
    );
  }

  const {
    overview,
    distributions,
    highlights,
    personality,
    patterns,
    memories,
    wrapped,
  } = stats;
  const timeP = TIME_PERSONALITIES[personality.timeOfDay];
  const dayP = DAY_PERSONALITIES[personality.dayType];

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold mb-2">Statistics Dashboard</h1>
            <p className="text-claude-text-secondary">
              Insights from your Claude conversation history
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Export buttons */}
            <button
              onClick={() => setShowWrapped(true)}
              className="flex items-center gap-2 px-3 py-2 bg-claude-orange text-white rounded-lg hover:bg-claude-orange/90 transition-colors"
            >
              <Share2 size={16} />
              <span className="text-sm">Wrapped</span>
            </button>
            <button
              onClick={copyTextSummary}
              className="flex items-center gap-2 px-3 py-2 bg-claude-bg-secondary rounded-lg hover:bg-claude-bg-tertiary transition-colors"
            >
              {copied ? (
                <Check size={16} className="text-green-500" />
              ) : (
                <Copy size={16} />
              )}
              <span className="text-sm">{copied ? "Copied!" : "Copy"}</span>
            </button>
            <button
              onClick={downloadJSON}
              className="flex items-center gap-2 px-3 py-2 bg-claude-bg-secondary rounded-lg hover:bg-claude-bg-tertiary transition-colors"
            >
              <Download size={16} />
              <span className="text-sm">JSON</span>
            </button>

            {/* Time range selector */}
            <div className="flex items-center gap-1 bg-claude-bg-secondary rounded-lg p-1 ml-2">
              {[
                { value: "all", label: "All" },
                { value: "12m", label: "12M" },
                { value: "6m", label: "6M" },
                { value: "3m", label: "3M" },
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setTimeRange(option.value as typeof timeRange)}
                  className={clsx(
                    "px-3 py-1.5 text-sm rounded-md transition-colors",
                    timeRange === option.value
                      ? "bg-claude-orange text-white"
                      : "text-claude-text-secondary hover:text-claude-text-primary",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Wrapped Modal */}
        {showWrapped && wrappedStats && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-claude-bg-primary rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold">Your Claude Wrapped</h2>
                <button
                  onClick={() => setShowWrapped(false)}
                  className="text-claude-text-muted hover:text-claude-text-primary"
                >
                  ✕
                </button>
              </div>

              {/* Year Selector */}
              <div className="flex flex-wrap gap-2 mb-4">
                <button
                  onClick={() => setWrappedYear("all")}
                  className={clsx(
                    "px-3 py-1.5 text-sm rounded-lg transition-colors",
                    wrappedYear === "all"
                      ? "bg-claude-orange text-white"
                      : "bg-claude-bg-secondary hover:bg-claude-bg-tertiary",
                  )}
                >
                  All Time
                </button>
                <button
                  onClick={() => setWrappedYear("ytd")}
                  className={clsx(
                    "px-3 py-1.5 text-sm rounded-lg transition-colors",
                    wrappedYear === "ytd"
                      ? "bg-claude-orange text-white"
                      : "bg-claude-bg-secondary hover:bg-claude-bg-tertiary",
                  )}
                >
                  Past 12 Months
                </button>
                {availableYears.map((year) => (
                  <button
                    key={year}
                    onClick={() => setWrappedYear(year)}
                    className={clsx(
                      "px-3 py-1.5 text-sm rounded-lg transition-colors",
                      wrappedYear === year
                        ? "bg-claude-orange text-white"
                        : "bg-claude-bg-secondary hover:bg-claude-bg-tertiary",
                    )}
                  >
                    {year}
                  </button>
                ))}
              </div>

              {/* Wrapped Card */}
              <div
                ref={wrappedRef}
                className="bg-gradient-to-br from-claude-bg-secondary via-claude-bg-primary to-claude-bg-secondary rounded-xl p-6 border border-claude-border"
              >
                <div className="text-center mb-6">
                  <div className="text-3xl mb-2">🤖</div>
                  <h3 className="text-xl font-bold bg-gradient-to-r from-claude-orange to-yellow-500 bg-clip-text text-transparent">
                    Claude Wrapped
                  </h3>
                  <p className="text-sm text-claude-text-secondary mt-1 font-medium">
                    {wrappedStats.yearLabel}
                  </p>
                  <p className="text-xs text-claude-text-muted mt-1">
                    {wrappedStats.wrapped.totalDaysActive} days of conversations
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="text-center p-3 bg-claude-bg-tertiary/50 rounded-lg">
                    <div className="text-2xl font-bold text-claude-orange">
                      {wrappedStats.overview.totalConversations.toLocaleString()}
                    </div>
                    <div className="text-xs text-claude-text-muted">
                      Conversations
                    </div>
                  </div>
                  <div className="text-center p-3 bg-claude-bg-tertiary/50 rounded-lg">
                    <div className="text-2xl font-bold text-claude-orange">
                      {wrappedStats.overview.totalMessages.toLocaleString()}
                    </div>
                    <div className="text-xs text-claude-text-muted">
                      Messages
                    </div>
                  </div>
                </div>

                {(() => {
                  const timeP =
                    TIME_PERSONALITIES[wrappedStats.personality.timeOfDay];
                  const dayP =
                    DAY_PERSONALITIES[wrappedStats.personality.dayType];
                  return (
                    <div className="space-y-3 mb-6">
                      <div className="flex items-center gap-3 p-2 bg-claude-bg-tertiary/30 rounded-lg">
                        <timeP.icon className={clsx("w-5 h-5", timeP.color)} />
                        <div>
                          <div className="text-sm font-medium">
                            {timeP.label}
                          </div>
                          <div className="text-xs text-claude-text-muted">
                            {timeP.desc}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 p-2 bg-claude-bg-tertiary/30 rounded-lg">
                        <dayP.icon className="w-5 h-5 text-claude-orange" />
                        <div>
                          <div className="text-sm font-medium">
                            {dayP.label}
                          </div>
                          <div className="text-xs text-claude-text-muted">
                            {dayP.desc}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-3 gap-2 text-center mb-4">
                  <div className="p-2 bg-claude-bg-tertiary/30 rounded-lg">
                    <div className="text-lg font-bold">
                      {wrappedStats.wrapped.booksEquivalent}
                    </div>
                    <div className="text-xs text-claude-text-muted">
                      📚 books
                    </div>
                  </div>
                  <div className="p-2 bg-claude-bg-tertiary/30 rounded-lg">
                    <div className="text-lg font-bold">
                      {wrappedStats.personality.peakHour}:00
                    </div>
                    <div className="text-xs text-claude-text-muted">
                      ⏰ peak
                    </div>
                  </div>
                  <div className="p-2 bg-claude-bg-tertiary/30 rounded-lg">
                    <div className="text-lg font-bold">
                      {wrappedStats.memories.totalMemories}
                    </div>
                    <div className="text-xs text-claude-text-muted">
                      🧠 memories
                    </div>
                  </div>
                </div>

                <div className="text-center text-xs text-claude-text-muted">
                  Most active: {wrappedStats.wrapped.mostActiveMonth} •{" "}
                  {wrappedStats.wrapped.mostActiveMonthCount} chats
                </div>
              </div>

              <button
                onClick={downloadWrappedPNG}
                className="w-full mt-4 flex items-center justify-center gap-2 px-4 py-3 bg-claude-orange text-white rounded-lg hover:bg-claude-orange/90 transition-colors"
              >
                <Download size={18} />
                Download PNG
              </button>
            </div>
          </div>
        )}

        {/* Personality Badges */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-claude-bg-secondary rounded-xl p-4 flex items-center gap-3">
            <timeP.icon className={clsx("w-8 h-8", timeP.color)} />
            <div>
              <div className="font-semibold">{timeP.label}</div>
              <div className="text-xs text-claude-text-muted">{timeP.desc}</div>
            </div>
          </div>
          <div className="bg-claude-bg-secondary rounded-xl p-4 flex items-center gap-3">
            <dayP.icon className="w-8 h-8 text-claude-orange" />
            <div>
              <div className="font-semibold">{dayP.label}</div>
              <div className="text-xs text-claude-text-muted">{dayP.desc}</div>
            </div>
          </div>
          <div className="bg-claude-bg-secondary rounded-xl p-4 flex items-center gap-3">
            <Clock className="w-8 h-8 text-blue-400" />
            <div>
              <div className="font-semibold">
                Peak: {personality.peakHour}:00
              </div>
              <div className="text-xs text-claude-text-muted">
                Most active hour
              </div>
            </div>
          </div>
          <div className="bg-claude-bg-secondary rounded-xl p-4 flex items-center gap-3">
            <Brain className="w-8 h-8 text-purple-400" />
            <div>
              <div className="font-semibold">
                {memories.totalMemories} Memories
              </div>
              <div className="text-xs text-claude-text-muted">
                {memories.projectMemoriesCount} projects
              </div>
            </div>
          </div>
        </div>

        {/* Overview cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard
            icon={MessageSquare}
            label="Conversations"
            value={overview.totalConversations}
          />
          <StatCard
            icon={Hash}
            label="Total Messages"
            value={overview.totalMessages.toLocaleString()}
          />
          <StatCard
            icon={FileText}
            label="Total Words"
            value={overview.totalWords.toLocaleString()}
          />
          <StatCard
            icon={TrendingUp}
            label="Avg Msgs/Chat"
            value={overview.avgMessagesPerConversation}
          />
        </div>

        {/* Conversation Patterns */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Conversation Types</h3>
            <div className="space-y-3">
              <PatternBar
                label="Quick Questions"
                sublabel="1-2 messages"
                count={patterns.quickQuestions}
                total={overview.totalConversations}
                color="bg-green-500"
              />
              <PatternBar
                label="Short Chats"
                sublabel="3-10 messages"
                count={patterns.shortChats}
                total={overview.totalConversations}
                color="bg-blue-500"
              />
              <PatternBar
                label="Deep Dives"
                sublabel="11-50 messages"
                count={patterns.deepDives}
                total={overview.totalConversations}
                color="bg-purple-500"
              />
              <PatternBar
                label="Marathons"
                sublabel="50+ messages"
                count={patterns.marathons}
                total={overview.totalConversations}
                color="bg-claude-orange"
              />
            </div>
            <div className="mt-4 pt-4 border-t border-claude-border">
              <div className="text-sm text-claude-text-muted">
                One-shot ratio:{" "}
                <span className="text-claude-text-primary font-medium">
                  {patterns.oneShotRatio}%
                </span>{" "}
                of conversations are quick questions
              </div>
            </div>
          </div>

          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Message Length Comparison</h3>
            <div className="flex items-end justify-center gap-8 h-[200px] pb-4">
              <div className="flex flex-col items-center">
                <div className="text-3xl font-bold text-blue-500 mb-2">
                  {patterns.avgUserMessageLength}
                </div>
                <div
                  className="w-16 bg-blue-500 rounded-t-lg"
                  style={{
                    height: `${Math.min(patterns.avgUserMessageLength / 2, 120)}px`,
                  }}
                />
                <div className="text-sm text-claude-text-muted mt-2">You</div>
                <div className="text-xs text-claude-text-muted">avg words</div>
              </div>
              <div className="flex flex-col items-center">
                <div className="text-3xl font-bold text-claude-orange mb-2">
                  {patterns.avgClaudeMessageLength}
                </div>
                <div
                  className="w-16 bg-claude-orange rounded-t-lg"
                  style={{
                    height: `${Math.min(patterns.avgClaudeMessageLength / 2, 120)}px`,
                  }}
                />
                <div className="text-sm text-claude-text-muted mt-2">
                  Claude
                </div>
                <div className="text-xs text-claude-text-muted">avg words</div>
              </div>
            </div>
            <div className="text-center text-sm text-claude-text-muted pt-2 border-t border-claude-border">
              Your longest message:{" "}
              <span className="text-claude-text-primary font-medium">
                {patterns.longestUserMessage.toLocaleString()}
              </span>{" "}
              characters
            </div>
          </div>
        </div>

        {/* Date range */}
        {overview.firstConversation && overview.lastConversation && (
          <div className="bg-claude-bg-secondary rounded-xl p-4 mb-8 flex items-center gap-4 text-sm">
            <Calendar className="text-claude-orange" size={20} />
            <span>
              History from{" "}
              <strong>
                {format(new Date(overview.firstConversation), "MMM d, yyyy")}
              </strong>{" "}
              to{" "}
              <strong>
                {format(new Date(overview.lastConversation), "MMM d, yyyy")}
              </strong>{" "}
              • {wrapped.totalDaysActive} days
            </span>
          </div>
        )}

        {/* Charts */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Monthly Activity</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={filteredActivity.byMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#404040" />
                <XAxis dataKey="label" stroke="#a3a3a3" fontSize={12} />
                <YAxis stroke="#a3a3a3" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#2e2e2e",
                    border: "none",
                    borderRadius: 8,
                  }}
                />
                <Bar
                  dataKey="conversations"
                  fill="#d97706"
                  name="Conversations"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Messages Over Time</h3>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={filteredActivity.byMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#404040" />
                <XAxis dataKey="label" stroke="#a3a3a3" fontSize={12} />
                <YAxis stroke="#a3a3a3" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#2e2e2e",
                    border: "none",
                    borderRadius: 8,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="messages"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={{ fill: "#d97706" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Activity by Day of Week</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={filteredActivity.byDayOfWeek}>
                <CartesianGrid strokeDasharray="3 3" stroke="#404040" />
                <XAxis dataKey="day" stroke="#a3a3a3" fontSize={12} />
                <YAxis stroke="#a3a3a3" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#2e2e2e",
                    border: "none",
                    borderRadius: 8,
                  }}
                />
                <Bar
                  dataKey="count"
                  fill="#f59e0b"
                  name="Conversations"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Activity by Hour</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={filteredActivity.byHour}>
                <CartesianGrid strokeDasharray="3 3" stroke="#404040" />
                <XAxis
                  dataKey="label"
                  stroke="#a3a3a3"
                  fontSize={10}
                  interval={2}
                />
                <YAxis stroke="#a3a3a3" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#2e2e2e",
                    border: "none",
                    borderRadius: 8,
                  }}
                />
                <Bar
                  dataKey="count"
                  fill="#fbbf24"
                  name="Conversations"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distribution and message breakdown */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">
              Conversation Length Distribution
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={distributions.conversationLengths}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) =>
                    `${name} (${(percent * 100).toFixed(0)}%)`
                  }
                  labelLine={false}
                >
                  {distributions.conversationLengths.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#2e2e2e",
                    border: "none",
                    borderRadius: 8,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap justify-center gap-3 mt-4">
              {distributions.conversationLengths.map((entry, i) => (
                <div
                  key={entry.name}
                  className="flex items-center gap-1.5 text-xs"
                >
                  <div
                    className="w-3 h-3 rounded"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }}
                  />
                  <span>{entry.name} msgs</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Message Breakdown</h3>
            <div className="flex items-center justify-center h-[250px]">
              <div className="text-center w-full">
                <div className="flex items-center justify-center gap-8 mb-6">
                  <div>
                    <div className="text-3xl font-bold text-blue-500">
                      {overview.humanMessages.toLocaleString()}
                    </div>
                    <div className="text-sm text-claude-text-muted">
                      Your messages
                    </div>
                  </div>
                  <div className="text-2xl text-claude-text-muted">vs</div>
                  <div>
                    <div className="text-3xl font-bold text-claude-orange">
                      {overview.assistantMessages.toLocaleString()}
                    </div>
                    <div className="text-sm text-claude-text-muted">
                      Claude's messages
                    </div>
                  </div>
                </div>
                <div className="w-full h-4 bg-claude-bg-primary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500"
                    style={{
                      width: `${overview.totalMessages > 0 ? (overview.humanMessages / overview.totalMessages) * 100 : 50}%`,
                    }}
                  />
                </div>
                <div className="text-xs text-claude-text-muted mt-2">
                  Ratio: 1:
                  {overview.humanMessages > 0
                    ? (
                        overview.assistantMessages / overview.humanMessages
                      ).toFixed(2)
                    : 0}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Highlights */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Longest Conversations</h3>
            <div className="space-y-2">
              {highlights.longestConversations.map((conv, i) => (
                <Link
                  key={conv.uuid}
                  to={`/chat/${conv.uuid}`}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-claude-bg-tertiary transition-colors"
                >
                  <span className="text-claude-text-muted text-sm w-5">
                    {i + 1}.
                  </span>
                  <span className="flex-1 truncate text-sm">{conv.name}</span>
                  <span className="text-xs text-claude-orange">
                    {conv.messageCount} msgs
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="bg-claude-bg-secondary rounded-xl p-4">
            <h3 className="font-semibold mb-4">Recent Conversations</h3>
            <div className="space-y-2">
              {highlights.recentConversations.map((conv, i) => (
                <Link
                  key={conv.uuid}
                  to={`/chat/${conv.uuid}`}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-claude-bg-tertiary transition-colors"
                >
                  <span className="text-claude-text-muted text-sm w-5">
                    {i + 1}.
                  </span>
                  <span className="flex-1 truncate text-sm">{conv.name}</span>
                  <span className="text-xs text-claude-text-muted">
                    {format(new Date(conv.updatedAt), "MMM d")}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
}) {
  return (
    <div className="bg-claude-bg-secondary rounded-xl p-4">
      <Icon className="text-claude-orange mb-2" size={24} />
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-claude-text-muted">{label}</div>
    </div>
  );
}

function PatternBar({
  label,
  sublabel,
  count,
  total,
  color,
}: {
  label: string;
  sublabel: string;
  count: number;
  total: number;
  color: string;
}) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div>
          <span className="text-sm font-medium">{label}</span>
          <span className="text-xs text-claude-text-muted ml-2">
            {sublabel}
          </span>
        </div>
        <span className="text-sm font-medium">{count}</span>
      </div>
      <div className="h-2 bg-claude-bg-tertiary rounded-full overflow-hidden">
        <div
          className={clsx("h-full rounded-full", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
