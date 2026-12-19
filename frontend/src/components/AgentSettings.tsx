import React from "react";

type Props = {
  temperature: number;
  maxTokens: number;
  topK?: number;
  systemPrompt: string;
  onChange: (values: {
    temperature?: number;
    maxTokens?: number;
    topK?: number;
    systemPrompt?: string;
  }) => void;
};

const AgentSettings: React.FC<Props> = ({
  temperature,
  maxTokens,
  topK = 4,
  systemPrompt,
  onChange,
}) => {
  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-50">Agent Settings</h3>
        <span className="pill-muted">Tone, length & retrieval</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs font-medium text-slate-300">
          Temperature
          <input
            className="input"
            type="number"
            min={0}
            max={1}
            step={0.1}
            value={temperature}
            onChange={(e) => onChange({ temperature: parseFloat(e.target.value) })}
          />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-300">
          Max Tokens
          <input
            className="input"
            type="number"
            min={64}
            max={4096}
            step={64}
            value={maxTokens}
            onChange={(e) => onChange({ maxTokens: parseInt(e.target.value, 10) })}
          />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-300">
          Context Chunks (top-k)
          <input
            className="input"
            type="number"
            min={1}
            max={20}
            step={1}
            value={topK}
            onChange={(e) => onChange({ topK: parseInt(e.target.value, 10) || 4 })}
          />
        </label>
      </div>
      <label className="block space-y-1 text-xs font-medium text-slate-300">
        System Prompt
        <textarea
          className="input"
          rows={3}
          value={systemPrompt}
          onChange={(e) => onChange({ systemPrompt: e.target.value })}
          placeholder="You are a helpful assistant..."
        />
      </label>
    </div>
  );
};

export default AgentSettings;
