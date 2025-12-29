#!/usr/bin/env node
/**
 * ETL Step 3: Generate statistics for dashboard
 * 
 * Input:  ./public/data/index.json (from step 1)
 * Output: ./public/data/stats.json
 * 
 * Run: node etl/etl-3-generate-stats.js
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const INPUT_PATH = path.join(rootDir, 'public', 'data', 'index.json');
const OUTPUT_PATH = path.join(rootDir, 'public', 'data', 'stats.json');

console.log('🔄 ETL Step 3: Generating statistics\n');

// Load index
const index = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf-8'));
const convs = index.conversations;

// Basic counts
const totalConversations = convs.length;
const totalMessages = convs.reduce((sum, c) => sum + c.message_count, 0);
const totalWords = convs.reduce((sum, c) => sum + c.word_count, 0);
const totalHumanMessages = convs.reduce((sum, c) => sum + c.human_messages, 0);
const totalAssistantMessages = convs.reduce((sum, c) => sum + c.assistant_messages, 0);

// Date range
const dates = convs.map(c => new Date(c.created_at)).sort((a, b) => a - b);
const firstConversation = dates[0]?.toISOString();
const lastConversation = dates[dates.length - 1]?.toISOString();

// Activity by month
const activityByMonth = {};
for (const conv of convs) {
  const month = conv.created_at.slice(0, 7); // YYYY-MM
  if (!activityByMonth[month]) {
    activityByMonth[month] = { conversations: 0, messages: 0 };
  }
  activityByMonth[month].conversations++;
  activityByMonth[month].messages += conv.message_count;
}

// Activity by day of week
const activityByDayOfWeek = [0, 0, 0, 0, 0, 0, 0]; // Sun-Sat
for (const conv of convs) {
  const day = new Date(conv.created_at).getDay();
  activityByDayOfWeek[day]++;
}

// Activity by hour
const activityByHour = new Array(24).fill(0);
for (const conv of convs) {
  const hour = new Date(conv.created_at).getHours();
  activityByHour[hour]++;
}

// Conversation length distribution
const lengthBuckets = {
  '1-5': 0,
  '6-20': 0,
  '21-50': 0,
  '51-100': 0,
  '100+': 0,
};
for (const conv of convs) {
  const count = conv.message_count;
  if (count <= 5) lengthBuckets['1-5']++;
  else if (count <= 20) lengthBuckets['6-20']++;
  else if (count <= 50) lengthBuckets['21-50']++;
  else if (count <= 100) lengthBuckets['51-100']++;
  else lengthBuckets['100+']++;
}

// Longest conversations
const longestConversations = [...convs]
  .sort((a, b) => b.message_count - a.message_count)
  .slice(0, 10)
  .map(c => ({
    uuid: c.uuid,
    name: c.name,
    message_count: c.message_count,
    word_count: c.word_count,
  }));

// Most recent conversations
const recentConversations = convs.slice(0, 10).map(c => ({
  uuid: c.uuid,
  name: c.name,
  updated_at: c.updated_at,
  message_count: c.message_count,
}));

// Build output
const stats = {
  generated_at: new Date().toISOString(),
  overview: {
    total_conversations: totalConversations,
    total_messages: totalMessages,
    total_words: totalWords,
    human_messages: totalHumanMessages,
    assistant_messages: totalAssistantMessages,
    avg_messages_per_conversation: Math.round(totalMessages / totalConversations),
    avg_words_per_conversation: Math.round(totalWords / totalConversations),
    first_conversation: firstConversation,
    last_conversation: lastConversation,
  },
  activity: {
    by_month: Object.entries(activityByMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({ month, ...data })),
    by_day_of_week: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      .map((day, i) => ({ day, count: activityByDayOfWeek[i] })),
    by_hour: activityByHour.map((count, hour) => ({ hour, count })),
  },
  distributions: {
    conversation_lengths: lengthBuckets,
  },
  highlights: {
    longest_conversations: longestConversations,
    recent_conversations: recentConversations,
  },
};

fs.writeFileSync(OUTPUT_PATH, JSON.stringify(stats, null, 2));

console.log('✅ Statistics generated!\n');
console.log('📊 Overview:');
console.log(`   Conversations: ${totalConversations}`);
console.log(`   Messages: ${totalMessages}`);
console.log(`   Words: ${totalWords.toLocaleString()}`);
console.log(`   Date range: ${firstConversation?.slice(0, 10)} to ${lastConversation?.slice(0, 10)}`);
console.log(`\n📁 Output: ${OUTPUT_PATH}`);