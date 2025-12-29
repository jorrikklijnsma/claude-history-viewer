import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAppStore } from "@/store/appStore";
import {
  BarChart3,
  Brain,
  MessageSquare,
  PanelLeftClose,
  PanelLeft,
} from "lucide-react";
import Sidebar from "./Sidebar";
import clsx from "clsx";

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { sidebarOpen, toggleSidebar } = useAppStore();
  const location = useLocation();

  const navItems = [
    { path: "/", icon: MessageSquare, label: "Chats" },
    { path: "/stats", icon: BarChart3, label: "Stats" },
    { path: "/memories", icon: Brain, label: "Memories" },
  ];

  // Show sidebar toggle on chat-related pages
  const showSidebarToggle =
    location.pathname === "/" || location.pathname.startsWith("/chat");

  return (
    <div className="h-screen flex flex-col bg-claude-bg-primary">
      {/* Header */}
      <header className="h-12 border-b border-claude-border flex items-center justify-between px-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          {/* Sidebar toggle for desktop */}
          {showSidebarToggle && (
            <button
              onClick={toggleSidebar}
              className="p-1.5 hover:bg-claude-bg-secondary rounded-lg transition-colors text-claude-text-secondary hover:text-claude-text-primary"
              title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            >
              {sidebarOpen ? (
                <PanelLeftClose size={18} />
              ) : (
                <PanelLeft size={18} />
              )}
            </button>
          )}
          <Link to="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-claude-orange flex items-center justify-center">
              <span className="text-white font-bold text-sm">C</span>
            </div>
            <span className="font-semibold hidden sm:block">
              Claude History
            </span>
          </Link>
        </div>

        <nav className="flex items-center gap-1">
          {navItems.map(({ path, icon: Icon, label }) => (
            <Link
              key={path}
              to={path}
              className={clsx(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors text-sm",
                location.pathname === path
                  ? "bg-claude-bg-tertiary text-claude-text-primary"
                  : "text-claude-text-secondary hover:bg-claude-bg-secondary hover:text-claude-text-primary",
              )}
            >
              <Icon size={16} />
              <span className="hidden sm:block">{label}</span>
            </Link>
          ))}
        </nav>
      </header>

      {/* Main content area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <Sidebar />

        {/* Main content */}
        <main className="flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
