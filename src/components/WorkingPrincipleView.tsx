import React, { useMemo, useState } from 'react';
import { PIPELINE_STEPS, WORKING_CHAPTERS } from '../lib/presentationData';
import { VirtualSample, computeCorrelationMatrix } from '../lib/syntheticEngine';

interface WorkingPrincipleViewProps {
  samples: VirtualSample[];
  selectedSample: VirtualSample;
  onSelectSample: (id: number) => void;
  seed: number;
  onReseed: () => void;
}

export const WorkingPrincipleView: React.FC<WorkingPrincipleViewProps> = ({
  samples,
  selectedSample,
  onSelectSample,
  seed,
  onReseed,
}) => {
  const [activeChapter, setActiveChapter] = useState<number>(1);
  const corr = useMemo(() => computeCorrelationMatrix(samples), [samples]);

  const counts = useMemo(() => {
    const train = samples.filter((s) => s.split === 'Train').length;
    const test = samples.length - train;
    const tierA = samples.filter((s) => s.tier === 'Tier A').length;
    const tierB = samples.filter((s) => s.tier === 'Tier B').length;
    const tierC = samples.filter((s) => s.tier === 'Tier C').length;
    const sheep = samples.filter((s) => s.species === 'Sheep').length;
    const goat = samples.length - sheep;
    return { train, test, tierA, tierB, tierC, sheep, goat };
  }, [samples]);

  const chapter = WORKING_CHAPTERS.find((c) => c.number === activeChapter) ?? WORKING_CHAPTERS[0];

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-6 py-10">
      {/* Header & Important Boundary */}
      <header className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium text-cyan-400">
            Slaughterbot 3.1 Technical Walkthrough · 4 Core Systems
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">
            Complete Working Principle
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            A software-based digital-twin simulation exploring how synthetic multimodal data, 3D tissue visualization, and two reinforcement-learning business agents operate together. It does not connect to real cameras, microphones, ultrasound probes, animals, or physical machinery.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            Seed {seed} · {samples.length} samples
          </span>
          <button
            onClick={onReseed}
            className="whitespace-nowrap border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-700"
          >
            Regenerate Dataset
          </button>
        </div>
      </header>

      {/* 6-Step Complete End-to-End Pipeline */}
      <section>
        <h2 className="font-display text-lg font-semibold text-white">Six-Stage Pipeline Flow</h2>
        <div className="mt-4 grid grid-cols-1 gap-px bg-slate-800 sm:grid-cols-2 lg:grid-cols-6">
          {PIPELINE_STEPS.map((st, idx) => (
            <div key={st.num} className="bg-[#101620] p-4">
              <p className="font-mono text-xs text-amber-400 tabular-nums">{st.num}</p>
              <h3 className="mt-1 text-sm font-semibold text-white">{st.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{st.desc}</p>
              {idx < PIPELINE_STEPS.length - 1 && (
                <p className="mt-2 hidden font-mono text-[11px] text-slate-600 lg:block">→ next stage</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 10-Chapter Step-by-Step Explorer */}
      <section className="grid grid-cols-1 gap-8 border-t border-slate-800 pt-8 lg:grid-cols-12">
        <nav className="space-y-1 lg:col-span-4" aria-label="Working principle chapters">
          <p className="mb-3 text-xs font-medium text-slate-400">Select Chapter (1–10)</p>
          {WORKING_CHAPTERS.map((ch) => {
            const active = ch.number === activeChapter;
            return (
              <button
                key={ch.number}
                onClick={() => setActiveChapter(ch.number)}
                className={`flex w-full items-baseline gap-3 px-3 py-2 text-left text-sm transition-colors ${
                  active
                    ? 'bg-slate-800/90 font-medium text-white'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <span className={`font-mono text-xs tabular-nums ${active ? 'text-amber-400' : 'text-slate-500'}`}>
                  {String(ch.number).padStart(2, '0')}
                </span>
                <span className="truncate">{ch.title}</span>
              </button>
            );
          })}
        </nav>

        <article className="border border-slate-800 bg-[#101620] p-6 lg:col-span-8">
          <p className="font-mono text-xs text-amber-400 tabular-nums">
            Chapter {chapter.number} of 10
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-white">{chapter.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{chapter.subtitle}</p>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {chapter.points.map((pt) => (
              <div key={pt.heading} className="border-t border-slate-800 pt-3">
                <h3 className="text-sm font-semibold text-white">{pt.heading}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{pt.body}</p>
              </div>
            ))}
          </div>

          {chapter.note && (
            <p className="mt-6 border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
              {chapter.note}
            </p>
          )}
        </article>
      </section>

      {/* Live Synthetic Dataset Summary & Correlation Matrix */}
      <section className="grid grid-cols-1 gap-8 border-t border-slate-800 pt-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-white">
            Live Dataset Snapshot ({samples.length} Virtual Records)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Generated client-side with seeded PRNG. Stratified train/test proportions are illustrative (80/20).
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-800 py-4 text-sm tabular-nums">
            <div>
              <p className="text-xs text-slate-400">Species Mix</p>
              <p className="mt-0.5 font-mono text-base text-white">
                {counts.sheep} Sheep · {counts.goat} Goat
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Stratified Split</p>
              <p className="mt-0.5 font-mono text-base text-white">
                {counts.train} Train · {counts.test} Test
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Tier Distribution</p>
              <p className="mt-0.5 font-mono text-base text-white">
                A:{counts.tierA} · B:{counts.tierB} · C:{counts.tierC}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Active 3D Sample</p>
              <select
                value={selectedSample.id}
                onChange={(e) => onSelectSample(Number(e.target.value))}
                className="mt-0.5 w-full border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-amber-400 outline-none"
              >
                {samples.slice(0, 48).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.species} · {s.tier} ({s.split})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reinforcement Learning Cycle Summary */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-white">Reinforcement-Learning Cycle (Step 9)</h3>
            <ol className="mt-3 space-y-2 text-xs text-slate-300">
              <li><strong className="text-white">1. Observe</strong> — Queue size, cooling/staff states, and perishability profile.</li>
              <li><strong className="text-white">2. Choose Action</strong> — Planner orders jobs; Budget sets cooling and staff.</li>
              <li><strong className="text-white">3. Environment Responds</strong> — Virtual queue drains, costs accrue, waste occurs.</li>
              <li><strong className="text-white">4. Receive Reward</strong> — Shared balance of Service (+), Waste (−), Cost (−), Unmet (−).</li>
              <li><strong className="text-white">5. Improve Policy</strong> — Updates decision strategy across training episodes (IPPO / MAPPO).</li>
            </ol>
          </div>
        </div>

        {/* Correlation Matrix Heatmap */}
        <div className="border border-slate-800 bg-[#101620] p-5 lg:col-span-7">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-white">
              Correlated Variable Matrix (Pearson r)
            </h3>
            <span className="font-mono text-[11px] text-slate-400">−1.0 (cyan) → +1.0 (amber)</span>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-separate border-spacing-1 text-center font-mono text-xs tabular-nums">
              <thead>
                <tr>
                  <th className="p-1" />
                  {corr.labels.map((lbl) => (
                    <th key={lbl} className="p-1 font-medium text-slate-400">
                      {lbl}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corr.matrix.map((row, i) => (
                  <tr key={corr.labels[i]}>
                    <th className="pr-2 text-right font-medium text-slate-400">
                      {corr.labels[i]}
                    </th>
                    {row.map((val, j) => {
                      const abs = Math.min(1, Math.abs(val));
                      const bg =
                        val >= 0
                          ? `rgba(245, 158, 11, ${0.12 + abs * 0.65})`
                          : `rgba(6, 182, 212, ${0.12 + abs * 0.65})`;
                      const text = abs > 0.52 ? '#0b0f15' : '#e6ecf3';
                      return (
                        <td
                          key={j}
                          style={{ backgroundColor: bg, color: text }}
                          className="h-10 min-w-[54px] font-medium"
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
