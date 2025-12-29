import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MemoriesView from "./MemoriesView";
import type { GeneralMemoryRecord, ProjectMemoryRecord } from "@/lib/database";

// Mock database functions
const mockGetGeneralMemory = vi.fn();
const mockGetProjectMemories = vi.fn();

vi.mock("@/lib/database", () => ({
  getGeneralMemory: () => mockGetGeneralMemory(),
  getProjectMemories: () => mockGetProjectMemories(),
}));

// Test data factories
function createGeneralMemory(
  overrides: Partial<GeneralMemoryRecord> = {},
): GeneralMemoryRecord {
  return {
    id: "general",
    content: "General memory content",
    sections: [
      { title: "Work context", content: "User works at Acme Corp" },
      { title: "Personal context", content: "User lives in Amsterdam" },
      { title: "Preferences", content: "Prefers dark mode" },
    ],
    ...overrides,
  };
}

function createProjectMemory(
  overrides: Partial<ProjectMemoryRecord> = {},
): ProjectMemoryRecord {
  return {
    uuid: `proj-${Math.random().toString(36).slice(2, 9)}`,
    name: "Test Project",
    content: "Project content",
    sections: [
      { title: "Overview", content: "Project overview content" },
      { title: "Tech Stack", content: "React, TypeScript" },
    ],
    char_count: 1500,
    ...overrides,
  };
}

describe("MemoriesView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("loading state", () => {
    it("shows loading spinner while fetching data", async () => {
      // Create a promise that we control
      let resolveGeneral: (value: GeneralMemoryRecord | null) => void;
      const generalPromise = new Promise<GeneralMemoryRecord | null>(
        (resolve) => {
          resolveGeneral = resolve;
        },
      );

      mockGetGeneralMemory.mockReturnValue(generalPromise);
      mockGetProjectMemories.mockResolvedValue([]);

      const { container } = render(<MemoriesView />);

      // Should show loading spinner (Lucide Loader2 with animate-spin class)
      const spinner = container.querySelector(".animate-spin");
      expect(spinner).toBeInTheDocument();
      expect(spinner?.tagName).toBe("svg");

      // Resolve the promise
      resolveGeneral!(null);

      // Wait for loading to complete
      await waitFor(() => {
        expect(screen.queryByText("No Memories Found")).toBeInTheDocument();
      });

      // Spinner should be gone
      expect(container.querySelector(".animate-spin")).not.toBeInTheDocument();
    });
  });

  describe("empty state", () => {
    it("shows empty state when no memories exist", async () => {
      mockGetGeneralMemory.mockResolvedValue(null);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("No Memories Found")).toBeInTheDocument();
      });

      expect(
        screen.getByText(/Either no memories.json was provided/),
      ).toBeInTheDocument();
      expect(screen.getByText("npm run etl")).toBeInTheDocument();
    });
  });

  describe("general memory tab", () => {
    it("displays general memory sections", async () => {
      const generalMemory = createGeneralMemory();
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Work context")).toBeInTheDocument();
      });

      expect(screen.getByText("Personal context")).toBeInTheDocument();
      expect(screen.getByText("Preferences")).toBeInTheDocument();
    });

    it("shows section count in tab", async () => {
      const generalMemory = createGeneralMemory();
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        const generalTab = screen.getByRole("button", {
          name: /General Memory/i,
        });
        expect(generalTab).toHaveTextContent("(3 sections)");
      });
    });

    it("expands first three sections by default", async () => {
      const generalMemory = createGeneralMemory({
        sections: [
          { title: "Section 1", content: "Content 1" },
          { title: "Section 2", content: "Content 2" },
          { title: "Section 3", content: "Content 3" },
          { title: "Section 4", content: "Content 4" },
        ],
      });
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Content 1")).toBeInTheDocument();
      });

      // First three should be expanded
      expect(screen.getByText("Content 2")).toBeInTheDocument();
      expect(screen.getByText("Content 3")).toBeInTheDocument();

      // Fourth should be collapsed (content not visible)
      expect(screen.queryByText("Content 4")).not.toBeInTheDocument();
    });

    it("toggles section expansion on click", async () => {
      const user = userEvent.setup();
      const generalMemory = createGeneralMemory({
        sections: [{ title: "Expandable Section", content: "Hidden content" }],
      });
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Expandable Section")).toBeInTheDocument();
      });

      // Content should be visible (first section expanded by default)
      expect(screen.getByText("Hidden content")).toBeInTheDocument();

      // Click to collapse
      await user.click(screen.getByText("Expandable Section"));
      expect(screen.queryByText("Hidden content")).not.toBeInTheDocument();

      // Click to expand again
      await user.click(screen.getByText("Expandable Section"));
      expect(screen.getByText("Hidden content")).toBeInTheDocument();
    });
  });

  describe("project memories tab", () => {
    it("switches to project memories tab", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(createGeneralMemory());
      mockGetProjectMemories.mockResolvedValue([
        createProjectMemory({ name: "My Project" }),
      ]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Work context")).toBeInTheDocument();
      });

      // Click project memories tab
      await user.click(
        screen.getByRole("button", { name: /Project Memories/i }),
      );

      // Should show project
      expect(screen.getByText("My Project")).toBeInTheDocument();
    });

    it("shows project count in tab", async () => {
      mockGetGeneralMemory.mockResolvedValue(createGeneralMemory());
      mockGetProjectMemories.mockResolvedValue([
        createProjectMemory(),
        createProjectMemory(),
      ]);

      render(<MemoriesView />);

      await waitFor(() => {
        const projectTab = screen.getByRole("button", {
          name: /Project Memories/i,
        });
        expect(projectTab).toHaveTextContent("(2)");
      });
    });

    it("displays project details correctly", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(null);
      mockGetProjectMemories.mockResolvedValue([
        createProjectMemory({
          name: "Claude History Viewer",
          sections: [
            { title: "Overview", content: "A web app" },
            { title: "Stack", content: "React + TS" },
          ],
          char_count: 2500,
        }),
      ]);

      render(<MemoriesView />);

      // Switch to projects tab
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Project Memories/i }),
        ).toBeInTheDocument();
      });
      await user.click(
        screen.getByRole("button", { name: /Project Memories/i }),
      );

      // Find project card
      const projectButton = screen
        .getByText("Claude History Viewer")
        .closest("button");
      expect(projectButton).toHaveTextContent("2 sections");
      expect(projectButton).toHaveTextContent("2.5k chars");
    });

    it("expands project and shows nested sections", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(null);
      mockGetProjectMemories.mockResolvedValue([
        createProjectMemory({
          name: "Test Project",
          sections: [
            { title: "First Section", content: "First content" },
            { title: "Second Section", content: "Second content" },
          ],
        }),
      ]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Project Memories/i }),
        ).toBeInTheDocument();
      });
      await user.click(
        screen.getByRole("button", { name: /Project Memories/i }),
      );

      // Click to expand project
      await user.click(screen.getByText("Test Project"));

      // Should show section titles
      expect(screen.getByText("First Section")).toBeInTheDocument();
      expect(screen.getByText("Second Section")).toBeInTheDocument();

      // First section expanded by default, second collapsed
      expect(screen.getByText("First content")).toBeInTheDocument();
      expect(screen.queryByText("Second content")).not.toBeInTheDocument();

      // Click second section to expand
      await user.click(screen.getByText("Second Section"));
      expect(screen.getByText("Second content")).toBeInTheDocument();
    });

    it("shows empty state when no projects and search is empty", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(createGeneralMemory());
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Project Memories/i }),
        ).toBeInTheDocument();
      });
      await user.click(
        screen.getByRole("button", { name: /Project Memories/i }),
      );

      expect(screen.getByText("No project memories")).toBeInTheDocument();
    });
  });

  describe("search functionality", () => {
    it("filters general memory sections by search query", async () => {
      const user = userEvent.setup();
      const generalMemory = createGeneralMemory({
        sections: [
          { title: "Work context", content: "User works at Anthropic" },
          { title: "Personal context", content: "User lives in Amsterdam" },
          { title: "Hobbies", content: "Likes cycling" },
        ],
      });
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Work context")).toBeInTheDocument();
      });

      // All sections visible initially
      expect(screen.getByText("Personal context")).toBeInTheDocument();
      expect(screen.getByText("Hobbies")).toBeInTheDocument();

      // Search for "Amsterdam"
      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "Amsterdam");

      // Only matching section visible
      expect(screen.getByText("Personal context")).toBeInTheDocument();
      expect(screen.queryByText("Work context")).not.toBeInTheDocument();
      expect(screen.queryByText("Hobbies")).not.toBeInTheDocument();
    });

    it("filters by section title", async () => {
      const user = userEvent.setup();
      const generalMemory = createGeneralMemory({
        sections: [
          { title: "Work context", content: "Content A" },
          { title: "Hobbies", content: "Content B" },
        ],
      });
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Work context")).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "Hobbies");

      expect(screen.getByText("Hobbies")).toBeInTheDocument();
      expect(screen.queryByText("Work context")).not.toBeInTheDocument();
    });

    it("filters project memories by search query", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(null);
      mockGetProjectMemories.mockResolvedValue([
        createProjectMemory({ name: "React App", content: "Frontend project" }),
        createProjectMemory({ name: "Python API", content: "Backend service" }),
      ]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Project Memories/i }),
        ).toBeInTheDocument();
      });
      await user.click(
        screen.getByRole("button", { name: /Project Memories/i }),
      );

      // Both projects visible
      expect(screen.getByText("React App")).toBeInTheDocument();
      expect(screen.getByText("Python API")).toBeInTheDocument();

      // Search
      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "Backend");

      // Only matching project visible
      expect(screen.getByText("Python API")).toBeInTheDocument();
      expect(screen.queryByText("React App")).not.toBeInTheDocument();
    });

    it("shows 'no matching sections' when search has no results", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(createGeneralMemory());
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Work context")).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "xyznonexistent");

      expect(screen.getByText("No matching sections")).toBeInTheDocument();
    });

    it("shows 'no matching projects' when project search has no results", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(null);
      mockGetProjectMemories.mockResolvedValue([
        createProjectMemory({ name: "My Project", content: "Some content" }),
      ]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Project Memories/i }),
        ).toBeInTheDocument();
      });
      await user.click(
        screen.getByRole("button", { name: /Project Memories/i }),
      );

      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "nonexistent");

      expect(screen.getByText("No matching projects")).toBeInTheDocument();
    });

    it("highlights search matches in content", async () => {
      const user = userEvent.setup();
      const generalMemory = createGeneralMemory({
        sections: [
          { title: "Context", content: "User works at Anthropic in SF" },
        ],
      });
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Context")).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "Anthropic");

      // The search term should be wrapped in strong tags (highlighted)
      const highlightedElement = screen.getByText("Anthropic");
      expect(highlightedElement.tagName).toBe("STRONG");
    });

    it("handles special regex characters in search safely", async () => {
      const user = userEvent.setup();
      const generalMemory = createGeneralMemory({
        sections: [{ title: "Code", content: "Use [array].map() method" }],
      });
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("Code")).toBeInTheDocument();
      });

      // Search with regex special characters - should not crash
      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "[array]");

      // Should still show the section (matches the content)
      expect(screen.getByText("Code")).toBeInTheDocument();
    });
  });

  describe("tab switching", () => {
    it("maintains search query when switching tabs", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(createGeneralMemory());
      mockGetProjectMemories.mockResolvedValue([createProjectMemory()]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search memories..."),
        ).toBeInTheDocument();
      });

      // Type search query
      const searchInput = screen.getByPlaceholderText("Search memories...");
      await user.type(searchInput, "test query");

      // Switch to projects tab
      await user.click(
        screen.getByRole("button", { name: /Project Memories/i }),
      );

      // Search input should still have the value
      expect(searchInput).toHaveValue("test query");

      // Switch back to general
      await user.click(screen.getByRole("button", { name: /General Memory/i }));
      expect(searchInput).toHaveValue("test query");
    });

    it("applies active styling to selected tab", async () => {
      const user = userEvent.setup();
      mockGetGeneralMemory.mockResolvedValue(createGeneralMemory());
      mockGetProjectMemories.mockResolvedValue([createProjectMemory()]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /General Memory/i }),
        ).toBeInTheDocument();
      });

      const generalTab = screen.getByRole("button", {
        name: /General Memory/i,
      });
      const projectTab = screen.getByRole("button", {
        name: /Project Memories/i,
      });

      // General tab should be active initially
      expect(generalTab).toHaveClass("bg-claude-orange");
      expect(projectTab).not.toHaveClass("bg-claude-orange");

      // Click projects tab
      await user.click(projectTab);

      expect(projectTab).toHaveClass("bg-claude-orange");
      expect(generalTab).not.toHaveClass("bg-claude-orange");
    });
  });

  describe("markdown rendering", () => {
    it("renders markdown content in sections", async () => {
      const generalMemory = createGeneralMemory({
        sections: [
          {
            title: "Lists",
            content: "Items:\n- First item\n- Second item",
          },
        ],
      });
      mockGetGeneralMemory.mockResolvedValue(generalMemory);
      mockGetProjectMemories.mockResolvedValue([]);

      render(<MemoriesView />);

      await waitFor(() => {
        expect(screen.getByText("First item")).toBeInTheDocument();
      });

      expect(screen.getByText("Second item")).toBeInTheDocument();
    });
  });
});
