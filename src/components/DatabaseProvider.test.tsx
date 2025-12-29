import { describe, it, expect, beforeEach, vi, type Mock } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  DatabaseProvider,
  DatabaseLoadingScreen,
  useDatabaseStatus,
} from "./DatabaseProvider";
import * as database from "@/lib/database";
import type { ImportProgress } from "@/lib/database";

// Mock the database module
vi.mock("@/lib/database", () => ({
  isDatabaseInitialized: vi.fn(),
  importFromJSON: vi.fn(),
  importMemories: vi.fn(),
}));

// Helper component to access context values in tests
function TestConsumer({
  onContext,
}: {
  onContext?: (ctx: ReturnType<typeof useDatabaseStatus>) => void;
}) {
  const ctx = useDatabaseStatus();
  onContext?.(ctx);
  return (
    <div>
      <span data-testid="isReady">{ctx.isReady.toString()}</span>
      <span data-testid="isImporting">{ctx.isImporting.toString()}</span>
      <span data-testid="error">{ctx.error ?? "null"}</span>
      <span data-testid="phase">{ctx.progress?.phase ?? "null"}</span>
      <button data-testid="reimport" onClick={ctx.reimport}>
        Reimport
      </button>
    </div>
  );
}

describe("DatabaseProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("initialization", () => {
    it("sets isReady=true when database is already initialized", async () => {
      (database.isDatabaseInitialized as Mock).mockResolvedValue(true);

      render(
        <DatabaseProvider>
          <TestConsumer />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("true");
      });

      expect(database.importFromJSON).not.toHaveBeenCalled();
    });

    it("runs import when database is not initialized", async () => {
      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock).mockResolvedValue(undefined);
      (database.importMemories as Mock).mockResolvedValue(undefined);

      render(
        <DatabaseProvider>
          <TestConsumer />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("true");
      });

      expect(database.importFromJSON).toHaveBeenCalled();
      expect(database.importMemories).toHaveBeenCalled();
    });

    it("passes progress callback to importFromJSON", async () => {
      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock).mockImplementation(
        async (onProgress) => {
          onProgress?.({
            phase: "messages",
            current: 50,
            total: 100,
            message: "Importing...",
          });
        },
      );
      (database.importMemories as Mock).mockResolvedValue(undefined);

      render(
        <DatabaseProvider>
          <TestConsumer />
        </DatabaseProvider>,
      );

      // Wait for import to complete
      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("true");
      });

      expect(database.importFromJSON).toHaveBeenCalledWith(
        expect.any(Function),
      );
    });

    it("handles import errors", async () => {
      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock).mockRejectedValue(
        new Error("Import failed"),
      );

      render(
        <DatabaseProvider>
          <TestConsumer />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId("error")).toHaveTextContent("Import failed");
      });

      expect(screen.getByTestId("isReady")).toHaveTextContent("false");
      expect(screen.getByTestId("isImporting")).toHaveTextContent("false");
    });
  });

  describe("reimport", () => {
    it("allows reimporting data", async () => {
      const user = userEvent.setup();
      (database.isDatabaseInitialized as Mock).mockResolvedValue(true);
      (database.importFromJSON as Mock).mockResolvedValue(undefined);
      (database.importMemories as Mock).mockResolvedValue(undefined);

      render(
        <DatabaseProvider>
          <TestConsumer />
        </DatabaseProvider>,
      );

      // Wait for initial ready state
      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("true");
      });

      // Trigger reimport
      await user.click(screen.getByTestId("reimport"));

      await waitFor(() => {
        expect(database.importFromJSON).toHaveBeenCalled();
      });

      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("true");
      });
    });

    it("sets isReady=false during reimport", async () => {
      const user = userEvent.setup();
      let resolveImport: () => void;
      const importPromise = new Promise<void>((resolve) => {
        resolveImport = resolve;
      });

      (database.isDatabaseInitialized as Mock).mockResolvedValue(true);
      (database.importFromJSON as Mock).mockReturnValue(importPromise);
      (database.importMemories as Mock).mockResolvedValue(undefined);

      render(
        <DatabaseProvider>
          <TestConsumer />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("true");
      });

      // Start reimport
      await user.click(screen.getByTestId("reimport"));

      // Should be not ready during import
      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("false");
        expect(screen.getByTestId("isImporting")).toHaveTextContent("true");
      });

      // Complete import
      await act(async () => {
        resolveImport!();
      });

      await waitFor(() => {
        expect(screen.getByTestId("isReady")).toHaveTextContent("true");
      });
    });
  });

  describe("context error handling", () => {
    it("throws error when useDatabaseStatus is used outside provider", () => {
      // Suppress console.error for this test
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      expect(() => {
        render(<TestConsumer />);
      }).toThrow("useDatabaseStatus must be used within DatabaseProvider");

      consoleSpy.mockRestore();
    });
  });
});

describe("DatabaseLoadingScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("error state", () => {
    it("displays error message", async () => {
      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock).mockRejectedValue(
        new Error("Network error"),
      );

      render(
        <DatabaseProvider>
          <DatabaseLoadingScreen />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText("Import Failed")).toBeInTheDocument();
        expect(screen.getByText("Network error")).toBeInTheDocument();
      });
    });

    it("shows Try Again button that triggers reimport", async () => {
      const user = userEvent.setup();
      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock)
        .mockRejectedValueOnce(new Error("Network error"))
        .mockResolvedValueOnce(undefined);
      (database.importMemories as Mock).mockResolvedValue(undefined);

      render(
        <DatabaseProvider>
          <DatabaseLoadingScreen />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText("Import Failed")).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Try Again" }));

      await waitFor(() => {
        expect(database.importFromJSON).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe("loading spinner", () => {
    it("shows spinner when not importing and no progress", async () => {
      (database.isDatabaseInitialized as Mock).mockResolvedValue(true);

      render(
        <DatabaseProvider>
          <DatabaseLoadingScreen />
        </DatabaseProvider>,
      );

      // Initially shows spinner before isDatabaseInitialized resolves
      expect(document.querySelector(".animate-spin")).toBeInTheDocument();
    });
  });

  describe("progress display", () => {
    it("shows progress during import", async () => {
      let progressCallback: ((progress: ImportProgress) => void) | undefined;

      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock).mockImplementation(
        async (onProgress) => {
          progressCallback = onProgress;
          // Don't resolve - keep it pending
          return new Promise(() => {});
        },
      );

      render(
        <DatabaseProvider>
          <DatabaseLoadingScreen />
        </DatabaseProvider>,
      );

      // Wait for import to start and send progress
      await waitFor(() => {
        expect(progressCallback).toBeDefined();
      });

      act(() => {
        progressCallback!({
          phase: "messages",
          current: 50,
          total: 100,
          message: "Importing messages...",
        });
      });

      await waitFor(() => {
        expect(screen.getByText("Setting Up Database")).toBeInTheDocument();
        expect(screen.getByText("Importing messages...")).toBeInTheDocument();
        expect(
          screen.getByText("50 / 100 conversations processed"),
        ).toBeInTheDocument();
      });
    });

    it("calculates progress percentage correctly for different phases", async () => {
      let progressCallback: ((progress: ImportProgress) => void) | undefined;

      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock).mockImplementation(
        async (onProgress) => {
          progressCallback = onProgress;
          return new Promise(() => {});
        },
      );

      render(
        <DatabaseProvider>
          <DatabaseLoadingScreen />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(progressCallback).toBeDefined();
      });

      // Test loading phase: 0-10%
      act(() => {
        progressCallback!({
          phase: "loading",
          current: 50,
          total: 100,
          message: "Loading...",
        });
      });
      await waitFor(() => {
        expect(screen.getByText("5% complete")).toBeInTheDocument();
      });

      // Test conversations phase: 10-20%
      act(() => {
        progressCallback!({
          phase: "conversations",
          current: 50,
          total: 100,
          message: "Conversations...",
        });
      });
      await waitFor(() => {
        expect(screen.getByText("15% complete")).toBeInTheDocument();
      });

      // Test messages phase: 20-90%
      act(() => {
        progressCallback!({
          phase: "messages",
          current: 50,
          total: 100,
          message: "Messages...",
        });
      });
      await waitFor(() => {
        expect(screen.getByText("55% complete")).toBeInTheDocument();
      });

      // Test complete phase: 100%
      act(() => {
        progressCallback!({
          phase: "complete",
          current: 100,
          total: 100,
          message: "Done!",
        });
      });
      await waitFor(() => {
        expect(screen.getByText("100% complete")).toBeInTheDocument();
      });
    });

    it("shows one-time import message", async () => {
      let progressCallback: ((progress: ImportProgress) => void) | undefined;

      (database.isDatabaseInitialized as Mock).mockResolvedValue(false);
      (database.importFromJSON as Mock).mockImplementation(
        async (onProgress) => {
          progressCallback = onProgress;
          return new Promise(() => {});
        },
      );

      render(
        <DatabaseProvider>
          <DatabaseLoadingScreen />
        </DatabaseProvider>,
      );

      await waitFor(() => {
        expect(progressCallback).toBeDefined();
      });

      act(() => {
        progressCallback!({
          phase: "messages",
          current: 1,
          total: 100,
          message: "...",
        });
      });

      await waitFor(() => {
        expect(
          screen.getByText(
            "This only happens once. Your data is stored locally.",
          ),
        ).toBeInTheDocument();
      });
    });
  });
});
