import { useEffect, useState, useMemo } from "react";
import {
  Loader2,
  Brain,
  Search,
  ChevronDown,
  ChevronRight,
  Folder,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import clsx from "clsx";
import {
  getGeneralMemory,
  getProjectMemories,
  type GeneralMemoryRecord,
  type ProjectMemoryRecord,
} from "@/lib/database";

export default function MemoriesView() {
  const [generalMemory, setGeneralMemory] =
    useState<GeneralMemoryRecord | null>(null);
  const [projectMemories, setProjectMemories] = useState<ProjectMemoryRecord[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(),
  );
  const [activeTab, setActiveTab] = useState<"general" | "projects">("general");

  useEffect(() => {
    async function load() {
      const [general, projects] = await Promise.all([
        getGeneralMemory(),
        getProjectMemories(),
      ]);
      setGeneralMemory(general);
      setProjectMemories(projects);
      setLoading(false);

      // Expand first few sections by default
      if (general?.sections) {
        setExpandedSections(
          new Set(general.sections.slice(0, 3).map((_, i) => `general-${i}`)),
        );
      }
    }
    load();
  }, []);

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Filter sections based on search
  const filteredGeneralSections = useMemo(() => {
    if (!generalMemory?.sections) return [];
    if (!searchQuery.trim()) return generalMemory.sections;

    const q = searchQuery.toLowerCase();
    return generalMemory.sections.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q),
    );
  }, [generalMemory, searchQuery]);

  const filteredProjectMemories = useMemo(() => {
    if (!searchQuery.trim()) return projectMemories;

    const q = searchQuery.toLowerCase();
    return projectMemories.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.content.toLowerCase().includes(q),
    );
  }, [projectMemories, searchQuery]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-claude-orange" size={32} />
      </div>
    );
  }

  const hasMemories = generalMemory || projectMemories.length > 0;

  if (!hasMemories) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Brain className="mx-auto mb-4 text-claude-text-muted" size={48} />
          <h2 className="text-xl font-semibold mb-2">No Memories Found</h2>
          <p className="text-claude-text-secondary">
            Either no memories.json was provided or it was empty.
          </p>
          <p className="text-sm text-claude-text-muted mt-2">
            Make sure to run{" "}
            <code className="bg-claude-bg-tertiary px-1 rounded">
              npm run etl
            </code>{" "}
            after adding memories.json
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <Brain className="text-claude-orange" size={28} />
            <h1 className="text-2xl font-bold">Claude's Memories</h1>
          </div>
          <p className="text-claude-text-secondary">
            What Claude remembers about you and your projects
          </p>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-claude-text-muted"
            size={18}
          />
          <input
            type="text"
            placeholder="Search memories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-claude-bg-secondary border border-claude-border rounded-xl text-sm placeholder:text-claude-text-muted focus:outline-none focus:border-claude-orange"
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-claude-bg-secondary p-1 rounded-lg">
          <button
            onClick={() => setActiveTab("general")}
            className={clsx(
              "flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors",
              activeTab === "general"
                ? "bg-claude-orange text-white"
                : "text-claude-text-secondary hover:text-claude-text-primary",
            )}
          >
            General Memory
            {generalMemory && (
              <span className="ml-2 text-xs opacity-75">
                ({generalMemory.sections.length} sections)
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("projects")}
            className={clsx(
              "flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors",
              activeTab === "projects"
                ? "bg-claude-orange text-white"
                : "text-claude-text-secondary hover:text-claude-text-primary",
            )}
          >
            Project Memories
            <span className="ml-2 text-xs opacity-75">
              ({projectMemories.length})
            </span>
          </button>
        </div>

        {/* General Memory Tab */}
        {activeTab === "general" && (
          <div className="space-y-3">
            {filteredGeneralSections.length === 0 ? (
              <div className="text-center py-8 text-claude-text-muted">
                {searchQuery ? "No matching sections" : "No general memory"}
              </div>
            ) : (
              filteredGeneralSections.map((section, i) => (
                <MemorySectionCard
                  key={`general-${i}`}
                  id={`general-${i}`}
                  title={section.title}
                  content={section.content}
                  isExpanded={expandedSections.has(`general-${i}`)}
                  onToggle={() => toggleSection(`general-${i}`)}
                  searchQuery={searchQuery}
                />
              ))
            )}
          </div>
        )}

        {/* Project Memories Tab */}
        {activeTab === "projects" && (
          <div className="space-y-4">
            {filteredProjectMemories.length === 0 ? (
              <div className="text-center py-8 text-claude-text-muted">
                {searchQuery ? "No matching projects" : "No project memories"}
              </div>
            ) : (
              filteredProjectMemories.map((project) => (
                <ProjectMemoryCard
                  key={project.uuid}
                  project={project}
                  isExpanded={expandedSections.has(project.uuid)}
                  onToggle={() => toggleSection(project.uuid)}
                  searchQuery={searchQuery}
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface MemorySectionCardProps {
  id: string;
  title: string;
  content: string;
  isExpanded: boolean;
  onToggle: () => void;
  searchQuery: string;
}

function MemorySectionCard({
  title,
  content,
  isExpanded,
  onToggle,
  searchQuery,
}: MemorySectionCardProps) {
  // Highlight search matches
  const highlightedContent = useMemo(() => {
    if (!searchQuery.trim()) return content;

    try {
      const regex = new RegExp(
        `(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
        "gi",
      );
      return content.replace(regex, "**$1**");
    } catch {
      return content;
    }
  }, [content, searchQuery]);

  return (
    <div className="bg-claude-bg-secondary rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-claude-bg-tertiary transition-colors"
      >
        {isExpanded ? (
          <ChevronDown
            size={18}
            className="text-claude-text-muted flex-shrink-0"
          />
        ) : (
          <ChevronRight
            size={18}
            className="text-claude-text-muted flex-shrink-0"
          />
        )}
        <Brain size={18} className="text-claude-orange flex-shrink-0" />
        <span className="font-medium">{title}</span>
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 pt-0">
          <div className="pl-9 text-sm text-claude-text-secondary leading-relaxed">
            <ReactMarkdown
              components={{
                p: ({ children }) => (
                  <p className="mb-2 last:mb-0">{children}</p>
                ),
                strong: ({ children }) => (
                  <strong className="text-claude-text-primary bg-yellow-500/20 px-0.5 rounded">
                    {children}
                  </strong>
                ),
                ul: ({ children }) => (
                  <ul className="list-disc pl-4 mb-2">{children}</ul>
                ),
                li: ({ children }) => <li className="mb-1">{children}</li>,
              }}
            >
              {highlightedContent}
            </ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}

interface ProjectMemoryCardProps {
  project: ProjectMemoryRecord;
  isExpanded: boolean;
  onToggle: () => void;
  searchQuery: string;
}

function ProjectMemoryCard({
  project,
  isExpanded,
  onToggle,
}: ProjectMemoryCardProps) {
  const [expandedSections, setExpandedSections] = useState<Set<number>>(
    new Set([0]),
  );

  const toggleProjectSection = (index: number) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  return (
    <div className="bg-claude-bg-secondary rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-claude-bg-tertiary transition-colors"
      >
        {isExpanded ? (
          <ChevronDown
            size={18}
            className="text-claude-text-muted flex-shrink-0"
          />
        ) : (
          <ChevronRight
            size={18}
            className="text-claude-text-muted flex-shrink-0"
          />
        )}
        <Folder size={18} className="text-claude-orange flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="font-medium">{project.name}</span>
          <span className="ml-2 text-xs text-claude-text-muted">
            {project.sections.length} sections •{" "}
            {(project.char_count / 1000).toFixed(1)}k chars
          </span>
        </div>
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 pt-0 space-y-2">
          {project.sections.map((section, i) => (
            <div key={i} className="pl-9">
              <button
                onClick={() => toggleProjectSection(i)}
                className="flex items-center gap-2 text-sm text-claude-text-primary hover:text-claude-orange transition-colors"
              >
                {expandedSections.has(i) ? (
                  <ChevronDown size={14} />
                ) : (
                  <ChevronRight size={14} />
                )}
                <span>{section.title}</span>
              </button>

              {expandedSections.has(i) && (
                <div className="pl-5 mt-2 text-sm text-claude-text-secondary leading-relaxed">
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => (
                        <p className="mb-2 last:mb-0">{children}</p>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc pl-4 mb-2">{children}</ul>
                      ),
                      li: ({ children }) => (
                        <li className="mb-1">{children}</li>
                      ),
                    }}
                  >
                    {section.content}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
