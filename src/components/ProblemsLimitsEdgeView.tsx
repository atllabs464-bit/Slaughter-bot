import React, { useState } from 'react';
import {
  AFFORDABILITY_BOM,
  LIMITATIONS_LIST,
  PROBLEMS_LIST,
} from '../lib/presentationData';

export const ProblemsLimitsEdgeView: React.FC = () => {
  const [unitCount, setUnitCount] = useState(1);
  const protoTotal = AFFORDABILITY_BOM.reduce((acc, r) => acc + r.prototypeEstimate, 0);
  const enterpriseLow = 123000;
  const enterpriseHigh = 455000;

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-6 py-10">
      <header className="border-b border-slate-800 pb-6">
        <p className="text-xs font-medium text-amber-400">
          Presentation Deck · Problem Framing, Honest Boundaries & Edge Costing
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">
          Problems, Limitations & Affordability Edge
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          A transparent exhibition breakdown detailing the real bottlenecks Slaughterbot 3.1 explores, its explicit engineering and synthetic-data limitations, and how commodity edge compute lowers prototype entry cost.
        </p>
      </header>

      {/* 1. Comprehensive List of Problems */}
      <section>
        <div className="flex items-baseline justify-between border-b border-slate-800 pb-2">
          <h2 className="font-display text-xl font-semibold text-white">
            01. Comprehensive Problems Addressed
          </h2>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {PROBLEMS_LIST.length} core bottlenecks
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-px bg-slate-800 md:grid-cols-2">
          {PROBLEMS_LIST.map((p, i) => (
            <div key={p.title} className="bg-[#101620] p-5">
              <p className="font-mono text-[11px] text-amber-400 tabular-nums">
                {String(i + 1).padStart(2, '0')} · {p.domain}
              </p>
              <h3 className="mt-1 font-display text-base font-semibold text-white">{p.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{p.detail}</p>
              <p className="mt-2.5 border-t border-slate-800 pt-2 text-xs leading-relaxed text-cyan-300/90">
                Simulation approach: {p.response}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Affordability Edge & BOM Comparison */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">
              02. Affordability Edge & Edge-Hardware BOM
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Prototype educational bill of materials centered on Raspberry Pi 5 and open-source AI vs illustrative enterprise automation lines.
            </p>
          </div>
          <label className="flex items-center gap-2.5 text-xs text-slate-300">
            <span>Cell Stations</span>
            <input
              type="range"
              min={1}
              max={6}
              value={unitCount}
              onChange={(e) => setUnitCount(Number(e.target.value))}
              className="exhibit-slider w-24"
            />
            <span className="font-mono text-amber-400 tabular-nums">{unitCount}×</span>
          </label>
        </div>

        {/* Summary Metrics Row */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="border border-slate-800 bg-[#101620] p-5">
            <p className="text-xs text-slate-400">Enterprise Industrial Range ({unitCount}×)</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-200 tabular-nums">
              ${(enterpriseLow * unitCount).toLocaleString()} – ${(enterpriseHigh * unitCount).toLocaleString()}
            </p>
          </div>
          <div className="border border-amber-500/40 bg-[#101620] p-5">
            <p className="text-xs text-slate-400">Prototype Concept Kit ({unitCount}×)</p>
            <p className="mt-1 font-mono text-xl font-semibold text-amber-400 tabular-nums">
              ${(protoTotal * unitCount).toLocaleString()}
            </p>
          </div>
          <div className="border border-slate-800 bg-[#101620] p-5">
            <p className="text-xs text-slate-400">Software License Cost</p>
            <p className="mt-1 font-mono text-xl font-semibold text-cyan-400 tabular-nums">
              $0 / yr
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">Open-source PyTorch, MobileNetV3, Tiny U-Net</p>
          </div>
        </div>

        {/* Detailed BOM Table */}
        <div className="mt-5 overflow-x-auto border border-slate-800 bg-[#101620]">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 bg-[#0d121a] text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Subsystem</th>
                <th className="px-4 py-3 font-medium">Enterprise Line (Est.)</th>
                <th className="px-4 py-3 font-medium">Prototype Unit</th>
                <th className="px-4 py-3 font-medium">Prototype Component Choice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {AFFORDABILITY_BOM.map((row) => (
                <tr key={row.subsystem}>
                  <td className="px-4 py-3 font-medium text-white">{row.subsystem}</td>
                  <td className="px-4 py-3 font-mono text-slate-400">{row.enterpriseRange}</td>
                  <td className="px-4 py-3 font-mono text-amber-400">
                    ${(row.prototypeEstimate * unitCount).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{row.prototypeNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-amber-200/85">
          Cost caveat: The prototype kit figure ($455/unit) covers educational R&D compute, framing, and bench kinematics only. Food-grade stainless IP69K washdown housings, industrial collaborative robots, real ultrasound probes, and HACCP safety certifications add substantial production expense.
        </p>
      </section>

      {/* 3. Limitations & Scientific Boundaries */}
      <section>
        <div className="flex items-baseline justify-between border-b border-slate-800 pb-2">
          <h2 className="font-display text-xl font-semibold text-white">
            03. Honest Limitations & Scientific Boundaries
          </h2>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {LIMITATIONS_LIST.length} documented caveats
          </span>
        </div>

        <div className="mt-5 space-y-3">
          {LIMITATIONS_LIST.map((lim) => (
            <div
              key={lim.title}
              className="grid grid-cols-1 gap-4 border border-slate-800 bg-[#101620] p-5 md:grid-cols-12"
            >
              <div className="md:col-span-4">
                <p className="text-[11px] font-medium text-amber-400">{lim.category}</p>
                <h3 className="mt-0.5 font-display text-sm font-semibold text-white">{lim.title}</h3>
              </div>
              <p className="text-xs leading-relaxed text-slate-300 md:col-span-4">{lim.description}</p>
              <p className="text-xs leading-relaxed text-slate-400 md:col-span-4">
                <span className="font-medium text-slate-200">Next step: </span>
                {lim.mitigation}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
