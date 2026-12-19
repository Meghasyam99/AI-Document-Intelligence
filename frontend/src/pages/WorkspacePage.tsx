import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ChatWindow from "../components/ChatWindow";
import {
  clearAgentHistory,
  fetchAgentHistory,
  fetchAgents,
  fetchModels,
  fetchMe,
  sendChat,
} from "../lib/api";
import { setAuthToken } from "../lib/http";
import { Agent, ChatMessage, ModelOption } from "../types";

type Props = {
  token: string;
  onLogout: () => void;
};

const WorkspacePage: React.FC<Props> = ({ token, onLogout }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [currentAgent, setCurrentAgent] = useState<Agent | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    setAuthToken(token);
    const bootstrap = async () => {
      try {
        await fetchMe();
        const [modelList, agentList] = await Promise.all([fetchModels(), fetchAgents()]);
        setModels(modelList);
        setAgents(agentList);
        const requestedId = searchParams.get("agent");
        const matched = requestedId ? agentList.find((a) => a.id === requestedId) : undefined;
        setCurrentAgent(matched || agentList[0] || null);
      } catch (err) {
        console.error(err);
        onLogout();
      } finally {
        setLoadingBootstrap(false);
      }
    };
    bootstrap();
  }, [token, onLogout]);

  useEffect(() => {
    if (!currentAgent) {
      setHistory([]);
      return;
    }
    let cancelled = false;
    const loadHistory = async () => {
      setLoadingHistory(true);
      try {
        const items = await fetchAgentHistory(currentAgent.id);
        if (!cancelled) setHistory(items);
      } catch (err) {
        console.error(err);
        if (!cancelled) setHistory([]);
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    };
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [currentAgent?.id]);

  const handleSend = async (message: string) => {
    if (!currentAgent) {
      throw new Error("Create/select an agent first.");
    }
    const res = await sendChat(currentAgent.id, message);
    return { answer: res.answer, sources: res.sources };
  };

  const handleClearHistory = async () => {
    if (!currentAgent) return;
    await clearAgentHistory(currentAgent.id);
    setHistory([]);
  };

  if (loadingBootstrap) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="card px-6 py-4 text-sm text-slate-300">Loading workspace...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-5">
      <div className="card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-cyan-300">
              Interactive Workspace
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-50">
              Chat with your <span className="gradient-text">knowledge agent</span>
            </h1>
            <p className="text-sm text-slate-300">
              Select an agent to ask grounded questions with multi-turn memory and page citations.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <label className="block font-mono text-[10px] uppercase tracking-widest text-slate-300 mb-1">
              Active Agent
            </label>
            <select
              className="input"
              value={currentAgent?.id || ""}
              onChange={(e) => {
                const selected = agents.find((a) => a.id === e.target.value) || null;
                setCurrentAgent(selected);
                if (selected) {
                  setSearchParams({ agent: selected.id });
                } else {
                  setSearchParams({});
                }
              }}
            >
              <option value="">Select agent</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <ChatWindow
        onSend={handleSend}
        initialMessages={history}
        loadingHistory={loadingHistory}
        onClearHistory={handleClearHistory}
        agentName={currentAgent?.name}
        modelLabel={
          currentAgent ? models.find((m) => m.id === currentAgent.model)?.label || currentAgent.model : ""
        }
        docCount={currentAgent ? currentAgent.documents.length : 0}
        systemPrompt={currentAgent ? currentAgent.system_prompt : ""}
        temperature={currentAgent ? currentAgent.temperature : 0.2}
        agentReady={!!currentAgent}
        agentError={!currentAgent ? "Create/select an agent first." : ""}
      />
    </div>
  );
};

export default WorkspacePage;
