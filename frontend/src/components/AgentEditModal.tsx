import React, { useState } from "react";
import {
  Agent,
  AgentSettings as AgentSettingsType,
  ModelOption,
  UploadedDocument,
} from "../types";
import ModelSelector from "./ModelSelector";
import AgentSettings from "./AgentSettings";
import FileUploader from "./FileUploader";

type Props = {
  open: boolean;
  agent: Agent | null;
  documents: UploadedDocument[];
  models: ModelOption[];
  editName: string;
  editModel: string;
  editApiKey: string;
  editDocIds: number[];
  editSettings: AgentSettingsType;
  saving: boolean;
  rebuilding: boolean;
  resetting: boolean;
  error: string;
  status?: string;
  onClose: () => void;
  onChangeName: (val: string) => void;
  onChangeModel: (val: string) => void;
  onChangeApiKey: (val: string) => void;
  onToggleDoc: (id: number, checked: boolean) => void;
  onChangeSettings: (vals: Partial<AgentSettingsType>) => void;
  onSave: () => void;
  onRebuild: () => void;
  onReset: () => void;
  onFileAdded: (doc: UploadedDocument) => void;
  onFileDeleted: (id: number) => void;
  onRefreshFiles: () => Promise<void>;
};

const AgentEditModal: React.FC<Props> = ({
  open,
  agent,
  documents,
  models,
  editName,
  editModel,
  editApiKey,
  editDocIds,
  editSettings,
  saving,
  rebuilding,
  resetting,
  error,
  status,
  onClose,
  onChangeName,
  onChangeModel,
  onChangeApiKey,
  onToggleDoc,
  onChangeSettings,
  onSave,
  onRebuild,
  onReset,
  onFileAdded,
  onFileDeleted,
  onRefreshFiles,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [dangerOpen, setDangerOpen] = useState(false);
  if (!open || !agent) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-3 py-4 md:px-4 md:py-6">
      <div className="w-full max-w-3xl">
        <div className="card w-full max-h-[90vh] overflow-y-auto p-4 md:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-300">
                Edit Agent
              </p>
              <h3 className="text-xl font-semibold text-slate-50">
                Update model, API key, prompt, and docs
              </h3>
            </div>
            <button className="btn-ghost" onClick={onClose}>
              Close
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-slate-300">
              Agent name
              <input
                className="input"
                value={editName}
                onChange={(e) => onChangeName(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-300">
              API Key
              <input
                className="input"
                type="password"
                placeholder={
                  agent.has_api_key
                    ? "Saved (leave blank to keep current key)"
                    : agent.uses_default_key
                      ? "Using site default key (paste to override)"
                      : "Paste API Key"
                }
                value={editApiKey}
                onChange={(e) => onChangeApiKey(e.target.value)}
              />
            </label>
          </div>

          <ModelSelector
            models={models}
            selected={editModel}
            apiKey={editApiKey}
            apiKeyPlaceholder={
              agent.has_api_key
                ? "Saved (leave blank to keep current key)"
                : agent.uses_default_key
                  ? "Using site default key (paste to override)"
                  : "API Key"
            }
            onChange={onChangeModel}
            onApiKey={onChangeApiKey}
          />

          <AgentSettings
            temperature={editSettings.temperature}
            maxTokens={editSettings.maxTokens}
            topK={editSettings.topK}
            systemPrompt={editSettings.systemPrompt}
            onChange={onChangeSettings}
          />

          <div className="grid gap-3 md:grid-cols-2">
            <div className="card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-100">
                  Documents
                </h4>
                <span className="pill-muted">{editDocIds.length} selected</span>
              </div>
              <div className="max-h-52 overflow-y-auto space-y-2">
                {documents.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No documents uploaded yet.
                  </p>
                ) : (
                  documents.map((doc) => (
                    <label
                      key={doc.id}
                      className="flex items-center gap-2 text-sm text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={editDocIds.includes(doc.id)}
                        onChange={(e) => onToggleDoc(doc.id, e.target.checked)}
                      />
                      <span>{doc.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-100">
                  Manage knowledge base
                </h4>
                <span className="pill-muted">{documents.length} total</span>
              </div>
              <FileUploader
                documents={documents}
                onUploaded={(doc) => {
                  onFileAdded(doc);
                  onToggleDoc(doc.id, true);
                }}
                onRefresh={onRefreshFiles}
                onDeleted={(id) => {
                  onFileDeleted(id);
                  onToggleDoc(id, false);
                }}
              />
            </div>
          </div>

          <div className="card border border-rose-500/30 bg-rose-500/10 p-3 space-y-2">
            <button
              className="flex w-full items-center justify-between text-left"
              onClick={() => setDangerOpen((open) => !open)}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-rose-300">
                  Danger Zone
                </span>
              </div>
              <span className="text-rose-300 text-lg">
                {dangerOpen ? "▾" : "▸"}
              </span>
            </button>
            {dangerOpen && (
              <>
                <div className="flex items-center gap-2">
                  <span className="ml-auto mb-2 text-xs font-medium text-rose-300/80">
                    Carefully handle this section
                  </span>
                </div>
                {editDocIds.length === 0 && (
                  <div className="mt-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                    Add at least one document before rebuilding the knowledge
                    base.
                  </div>
                )}

                <div className="flex flex-col gap-2 md:flex-row md:justify-end md:items-center">
                  <button
                    className="btn-ghost md:min-w-[140px]"
                    disabled={rebuilding || editDocIds.length === 0}
                    onClick={onRebuild}
                    title="Rebuild vectorstore using selected documents"
                  >
                    {rebuilding ? "Rebuilding..." : "Rebuild KB"}
                  </button>
                  <button
                    className="btn-ghost md:min-w-[140px] text-rose-300 hover:border-rose-400/50"
                    disabled={resetting}
                    onClick={() => setConfirmReset(true)}
                    title="Clear knowledge base and unlink all documents"
                  >
                    {resetting ? "Resetting..." : "Reset KB"}
                  </button>
                </div>
                {error && <div className="text-sm text-rose-300">{error}</div>}
                {status && (
                  <div className="text-sm text-emerald-300">{status}</div>
                )}
                {(rebuilding || resetting) && (
                  <div className="w-full">
                    <div className="mb-1 text-xs text-slate-300">
                      {rebuilding
                        ? "Rebuilding knowledge base…"
                        : "Resetting knowledge base…"}
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-800">
                      <div className="h-full w-1/3 animate-pulse rounded-full bg-cyan-400" />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-col gap-2 md:flex-row md:justify-end md:items-center">
            <button className="btn-ghost md:min-w-[120px]" onClick={onClose}>
              Cancel
            </button>
            <button
              className="btn-primary md:min-w-[140px]"
              disabled={saving}
              onClick={onSave}
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </div>

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-3">
          <div className="card w-full max-w-md space-y-3 p-5 border-rose-500/40">
            <h4 className="text-lg font-semibold text-rose-300">
              Reset knowledge base?
            </h4>
            <p className="text-sm text-slate-300">
              This will unlink all documents and delete the current vectorstore.
              You’ll need to rebuild to use new docs.
            </p>
            <div className="flex justify-end gap-2">
              <button
                className="btn-ghost"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
              <button
                className="inline-flex items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
                onClick={() => {
                  setConfirmReset(false);
                  onReset();
                }}
                disabled={resetting}
              >
                {resetting ? "Resetting..." : "Yes, reset"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgentEditModal;
