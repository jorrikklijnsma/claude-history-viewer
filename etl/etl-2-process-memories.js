#!/usr/bin/env node
/**
 * ETL Step 2: Process memories.json for UI consumption
 * 
 * Claude's memory export structure:
 * [
 *   {
 *     "account_uuid": "...",
 *     "conversations_memory": "markdown string with general memories",
 *     "project_memories": {
 *       "project-uuid-1": "markdown string for project 1",
 *       "project-uuid-2": "markdown string for project 2"
 *     }
 *   }
 * ]
 * 
 * Run: node etl/etl-2-process-memories.js
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const INPUT_PATH = path.join(rootDir, 'data', 'memories.json');
const OUTPUT_PATH = path.join(rootDir, 'public', 'data', 'memories.json');
const PROJECTS_PATH = path.join(rootDir, 'data', 'projects.json');

console.log('🔄 ETL Step 2: Processing memories\n');

// Ensure output directory exists
fs.mkdirSync(path.join(rootDir, 'public', 'data'), { recursive: true });

// Load memories
let rawData;
try {
  const raw = fs.readFileSync(INPUT_PATH, 'utf-8');
  rawData = JSON.parse(raw);
  console.log(`📂 Loaded ${INPUT_PATH}`);
} catch (e) {
  console.log(`⚠️  No memories.json found: ${e.message}`);
  console.log(`   Creating empty memories file.\n`);
  
  const emptyOutput = {
    generated_at: new Date().toISOString(),
    general_memory: null,
    project_memories: [],
    total_projects: 0,
  };
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(emptyOutput, null, 2));
  console.log(`✅ Empty memories file created: ${OUTPUT_PATH}`);
  process.exit(0);
}

// Load projects.json for project names (optional)
let projectsMap = {};
try {
  const projectsRaw = fs.readFileSync(PROJECTS_PATH, 'utf-8');
  const projectsData = JSON.parse(projectsRaw);
  const projectsArray = Array.isArray(projectsData) ? projectsData : (projectsData.projects || []);
  projectsArray.forEach(p => {
    projectsMap[p.uuid] = p.name || p.title || 'Unnamed Project';
  });
  console.log(`📂 Loaded ${Object.keys(projectsMap).length} projects from projects.json`);
} catch (e) {
  console.log(`   No projects.json found, using UUIDs as names`);
}

// Parse markdown into sections
function parseMemoryContent(content) {
  if (!content || typeof content !== 'string') {
    return { content: '', sections: [] };
  }
  
  const sections = [];
  const lines = content.split('\n');
  let currentSection = null;
  let currentContent = [];
  
  for (const line of lines) {
    // Detect markdown headers (** bold ** or # headers)
    const headerMatch = line.match(/^(\*\*|#{1,3})\s*(.+?)(\*\*)?$/);
    
    if (headerMatch) {
      // Save previous section
      if (currentSection) {
        sections.push({
          title: currentSection,
          content: currentContent.join('\n').trim(),
        });
      }
      
      // Start new section
      currentSection = headerMatch[2].trim();
      currentContent = [];
    } else {
      currentContent.push(line);
    }
  }
  
  // Don't forget the last section
  if (currentSection) {
    sections.push({
      title: currentSection,
      content: currentContent.join('\n').trim(),
    });
  }
  
  return {
    content: content.trim(),
    sections,
  };
}

// Process the data
// Handle both array format (from export) and direct object
const memoryData = Array.isArray(rawData) ? rawData[0] : rawData;

if (!memoryData) {
  console.error('❌ No memory data found in file');
  process.exit(1);
}

console.log(`\n📊 Processing memories...`);

// Process general memory
const generalMemory = memoryData.conversations_memory 
  ? parseMemoryContent(memoryData.conversations_memory)
  : null;

if (generalMemory) {
  console.log(`   General memory: ${generalMemory.content.length} chars, ${generalMemory.sections.length} sections`);
}

// Process project memories
const projectMemories = [];
const projectMemoriesRaw = memoryData.project_memories || {};

for (const [uuid, content] of Object.entries(projectMemoriesRaw)) {
  const parsed = parseMemoryContent(content);
  projectMemories.push({
    uuid,
    name: projectsMap[uuid] || `Project ${uuid.slice(0, 8)}...`,
    content: parsed.content,
    sections: parsed.sections,
    char_count: parsed.content.length,
  });
}

// Sort by content length (most detailed first)
projectMemories.sort((a, b) => b.char_count - a.char_count);

console.log(`   Project memories: ${projectMemories.length} projects`);

// Build output
const output = {
  generated_at: new Date().toISOString(),
  account_uuid: memoryData.account_uuid || null,
  general_memory: generalMemory,
  project_memories: projectMemories,
  total_projects: projectMemories.length,
  stats: {
    general_memory_chars: generalMemory?.content.length || 0,
    general_memory_sections: generalMemory?.sections.length || 0,
    total_project_memory_chars: projectMemories.reduce((sum, p) => sum + p.char_count, 0),
  },
};

// Write output
fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2));

console.log('\n✅ Memories processed!\n');
console.log('📊 Summary:');
console.log(`   General memory: ${output.stats.general_memory_chars} chars in ${output.stats.general_memory_sections} sections`);
console.log(`   Project memories: ${output.total_projects} projects, ${output.stats.total_project_memory_chars} total chars`);
console.log(`\n📁 Output: ${OUTPUT_PATH}`);
console.log(`   Size: ${(fs.statSync(OUTPUT_PATH).size / 1024).toFixed(2)} KB`);

// Preview sections
if (generalMemory?.sections.length > 0) {
  console.log('\n📝 General memory sections:');
  generalMemory.sections.slice(0, 5).forEach((s, i) => {
    console.log(`   ${i + 1}. ${s.title}`);
  });
  if (generalMemory.sections.length > 5) {
    console.log(`   ... and ${generalMemory.sections.length - 5} more`);
  }
}