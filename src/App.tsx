import { useMemo, useState } from 'react';
import { BusinessAgentsView } from './components/BusinessAgentsView';
import { MultimodalFusionView } from './components/MultimodalFusionView';
import { ProblemsLimitsEdgeView } from './components/ProblemsLimitsEdgeView';
import { Viewport3D } from './components/Viewport3D';
import { WorkingPrincipleView } from './components/WorkingPrincipleView';
import {
  generateDataset,
  generateTissueVolume,
  runBusinessSimulation,
} from './lib/syntheticEngine';

type ViewTab = 'stage' | 'principle' | 'fusion' | 'agents' | 'deck';

const NAV_ITEMS: { id: ViewTab; label: string }[] = [
  { id: 'stage', label: '3D Stage' },
  { id: 'principle', label: 'Principle' },
  { id: 'fusion', label: 'AI & Fusion' },
  { id: 'agents', label: 'Agents' },
  { id: 'deck', label: 'Limits & Edge' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('stage');
  const [seed, setSeed] = useState<number>(3104);
  const [selectedSampleId, setSelectedSampleId] = useState<number>(1);
  const [depthLayer, setDepthLayer] = useState<number>(14);
  const [acousticEnabled, setAcousticEnabled] = useState<boolean>(true);
  const [ultrasoundEnabled, setUltrasoundEnabled] = useState<boolean>(true);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourIndex, setTourIndex] = useState<number>(0);

  // Deterministic synthetic dataset (240 virtual sheep & goat records)
  const samples = useMemo(() => generateDataset(seed, 240), [seed]);
  const selectedSample = useMemo(
    () => samples.find((s) => s.id === selectedSampleId) ?? samples[0],
    [samples, selectedSampleId],
  );

  // Live 24 × 24 × 18 = 10,368-voxel digital twin volume for selected sample
  const volume = useMemo(
    () => generateTissueVolume(selectedSample, seed),
    [selectedSample, seed],
  );

  // 14-step multi-agent RL business queue simulation (IPPO vs MAPPO)
  const agentRuns = useMemo(
    () => runBusinessSimulation(samples, seed),
    [samples, seed],
  );

  const handleReseed = () => {
    setSeed((prev) => ((prev * 1664525 + 1013904223) >>> 0) % 9000 + 1000);
  };

  const handleStartTour = () => {
    setActiveTab('stage');
    setTourIndex(0);
    setTourActive(true);
  };

  return (
    <div className="flex h-full flex-col bg-[#0b0f15] text-[#e6ecf3]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-800/90 bg-[#0b0f15] px-5">
        {/* Zone 1: Single-line display wordmark */}
        <button
          onClick={() => setActiveTab('stage')}
          className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Slaughterbot 3.1
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          className="flex items-center gap-5 overflow-x-auto text-sm font-medium"
          aria-label="Exhibition sections"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative h-14 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'border-amber-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            onClick={handleStartTour}
            className="whitespace-nowrap shrink-0 bg-amber-500 px-4 py-1.5 text-xs font-semibold text-[#0b0f15] transition-colors hover:bg-amber-400"
          >
            Start Tour
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {activeTab === 'stage' ? (
          <Viewport3D
            volume={volume}
            sample={selectedSample}
            seed={seed}
            depthLayer={depthLayer}
            onDepthChange={setDepthLayer}
            acousticEnabled={acousticEnabled}
            ultrasoundEnabled={ultrasoundEnabled}
            tourActive={tourActive}
            tourIndex={tourIndex}
            onTourStep={setTourIndex}
            onTourClose={() => setTourActive(false)}
            onReseed={handleReseed}
          />
        ) : (
          <div className="h-full overflow-y-auto bg-[#0b0f15]">
            {activeTab === 'principle' && (
              <WorkingPrincipleView
                samples={samples}
                selectedSample={selectedSample}
                onSelectSample={setSelectedSampleId}
                seed={seed}
                onReseed={handleReseed}
              />
            )}
            {activeTab === 'fusion' && (
              <MultimodalFusionView
                sample={selectedSample}
                samples={samples}
                onSelectSample={setSelectedSampleId}
                volume={volume}
                depthLayer={depthLayer}
                onDepthChange={setDepthLayer}
                acousticEnabled={acousticEnabled}
                ultrasoundEnabled={ultrasoundEnabled}
                onToggleAcoustic={() => setAcousticEnabled((v) => !v)}
                onToggleUltrasound={() => setUltrasoundEnabled((v) => !v)}
              />
            )}
            {activeTab === 'agents' && (
              <BusinessAgentsView
                ippo={agentRuns.ippo}
                mappo={agentRuns.mappo}
                seed={seed}
                onReseed={handleReseed}
              />
            )}
            {activeTab === 'deck' && <ProblemsLimitsEdgeView />}

            <footer className="border-t border-slate-800/80 px-6 py-5 text-center text-xs text-slate-500">
              Slaughterbot 3.1 Exhibition · Browser-based synthetic simulation for demonstration only · Separate from saved Python notebook outputs
            </footer>
          </div>
        )}
      </main>
    </div>
  );
}
