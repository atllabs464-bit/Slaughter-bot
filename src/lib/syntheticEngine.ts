// Deterministic browser-side synthetic data generator mirroring Slaughterbot 3.1 assumptions.
// NOTE: Independent from the Python notebook dataset; generates illustrative outputs only.

export type QualityTier = 'Tier A' | 'Tier B' | 'Tier C';
export type Species = 'Sheep' | 'Goat';
export type SplitGroup = 'Train' | 'Test';

export interface VirtualSample {
  id: number;
  code: string;
  species: Species;
  tier: QualityTier;
  split: SplitGroup;
  fatPct: number;        // 8 - 34%
  leanPct: number;       // 50 - 78%
  fasciaPct: number;     // 6 - 20%
  moisturePct: number;   // 62 - 76%
  dripLossPct: number;   // 1.2 - 6.8% (proxy)
  textureScore: number;  // 0.35 - 0.95 (tenderness proxy)
  perishability: number; // 0.15 - 0.95 (used by RL agents)
  acousticFeatures: number[]; // 12 extracted mathematical resonance features (0..1)
  visionProbs: Record<QualityTier, number>; // Simulated MobileNetV3-Small softmax
  unetMatchPct: number;  // Simulated synthetic overlap score (Tiny U-Net)
}

export interface FusionResult {
  acousticEnabled: boolean;
  ultrasoundEnabled: boolean;
  label: string;
  probs: Record<QualityTier, number>;
  predicted: QualityTier;
  confidence: number;
  entropy: number;
}

export interface AgentStepMetric {
  step: number;
  queueSize: number;
  served: number;
  waste: number;
  cost: number;
  unmet: number;
  coolingLevel: number;
  staffLevel: number;
  reward: number;
  cumReward: number;
}

export interface AgentPolicyRun {
  policy: 'IPPO' | 'MAPPO';
  steps: AgentStepMetric[];
  totals: {
    served: number;
    waste: number;
    cost: number;
    unmet: number;
    totalReward: number;
  };
}

// Fast deterministic Mulberry32 PRNG
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNormal(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function softmax(logits: [number, number, number]): [number, number, number] {
  const m = Math.max(logits[0], logits[1], logits[2]);
  const e0 = Math.exp(logits[0] - m);
  const e1 = Math.exp(logits[1] - m);
  const e2 = Math.exp(logits[2] - m);
  const sum = e0 + e1 + e2;
  return [e0 / sum, e1 / sum, e2 / sum];
}

export const ACOUSTIC_FEATURE_NAMES = [
  'F01 Fund. Freq',
  'F02 Centroid',
  'F03 Bandwidth',
  'F04 Rolloff 85%',
  'F05 ZCR',
  'F06 RMS Energy',
  'F07 Decay Tau',
  'F08 Q-Factor',
  'F09 Harmonic R.',
  'F10 Spectral Flat',
  'F11 Skewness',
  'F12 Kurtosis',
];

export function generateDataset(seed: number, count = 240): VirtualSample[] {
  const rng = createRng(seed);
  const samples: VirtualSample[] = [];
  const tierBuckets: Record<QualityTier, VirtualSample[]> = {
    'Tier A': [],
    'Tier B': [],
    'Tier C': [],
  };

  for (let i = 0; i < count; i++) {
    const species: Species = rng() < 0.54 ? 'Sheep' : 'Goat';
    // Base latent marbling/fat trait (correlated across other variables)
    const speciesFatShift = species === 'Sheep' ? 21.5 : 14.5;
    const rawFat = speciesFatShift + randNormal(rng) * 5.2;
    const fatPct = clamp(rawFat, 7.5, 34.0);
    const fasciaPct = clamp(10.5 + (32 - fatPct) * 0.14 + randNormal(rng) * 2.1, 5.5, 21.0);
    const leanPct = clamp(100 - fatPct - fasciaPct, 49.0, 81.0);

    // Correlated biological proxy relationships
    const moisturePct = clamp(74.8 - fatPct * 0.31 + randNormal(rng) * 1.15, 61.5, 76.5);
    const dripLossPct = clamp(
      1.6 + (moisturePct - 66) * 0.24 + (fasciaPct - 10) * 0.08 - (fatPct - 15) * 0.05 + randNormal(rng) * 0.55,
      1.1,
      6.9,
    );
    const textureScore = clamp(
      0.56 + (fatPct - 16) * 0.015 - (fasciaPct - 11) * 0.022 - (dripLossPct - 3) * 0.045 + randNormal(rng) * 0.06,
      0.32,
      0.96,
    );
    const perishability = clamp(
      0.22 + (moisturePct - 63) * 0.028 + dripLossPct * 0.065 + randNormal(rng) * 0.06,
      0.15,
      0.95,
    );

    // Illustrative quality tier rule derived from synthetic latent score
    const latentScore = textureScore * 1.15 - dripLossPct * 0.08 - Math.abs(fatPct - 20) * 0.012;
    let tier: QualityTier = 'Tier B';
    if (latentScore >= 0.48) tier = 'Tier A';
    else if (latentScore < 0.29) tier = 'Tier C';

    // 12 extracted acoustic resonance features correlated with moisture, fat, texture
    const acousticFeatures: number[] = [
      clamp(0.45 + (leanPct - 62) * 0.018 + randNormal(rng) * 0.08, 0.06, 0.96),
      clamp(0.52 - (fatPct - 18) * 0.016 + randNormal(rng) * 0.08, 0.08, 0.95),
      clamp(0.42 + (fasciaPct - 11) * 0.024 + randNormal(rng) * 0.09, 0.08, 0.95),
      clamp(0.50 + (textureScore - 0.6) * 0.45 + randNormal(rng) * 0.09, 0.08, 0.96),
      clamp(0.38 + (dripLossPct - 3) * 0.085 + randNormal(rng) * 0.09, 0.06, 0.94),
      clamp(0.58 - (fatPct - 18) * 0.012 + randNormal(rng) * 0.08, 0.1, 0.95),
      clamp(0.44 + (moisturePct - 68) * 0.042 + randNormal(rng) * 0.07, 0.08, 0.95),
      clamp(0.55 + (textureScore - 0.6) * 0.55 + randNormal(rng) * 0.09, 0.08, 0.96),
      clamp(0.47 - (fasciaPct - 11) * 0.026 + randNormal(rng) * 0.08, 0.08, 0.95),
      clamp(0.36 + (fatPct - 18) * 0.018 + randNormal(rng) * 0.09, 0.06, 0.94),
      clamp(0.51 + (dripLossPct - 3.2) * 0.065 + randNormal(rng) * 0.1, 0.08, 0.95),
      clamp(0.49 + (leanPct - 65) * 0.015 + randNormal(rng) * 0.1, 0.08, 0.95),
    ];

    // Illustrative MobileNetV3-Small softmax output
    const baseBias: [number, number, number] =
      tier === 'Tier A' ? [1.75, 0.35, -0.8] : tier === 'Tier B' ? [0.15, 1.65, 0.1] : [-0.85, 0.3, 1.7];
    const [pA, pB, pC] = softmax([
      baseBias[0] + randNormal(rng) * 0.35,
      baseBias[1] + randNormal(rng) * 0.35,
      baseBias[2] + randNormal(rng) * 0.35,
    ]);

    const unetMatchPct = clamp(82.5 + textureScore * 9.5 + randNormal(rng) * 2.8, 72, 95.8);

    const sample: VirtualSample = {
      id: i + 1,
      code: `${species === 'Sheep' ? 'SH' : 'GT'}-${String(i + 1).padStart(3, '0')}`,
      species,
      tier,
      split: 'Train',
      fatPct: Number(fatPct.toFixed(1)),
      leanPct: Number(leanPct.toFixed(1)),
      fasciaPct: Number(fasciaPct.toFixed(1)),
      moisturePct: Number(moisturePct.toFixed(1)),
      dripLossPct: Number(dripLossPct.toFixed(2)),
      textureScore: Number(textureScore.toFixed(3)),
      perishability: Number(perishability.toFixed(3)),
      acousticFeatures,
      visionProbs: {
        'Tier A': Number((pA * 100).toFixed(1)),
        'Tier B': Number((pB * 100).toFixed(1)),
        'Tier C': Number((pC * 100).toFixed(1)),
      },
      unetMatchPct: Number(unetMatchPct.toFixed(1)),
    };

    samples.push(sample);
    tierBuckets[tier].push(sample);
  }

  // Stratified Train/Test split (80/20 illustrative ratio)
  (['Tier A', 'Tier B', 'Tier C'] as QualityTier[]).forEach((tier) => {
    const group = tierBuckets[tier];
    const testCount = Math.max(1, Math.round(group.length * 0.2));
    for (let k = 0; k < group.length; k++) {
      group[k].split = k < testCount ? 'Test' : 'Train';
    }
  });

  return samples;
}

export function computeCorrelationMatrix(samples: VirtualSample[]) {
  const keys: { label: string; get: (s: VirtualSample) => number }[] = [
    { label: 'Fat', get: (s) => s.fatPct },
    { label: 'Lean', get: (s) => s.leanPct },
    { label: 'Fascia', get: (s) => s.fasciaPct },
    { label: 'Moist.', get: (s) => s.moisturePct },
    { label: 'Drip', get: (s) => s.dripLossPct },
    { label: 'Texture', get: (s) => s.textureScore },
  ];
  const n = samples.length;
  const cols = keys.map((k) => samples.map(k.get));
  const means = cols.map((c) => c.reduce((a, b) => a + b, 0) / n);
  const stds = cols.map((c, idx) =>
    Math.sqrt(c.reduce((a, b) => a + (b - means[idx]) ** 2, 0) / n) || 1,
  );
  const matrix = cols.map((ci, i) =>
    cols.map((cj, j) => {
      let sum = 0;
      for (let k = 0; k < n; k++) {
        sum += (ci[k] - means[i]) * (cj[k] - means[j]);
      }
      return Number((sum / (n * stds[i] * stds[j])).toFixed(2));
    }),
  );
  return { labels: keys.map((k) => k.label), matrix };
}

// Smooth 3D value noise for tissue voxel generation (24 x 24 x 18 = 10,368 positions)
function hash3(x: number, y: number, z: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(seed, 1274126177);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);

  const c000 = hash3(xi, yi, zi, seed);
  const c100 = hash3(xi + 1, yi, zi, seed);
  const c010 = hash3(xi, yi + 1, zi, seed);
  const c110 = hash3(xi + 1, yi + 1, zi, seed);
  const c001 = hash3(xi, yi, zi + 1, seed);
  const c101 = hash3(xi + 1, yi, zi + 1, seed);
  const c011 = hash3(xi, yi + 1, zi + 1, seed);
  const c111 = hash3(xi + 1, yi + 1, zi + 1, seed);

  const x00 = c000 + u * (c100 - c000);
  const x10 = c010 + u * (c110 - c010);
  const x01 = c001 + u * (c101 - c001);
  const x11 = c011 + u * (c111 - c011);
  const y0 = x00 + v * (x10 - x00);
  const y1 = x01 + v * (x11 - x01);
  return y0 + w * (y1 - y0);
}

export const GRID_X = 24;
export const GRID_Y = 24;
export const GRID_Z = 18;
export const TOTAL_VOXELS = GRID_X * GRID_Y * GRID_Z; // 10,368

// Returns Uint8Array of length 10,368: 0 = Lean (red), 1 = Fat/Marbling (amber), 2 = Fascia (cream)
export function generateTissueVolume(sample: VirtualSample, seed: number): Uint8Array {
  const out = new Uint8Array(TOTAL_VOXELS);
  const fatFrac = sample.fatPct / 100;
  const fasciaFrac = sample.fasciaPct / 100;
  const volSeed = seed + sample.id * 97;

  let idx = 0;
  for (let z = 0; z < GRID_Z; z++) {
    const nz = z / (GRID_Z - 1);
    for (let y = 0; y < GRID_Y; y++) {
      const ny = (y - (GRID_Y - 1) / 2) / ((GRID_Y - 1) / 2);
      for (let x = 0; x < GRID_X; x++) {
        const nx = (x - (GRID_X - 1) / 2) / ((GRID_X - 1) / 2);
        const r = Math.sqrt(nx * nx * 0.92 + ny * ny * 1.08);
        const n1 = smoothNoise3(x * 0.21, y * 0.21, z * 0.24, volSeed);
        const n2 = smoothNoise3(x * 0.45, y * 0.45, z * 0.4, volSeed + 17);
        const marble = n1 * 0.65 + n2 * 0.35;

        // Outer subcutaneous fat cap + internal marbling veins + diagonal fascia bands
        const seam = Math.abs(Math.sin(nx * 2.9 + ny * 1.8 + n1 * 1.6 + nz * 1.1));
        const isOuterCap = r > 0.78 + (0.14 - fatFrac * 0.25) && ny > -0.25;
        const isFasciaBand = seam < 0.08 + fasciaFrac * 0.72 && r > 0.22;
        const isMarbling = marble > 1.0 - (fatFrac * 1.85 + 0.14);

        if (isFasciaBand && !isOuterCap) {
          out[idx] = 2; // Fascia (cream)
        } else if (isOuterCap || isMarbling) {
          out[idx] = 1; // Fat / marbling (amber)
        } else {
          out[idx] = 0; // Lean tissue (red)
        }
        idx++;
      }
    }
  }
  return out;
}

// Generate acoustic resonance waveform samples for plotting
export function generateAcousticWaveform(sample: VirtualSample, points = 180): number[] {
  const f1 = 2.6 + sample.acousticFeatures[0] * 3.8;
  const f2 = 6.2 + sample.acousticFeatures[1] * 6.5;
  const decay = 1.6 + sample.acousticFeatures[6] * 2.4;
  const harmonic = 0.25 + sample.acousticFeatures[8] * 0.45;
  const wave: number[] = [];
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    const env = Math.exp(-decay * t) * Math.sin(Math.min(1, t * 14) * (Math.PI / 2));
    const val =
      env *
      (Math.sin(2 * Math.PI * f1 * t) +
        harmonic * Math.sin(2 * Math.PI * f2 * t + sample.id * 0.4) +
        0.16 * Math.cos(2 * Math.PI * (f1 * 2.5) * t));
    wave.push(val);
  }
  return wave;
}

// Controlled Multimodal Fusion Ablation Simulator
export function runFusionAblation(
  sample: VirtualSample,
  acousticEnabled: boolean,
  ultrasoundEnabled: boolean,
): FusionResult {
  const trueIdx = sample.tier === 'Tier A' ? 0 : sample.tier === 'Tier B' ? 1 : 2;
  const logits: [number, number, number] = [0, 0, 0];

  if (acousticEnabled && ultrasoundEnabled) {
    // Complementary fused signal: highest separation on synthetic data
    logits[trueIdx] = 2.15;
    logits[(trueIdx + 1) % 3] = 0.15;
    logits[(trueIdx + 2) % 3] = -0.75;
    if (sample.tier === 'Tier B') {
      logits[0] = 0.25 + (sample.fatPct - 18) * 0.03;
      logits[2] = -0.15 - (sample.textureScore - 0.55) * 0.9;
    }
  } else if (acousticEnabled) {
    logits[trueIdx] = 1.15;
    logits[(trueIdx + 1) % 3] = 0.45;
    logits[(trueIdx + 2) % 3] = 0.05;
  } else if (ultrasoundEnabled) {
    logits[trueIdx] = 1.48;
    logits[(trueIdx + 1) % 3] = 0.32;
    logits[(trueIdx + 2) % 3] = -0.25;
  } else {
    // Neither available: prior-like uniform uncertainty
    logits[0] = 0.06;
    logits[1] = 0.09;
    logits[2] = 0.02;
  }

  const [pA, pB, pC] = softmax(logits);
  const probs: Record<QualityTier, number> = {
    'Tier A': Number((pA * 100).toFixed(1)),
    'Tier B': Number((pB * 100).toFixed(1)),
    'Tier C': Number((pC * 100).toFixed(1)),
  };

  const ordered: [QualityTier, number][] = [
    ['Tier A', probs['Tier A']],
    ['Tier B', probs['Tier B']],
    ['Tier C', probs['Tier C']],
  ];
  ordered.sort((a, b) => b[1] - a[1]);

  const entropy = -[pA, pB, pC].reduce((acc, p) => acc + (p > 0 ? p * Math.log2(p) : 0), 0);
  const label =
    acousticEnabled && ultrasoundEnabled
      ? 'Both Active [1, 1]'
      : acousticEnabled
        ? 'Acoustic Only [1, 0]'
        : ultrasoundEnabled
          ? 'Ultrasound Only [0, 1]'
          : 'Neither Available [0, 0]';

  return {
    acousticEnabled,
    ultrasoundEnabled,
    label,
    probs,
    predicted: ordered[0][0],
    confidence: ordered[0][1],
    entropy: Number(entropy.toFixed(2)),
  };
}

// 14-Step Multi-Agent RL Queue Simulation (IPPO vs MAPPO)
// IMPORTANT: Uses digital-twin perishability profiles, NOT predicted AI quality tiers.
export function runBusinessSimulation(samples: VirtualSample[], seed: number): {
  ippo: AgentPolicyRun;
  mappo: AgentPolicyRun;
} {
  const simulate = (policy: 'IPPO' | 'MAPPO'): AgentPolicyRun => {
    const rng = createRng(seed + (policy === 'IPPO' ? 401 : 809));
    let queue = 16;
    let cumReward = 0;
    const steps: AgentStepMetric[] = [];
    let tServed = 0;
    let tWaste = 0;
    let tCost = 0;
    let tUnmet = 0;

    for (let step = 1; step <= 14; step++) {
      // Pull a perishability profile slice from the digital twin samples
      const slice = samples.slice((step - 1) * 14, step * 14);
      const avgPerish = slice.reduce((a, s) => a + s.perishability, 0) / Math.max(1, slice.length);
      const arrivals = Math.round(9 + Math.sin(step * 0.65) * 3.5 + rng() * 3.5);
      queue += arrivals;

      // MAPPO coordinates Planner & Budget decisions using joint state information;
      // IPPO makes noisier, independent value estimates resulting in occasional over/under-cooling.
      const isCoordinated = policy === 'MAPPO';
      const staffLevel = isCoordinated
        ? Math.min(5, Math.max(2, Math.round(queue / 6.2)))
        : Math.min(5, Math.max(2, Math.round(queue / 6.8 + (rng() - 0.5) * 1.4)));
      const coolingLevel = isCoordinated
        ? Math.min(5, Math.max(2, Math.round(avgPerish * 5.2 + (queue > 20 ? 1 : 0))))
        : Math.min(5, Math.max(1, Math.round(avgPerish * 4.4 + (rng() - 0.5) * 1.8)));

      const capacity = staffLevel * 3.4 + (isCoordinated ? 1.1 : 0);
      const served = Math.min(queue, Math.round(capacity));
      queue -= served;

      const decayRate = Math.max(0.03, avgPerish * 0.34 - coolingLevel * 0.044);
      const waste = Math.min(queue, Math.max(0, Math.round(queue * decayRate + (isCoordinated ? 0 : rng() * 0.8))));
      queue -= waste;

      const unmet = Math.max(0, queue - (isCoordinated ? 12 : 10));
      const cost = Number((staffLevel * 18 + coolingLevel * 11 + (isCoordinated ? 4 : 6)).toFixed(1));
      const reward = Number((served * 3.8 - waste * 7.2 - cost * 0.22 - unmet * 2.1).toFixed(2));
      cumReward = Number((cumReward + reward).toFixed(2));

      tServed += served;
      tWaste += waste;
      tCost = Number((tCost + cost).toFixed(1));
      tUnmet += unmet;

      steps.push({
        step,
        queueSize: queue,
        served,
        waste,
        cost,
        unmet,
        coolingLevel,
        staffLevel,
        reward,
        cumReward,
      });
    }

    return {
      policy,
      steps,
      totals: {
        served: tServed,
        waste: tWaste,
        cost: tCost,
        unmet: tUnmet,
        totalReward: cumReward,
      },
    };
  };

  return {
    ippo: simulate('IPPO'),
    mappo: simulate('MAPPO'),
  };
}
