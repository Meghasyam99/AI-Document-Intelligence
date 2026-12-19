import React, { useState } from "react";
import BrandLogo from "../components/BrandLogo";
import { login } from "../lib/api";
import { extractError } from "../lib/errors";

type Props = {
  onAuthenticated: (tokens: { access: string; refresh?: string }) => Promise<void>;
  onSwitch: () => void;
};

const LoginPage: React.FC<Props> = ({ onAuthenticated, onSwitch }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await login(username, password);
      await onAuthenticated({ access: res.access, refresh: res.refresh });
    } catch (err: any) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-5">
        <div className="card relative overflow-hidden p-8 lg:col-span-3 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <BrandLogo size="lg" />
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-slate-50">
              Precision retrieval for{" "}
              <span className="gradient-text">every model you trust.</span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Assemble isolated FAISS knowledge bases, tune retrieval depth, and chat across Gemini, OpenAI, Anthropic, Groq, and local Ollama models with verifiable page-level citations.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
              <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">Retrieval</div>
              <div className="mt-1 text-xs text-slate-300">Page-cited PDF, DOCX & Markdown indexing</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
              <div className="font-mono text-[11px] uppercase tracking-wider text-indigo-300">Security</div>
              <div className="mt-1 text-xs text-slate-300">Encrypted per-agent keys & isolated stores</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-surface-950/70 p-3">
              <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">Memory</div>
              <div className="mt-1 text-xs text-slate-300">Multi-turn context with saved threads</div>
            </div>
          </div>
        </div>

        <form
          className="card p-7 lg:col-span-2 flex flex-col justify-center space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin();
          }}
        >
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300">Workspace Access</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-50">Sign in</h2>
            <p className="text-sm text-slate-300">Enter your credentials to launch your agents.</p>
          </div>
          <label className="space-y-1 text-xs font-medium text-slate-300">
            Username
            <input
              className="input"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-300">
            Password
            <input
              className="input"
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign in to Studio"}
          </button>
          <button type="button" onClick={onSwitch} className="btn-ghost w-full">
            New here? Create an account
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
