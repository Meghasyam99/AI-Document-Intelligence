import React from "react";

type Props = {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
};

const sizeMap = {
  sm: { box: "h-8 w-8", title: "text-sm", sub: "text-[9px]" },
  md: { box: "h-10 w-10", title: "text-base", sub: "text-[10px]" },
  lg: { box: "h-12 w-12", title: "text-xl", sub: "text-[11px]" },
};

const BrandLogo: React.FC<Props> = ({ size = "md", showSubtitle = true }) => {
  const s = sizeMap[size];
  return (
    <div className="flex items-center gap-3">
      <div
        className={`relative flex ${s.box} shrink-0 items-center justify-center rounded-2xl border border-indigo-400/30 bg-gradient-to-br from-surface-850 via-surface-900 to-indigo-950/90 shadow-lg shadow-indigo-500/20`}
      >
        <svg viewBox="0 0 48 48" className="h-[72%] w-[72%]" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="astra-hex" x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#818CF8" />
              <stop offset="55%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          <path
            d="M24 4L41 13.8V34.2L24 44L7 34.2V13.8L24 4Z"
            stroke="url(#astra-hex)"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M24 12L33 24L24 36L15 24L24 12Z"
            stroke="rgba(165, 180, 252, 0.55)"
            strokeWidth="1.6"
          />
          <path d="M24 12V36M15 24H33" stroke="rgba(34, 211, 238, 0.45)" strokeWidth="1.4" />
          <circle cx="24" cy="24" r="4.2" fill="#22D3EE" />
          <circle cx="24" cy="12" r="2.3" fill="#818CF8" />
          <circle cx="33" cy="24" r="2.3" fill="#F59E0B" />
          <circle cx="15" cy="24" r="2.3" fill="#818CF8" />
        </svg>
      </div>
      <div className="text-left leading-tight">
        <div className={`font-display font-bold tracking-tight text-white ${s.title}`}>
          PrepDoc <span className="text-cyan-300">AI</span>
        </div>
        {showSubtitle && (
          <div className={`font-mono uppercase tracking-[0.22em] text-slate-300 ${s.sub}`}>
            Interview &amp; Study RAG
          </div>
        )}
      </div>
    </div>
  );
};

export default BrandLogo;
