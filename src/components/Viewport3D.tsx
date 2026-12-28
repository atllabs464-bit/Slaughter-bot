import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  COMPONENT_SPECS,
  CameraPresetId,
  InspectableId,
  TOUR_STOPS,
} from '../lib/presentationData';
import { GRID_Z, VirtualSample } from '../lib/syntheticEngine';
import { CellSceneController, createCellScene } from '../three/buildCellScene';

interface Viewport3DProps {
  volume: Uint8Array;
  sample: VirtualSample;
  seed: number;
  depthLayer: number;
  onDepthChange: (layer: number) => void;
  acousticEnabled: boolean;
  ultrasoundEnabled: boolean;
  tourActive: boolean;
  tourIndex: number;
  onTourStep: (index: number) => void;
  onTourClose: () => void;
  onReseed: () => void;
}

const CAMERA_BUTTONS: { id: CameraPresetId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'robot', label: 'Robot Arm' },
  { id: 'blade', label: 'Blade' },
  { id: 'twin', label: 'Digital Twin' },
  { id: 'sensors', label: 'Sensors' },
  { id: 'raspberry', label: 'Raspberry Pi' },
  { id: 'conveyor', label: 'Conveyor' },
  { id: 'packaging', label: 'Packaging' },
  { id: 'top', label: 'Top' },
];

export const Viewport3D: React.FC<Viewport3DProps> = ({
  volume,
  sample,
  seed,
  depthLayer,
  onDepthChange,
  acousticEnabled,
  ultrasoundEnabled,
  tourActive,
  tourIndex,
  onTourStep,
  onTourClose,
  onReseed,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CellSceneController | null>(null);

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [bladeDemo, setBladeDemo] = useState(false);
  const [exploded, setExploded] = useState(0);
  const [showVoxels, setShowVoxels] = useState(false);
  const [activeCam, setActiveCam] = useState<CameraPresetId>('overview');
  const [dockOpen, setDockOpen] = useState(true);
  const [selectedId, setSelectedId] = useState<InspectableId | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mount Three.js scene once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = createCellScene(
      el,
      volume,
      {
        playing,
        speed,
        bladeDemo,
        exploded,
        depthLayer,
        showVoxels,
        showUltrasonic: ultrasoundEnabled,
        showAcoustic: acousticEnabled,
      },
      (id) => setSelectedId(id),
      (lost) => setContextLost(lost),
    );
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push live state updates into the scene controller
  useEffect(() => {
    controllerRef.current?.updateState({
      playing,
      speed,
      bladeDemo,
      exploded,
      depthLayer,
      showVoxels,
      showUltrasonic: ultrasoundEnabled,
      showAcoustic: acousticEnabled,
    });
  }, [playing, speed, bladeDemo, exploded, depthLayer, showVoxels, ultrasoundEnabled, acousticEnabled]);

  useEffect(() => {
    controllerRef.current?.updateTissueVolume(volume);
  }, [volume]);

  // Apply guided tour camera + highlight
  useEffect(() => {
    if (!tourActive) return;
    const stop = TOUR_STOPS[tourIndex];
    if (!stop) return;
    setActiveCam(stop.camera);
    setSelectedId(stop.focus);
    controllerRef.current?.setCameraPreset(stop.camera);
  }, [tourActive, tourIndex]);

  // Keyboard shortcut 'H' to toggle dock visibility
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectCam = (id: CameraPresetId) => {
    setActiveCam(id);
    controllerRef.current?.setCameraPreset(id);
  };

  const selectedSpec = selectedId ? COMPONENT_SPECS[selectedId] : null;
  const activeTourStop = tourActive ? TOUR_STOPS[tourIndex] : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e141d]">
      {/* Dedicated isolated WebGL mount */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0f15]/95 p-6 text-center">
          <div className="max-w-md border border-slate-700 bg-[#111824] p-6">
            <h2 className="font-display text-lg font-semibold text-white">3D Renderer Paused</h2>
            <p className="mt-2 text-sm text-slate-300">
              Your browser reset the WebGL context. Reload or switch to the 2D Working Principle and AI Fusion tabs to continue exploring.
            </p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Specification Overlay */}
      <div className="pointer-events-none absolute left-5 top-4 z-10 max-w-md">
        <p className="font-display text-xl font-semibold tracking-tight text-white">
          Digital-Twin Robotic Cell
        </p>
        <p className="mt-0.5 text-xs text-slate-300 tabular-nums">
          Sample {sample.code} ({sample.species}) · Seed {seed} · {sample.leanPct}% Lean · {sample.fatPct}% Fat · {sample.fasciaPct}% Fascia
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          Synthetic exhibition only — drag to orbit, scroll to zoom, click any component to inspect
        </p>
      </div>

      {/* Minimal Top-Right Tissue Color Key */}
      <div className="pointer-events-none absolute right-5 top-4 z-10 hidden items-center gap-4 border border-slate-700/70 bg-[#0d121a]/90 px-3.5 py-2 text-xs text-slate-200 md:flex">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#9e232c]" />
          Lean
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#ece0c4]" />
          Fat / Marbling
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#d8d0c4]" />
          Fascia
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#6b2024]" />
          Bone / Marrow
        </span>
      </div>

      {/* Guided Tour Banner (top-center, clears central 3D model) */}
      {activeTourStop && (
        <div className="absolute left-1/2 top-16 z-20 w-[min(640px,92vw)] -translate-x-1/2 border border-amber-500/40 bg-[#0d121a]/95 px-4 py-3 shadow-xl md:top-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-amber-400">
                Guided Tour · {tourIndex + 1} of {TOUR_STOPS.length}
              </p>
              <h3 className="mt-0.5 font-display text-sm font-semibold text-white">
                {activeTourStop.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {activeTourStop.caption}
              </p>
            </div>
            <button
              onClick={onTourClose}
              aria-label="Close guided tour"
              className="shrink-0 p-1 text-slate-400 transition-colors hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2">
            <button
              onClick={() => onTourStep(Math.max(0, tourIndex - 1))}
              disabled={tourIndex === 0}
              className="flex items-center gap-1 text-xs text-slate-300 transition-colors hover:text-white disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <button
              onClick={() => {
                if (tourIndex >= TOUR_STOPS.length - 1) onTourClose();
                else onTourStep(tourIndex + 1);
              }}
              className="flex items-center gap-1 text-xs font-medium text-amber-400 transition-colors hover:text-amber-300"
            >
              {tourIndex >= TOUR_STOPS.length - 1 ? 'Finish Tour' : 'Next Stop'}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Selected Component Inspector (anchored bottom-left above dock, never covers center) */}
      {selectedSpec && (
        <div
          className="absolute left-5 z-20 w-[min(340px,88vw)] border border-slate-700 bg-[#0d121a]/95 p-4 text-left shadow-xl transition-transform duration-200"
          style={{ bottom: dockOpen ? 148 : 56 }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-cyan-400">{selectedSpec.role}</p>
              <h3 className="font-display text-sm font-semibold text-white">
                {selectedSpec.title}
              </h3>
            </div>
            <button
              onClick={() => setSelectedId(null)}
              aria-label="Close inspector"
              className="shrink-0 p-1 text-slate-400 transition-colors hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
            {selectedSpec.details.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
          <p className="mt-2.5 border-t border-slate-800 pt-2 text-[11px] leading-snug text-amber-300/90">
            {selectedSpec.caveat}
          </p>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-4 left-1/2 z-20 w-[min(980px,95vw)] -translate-x-1/2">
        <div className="flex justify-center">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1.5 border border-b-0 border-slate-700 bg-[#0d121a]/95 px-3.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Hide Controls (H)
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Show Controls (H)
              </>
            )}
          </button>
        </div>

        {dockOpen && (
          <div className="border border-slate-700 bg-[#0d121a]/95 px-4 py-3 shadow-2xl">
            {/* Row 1: Camera Presets + Playback */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
              <div className="flex flex-wrap items-center gap-1">
                {CAMERA_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    onClick={() => selectCam(btn.id)}
                    className={`whitespace-nowrap shrink-0 px-2.5 py-1 text-xs font-medium transition-colors ${
                      activeCam === btn.id
                        ? 'bg-amber-500 text-[#0b0f15]'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={onReseed}
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> New Seed
                </button>
              </div>
            </div>

            {/* Row 2: Sliders & Toggles */}
            <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
              <label className="flex items-center gap-2.5 md:col-span-4">
                <span className="whitespace-nowrap shrink-0 text-xs text-slate-300">
                  Depth Layer
                </span>
                <input
                  type="range"
                  min={1}
                  max={GRID_Z}
                  step={1}
                  value={depthLayer}
                  onChange={(e) => onDepthChange(Number(e.target.value))}
                  className="exhibit-slider w-full"
                />
                <span className="w-11 shrink-0 text-right font-mono text-xs text-amber-400 tabular-nums">
                  {depthLayer}/{GRID_Z}
                </span>
              </label>

              <label className="flex items-center gap-2.5 md:col-span-3">
                <span className="whitespace-nowrap shrink-0 text-xs text-slate-300">
                  Explode
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={exploded}
                  onChange={(e) => setExploded(Number(e.target.value))}
                  className="exhibit-slider w-full"
                />
                <span className="w-9 shrink-0 text-right font-mono text-xs text-slate-200 tabular-nums">
                  {Math.round(exploded * 100)}%
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-5">
                <button
                  onClick={() => setBladeDemo((b) => !b)}
                  className={`whitespace-nowrap shrink-0 border px-2.5 py-1 text-xs font-medium transition-colors ${
                    bladeDemo
                      ? 'border-amber-500/80 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:text-white'
                  }`}
                >
                  {bladeDemo ? 'Blade Demo: On' : 'Blade Lock: Safe'}
                </button>
                <button
                  onClick={() => setShowVoxels((s) => !s)}
                  className={`whitespace-nowrap shrink-0 border px-2.5 py-1 text-xs font-medium transition-colors ${
                    showVoxels
                      ? 'border-cyan-500/80 bg-cyan-500/20 text-cyan-300'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:text-white'
                  }`}
                >
                  {showVoxels ? 'Meat: Voxels' : 'Meat: Realistic'}
                </button>
                <select
                  aria-label="Simulation speed"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-xs text-slate-200 outline-none"
                >
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1.0×</option>
                  <option value={1.75}>1.75×</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
