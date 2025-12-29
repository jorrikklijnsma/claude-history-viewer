import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { useAppStore } from "@/store/appStore";
import {
  DatabaseProvider,
  useDatabaseStatus,
  DatabaseLoadingScreen,
} from "@/components/DatabaseProvider";
import Layout from "@/components/layout/Layout";
import ConversationList from "@/components/conversation/ConversationList";
import ConversationView from "@/components/conversation/ConversationView";
import StatsView from "@/components/stats/StatsView";
import MemoriesView from "@/components/memories/MemoriesView";

function AppContent() {
  const { isReady } = useDatabaseStatus();
  const loadConversations = useAppStore((s) => s.loadConversations);

  useEffect(() => {
    if (isReady) {
      loadConversations();
    }
  }, [isReady, loadConversations]);

  if (!isReady) {
    return <DatabaseLoadingScreen />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<ConversationList />} />
        <Route path="/chat/:uuid" element={<ConversationView />} />
        <Route path="/stats" element={<StatsView />} />
        <Route path="/memories" element={<MemoriesView />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <DatabaseProvider>
      <AppContent />
    </DatabaseProvider>
  );
}
