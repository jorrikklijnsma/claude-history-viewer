import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Layout from "./Layout";
import { useAppStore } from "@/store/appStore";

// Mock the Sidebar component to isolate Layout tests
vi.mock("./Sidebar", () => ({
  default: () => <div data-testid="sidebar">Sidebar</div>,
}));

// Helper to render Layout with router context
function renderLayout(initialPath = "/", children?: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Layout>
        {children ?? <div data-testid="content">Page Content</div>}
      </Layout>
    </MemoryRouter>,
  );
}

describe("Layout", () => {
  beforeEach(() => {
    // Reset store state
    useAppStore.setState({
      sidebarOpen: true,
      searchQuery: "",
    });
  });

  describe("header", () => {
    it("renders logo and app name", () => {
      renderLayout();

      expect(screen.getByText("C")).toBeInTheDocument();
      expect(screen.getByText("Claude History")).toBeInTheDocument();
    });

    it("logo links to home page", () => {
      renderLayout("/stats");

      const logoLink = screen.getByText("Claude History").closest("a");
      expect(logoLink).toHaveAttribute("href", "/");
    });
  });

  describe("navigation", () => {
    it("renders all navigation items", () => {
      renderLayout();

      expect(screen.getByRole("link", { name: /chats/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /stats/i })).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: /memories/i }),
      ).toBeInTheDocument();
    });

    it("navigation links have correct hrefs", () => {
      renderLayout();

      expect(screen.getByRole("link", { name: /chats/i })).toHaveAttribute(
        "href",
        "/",
      );
      expect(screen.getByRole("link", { name: /stats/i })).toHaveAttribute(
        "href",
        "/stats",
      );
      expect(screen.getByRole("link", { name: /memories/i })).toHaveAttribute(
        "href",
        "/memories",
      );
    });

    it("highlights active nav item on home page", () => {
      renderLayout("/");

      const chatsLink = screen.getByRole("link", { name: /chats/i });
      const statsLink = screen.getByRole("link", { name: /stats/i });

      expect(chatsLink).toHaveClass("bg-claude-bg-tertiary");
      expect(statsLink).not.toHaveClass("bg-claude-bg-tertiary");
    });

    it("highlights active nav item on stats page", () => {
      renderLayout("/stats");

      const chatsLink = screen.getByRole("link", { name: /chats/i });
      const statsLink = screen.getByRole("link", { name: /stats/i });

      expect(statsLink).toHaveClass("bg-claude-bg-tertiary");
      expect(chatsLink).not.toHaveClass("bg-claude-bg-tertiary");
    });

    it("highlights active nav item on memories page", () => {
      renderLayout("/memories");

      const memoriesLink = screen.getByRole("link", { name: /memories/i });
      expect(memoriesLink).toHaveClass("bg-claude-bg-tertiary");
    });
  });

  describe("sidebar toggle", () => {
    it("shows sidebar toggle button on home page", () => {
      renderLayout("/");

      const toggleButton = screen.getByTitle(/sidebar/i);
      expect(toggleButton).toBeInTheDocument();
    });

    it("shows sidebar toggle button on chat pages", () => {
      renderLayout("/chat/some-uuid");

      const toggleButton = screen.getByTitle(/sidebar/i);
      expect(toggleButton).toBeInTheDocument();
    });

    it("hides sidebar toggle button on stats page", () => {
      renderLayout("/stats");

      expect(screen.queryByTitle(/sidebar/i)).not.toBeInTheDocument();
    });

    it("hides sidebar toggle button on memories page", () => {
      renderLayout("/memories");

      expect(screen.queryByTitle(/sidebar/i)).not.toBeInTheDocument();
    });

    it("displays collapse icon when sidebar is open", () => {
      useAppStore.setState({ sidebarOpen: true });
      renderLayout("/");

      const toggleButton = screen.getByTitle("Collapse sidebar");
      expect(toggleButton).toBeInTheDocument();
    });

    it("displays expand icon when sidebar is closed", () => {
      useAppStore.setState({ sidebarOpen: false });
      renderLayout("/");

      const toggleButton = screen.getByTitle("Expand sidebar");
      expect(toggleButton).toBeInTheDocument();
    });

    it("toggles sidebar when button is clicked", async () => {
      const user = userEvent.setup();
      useAppStore.setState({ sidebarOpen: true });
      renderLayout("/");

      expect(useAppStore.getState().sidebarOpen).toBe(true);

      const toggleButton = screen.getByTitle("Collapse sidebar");
      await user.click(toggleButton);

      expect(useAppStore.getState().sidebarOpen).toBe(false);
    });
  });

  describe("content area", () => {
    it("renders children in main content area", () => {
      renderLayout("/", <div data-testid="custom-content">Custom Content</div>);

      expect(screen.getByTestId("custom-content")).toBeInTheDocument();
      expect(screen.getByText("Custom Content")).toBeInTheDocument();
    });

    it("renders sidebar component", () => {
      renderLayout();

      expect(screen.getByTestId("sidebar")).toBeInTheDocument();
    });

    it("main content is inside main element", () => {
      renderLayout();

      const main = screen.getByRole("main");
      expect(main).toContainElement(screen.getByTestId("content"));
    });
  });
});
