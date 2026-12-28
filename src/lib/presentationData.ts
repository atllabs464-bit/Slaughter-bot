export type CameraPresetId =
  | 'overview'
  | 'robot'
  | 'blade'
  | 'raspberry'
  | 'sensors'
  | 'twin'
  | 'conveyor'
  | 'packaging'
  | 'top';

export type InspectableId =
  | 'robotArm'
  | 'blade'
  | 'raspberryPi'
  | 'sensorRig'
  | 'digitalTwin'
  | 'controlBay'
  | 'conveyor'
  | 'packaging';

export interface ComponentSpec {
  id: InspectableId;
  title: string;
  role: string;
  camera: CameraPresetId;
  details: string[];
  caveat: string;
}

export const COMPONENT_SPECS: Record<InspectableId, ComponentSpec> = {
  robotArm: {
    id: 'robotArm',
    title: '6-Axis Articulated Robotic Arm',
    role: 'Exhibition kinematic visualization',
    camera: 'robot',
    details: [
      'Composite multi-link chassis: base turret, shoulder yoke, dual servo actuators, forearm beam, cable conduit, and wrist flange.',
      'Smoothly animates inspection positioning sweeps and exploded-view assembly separation.',
      'Models how an affordable SME cell could align an end-effector relative to a sample platen.',
    ],
    caveat: 'Software visualization only — not connected to physical motors or live PLC control.',
  },
  blade: {
    id: 'blade',
    title: 'Precision Cutting Blade Assembly',
    role: 'Stationary or demo-sweep toolhead',
    camera: 'blade',
    details: [
      'Beveled stainless-steel profile with anodized safety guard, bolster collar, and wrist mounting flange.',
      'Use the dock toggle to switch between Locked Safe Display and Reciprocating Demo Sweep.',
      'Anisotropic brushed-metal shading reveals blade bevel angle and clearance above the sample bed.',
    ],
    caveat: 'In the original Slaughterbot exhibition the blade is a separate stationary prop with zero machine-control linkage.',
  },
  raspberryPi: {
    id: 'raspberryPi',
    title: 'Raspberry Pi 5 Edge Compute Node',
    role: 'Low-cost local inference host concept',
    camera: 'raspberry',
    details: [
      'Quad-core ARM SBC modeled with green PCB silkscreen, Broadcom SoC shield, active finned heatsink fan, 40-pin GPIO array, dual micro-HDMI, USB 3.0, and Ethernet ports.',
      'CSI camera ribbon cable routes directly toward the optical sensor gantry.',
      'Paired with an auxiliary 24V power supply and servo driver board on the workbench.',
    ],
    caveat: 'Representative low-cost prototype BOM (~$80 SBC). Industrial deployments require IP69K washdown enclosures.',
  },
  sensorRig: {
    id: 'sensorRig',
    title: 'Multimodal Sensor Gantry',
    role: 'RGB · Ultrasound · Acoustic concept',
    camera: 'sensors',
    details: [
      'RGB camera lens captures surface appearance for MobileNetV3-Small classification and Tiny U-Net segmentation.',
      'Simulated B-mode ultrasound probe emits a sweeping visual scan fan representing internal echo sampling.',
      'Acoustic resonance microphone capsule illustrates capturing waveform features for the 12-feature acoustic branch.',
    ],
    caveat: 'No real camera, microphone, or ultrasound transducer is wired to this browser simulation.',
  },
  digitalTwin: {
    id: 'digitalTwin',
    title: '3D Tissue Digital Twin (24 × 24 × 18)',
    role: '10,368-voxel virtual sample grid',
    camera: 'twin',
    details: [
      'Generated live from the selected synthetic sheep or goat record using seeded 3D noise.',
      'Color map: Crimson = Lean tissue, Amber = Fat & marbling, Cream = Fascia.',
      'Drag the Depth Layer slider (1–18) to inspect internal slices beneath the surface.',
    ],
    caveat: 'Illustrative geometry driven by mathematical assumptions — not a medical or laboratory scan.',
  },
  controlBay: {
    id: 'controlBay',
    title: 'Power Supply & Stepper Driver Bay',
    role: 'Benchtop actuation electronics',
    camera: 'raspberry',
    details: [
      'Houses the conceptual 24V DC regulated supply, heatsink driver rails, and emergency stop mushroom button.',
      'Separates logic-level Raspberry Pi wiring from higher-current actuator feeds.',
    ],
    caveat: 'Conceptual layout showing how prototype wiring separates low-voltage compute from power electronics.',
  },
  conveyor: {
    id: 'conveyor',
    title: 'Food-Grade Infeed & Outfeed Conveyor',
    role: 'Continuous inline tray transport',
    camera: 'conveyor',
    details: [
      'Scrolling polyurethane cleated belt with stainless side guide rails, crowned end rollers, drive motor, and floor-leveled steel legs.',
      'Carries raw meat trays beneath the optical check-weigher scan curtain toward heat sealing.',
      'Connects downstream to an angled gravity roller accumulation ramp.',
    ],
    caveat: 'Visualized flow concept — no physical drive motor or PLC belt encoder is attached.',
  },
  packaging: {
    id: 'packaging',
    title: 'Tray-Seal & Film-Wrap Packaging Unit',
    role: 'Automated sealing & thermal labeling',
    camera: 'packaging',
    details: [
      'Features clear film supply roll, take-up rewind reel, polycarbonate safety shields, and plunging heat-seal platen.',
      'Inline thermal label applicator applies synthetic grade & QR labels downstream of the sealing head.',
      'Watch trays transition from open raw cuts to clear-sealed, labeled MAP packages.',
    ],
    caveat: 'Conceptual exhibition animation demonstrating end-to-end cell flow.',
  },
};

export interface TourStop {
  camera: CameraPresetId;
  focus: InspectableId;
  title: string;
  caption: string;
}

export const TOUR_STOPS: TourStop[] = [
  {
    camera: 'overview',
    focus: 'digitalTwin',
    title: '1. Complete Exhibition Cell',
    caption:
      'Slaughterbot 3.1 unites synthetic data, multimodal AI, a 3D tissue digital twin, low-cost edge hardware concepts, and two RL business agents in one offline simulation.',
  },
  {
    camera: 'twin',
    focus: 'digitalTwin',
    title: '2. 3D Tissue Digital Twin',
    caption:
      'A 24 × 24 × 18 grid holds 10,368 virtual tissue voxels: lean tissue in crimson, marbling fat in amber, and fascia bands in cream. Slide depth to slice inward.',
  },
  {
    camera: 'sensors',
    focus: 'sensorRig',
    title: '3. Multimodal Sensor Rig',
    caption:
      'Surface RGB feeds MobileNetV3-Small and Tiny U-Net. Simulated ultrasound echoes and acoustic resonance signals feed a fused bimodal network.',
  },
  {
    camera: 'raspberry',
    focus: 'raspberryPi',
    title: '4. Affordable Edge Compute',
    caption:
      'Modeling a Raspberry Pi 5 with heatsink fan, 40-pin GPIO, and CSI ribbon shows the core affordability edge versus six-figure proprietary industrial vision racks.',
  },
  {
    camera: 'robot',
    focus: 'robotArm',
    title: '5. Articulated Robotic Arm',
    caption:
      'The 6-axis kinematic visualization demonstrates cell reach and alignment geometry around the specimen turntable, with zero live physical machine control.',
  },
  {
    camera: 'blade',
    focus: 'blade',
    title: '6. Blade Assembly & Safety Lock',
    caption:
      'The beveled stainless blade visualizes tool geometry and guard clearance. Toggle Blade Demo or switch to Working Principle for the full 10-step breakdown.',
  },
  {
    camera: 'conveyor',
    focus: 'conveyor',
    title: '7. Inline Conveyor & Check Arch',
    caption:
      'Food-grade scrolling belts move sample trays left-to-right under the optical inspection curtain toward automated sealing.',
  },
  {
    camera: 'packaging',
    focus: 'packaging',
    title: '8. Tray-Seal Packaging & Labeling',
    caption:
      'The animated heat-seal platen applies taut film over each tray before the downstream thermal applicator stamps a synthetic grade label.',
  },
];

export const PIPELINE_STEPS = [
  { num: 'Step 1', title: 'Generate Virtual Samples', desc: '240 synthetic sheep & goat records, RGB, mask, ultrasound echo, and acoustic signals.' },
  { num: 'Step 2', title: 'Prepare Dataset', desc: 'Assign 3 illustrative quality tiers and perform stratified train/test splitting.' },
  { num: 'Step 3', title: 'AI Analysis', desc: 'MobileNetV3 · Tiny U-Net · Acoustic model · Ultrasound model · Fusion model.' },
  { num: 'Step 4', title: 'Digital Twin', desc: 'Render 24 × 24 × 18 = 10,368 virtual tissue voxels with interactive depth slicing.' },
  { num: 'Step 5', title: 'Business Simulation', desc: 'Planner agent + Budget agent trained with RL (IPPO vs MAPPO) over a 14-step queue.' },
  { num: 'Step 6', title: 'Results & Dashboard', desc: 'Compare model outputs, sensor ablations, and simulated business outcomes.' },
];

export interface WorkingChapter {
  number: number;
  title: string;
  subtitle: string;
  points: { heading: string; body: string }[];
  note?: string;
}

export const WORKING_CHAPTERS: WorkingChapter[] = [
  {
    number: 1,
    title: 'Synthetic Data Generation',
    subtitle: 'Creating 240 repeatable virtual sheep and goat samples with correlated properties.',
    points: [
      {
        heading: '1.1 Virtual Records',
        body: 'Generates 240 sheep and goat records by default, assigning fat composition, lean tissue, fascia, moisture-related values, drip-loss proxy, and texture indicators.',
      },
      {
        heading: '1.2 Mathematical Relationships',
        body: 'Properties are coupled through mathematical distributions (NumPy and SciPy in the notebook) rather than drawn independently, mimicking biological correlation.',
      },
      {
        heading: '1.3 Fixed Random Seed',
        body: 'Using a fixed seed makes dataset generation repeatable for fair experiment comparison. Change the seed in the exhibition toolbar to regenerate live.',
      },
      {
        heading: '1.4 Four Sensor-Like Modalities',
        body: 'Produces a synthetic RGB surface image, a pixel-level segmentation mask, a simulated grayscale B-mode ultrasound image, and a mathematically generated acoustic waveform.',
      },
    ],
  },
  {
    number: 2,
    title: 'Dataset Preparation',
    subtitle: 'Labeling illustrative quality tiers and enforcing stratified train/test separation.',
    points: [
      {
        heading: '2.1 Quality Categories',
        body: 'Each virtual sample receives one of three illustrative tiers (Tier A, Tier B, Tier C) so supervised networks can learn classification patterns.',
      },
      {
        heading: '2.2 Stratified Split',
        body: 'Splits the dataset into training and held-out test subsets stratified by quality tier so class balance is preserved when checking unseen-sample generalization.',
      },
    ],
    note: 'Generated tier labels demonstrate software workflow only — they are not expert-confirmed meat-quality grades.',
  },
  {
    number: 3,
    title: 'Visual AI — MobileNetV3-Small',
    subtitle: 'Classifying surface RGB images with a compact edge-friendly backbone.',
    points: [
      {
        heading: '3.1 RGB Input Channels',
        body: 'Receives three color channels (Red, Green, Blue) normalized into tensor format suitable for fast lightweight inference.',
      },
      {
        heading: '3.2 Hierarchical Feature Extraction',
        body: 'Early layers detect edges and color transitions, intermediate layers respond to surface textures, and deeper layers combine patterns into compact representations.',
      },
      {
        heading: '3.3 Softmax Classification',
        body: 'Outputs probability scores across Tier A, Tier B, and Tier C. The highest score becomes the predicted category.',
      },
    ],
  },
  {
    number: 4,
    title: 'Image Segmentation — Tiny U-Net',
    subtitle: 'Assigning pixel-level region labels rather than a single global category.',
    points: [
      {
        heading: '4.1 Encoder Path',
        body: 'Progressively downsamples the RGB image while extracting semantic feature maps distinguishing fat and non-fat patterns.',
      },
      {
        heading: '4.2 Decoder & Skip Connections',
        body: 'Reconstructs full spatial resolution while skip connections carry fine boundary details forward from early encoder blocks.',
      },
      {
        heading: '4.3 Mask Evaluation',
        body: 'Compares predicted segmentation masks against the synthetic generator’s known ground-truth reference mask.',
      },
    ],
  },
  {
    number: 5,
    title: 'Acoustic Intelligence',
    subtitle: 'Extracting 12 numerical characteristics from mathematically generated resonance waveforms.',
    points: [
      {
        heading: '5.1 Resonance Signal Generation',
        body: 'Simulates a damped time-amplitude waveform using mathematical resonance equations.',
      },
      {
        heading: '5.2 Twelve Extracted Features',
        body: 'Distills thousands of time-domain values into 12 compact numerical features (centroid, bandwidth, decay, Q-factor, harmonic ratio, energy, skewness, kurtosis, etc.).',
      },
      {
        heading: '5.3 Acoustic Branch Embedding',
        body: 'A compact neural network encodes those 12 features into a vector representation forwarded to the multimodal fusion head.',
      },
    ],
    note: 'Uses mathematically generated resonances, not real animal recordings or physical microphone captures.',
  },
  {
    number: 6,
    title: 'Ultrasound Intelligence',
    subtitle: 'Processing simulated grayscale B-mode echo images with a residual CNN.',
    points: [
      {
        heading: '6.1 Simulated B-Mode Input',
        body: 'Constructs grayscale echo textures representing internal speckle and tissue interface reflections.',
      },
      {
        heading: '6.2 Residual Convolutional Network',
        body: 'Skip-linked residual blocks extract deep spatial patterns from internal echo bands without vanishing gradients.',
      },
      {
        heading: '6.3 Feature Handoff',
        body: 'Encodes the echo image into a fixed-length vector paired alongside the acoustic branch inside the fusion model.',
      },
    ],
  },
  {
    number: 7,
    title: 'Multimodal Fusion',
    subtitle: 'Combining acoustic and ultrasound branches with explicit availability flags.',
    points: [
      {
        heading: '7.1 Availability Flags',
        body: 'Appends binary masks [1,1] Both, [1,0] Acoustic only, [0,1] Ultrasound only, or [0,0] Neither so the network distinguishes missing sensors from zero-valued features.',
      },
      {
        heading: '7.2 Controlled Ablation Experiment',
        body: 'Keeps the virtual sample and trained network fixed while toggling sensor flags to demonstrate how predictions degrade when an input stream is withheld.',
      },
    ],
    note: 'Demonstrates fusion architecture behavior on synthetic data; it does not prove real-world ultrasound/acoustic sensor accuracy.',
  },
  {
    number: 8,
    title: '3D Digital Twin Visualization',
    subtitle: 'Representing each virtual sample across 24 × 24 × 18 = 10,368 tissue grid positions.',
    points: [
      {
        heading: '8.1 Volumetric Voxel Grid',
        body: 'Each position in the 10,368-cell grid is assigned a simulated tissue class: Lean (red), Fat / Marbling (amber), or Fascia (cream).',
      },
      {
        heading: '8.2 Interactive Slicing & Rotation',
        body: 'Drag to orbit in 3D and slide the depth control from layer 1 to 18 to inspect internal layers invisible to a flat RGB photo.',
      },
    ],
    note: 'In the original Slaughterbot exhibition the 3D blade is a stationary visual prop unconnected to the twin. This app adds an optional safety-locked kinematic demo sweep for presentation clarity.',
  },
  {
    number: 9,
    title: 'Two AI Agents (Planner & Budget)',
    subtitle: 'Reinforcement learning across a 14-step simulated business queue balancing 4 objectives.',
    points: [
      {
        heading: '9.1 Planner & Budget Roles',
        body: 'The Planner agent handles queue workflow scheduling, while the Budget agent allocates cooling capacity, staffing, and operating expenditure.',
      },
      {
        heading: '9.2 IPPO vs MAPPO',
        body: 'Independent PPO trains separate value estimates per agent; Multi-Agent PPO uses joint training information to learn coordinated queue and resource strategies.',
      },
      {
        heading: '9.3 Shared Reward Balance',
        body: 'Optimizes Service (+), Waste (−), Cost (−), and Unmet Demand (−) simultaneously so cutting cost excessively never blinds agents to spoilage risk.',
      },
    ],
    note: 'Key boundary: the planning policies read the digital twin’s simulated perishability profiles and explicitly do NOT consume the visual or multimodal AI predicted quality tiers.',
  },
  {
    number: 10,
    title: 'Integrated Offline Dashboard',
    subtitle: 'Unifying dataset exploration, model visualizations, 3D inspection, and agent comparisons.',
    points: [
      {
        heading: '10.1 Standalone Exhibition Generator',
        body: 'This browser-based HTML exhibition mirrors the Python notebook’s mathematical assumptions with its own seeded PRNG so presenters can demonstrate every component offline.',
      },
      {
        heading: '10.2 Separate from Saved Python Runs',
        body: 'Generated browser samples are illustrative and do not replicate byte-identical Python notebook datasets or saved checkpoint weights.',
      },
    ],
  },
];

export interface ProblemItem {
  title: string;
  domain: string;
  detail: string;
  response: string;
}

export const PROBLEMS_LIST: ProblemItem[] = [
  {
    title: 'Subjective Manual Grading',
    domain: 'Quality Assessment',
    detail: 'Small processing shops rely heavily on inconsistent visual judgment to sort fat coverage, marbling, and fascia.',
    response: 'Explores lightweight MobileNetV3 classification and Tiny U-Net pixel masks for standardized repeatable grading.',
  },
  {
    title: 'Surface-Only Blind Spots',
    domain: 'Sensing',
    detail: 'Standard RGB photographs miss internal marbling distribution, tissue depth, and moisture-linked subsurface cues.',
    response: 'Combines RGB vision concepts with simulated ultrasound echo images, acoustic signals, and a 3D volumetric digital twin.',
  },
  {
    title: 'High Cold-Chain Spoilage & Drip Loss',
    domain: 'Operations',
    detail: 'Mismatching cooling energy and staff capacity against perishable incoming batches increases waste and cuts margins.',
    response: 'Simulates a 14-step queue where Planner and Budget RL agents explicitly penalize waste and unmet demand.',
  },
  {
    title: 'Six-Figure Industrial Automation Barrier',
    domain: 'Economics',
    detail: 'Commercial robotic grading and trimming lines cost $120k–$450k+, pricing out independent abattoirs, labs, and SMEs.',
    response: 'Demonstrates an open-source software + Raspberry Pi 5 edge architecture (~$250–$650 prototype kit).',
  },
  {
    title: 'Sensor Failure & Missing Inputs',
    domain: 'Reliability',
    detail: 'In humid, high-washdown environments, one sensor stream may drop out or require cleaning mid-shift.',
    response: 'Multimodal fusion incorporates explicit [1/0] availability flags to handle missing branches gracefully.',
  },
  {
    title: 'Fragmented Training & Prototype Data',
    domain: 'Research',
    detail: 'Early-stage teams rarely have access to labeled meat datasets, ultrasound labs, or industrial robotic cells.',
    response: 'Uses a seeded, reproducible synthetic generator producing all 4 modalities simultaneously for rapid software testing.',
  },
  {
    title: 'Siloed Quality vs Business Decisions',
    domain: 'Planning',
    detail: 'Vision models and operational staffing spreadsheets typically run in completely isolated silos.',
    response: 'Brings sensing analysis, 3D visualization, and RL operational trade-offs together inside one unified exhibition console.',
  },
  {
    title: 'Lack of Transparent Stakeholder Demos',
    domain: 'Communication',
    detail: 'Jupyter notebooks alone are hard for non-engineers, judges, or small business owners to inspect intuitively.',
    response: 'Packages every stage into an interactive offline 3D exhibition with live animations and honest limitations.',
  },
];

export interface LimitationItem {
  title: string;
  category: string;
  description: string;
  mitigation: string;
}

export const LIMITATIONS_LIST: LimitationItem[] = [
  {
    title: '100% Synthetic Data & Sim-to-Real Gap',
    category: 'Data Validity',
    description: 'No real sheep or goat carcasses, real cameras, microphones, or medical ultrasound scans were collected or tested.',
    mitigation: 'Results validate pipeline wiring and algorithmic behavior only. Real-world deployment requires ethically sourced, expert-labeled datasets.',
  },
  {
    title: 'Illustrative Quality Tiers (Non-Clinical)',
    category: 'Label Grounding',
    description: 'Tier A / B / C labels are derived from mathematical equations rather than certified veterinary, USDA, or AUS-MEAT inspectors.',
    mitigation: 'Replace synthetic label rules with blinded panel scores and lab-measured drip loss / Warner-Bratzler shear force.',
  },
  {
    title: 'No Live Hardware or PLC Safety Control',
    category: 'Actuation & Safety',
    description: 'The 3D robotic arm and blade are purely kinematic visualizations. No physical motors, force sensors, or emergency stops are connected.',
    mitigation: 'Real robotic cutting demands force-torque compliance, interlocked light curtains, dual-channel E-stops, and ISO 10218 risk assessment.',
  },
  {
    title: 'Food-Safety & IP69K Hygiene Hurdles',
    category: 'Compliance',
    description: 'Consumer electronics such as an exposed Raspberry Pi 5 cannot survive direct caustic washdown in food-contact zones.',
    mitigation: 'Move compute outside the splash zone or into stainless IP69K enclosures with food-grade grease, sealed cabling, and HACCP validation.',
  },
  {
    title: 'Uncoupled Vision Tiers & RL Agents',
    category: 'Architecture Boundary',
    description: 'Planner and Budget RL policies rely on digital-twin perishability profiles and do not consume the visual/multimodal AI tier predictions.',
    mitigation: 'Future iterations should study uncertainty-aware handoff where calibrated classifier confidence feeds queue prioritization.',
  },
  {
    title: 'Simplified Ultrasound & Acoustic Physics',
    category: 'Sensor Physics',
    description: 'Real acoustic impedance and B-mode ultrasound speckle vary strongly with temperature, probe coupling gel, bone proximity, and angle.',
    mitigation: 'Benchmark real piezo transducers and hydrophone/contact mic arrays across chilled and ambient tissue states.',
  },
  {
    title: 'Browser Generator ≠ Python Notebook',
    category: 'Reproducibility',
    description: 'The interactive HTML exhibition uses its own JavaScript seeded PRNG that mirrors notebook assumptions rather than replaying exact saved PyTorch outputs.',
    mitigation: 'Label exhibition metrics clearly as illustrative interactive previews alongside archived notebook experiment logs.',
  },
];

export interface CostRow {
  subsystem: string;
  enterpriseRange: string;
  prototypeEstimate: number;
  prototypeNote: string;
}

export const AFFORDABILITY_BOM: CostRow[] = [
  {
    subsystem: 'Edge Compute / Vision PC',
    enterpriseRange: '$8,000 – $22,000',
    prototypeEstimate: 80,
    prototypeNote: 'Raspberry Pi 5 (8 GB) + active heatsink',
  },
  {
    subsystem: 'RGB Inspection Camera',
    enterpriseRange: '$4,500 – $15,000',
    prototypeEstimate: 45,
    prototypeNote: 'Global-shutter / Pi Camera Module 3',
  },
  {
    subsystem: 'Acoustic Capture Array',
    enterpriseRange: '$2,500 – $8,000',
    prototypeEstimate: 25,
    prototypeNote: 'MEMS contact/USB microphone prototype',
  },
  {
    subsystem: 'Ultrasound Simulation / Entry Probe',
    enterpriseRange: '$18,000 – $65,000',
    prototypeEstimate: 0,
    prototypeNote: 'Simulated in software ($0); real probe extra',
  },
  {
    subsystem: 'Actuation & Bench Kinematics',
    enterpriseRange: '$55,000 – $220,000',
    prototypeEstimate: 210,
    prototypeNote: 'Educational servo arm kit + 24V PSU + drivers',
  },
  {
    subsystem: 'AI Software & RL Stack',
    enterpriseRange: '$25,000 – $90,000 / yr',
    prototypeEstimate: 0,
    prototypeNote: 'Open-source PyTorch, MobileNetV3, Tiny U-Net',
  },
  {
    subsystem: 'Frame, Mounts & Enclosure',
    enterpriseRange: '$10,000 – $35,000',
    prototypeEstimate: 95,
    prototypeNote: 'Aluminum extrusion rail + polycarbonate guard',
  },
];
