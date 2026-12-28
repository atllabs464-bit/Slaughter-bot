import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { AgentPolicyRun } from '../lib/syntheticEngine';

interface BusinessAgentsViewProps {
  ippo: AgentPolicyRun;
  mappo: AgentPolicyRun;
  seed: number;
  onReseed: () => void;
}

export const BusinessAgentsView: React.FC<BusinessAgentsViewProps> = ({
  ippo,
  mappo,
  seed,
  onReseed,
}) => {
  const [stepIdx, setStepIdx] = useState(14);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= 14) {
          setPlaying(false);
          return 14;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(id);
  }, [playing]);

  const activeIppo = ippo.steps[stepIdx - 1];
  const activeMappo = mappo.steps[stepIdx - 1];

  // SVG Cumulative Reward line chart bounds
  const chartW = 680;
  const chartH = 220;
  const pad = 34;
  const allCum = [...ippo.steps.map((s) => s.cumReward), ...mappo.steps.map((s) => s.cumReward)];
  const minY = Math.min(0, ...allCum);
  const maxY = Math.max(20, ...allCum);
  const spanY = Math.max(1, maxY - minY);

  const toX = (step: number) => pad + ((step - 1) / 13) * (chartW - pad * 2);
  const toY = (val: number) => chartH - pad - ((val - minY) / spanY) * (chartH - pad * 2);

  const makePath = (run: AgentPolicyRun) =>
    run.steps
      .slice(0, stepIdx)
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.step).toFixed(1)} ${toY(s.cumReward).toFixed(1)}`)
      .join(' ');

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-6 py-10">
      <header className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium text-amber-400">
            14-Step Queue Simulation · Planner Agent + Budget Agent
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">
            Multi-Agent Business Planning (IPPO vs MAPPO)
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            Compares independent learning (IPPO) against coordinated multi-agent learning (MAPPO) managing queue service, waste reduction, cooling, staffing, and operating cost.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              if (stepIdx >= 14) setStepIdx(1);
              setPlaying((p) => !p);
            }}
            className="flex items-center gap-1.5 border border-amber-500/80 bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0b0f15] transition-colors hover:bg-amber-400"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause' : 'Play 14 Steps'}
          </button>
          <button
            onClick={onReseed}
            className="flex items-center gap-1.5 border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Seed {seed}
          </button>
        </div>
      </header>

      {/* Critical Technical Boundary Callout */}
      <div className="border border-cyan-500/35 bg-cyan-500/10 p-4 text-xs leading-relaxed text-cyan-100">
        <strong>Architecture Boundary:</strong> These simulated planning policies read the digital twin’s mathematical <em>perishability profiles</em> and explicitly do <strong>not</strong> use the predicted quality tiers from MobileNetV3, Tiny U-Net, or the fusion model as their decision input.
      </div>

      {/* Totals Comparison */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {[
          { run: ippo, accent: 'text-slate-300', bar: 'bg-slate-400', title: 'IPPO · Independent PPO', note: 'Each agent estimates value separately without joint critic coordination.' },
          { run: mappo, accent: 'text-cyan-400', bar: 'bg-cyan-400', title: 'MAPPO · Multi-Agent PPO', note: 'Uses joint state information during training to coordinate queue & budget.' },
        ].map(({ run, accent, title, note }) => (
          <div key={run.policy} className="border border-slate-800 bg-[#101620] p-6">
            <h2 className={`font-display text-lg font-semibold ${accent}`}>{title}</h2>
            <p className="mt-1 text-xs text-slate-400">{note}</p>
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-800 pt-4 font-mono tabular-nums sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-slate-400">Served (+)</p>
                <p className="mt-0.5 text-lg font-semibold text-white">{run.totals.served}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Waste (−)</p>
                <p className="mt-0.5 text-lg font-semibold text-amber-400">{run.totals.waste}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Op. Cost (−)</p>
                <p className="mt-0.5 text-lg font-semibold text-white">${run.totals.cost}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Total Reward</p>
                <p className="mt-0.5 text-lg font-semibold text-cyan-300">{run.totals.totalReward}</p>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Interactive Cumulative Reward Chart + Step Scrubber */}
      <section className="border border-slate-800 bg-[#101620] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Cumulative Shared Reward (Step 1 – {stepIdx})
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Cyan solid line = MAPPO · Amber dashed line = IPPO
            </p>
          </div>

          <label className="flex items-center gap-3 text-xs text-slate-300">
            <span>Inspect Step</span>
            <input
              type="range"
              min={1}
              max={14}
              value={stepIdx}
              onChange={(e) => {
                setPlaying(false);
                setStepIdx(Number(e.target.value));
              }}
              className="exhibit-slider w-36"
            />
            <span className="w-10 font-mono text-amber-400 tabular-nums">{stepIdx}/14</span>
          </label>
        </div>

        <div className="mt-4 overflow-x-auto">
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-56 w-full min-w-[520px] bg-[#0b1017]">
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = pad + frac * (chartH - pad * 2);
              const val = maxY - frac * spanY;
              return (
                <g key={frac}>
                  <line x1={pad} y1={y} x2={chartW - pad} y2={y} stroke="rgba(148,163,184,0.12)" />
                  <text x={pad - 6} y={y + 4} textAnchor="end" fill="#64748b" fontSize="10" fontFamily="IBM Plex Mono">
                    {val.toFixed(0)}
                  </text>
                </g>
              );
            })}
            <path d={makePath(ippo)} fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeDasharray="6 4" />
            <path d={makePath(mappo)} fill="none" stroke="#06b6d4" strokeWidth="2.6" />
            <circle cx={toX(stepIdx)} cy={toY(activeIppo.cumReward)} r="4" fill="#f59e0b" />
            <circle cx={toX(stepIdx)} cy={toY(activeMappo.cumReward)} r="4.5" fill="#06b6d4" />
          </svg>
        </div>

        {/* Step Decision Readout */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-800 pt-4 text-xs sm:grid-cols-2">
          <div>
            <p className="font-semibold text-amber-400">IPPO Actions at Step {stepIdx}</p>
            <p className="mt-1 font-mono text-slate-300 tabular-nums">
              Queue {activeIppo.queueSize} · Served {activeIppo.served} · Waste {activeIppo.waste} · Cooling L{activeIppo.coolingLevel} · Staff L{activeIppo.staffLevel} · Cost ${activeIppo.cost}
            </p>
          </div>
          <div>
            <p className="font-semibold text-cyan-400">MAPPO Actions at Step {stepIdx}</p>
            <p className="mt-1 font-mono text-slate-300 tabular-nums">
              Queue {activeMappo.queueSize} · Served {activeMappo.served} · Waste {activeMappo.waste} · Cooling L{activeMappo.coolingLevel} · Staff L{activeMappo.staffLevel} · Cost ${activeMappo.cost}
            </p>
          </div>
        </div>
      </section>

      {/* Shared Reward Table */}
      <section className="overflow-x-auto border border-slate-800 bg-[#101620]">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="border-b border-slate-800 bg-[#0d121a] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Objective</th>
              <th className="px-4 py-3 font-medium">Role in Shared Reward</th>
              <th className="px-4 py-3 font-medium">IPPO (14 steps)</th>
              <th className="px-4 py-3 font-medium">MAPPO (14 steps)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-200">
            <tr>
              <td className="px-4 py-3 font-medium text-white">Service</td>
              <td className="px-4 py-3 text-slate-400">Reward for completing incoming queue jobs</td>
              <td className="px-4 py-3 font-mono">{ippo.totals.served}</td>
              <td className="px-4 py-3 font-mono text-cyan-300">{mappo.totals.served}</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-white">Waste</td>
              <td className="px-4 py-3 text-slate-400">Strong penalty for perishable queue spoilage</td>
              <td className="px-4 py-3 font-mono">{ippo.totals.waste}</td>
              <td className="px-4 py-3 font-mono text-cyan-300">{mappo.totals.waste}</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-white">Operating Cost</td>
              <td className="px-4 py-3 text-slate-400">Penalty for staffing & cooling resource expenditure</td>
              <td className="px-4 py-3 font-mono">${ippo.totals.cost}</td>
              <td className="px-4 py-3 font-mono text-cyan-300">${mappo.totals.cost}</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-white">Unmet Demand</td>
              <td className="px-4 py-3 text-slate-400">Penalty for backlog remaining unserved above threshold</td>
              <td className="px-4 py-3 font-mono">{ippo.totals.unmet}</td>
              <td className="px-4 py-3 font-mono text-cyan-300">{mappo.totals.unmet}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  );
};
