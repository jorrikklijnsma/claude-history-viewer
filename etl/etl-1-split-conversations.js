#!/usr/bin/env node
/**
 * ETL Step 1: Split conversations.json into individual files
 * 
 * Input:  ./data/conversations.json (135MB)
 * Output: ./public/data/conversations/{uuid}.json (one per conversation)
 *         ./public/data/index.json (manifest for UI)
 * 
 * Run: node etl/etl-1-split-conversations.js
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const INPUT_PATH = path.join(rootDir, 'data', 'conversations.json');
const OUTPUT_DIR = path.join(rootDir, 'public', 'data', 'conversations');
const INDEX_PATH = path.join(rootDir, 'public', 'data', 'index.json');

console.log('🔄 ETL Step 1: Splitting conversations\n');

// Ensure output directory exists
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

// Load source data
console.log(`📂 Loading ${INPUT_PATH}...`);
const raw = fs.readFileSync(INPUT_PATH, 'utf-8');
const conversations = JSON.parse(raw);
console.log(`   Found ${conversations.length} conversations\n`);

// Process each conversation
const index = [];
let totalMessages = 0;
let totalBytes = 0;

for (const conv of conversations) {
  const uuid = conv.uuid;
  const messages = conv.chat_messages || [];
  
  // Sort messages by created_at to ensure chronological order
  messages.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  
  // Calculate stats
  const messageCount = messages.length;
  const humanMessages = messages.filter(m => m.sender === 'human').length;
  const assistantMessages = messages.filter(m => m.sender === 'assistant').length;
  const wordCount = messages.reduce((sum, m) => {
    const text = m.text || '';
    return sum + text.split(/\s+/).filter(Boolean).length;
  }, 0);
  
  // Extract first human message as preview
  const firstHuman = messages.find(m => m.sender === 'human');
  const preview = firstHuman?.text?.slice(0, 200) || '';
  
  // Build conversation object for individual file
  const convData = {
    uuid: conv.uuid,
    name: conv.name || 'Untitled',
    summary: conv.summary || null,
    created_at: conv.created_at,
    updated_at: conv.updated_at,
    messages: messages.map(m => ({
      uuid: m.uuid,
      sender: m.sender,
      text: m.text || '',
      created_at: m.created_at,
      updated_at: m.updated_at,
      attachments: m.attachments?.length ? m.attachments : undefined,
      files: m.files?.length ? m.files : undefined,
      citations: m.content?.[0]?.citations?.length ? m.content[0].citations : undefined,
    })),
  };
  
  // Write individual conversation file
  const outputPath = path.join(OUTPUT_DIR, `${uuid}.json`);
  const jsonStr = JSON.stringify(convData, null, 2);
  fs.writeFileSync(outputPath, jsonStr);
  
  totalMessages += messageCount;
  totalBytes += jsonStr.length;
  
  // Add to index (lightweight metadata only)
  index.push({
    uuid,
    name: conv.name || 'Untitled',
    summary: conv.summary || null,
    preview,
    created_at: conv.created_at,
    updated_at: conv.updated_at,
    message_count: messageCount,
    human_messages: humanMessages,
    assistant_messages: assistantMessages,
    word_count: wordCount,
  });
  
  // Progress indicator
  if (index.length % 50 === 0) {
    console.log(`   Processed ${index.length}/${conversations.length}...`);
  }
}

// Sort index by updated_at descending (most recent first)
index.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

// Write index file
const indexData = {
  generated_at: new Date().toISOString(),
  total_conversations: index.length,
  total_messages: totalMessages,
  conversations: index,
};

fs.writeFileSync(INDEX_PATH, JSON.stringify(indexData, null, 2));

// Summary
console.log('\n✅ ETL Complete!\n');
console.log('📊 Summary:');
console.log(`   Conversations: ${index.length}`);
console.log(`   Total messages: ${totalMessages}`);
console.log(`   Output size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
console.log(`   Index size: ${(fs.statSync(INDEX_PATH).size / 1024).toFixed(2)} KB`);
console.log(`\n📁 Output:`);
console.log(`   ${OUTPUT_DIR}/*.json`);
console.log(`   ${INDEX_PATH}`);