import React, { useEffect, useState } from "react";
import FileUploader from "../components/FileUploader";
import { fetchDocuments } from "../lib/api";
import { UploadedDocument } from "../types";

const DocumentsPage: React.FC = () => {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const docs = await fetchDocuments();
        setDocuments(docs);
      } catch (err: any) {
        setError(err?.response?.data?.detail || "Failed to load documents");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <div className="card p-6 space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-cyan-300">
          Knowledge Library
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-50">
          Manage your <span className="gradient-text">source documents</span>
        </h1>
        <p className="text-sm text-slate-300">
          Upload, inspect, and remove PDF, DOCX, TXT, or Markdown files linked to your agents.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card p-6 text-sm text-slate-300">Loading documents...</div>
      ) : (
        <FileUploader
          documents={documents}
          onUploaded={(doc) => setDocuments((prev) => [...prev, doc])}
          onRefresh={async () => {
            const docs = await fetchDocuments();
            setDocuments(docs);
          }}
          onDeleted={(id) => setDocuments((prev) => prev.filter((d) => d.id !== id))}
        />
      )}
    </div>
  );
};

export default DocumentsPage;
