import React from "react";
import { Agent } from "../types";

type Props = {
  agent: Agent;
  onChat: (agent: Agent) => void;
  onEdit: (agent: Agent) => void;
  onDelete: (agent: Agent) => void;
};

const getProviderBadge = (model: string) => {
  const lower = model.toLowerCase();
  if (lower.startsWith("gemini")) return { label: "Google", cls: "border-cyan-400/30 bg-cyan-500/10 text-cyan-200" };
  if (lower.startsWith("gpt") || lower.startsWith("o")) return { label: "OpenAI", cls: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200" };
  if (lower.startsWith("claude")) return { label: "Anthropic", cls: "border-amber-400/30 bg-amber-500/10 text-amber-200" };
  if (lower.startsWith("llama") || lower.startsWith("mixtral")) return { label: "Groq", cls: "border-orange-400/30 bg-orange-500/10 text-orange-200" };
  return { label: "Local", cls: "border-indigo-400/30 bg-indigo-500/10 text-indigo-200" };
};

const AgentCard: React.FC<Props> = ({ agent, onChat, onEdit, onDelete }) => {
  const updated = new Date(agent.updated_at || agent.created_at);
  const badge = getProviderBadge(agent.model);

  return (
    <div className="card p-5 space-y-4 transition hover:border-indigo-400/40">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${badge.cls}`}>
              {badge.label}
            </span>
            {agent.has_api_key ? (
              <span className="font-mono text-[10px] text-emerald-300/90">● Key saved</span>
            ) : agent.uses_default_key ? (
              <span className="font-mono text-[10px] text-cyan-300/90">● Site default key</span>
            ) : null}
          </div>
          <h3 className="mt-2 truncate text-lg font-semibold text-white">{agent.name}</h3>
          <p className="truncate font-mono text-xs text-slate-300">{agent.model}</p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button className="btn-ghost px-2.5 py-1 text-xs" onClick={() => onEdit(agent)}>
            Edit
          </button>
          <button
            className="btn-ghost px-2.5 py-1 text-xs text-rose-300 hover:border-rose-400/50 hover:text-rose-200"
            onClick={() => onDelete(agent)}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
        <span className="pill-muted">{agent.documents.length} docs</span>
        <span className="pill-muted">top-{agent.top_k ?? 4}</span>
        <span className="ml-auto font-mono text-[11px] text-slate-300">
          {updated.toLocaleDateString()}
        </span>
      </div>

      <div className="flex gap-2">
        <button className="btn-primary flex-1" onClick={() => onChat(agent)}>
          Open Chat
        </button>
      </div>
    </div>
  );
};

export default AgentCard;
