import React from "react";
import BrandLogo from "./BrandLogo";

type NavKey = "workspace" | "create-agent" | "agents" | "documents";

type Props = {
  username?: string;
  active: NavKey;
  onNavigate: (key: NavKey) => void;
  onLogout: () => void;
};

const icons: Record<NavKey, React.ReactNode> = {
  workspace: (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5A2.5 2.5 0 0 1 13.5 13H8l-4 3.5V5.5Z" strokeLinejoin="round" />
    </svg>
  ),
  "create-agent": (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M10 4v12M4 10h12" strokeLinecap="round" />
    </svg>
  ),
  agents: (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="3.5" y="4.5" width="13" height="11" rx="2.5" />
      <circle cx="8" cy="10" r="1.2" fill="currentColor" />
      <circle cx="12" cy="10" r="1.2" fill="currentColor" />
    </svg>
  ),
  documents: (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M6 3.5h5.5L15 7v9.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Z" strokeLinejoin="round" />
      <path d="M11 3.5V7h3.5" strokeLinejoin="round" />
    </svg>
  ),
};

const Navbar: React.FC<Props> = ({ username, active, onNavigate, onLogout }) => {
  const [menuOpen, setMenuOpen] = React.useState(false);

  const navItem = (key: NavKey, label: string) => (
    <button
      onClick={() => onNavigate(key)}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
        active === key
          ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/50"
          : "text-slate-200 hover:bg-surface-800 hover:text-white"
      }`}
    >
      {icons[key]}
      <span>{label}</span>
    </button>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-surface-950/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <button
          onClick={() => onNavigate("workspace")}
          className="transition hover:opacity-90"
        >
          <BrandLogo size="md" />
        </button>

        <nav className="flex flex-wrap items-center gap-1 rounded-full border border-slate-800/90 bg-surface-900/80 p-1">
          {navItem("workspace", "Chat")}
          {navItem("create-agent", "Create Agent")}
          {navItem("agents", "Agents")}
          {navItem("documents", "Documents")}
        </nav>

        <div className="relative flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/20 font-mono text-xs font-bold text-cyan-200">
            {(username || "U").slice(0, 1).toUpperCase()}
          </div>
          <button
            className="flex items-center gap-1.5 rounded-full border border-slate-800 bg-surface-900/80 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span>{username || "User"}</span>
            <span className="text-xs text-slate-300">▾</span>
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-11 w-44 rounded-xl border border-slate-700/80 bg-surface-900 p-1 shadow-2xl shadow-black/60">
              <button
                className="block w-full rounded-lg px-3.5 py-2 text-left text-sm font-medium text-rose-300 transition hover:bg-rose-500/15"
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
