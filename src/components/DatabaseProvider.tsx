import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  isDatabaseInitialized,
  importFromJSON,
  importMemories,
  type ImportProgress,
} from "@/lib/database";

interface DatabaseContextValue {
  isReady: boolean;
  isImporting: boolean;
  progress: ImportProgress | null;
  error: string | null;
  reimport: () => Promise<void>;
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export function useDatabaseStatus() {
  const ctx = useContext(DatabaseContext);
  if (!ctx)
    throw new Error("useDatabaseStatus must be used within DatabaseProvider");
  return ctx;
}

interface DatabaseProviderProps {
  children: ReactNode;
}

export function DatabaseProvider({ children }: DatabaseProviderProps) {
  const [isReady, setIsReady] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runImport = async () => {
    setIsImporting(true);
    setError(null);
    setProgress({
      phase: "loading",
      current: 0,
      total: 100,
      message: "Starting import...",
    });

    try {
      await importFromJSON(setProgress);

      // Also import memories
      setProgress({
        phase: "indexing",
        current: 95,
        total: 100,
        message: "Importing memories...",
      });
      await importMemories((msg) => {
        setProgress({
          phase: "indexing",
          current: 98,
          total: 100,
          message: msg,
        });
      });

      setProgress({
        phase: "complete",
        current: 100,
        total: 100,
        message: "Import complete!",
      });
      setIsReady(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsImporting(false);
    }
  };

  useEffect(() => {
    // Check if database is already initialized
    isDatabaseInitialized().then((initialized) => {
      if (initialized) {
        setIsReady(true);
      } else {
        runImport();
      }
    });
  }, []);

  const reimport = async () => {
    setIsReady(false);
    await runImport();
  };

  return (
    <DatabaseContext.Provider
      value={{ isReady, isImporting, progress, error, reimport }}
    >
      {children}
    </DatabaseContext.Provider>
  );
}

// Loading screen shown during import
export function DatabaseLoadingScreen() {
  const { isImporting, progress, error, reimport } = useDatabaseStatus();

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center bg-claude-bg-primary">
        <div className="text-center max-w-md px-6">
          <div className="w-16 h-16 rounded-2xl bg-red-500/20 flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-xl font-semibold mb-2 text-claude-text-primary">
            Import Failed
          </h2>
          <p className="text-claude-text-secondary mb-4">{error}</p>
          <button
            onClick={reimport}
            className="px-4 py-2 bg-claude-orange text-white rounded-lg hover:bg-claude-orange/90 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!isImporting || !progress) {
    return (
      <div className="h-screen flex items-center justify-center bg-claude-bg-primary">
        <div className="animate-spin w-8 h-8 border-2 border-claude-orange border-t-transparent rounded-full" />
      </div>
    );
  }

  const percentage =
    progress.phase === "complete"
      ? 100
      : progress.phase === "messages"
        ? 20 + (progress.current / progress.total) * 70
        : progress.phase === "conversations"
          ? 10 + (progress.current / progress.total) * 10
          : (progress.current / progress.total) * 10;

  return (
    <div className="h-screen flex items-center justify-center bg-claude-bg-primary">
      <div className="text-center max-w-md px-6">
        <div className="w-16 h-16 rounded-2xl bg-claude-orange flex items-center justify-center mx-auto mb-4">
          <span className="text-white font-bold text-2xl">C</span>
        </div>
        <h2 className="text-xl font-semibold mb-2 text-claude-text-primary">
          Setting Up Database
        </h2>
        <p className="text-claude-text-secondary mb-6">{progress.message}</p>

        {/* Progress bar */}
        <div className="w-full h-2 bg-claude-bg-tertiary rounded-full overflow-hidden mb-2">
          <div
            className="h-full bg-claude-orange transition-all duration-300 ease-out"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <p className="text-xs text-claude-text-muted">
          {Math.round(percentage)}% complete
        </p>

        {progress.phase === "messages" && (
          <p className="text-xs text-claude-text-muted mt-2">
            {progress.current} / {progress.total} conversations processed
          </p>
        )}

        <p className="text-xs text-claude-text-muted mt-4">
          This only happens once. Your data is stored locally.
        </p>
      </div>
    </div>
  );
}
