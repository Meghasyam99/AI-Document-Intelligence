import React, { useEffect, useRef, useState } from "react";
import { ChatMessage, ChatSource } from "../types";
import MarkdownText from "./MarkdownText";

type SendResult = {
  answer: string;
  sources?: ChatSource[];
};

type Props = {
  onSend: (message: string) => Promise<SendResult>;
  initialMessages?: ChatMessage[];
  loadingHistory?: boolean;
  onClearHistory?: () => Promise<void>;
  agentName?: string;
  modelLabel?: string;
  docCount: number;
  systemPrompt: string;
  temperature: number;
  agentReady: boolean;
  creatingAgent?: boolean;
  agentStatus?: string;
  agentError?: string;
  onCreateAgent?: () => Promise<void>;
};

const ChatWindow: React.FC<Props> = ({
  onSend,
  initialMessages = [],
  loadingHistory = false,
  onClearHistory,
  agentName,
  modelLabel,
  docCount,
  systemPrompt,
  temperature,
  agentReady,
  creatingAgent,
  agentStatus,
  agentError,
  onCreateAgent,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [expandedSources, setExpandedSources] = useState<Record<number, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages(initialMessages);
    setExpandedSources({});
  }, [initialMessages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    if (!agentReady) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Create the agent before starting a chat." },
      ]);
      return;
    }
    const message = input.trim();
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setInput("");
    setLoading(true);
    try {
      const result = await onSend(message);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.answer, sources: result.sources || [] },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err?.response?.data?.detail || err?.message || "Error while chatting",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (!onClearHistory || clearing) return;
    setClearing(true);
    try {
      await onClearHistory();
      setMessages([]);
      setExpandedSources({});
    } finally {
      setClearing(false);
    }
  };

  const handleCopyMessage = async (idx: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="card p-4 md:p-6 flex flex-col min-h-[65vh] gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-indigo-300">
            Conversational RAG
          </p>
          <h3 className="text-xl font-semibold text-slate-50">Session Console</h3>
          <p className="text-xs sm:text-sm text-slate-300">
            {systemPrompt || "You are a helpful assistant."} · temp{" "}
            <span className="font-mono text-slate-100">{temperature.toFixed(1)}</span> ·{" "}
            <span className="font-mono text-slate-100">{docCount}</span>{" "}
            {docCount === 1 ? "file" : "files"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="pill">
            <span className={`h-2 w-2 rounded-full ${agentReady ? "bg-emerald-400" : "bg-amber-400"}`} />
            <span>{agentReady ? "Agent ready" : "Select agent"}</span>
            {modelLabel ? <span className="font-mono text-indigo-200">· {modelLabel}</span> : null}
          </div>
          {agentReady && onClearHistory && messages.length > 0 && (
            <button
              type="button"
              className="btn-ghost px-3 py-1.5 text-xs"
              onClick={handleClear}
              disabled={clearing || loading}
            >
              {clearing ? "Clearing..." : "Clear chat"}
            </button>
          )}
        </div>
      </div>

      {!agentReady && (
        <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-amber-400/40 bg-amber-500/10 px-4 py-3">
          <div className="text-sm font-semibold text-amber-200">No agent selected</div>
          <div className="text-sm text-slate-300">Please select an agent to start chatting.</div>
          {agentError && <div className="text-sm text-rose-300">{agentError}</div>}
          {onCreateAgent && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={onCreateAgent} disabled={creatingAgent}>
                {creatingAgent ? "Creating..." : "Create Agent"}
              </button>
            </div>
          )}
        </div>
      )}
      {agentReady && agentStatus && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          {agentStatus}
        </div>
      )}

      <div
        ref={scrollRef}
        className="flex-1 max-h-[55vh] overflow-y-auto space-y-3 rounded-xl border border-slate-800/90 bg-surface-950/65 p-4 shadow-inner"
      >
        {loadingHistory ? (
          <div className="text-center text-sm text-slate-300 py-8">Loading chat history...</div>
        ) : messages.length === 0 ? (
          <div className="text-center text-sm text-slate-300 py-10 max-w-md mx-auto space-y-2">
            <div className="font-display text-base font-medium text-slate-100">
              Ready to query your knowledge base
            </div>
            <p className="text-xs text-slate-300">
              Ask a question below. Answers are grounded in your attached documents with page citations.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={msg.id ?? idx}
              className={`max-w-[85%] rounded-2xl border px-4 py-3 text-sm shadow-md ${
                msg.role === "user"
                  ? "ml-auto border-indigo-400/40 bg-indigo-950/75 text-slate-50"
                  : "border-slate-700/80 bg-surface-900 text-slate-100"
              }`}
            >
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span
                  className={`font-mono text-[10px] uppercase tracking-widest font-semibold ${
                    msg.role === "user" ? "text-cyan-300" : "text-indigo-300"
                  }`}
                >
                  {msg.role === "user" ? "You" : agentName || "PrepDoc AI"}
                </span>
                {msg.role === "assistant" && (
                  <button
                    type="button"
                    className="font-mono text-[11px] text-slate-300 hover:text-cyan-300"
                    onClick={() => handleCopyMessage(idx, msg.content)}
                  >
                    {copiedIdx === idx ? "Copied" : "Copy"}
                  </button>
                )}
              </div>

              {msg.role === "assistant" ? (
                <MarkdownText content={msg.content} />
              ) : (
                <div className="leading-relaxed whitespace-pre-wrap">{msg.content}</div>
              )}

              {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                <div className="mt-3 border-t border-slate-800 pt-2">
                  <button
                    type="button"
                    className="font-mono text-xs font-medium text-cyan-300 hover:text-cyan-200 hover:underline"
                    onClick={() =>
                      setExpandedSources((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                  >
                    {expandedSources[idx]
                      ? `▾ Hide sources (${msg.sources.length})`
                      : `▸ View sources (${msg.sources.length})`}
                  </button>
                  {expandedSources[idx] && (
                    <div className="mt-2 space-y-2">
                      {msg.sources.map((src, sIdx) => (
                        <div
                          key={sIdx}
                          className="rounded-lg border border-slate-800 bg-surface-950/90 px-3 py-2 text-xs text-slate-300"
                        >
                          <div className="font-mono font-semibold text-amber-300">
                            {src.source}
                            {src.page ? ` · p. ${src.page}` : ""}
                          </div>
                          <div className="text-slate-200 mt-1 leading-relaxed">{src.snippet}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
        {loading && (
          <div className="max-w-[65%] rounded-2xl border border-indigo-400/20 bg-surface-900/90 px-4 py-3 text-sm text-cyan-200 shadow-sm">
            Searching vectorstore & synthesizing answer...
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          className="input sm:flex-1"
          placeholder="Ask anything about your documents..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!agentReady}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <button className="btn-primary sm:w-32" onClick={handleSend} disabled={loading || !agentReady}>
          {loading ? "Thinking..." : "Send"}
        </button>
      </div>
    </div>
  );
};

export default ChatWindow;
