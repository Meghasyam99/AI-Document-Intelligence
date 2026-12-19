import React, { useState } from "react";
import BrandLogo from "../components/BrandLogo";
import { register } from "../lib/api";
import { extractError } from "../lib/errors";

type Props = {
  onAuthenticated: (tokens: { access: string; refresh?: string }) => Promise<void>;
  onSwitch: () => void;
};

const RegisterPage: React.FC<Props> = ({ onAuthenticated, onSwitch }) => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError("Please enter both a username and a password.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await register(cleanUsername, password, email.trim() || undefined);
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
              Build specialized agents{" "}
              <span className="gradient-text">grounded in your docs.</span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Upload technical docs, research PDFs, or notes. Attach them to custom agents with tailored prompts, temperature, and context depth.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="chip">Multi-provider LLMs</span>
            <span className="chip">Encrypted BYO Keys</span>
            <span className="chip">FAISS Vector Search</span>
            <span className="chip">Source Citations</span>
          </div>
        </div>

        <form
          className="card p-7 lg:col-span-2 flex flex-col justify-center space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleRegister();
          }}
        >
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300">Get Started</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-50">Create account</h2>
            <p className="text-sm text-slate-300">Set up your private RAG workspace in seconds.</p>
          </div>
          <label className="space-y-1 text-xs font-medium text-slate-300">
            Username
            <input
              className="input"
              placeholder="Choose username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-300">
            Email (optional)
            <input
              className="input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-300">
            Password
            <input
              className="input"
              type="password"
              placeholder="Create password"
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
            {loading ? "Creating account..." : "Create Account"}
          </button>
          <button type="button" onClick={onSwitch} className="btn-ghost w-full">
            Already registered? Sign in
          </button>
        </form>
      </div>
    </div>
  );
};

export default RegisterPage;
