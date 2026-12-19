import React from "react";

type NavKey = "workspace" | "create-agent" | "agents" | "documents";

type Props = {
  active: NavKey;
  onNavigate: (key: NavKey) => void;
};

const Sidebar: React.FC<Props> = ({ active, onNavigate }) => {
  const item = (key: NavKey, label: string) => (
    <button
      onClick={() => onNavigate(key)}
      className={`w-full rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
        active === key
          ? "bg-indigo-500/20 text-cyan-200 border border-indigo-400/30"
          : "text-slate-300 hover:bg-surface-800/80 hover:text-cyan-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <aside className="w-full max-w-xs border-r border-slate-800 bg-surface-900/80 backdrop-blur-xl">
      <div className="flex flex-col gap-2 p-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-300">Navigation</p>
        {item("workspace", "Chat")}
        {item("create-agent", "Create Agent")}
        {item("agents", "Agents")}
        {item("documents", "Documents")}
      </div>
    </aside>
  );
};

export default Sidebar;
