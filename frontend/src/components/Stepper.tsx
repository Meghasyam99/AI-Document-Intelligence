import React from "react";

type Props = {
  step: 1 | 2;
  labels: [string, string];
};

const Stepper: React.FC<Props> = ({ step, labels }) => {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-2">
      <div
        className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs font-bold ${
          step >= 1
            ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/50"
            : "bg-surface-800 text-slate-300"
        }`}
      >
        01
      </div>
      <div
        className={`h-0.5 w-10 rounded-full ${
          step >= 2 ? "bg-indigo-500" : "bg-slate-700"
        }`}
        aria-hidden="true"
      />
      <div
        className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs font-bold ${
          step >= 2
            ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/50"
            : "border border-indigo-400/60 bg-indigo-500/15 text-indigo-200"
        }`}
      >
        02
      </div>
      <div className="text-xs text-slate-300">
        <span className={step === 1 ? "font-semibold text-white" : ""}>{labels[0]}</span>
        <span className="mx-2 text-slate-500">/</span>
        <span className={step === 2 ? "font-semibold text-white" : ""}>{labels[1]}</span>
      </div>
      <div className="ml-auto font-mono text-xs text-cyan-300/80">STEP {step} OF 2</div>
    </div>
  );
};

export default Stepper;
