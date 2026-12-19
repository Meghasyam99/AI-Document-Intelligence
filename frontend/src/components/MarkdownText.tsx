import React, { useState } from "react";

type Props = {
  content: string;
};

const renderInline = (text: string): React.ReactNode[] => {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded bg-surface-800 px-1.5 py-0.5 font-mono text-xs text-cyan-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const CodeBlock: React.FC<{ code: string; lang?: string }> = ({ code, lang }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-slate-700/80 bg-surface-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 font-mono text-[11px] text-slate-400">
        <span>{lang || "code"}</span>
        <button
          type="button"
          className="rounded px-2 py-0.5 text-slate-300 hover:bg-surface-800 hover:text-cyan-200"
          onClick={handleCopy}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const MarkdownText: React.FC<Props> = ({ content }) => {
  const blocks = content.split(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g);
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < blocks.length; i += 3) {
    const prose = blocks[i] || "";
    if (prose.trim()) {
      const lines = prose.split("\n");
      lines.forEach((line, lineIdx) => {
        const key = `${i}-${lineIdx}`;
        const trimmed = line.trim();
        if (!trimmed) {
          elements.push(<div key={key} className="h-2" />);
        } else if (trimmed.startsWith("### ")) {
          elements.push(
            <h4 key={key} className="mt-2 font-semibold text-slate-50">
              {renderInline(trimmed.slice(4))}
            </h4>
          );
        } else if (trimmed.startsWith("## ")) {
          elements.push(
            <h3 key={key} className="mt-2 text-base font-semibold text-slate-50">
              {renderInline(trimmed.slice(3))}
            </h3>
          );
        } else if (trimmed.startsWith("# ")) {
          elements.push(
            <h2 key={key} className="mt-2 text-lg font-semibold text-slate-50">
              {renderInline(trimmed.slice(2))}
            </h2>
          );
        } else if (/^[-*]\s+/.test(trimmed)) {
          elements.push(
            <div key={key} className="flex gap-2 pl-2">
              <span className="text-cyan-400">•</span>
              <span>{renderInline(trimmed.replace(/^[-*]\s+/, ""))}</span>
            </div>
          );
        } else if (/^\d+\.\s+/.test(trimmed)) {
          const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
          elements.push(
            <div key={key} className="flex gap-2 pl-2">
              <span className="font-mono font-semibold text-indigo-300">{match?.[1]}</span>
              <span>{renderInline(match?.[2] || trimmed)}</span>
            </div>
          );
        } else {
          elements.push(
            <p key={key} className="leading-relaxed">
              {renderInline(line)}
            </p>
          );
        }
      });
    }

    if (i + 2 < blocks.length) {
      const lang = blocks[i + 1];
      const code = blocks[i + 2].replace(/\n$/, "");
      elements.push(<CodeBlock key={`code-${i}`} lang={lang} code={code} />);
    }
  }

  return <div className="space-y-1 text-sm">{elements}</div>;
};

export default MarkdownText;
