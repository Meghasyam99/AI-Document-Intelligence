import React from "react";
import { ModelOption } from "../types";

type Props = {
  models: ModelOption[];
  selected: string;
  apiKey: string;
  apiKeyPlaceholder?: string;
  hideApiKeyInput?: boolean;
  onChange: (model: string) => void;
  onApiKey: (key: string) => void;
};

const ModelSelector: React.FC<Props> = ({
  models,
  selected,
  apiKey,
  apiKeyPlaceholder = "API Key",
  hideApiKeyInput = false,
  onChange,
  onApiKey,
}) => {
  const selectedModel = models.find((m) => m.id === selected);

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-300">Model</p>
          <p className="text-sm text-slate-300">
            Choose provider model{hideApiKeyInput ? "." : " and supply its API key."}
          </p>
        </div>
        {selectedModel?.has_default_key && (
          <span className="rounded-full border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-cyan-200">
            Default key available
          </span>
        )}
      </div>
      <select
        className="input"
        value={selected}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Select a model</option>
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}{m.has_default_key ? " (Site default key)" : ""}
          </option>
        ))}
      </select>
      {!hideApiKeyInput && (
        <>
          <input
            className="input"
            type="password"
            placeholder={apiKeyPlaceholder}
            value={apiKey}
            onChange={(e) => onApiKey(e.target.value)}
          />
          <p className="text-xs text-slate-300">API keys are encrypted at rest on the backend.</p>
        </>
      )}
    </div>
  );
};

export default ModelSelector;
