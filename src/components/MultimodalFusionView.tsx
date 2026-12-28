import React, { useEffect, useMemo, useRef } from 'react';
import {
  ACOUSTIC_FEATURE_NAMES,
  GRID_X,
  GRID_Y,
  QualityTier,
  VirtualSample,
  generateAcousticWaveform,
  runFusionAblation,
} from '../lib/syntheticEngine';

interface MultimodalFusionViewProps {
  sample: VirtualSample;
  samples: VirtualSample[];
  onSelectSample: (id: number) => void;
  volume: Uint8Array;
  depthLayer: number;
  onDepthChange: (layer: number) => void;
  acousticEnabled: boolean;
  ultrasoundEnabled: boolean;
  onToggleAcoustic: () => void;
  onToggleUltrasound: () => void;
}

export const MultimodalFusionView: React.FC<MultimodalFusionViewProps> = ({
  sample,
  samples,
  onSelectSample,
  volume,
  depthLayer,
  onDepthChange,
  acousticEnabled,
  ultrasoundEnabled,
  onToggleAcoustic,
  onToggleUltrasound,
}) => {
  const rgbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const refMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const predMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const usCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const waveform = useMemo(() => generateAcousticWaveform(sample, 160), [sample]);
  const fusion = useMemo(
    () => runFusionAblation(sample, acousticEnabled, ultrasoundEnabled),
    [sample, acousticEnabled, ultrasoundEnabled],
  );

  // Render synthetic RGB, Tiny U-Net reference & predicted masks, and B-mode Ultrasound from active volume slice
  useEffect(() => {
    const z = Math.max(0, Math.min(17, depthLayer - 1));
    const sliceOffset = z * GRID_X * GRID_Y;

    const paintCanvas = (
      canvas: HTMLCanvasElement | null,
      painter: (ctx: CanvasRenderingContext2D, x: number, y: number, cls: number, w: number, h: number) => void,
    ) => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const cellW = cw / GRID_X;
      const cellH = ch / GRID_Y;
      ctx.fillStyle = '#0c1118';
      ctx.fillRect(0, 0, cw, ch);

      for (let y = 0; y < GRID_Y; y++) {
        for (let x = 0; x < GRID_X; x++) {
          const nx = (x - (GRID_X - 1) / 2) / ((GRID_X - 1) / 2);
          const ny = (y - (GRID_Y - 1) / 2) / ((GRID_Y - 1) / 2);
          const inside = nx * nx * 0.95 + ny * ny * 1.12 <= 1.04;
          if (!inside) continue;
          const cls = volume[sliceOffset + y * GRID_X + x];
          painter(ctx, x, y, cls, cellW, cellH);
        }
      }
    };

    // 1. Synthetic RGB Surface image
    paintCanvas(rgbCanvasRef.current, (ctx, x, y, cls, cw, ch) => {
      const jitter = ((x * 37 + y * 17 + sample.id * 13) % 15) - 7;
      if (cls === 1) ctx.fillStyle = `rgb(${225 + jitter}, ${178 + jitter}, ${86 + jitter})`;
      else if (cls === 2) ctx.fillStyle = `rgb(${238 + jitter}, ${228 + jitter}, ${206 + jitter})`;
      else ctx.fillStyle = `rgb(${178 + jitter}, ${54 + jitter}, ${62 + jitter})`;
      ctx.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
    });

    // 2. Reference Segmentation Mask (Fat vs Fascia vs Lean)
    paintCanvas(refMaskCanvasRef.current, (ctx, x, y, cls, cw, ch) => {
      ctx.fillStyle = cls === 1 ? '#f59e0b' : cls === 2 ? '#f8fafc' : '#7f1d1d';
      ctx.fillRect(x * cw, y * ch, cw + 0.4, ch + 0.4);
    });

    // 3. Illustrative Predicted Tiny U-Net Mask (minor boundary smoothing noise)
    paintCanvas(predMaskCanvasRef.current, (ctx, x, y, cls, cw, ch) => {
      const hash = ((x * 73 + y * 41 + sample.id * 29 + z * 11) % 100) / 100;
      let pCls = cls;
      if (hash > 0.91 && x > 1 && x < GRID_X - 2) {
        pCls = volume[sliceOffset + y * GRID_X + (x - 1)];
      }
      ctx.fillStyle = pCls === 1 ? '#f59e0b' : pCls === 2 ? '#f8fafc' : '#7f1d1d';
      ctx.fillRect(x * cw, y * ch, cw + 0.4, ch + 0.4);
    });

    // 4. Simulated Grayscale B-Mode Ultrasound Echo Image
    paintCanvas(usCanvasRef.current, (ctx, x, y, cls, cw, ch) => {
      const speckle = ((x * 53 + y * 97 + sample.id * 31 + z * 7) % 36) - 18;
      const depthAtten = 1 - (y / GRID_Y) * 0.25;
      const base = cls === 2 ? 215 : cls === 1 ? 168 : 74;
      const g = Math.max(12, Math.min(248, Math.round(base * depthAtten + speckle)));
      ctx.fillStyle = `rgb(${g}, ${g}, ${g})`;
      ctx.fillRect(x * cw, y * ch, cw + 0.6, ch + 0.6);
    });
  }, [volume, depthLayer, sample.id]);

  const tiers: QualityTier[] = ['Tier A', 'Tier B', 'Tier C'];

  // Build SVG polyline path for acoustic resonance waveform
  const wavePath = useMemo(() => {
    const w = 520;
    const h = 110;
    const mid = h / 2;
    return waveform
      .map((val, idx) => {
        const px = (idx / (waveform.length - 1)) * w;
        const py = mid - val * 36;
        return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(' ');
  }, [waveform]);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-6 py-10">
      {/* Header + Sample & Slice Controls */}
      <header className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium text-cyan-400">
            MobileNetV3-Small · Tiny U-Net · Acoustic · Ultrasound · Fusion
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">
            Multimodal AI & Sensor Fusion
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            Inspect how four synthetic sensor streams are generated for sample {sample.code} and toggle availability flags [1/0] to test controlled multimodal ablation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <select
            aria-label="Choose virtual sample"
            value={sample.id}
            onChange={(e) => onSelectSample(Number(e.target.value))}
            className="border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white outline-none"
          >
            {samples.slice(0, 60).map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.species} · {s.tier}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 border border-slate-800 bg-[#101620] px-3 py-1.5 text-xs text-slate-300">
            <span>Slice</span>
            <input
              type="range"
              min={1}
              max={18}
              value={depthLayer}
              onChange={(e) => onDepthChange(Number(e.target.value))}
              className="exhibit-slider w-20"
            />
            <span className="font-mono text-amber-400 tabular-nums">{depthLayer}/18</span>
          </label>
        </div>
      </header>

      {/* Four Live Modality Canvases */}
      <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-slate-800 bg-[#101620] p-4">
          <h2 className="text-sm font-semibold text-white">Synthetic RGB Input</h2>
          <p className="mt-0.5 text-xs text-slate-400">MobileNetV3-Small surface view</p>
          <canvas
            ref={rgbCanvasRef}
            width={240}
            height={240}
            className="mt-3 aspect-square w-full border border-slate-800"
          />
        </div>

        <div className="border border-slate-800 bg-[#101620] p-4">
          <h2 className="text-sm font-semibold text-white">Reference Mask</h2>
          <p className="mt-0.5 text-xs text-slate-400">Generator ground-truth slice</p>
          <canvas
            ref={refMaskCanvasRef}
            width={240}
            height={240}
            className="mt-3 aspect-square w-full border border-slate-800"
          />
        </div>

        <div className="border border-slate-800 bg-[#101620] p-4">
          <h2 className="text-sm font-semibold text-white">Tiny U-Net Prediction</h2>
          <p className="mt-0.5 font-mono text-xs text-amber-400 tabular-nums">
            Synthetic overlap {sample.unetMatchPct}%
          </p>
          <canvas
            ref={predMaskCanvasRef}
            width={240}
            height={240}
            className="mt-3 aspect-square w-full border border-slate-800"
          />
        </div>

        <div className="border border-slate-800 bg-[#101620] p-4">
          <h2 className="text-sm font-semibold text-white">B-Mode Ultrasound Echo</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Residual CNN input {ultrasoundEnabled ? '· Active' : '· Withheld'}
          </p>
          <canvas
            ref={usCanvasRef}
            width={240}
            height={240}
            className={`mt-3 aspect-square w-full border border-slate-800 transition-opacity ${
              ultrasoundEnabled ? 'opacity-100' : 'opacity-25'
            }`}
          />
        </div>
      </section>

      {/* Interactive Multimodal Fusion Ablation Experiment + MobileNetV3 Output */}
      <section className="grid grid-cols-1 gap-8 border-t border-slate-800 pt-8 lg:grid-cols-12">
        <div className="border border-slate-800 bg-[#101620] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Controlled Multimodal Fusion Ablation
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Keep sample {sample.code} fixed and toggle sensor-availability flags to compare outputs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onToggleAcoustic}
                className={`border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                  acousticEnabled
                    ? 'border-amber-500/80 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                Acoustic: {acousticEnabled ? '1' : '0'}
              </button>
              <button
                onClick={onToggleUltrasound}
                className={`border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                  ultrasoundEnabled
                    ? 'border-cyan-500/80 bg-cyan-500/20 text-cyan-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                Ultrasound: {ultrasoundEnabled ? '1' : '0'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-4 border-y border-slate-800 py-3 font-mono text-xs tabular-nums">
            <div>
              <p className="text-slate-400">Flags Condition</p>
              <p className="mt-0.5 text-sm text-white">{fusion.label}</p>
            </div>
            <div>
              <p className="text-slate-400">Fused Prediction</p>
              <p className="mt-0.5 text-sm text-amber-400">
                {fusion.predicted} ({fusion.confidence}%)
              </p>
            </div>
            <div>
              <p className="text-slate-400">Uncertainty (Entropy)</p>
              <p className="mt-0.5 text-sm text-cyan-400">{fusion.entropy} bits</p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {tiers.map((tier) => {
              const val = fusion.probs[tier];
              const isPred = fusion.predicted === tier;
              return (
                <div key={tier}>
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className={isPred ? 'font-semibold text-white' : 'text-slate-400'}>
                      {tier} {tier === sample.tier ? '(Synthetic label)' : ''}
                    </span>
                    <span className="font-mono text-slate-200">{val.toFixed(1)}%</span>
                  </div>
                  <div className="mt-1 h-2.5 w-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-200 ${
                        isPred ? 'bg-cyan-400' : 'bg-slate-600'
                      }`}
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-5 text-[11px] leading-relaxed text-amber-200/85">
            Synthetic behavior demonstration only. Withholding ultrasound or acoustic flags increases output entropy; this does not establish verified real-world sensor performance.
          </p>
        </div>

        {/* MobileNetV3-Small Vision-Only Comparison */}
        <div className="border border-slate-800 bg-[#101620] p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-white">
            MobileNetV3-Small (RGB Only)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Illustrative softmax classification from surface appearance alone.
          </p>

          <div className="mt-5 space-y-3">
            {tiers.map((tier) => {
              const val = sample.visionProbs[tier];
              return (
                <div key={tier}>
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="text-slate-300">{tier}</span>
                    <span className="font-mono text-slate-200">{val.toFixed(1)}%</span>
                  </div>
                  <div className="mt-1 h-2.5 w-full bg-slate-800">
                    <div className="h-full bg-amber-500 transition-all duration-200" style={{ width: `${val}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-300">
            <p className="font-semibold text-white">Layer Progression Summary</p>
            <ul className="mt-2 space-y-1.5 text-slate-400">
              <li>Early layers — basic edges and color transitions</li>
              <li>Intermediate layers — marbling texture and surface patterns</li>
              <li>Deeper layers — combined representations scored into 3 tiers</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Acoustic Resonance Waveform & 12 Extracted Features */}
      <section className="grid grid-cols-1 gap-8 border-t border-slate-800 pt-8 lg:grid-cols-12">
        <div className="border border-slate-800 bg-[#101620] p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-white">
            Simulated Acoustic Waveform
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Mathematically generated damped resonance signal (not a real recording).
          </p>
          <svg
            viewBox="0 0 520 110"
            className={`mt-4 h-36 w-full border border-slate-800 bg-[#0b1017] transition-opacity ${
              acousticEnabled ? 'opacity-100' : 'opacity-25'
            }`}
            role="img"
            aria-label="Simulated acoustic resonance waveform"
          >
            <line x1="0" y1="55" x2="520" y2="55" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
            <path d={wavePath} fill="none" stroke="#f59e0b" strokeWidth="2" />
          </svg>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs tabular-nums">
            <div className="border-t border-slate-800 pt-2">
              <p className="text-slate-400">Moisture Proxy</p>
              <p className="font-mono text-sm text-white">{sample.moisturePct}%</p>
            </div>
            <div className="border-t border-slate-800 pt-2">
              <p className="text-slate-400">Drip-Loss Proxy</p>
              <p className="font-mono text-sm text-white">{sample.dripLossPct}%</p>
            </div>
            <div className="border-t border-slate-800 pt-2">
              <p className="text-slate-400">Texture Proxy</p>
              <p className="font-mono text-sm text-white">{sample.textureScore}</p>
            </div>
            <div className="border-t border-slate-800 pt-2">
              <p className="text-slate-400">Perishability Index</p>
              <p className="font-mono text-sm text-amber-400">{sample.perishability}</p>
            </div>
          </div>
        </div>

        <div className="border border-slate-800 bg-[#101620] p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-white">
            12 Extracted Acoustic Numerical Features
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Normalized vector fed directly into the acoustic neural network branch.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
            {ACOUSTIC_FEATURE_NAMES.map((name, idx) => {
              const val = sample.acousticFeatures[idx];
              return (
                <div key={name}>
                  <div className="flex justify-between text-[11px] tabular-nums">
                    <span className="truncate text-slate-400">{name}</span>
                    <span className="font-mono text-slate-200">{val.toFixed(2)}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-slate-800">
                    <div
                      className={`h-full ${acousticEnabled ? 'bg-amber-400' : 'bg-slate-600'}`}
                      style={{ width: `${Math.round(val * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
