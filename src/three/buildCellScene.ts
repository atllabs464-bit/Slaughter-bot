import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CameraPresetId,
  InspectableId,
} from '../lib/presentationData';
import {
  GRID_X,
  GRID_Y,
  GRID_Z,
  TOTAL_VOXELS,
} from '../lib/syntheticEngine';
import {
  createBenchGridTexture,
  createBrushedSteelTexture,
  createConsoleScreenTexture,
  createContactShadowTexture,
  createRaspberryPiPcbTexture,
} from './proceduralTextures';
import { createRealisticMeat } from './realisticMeat';
import { createConveyorPackaging } from './conveyorPackaging';

export interface SceneControlState {
  playing: boolean;
  speed: number;
  bladeDemo: boolean;
  exploded: number; // 0..1
  depthLayer: number; // 1..18
  showVoxels: boolean;
  showUltrasonic: boolean;
  showAcoustic: boolean;
}

export interface CellSceneController {
  setCameraPreset: (id: CameraPresetId) => void;
  updateState: (next: Partial<SceneControlState>) => void;
  updateTissueVolume: (volume: Uint8Array) => void;
  dispose: () => void;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [6.4, 4.3, 8.2], target: [0.35, 0.95, 0.55] },
  robot: { pos: [-3.9, 2.7, 3.3], target: [-1.85, 1.45, 0.05] },
  blade: { pos: [-1.35, 2.05, 2.15], target: [-0.85, 1.55, 0.05] },
  raspberry: { pos: [3.2, 2.15, 2.75], target: [2.35, 1.02, 0.35] },
  sensors: { pos: [0.85, 3.15, 3.6], target: [0.05, 1.95, -0.05] },
  twin: { pos: [1.35, 1.95, 2.45], target: [0.05, 1.05, 0.05] },
  conveyor: { pos: [-0.45, 2.55, 5.9], target: [0.25, 0.85, 2.22] },
  packaging: { pos: [3.55, 2.35, 4.85], target: [2.25, 1.15, 2.22] },
  top: { pos: [0.2, 10.6, 0.9], target: [0.2, 0.6, 0.6] },
};

// Pre-allocated zero-GC helpers
const _mat4 = new THREE.Matrix4();
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _mouse = new THREE.Vector2();

const TISSUE_COLORS = {
  lean: new THREE.Color('#b6353e'),
  fat: new THREE.Color('#e5b254'),
  fascia: new THREE.Color('#f1e6d2'),
};

function detectSoftwareGl(): boolean {
  const testCanvas = document.createElement('canvas');
  const gl = testCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function createCellScene(
  container: HTMLDivElement,
  initialVolume: Uint8Array,
  initialState: SceneControlState,
  onSelectComponent: (id: InspectableId | null) => void,
  onContextEvent?: (lost: boolean) => void,
): CellSceneController {
  const isSoftwareGl = detectSoftwareGl();

  const state: SceneControlState = { ...initialState };
  let currentVolume = initialVolume;
  let currentExploded = state.exploded;
  let disposed = false;
  let frameId = 0;

  // Scene & atmospheric depth
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0e141d');
  scene.fog = new THREE.FogExp2('#0e141d', 0.042);

  // Camera
  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
  camera.position.set(...CAMERA_PRESETS.overview.pos);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const onLost = (e: Event) => {
    e.preventDefault();
    onContextEvent?.(true);
  };
  const onRestored = () => {
    onContextEvent?.(false);
  };
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  renderer.domElement.addEventListener('webglcontextrestored', onRestored);

  // Studio environment reflections (PMREM + RoomEnvironment)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Controls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA_PRESETS.overview.target);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minDistance = 1.8;
  controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.update();

  // Smooth camera transition target
  let camTransition: {
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } | null = null;

  controls.addEventListener('start', () => {
    camTransition = null;
  });

  // Lighting rig (warm key + cool hemisphere + cool rim + softboxes)
  const hemiLight = new THREE.HemisphereLight('#c4d8f2', '#1a202c', 0.9);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff2dc', 2.15);
  keyLight.position.set(5.5, 7.5, 4.8);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -5.5;
  keyLight.shadow.camera.right = 5.5;
  keyLight.shadow.camera.top = 5.5;
  keyLight.shadow.camera.bottom = -5.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.95);
  rimLight.position.set(-5.0, 4.2, -5.5);
  scene.add(rimLight);

  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const softboxA = new THREE.RectAreaLight('#dbeafe', 2.8, 5.5, 2.2);
    softboxA.position.set(-2.5, 4.6, 2.5);
    softboxA.lookAt(0, 1.0, 0);
    scene.add(softboxA);

    const softboxB = new THREE.RectAreaLight('#fef3c7', 2.1, 4.5, 1.8);
    softboxB.position.set(3.2, 4.0, -2.5);
    softboxB.lookAt(0.5, 1.0, 0);
    scene.add(softboxB);
  }

  // Procedural textures
  const brushedSteelTex = createBrushedSteelTexture(renderer);
  const benchGridTex = createBenchGridTexture(renderer);
  const rpiPcbTex = createRaspberryPiPcbTexture(renderer);
  const monitorTex = createConsoleScreenTexture(renderer);
  const contactShadowTex = createContactShadowTexture();

  // Shared PBR Materials (calibrated roughness/metalness contrast)
  const mats = {
    floor: new THREE.MeshStandardMaterial({ color: '#111722', roughness: 0.92, metalness: 0.06 }),
    benchTop: new THREE.MeshStandardMaterial({ map: benchGridTex, roughness: 0.56, metalness: 0.35 }),
    benchFrame: new THREE.MeshStandardMaterial({ color: '#2b3441', roughness: 0.42, metalness: 0.72 }),
    aluminum: new THREE.MeshStandardMaterial({ color: '#9aa4b2', roughness: 0.34, metalness: 0.86 }),
    darkAnodized: new THREE.MeshStandardMaterial({ color: '#202630', roughness: 0.38, metalness: 0.68 }),
    accentAmber: new THREE.MeshStandardMaterial({ color: '#d98a16', roughness: 0.36, metalness: 0.38 }),
    accentCyan: new THREE.MeshStandardMaterial({ color: '#0891b2', roughness: 0.32, metalness: 0.45 }),
    rubberCable: new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.86, metalness: 0.05 }),
    steelBlade: new THREE.MeshPhysicalMaterial({
      color: '#e5e9ee',
      map: brushedSteelTex,
      metalness: 0.96,
      roughness: 0.16,
      anisotropy: 0.8,
      anisotropyRotation: Math.PI / 6,
    }),
    chrome: new THREE.MeshPhysicalMaterial({
      color: '#dce3ea',
      metalness: 0.98,
      roughness: 0.12,
    }),
    gold: new THREE.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.92, roughness: 0.24 }),
    pcbGreen: new THREE.MeshStandardMaterial({ map: rpiPcbTex, roughness: 0.42, metalness: 0.12 }),
    chipBlack: new THREE.MeshStandardMaterial({ color: '#181b20', roughness: 0.55, metalness: 0.2 }),
    polyGlass: new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.28,
      roughness: 0.1,
      metalness: 0.05,
      depthWrite: false,
      clearcoat: 1.0,
    }),
    lensGlass: new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      metalness: 0.15,
      roughness: 0.06,
      clearcoat: 1.0,
      reflectivity: 1.0,
    }),
    redButton: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.1 }),
    ledGreen: new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 1.4 }),
    ledAmber: new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 1.2 }),
    ledCyan: new THREE.MeshStandardMaterial({ color: '#06b6d4', emissive: '#0891b2', emissiveIntensity: 1.3 }),
    voxelMat: new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.04 }),
    monitorScreen: new THREE.MeshStandardMaterial({
      map: monitorTex,
      emissive: '#ffffff',
      emissiveMap: monitorTex,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
  };

  // Floor plane + subtle grid
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const floorGrid = new THREE.GridHelper(32, 32, '#243044', '#161f2e');
  floorGrid.position.y = 0.01;
  (floorGrid.material as THREE.Material).polygonOffset = true;
  (floorGrid.material as THREE.Material).polygonOffsetFactor = -1;
  scene.add(floorGrid);

  // Soft contact shadow under workbench
  const benchShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 5.4),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.72 }),
  );
  benchShadow.rotation.x = -Math.PI / 2;
  benchShadow.position.y = 0.02;
  scene.add(benchShadow);

  // =========================================================================
  // 1. PRECISION INDUSTRIAL EXHIBITION WORKBENCH (grounded flush at y = 0)
  // =========================================================================
  const benchGroup = new THREE.Group();
  const benchTopY = 0.72;
  const tableSlab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 3.6), mats.benchTop);
  tableSlab.position.set(0.25, benchTopY - 0.07, 0);
  tableSlab.receiveShadow = true;
  tableSlab.castShadow = true;
  benchGroup.add(tableSlab);

  // Aluminum bevel apron trim
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(7.26, 0.06, 0.04), mats.aluminum);
  trimFront.position.set(0.25, benchTopY - 0.04, 1.81);
  benchGroup.add(trimFront);
  const trimBack = trimFront.clone();
  trimBack.position.z = -1.81;
  benchGroup.add(trimBack);

  // Four legs + rubber leveling feet
  const legPositions: [number, number][] = [
    [-3.1, 1.55],
    [3.6, 1.55],
    [-3.1, -1.55],
    [3.6, -1.55],
  ];
  for (const [lx, lz] of legPositions) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 16), mats.rubberCable);
    foot.position.set(lx, 0.025, lz);
    foot.receiveShadow = true;
    benchGroup.add(foot);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, benchTopY - 0.19, 0.14), mats.benchFrame);
    leg.position.set(lx, (benchTopY - 0.19) / 2 + 0.05, lz);
    leg.castShadow = true;
    benchGroup.add(leg);
  }

  // Lower crossbeams
  const lowerBarF = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.08, 0.08), mats.benchFrame);
  lowerBarF.position.set(0.25, 0.22, 1.55);
  benchGroup.add(lowerBarF);
  const lowerBarB = lowerBarF.clone();
  lowerBarB.position.z = -1.55;
  benchGroup.add(lowerBarB);

  // Subtle rear exhibition status monitor mounted on back edge
  const monPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.05, 16), mats.darkAnodized);
  monPost.position.set(2.55, benchTopY + 0.525, -1.42);
  benchGroup.add(monPost);
  const monBezel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.78, 0.07), mats.darkAnodized);
  monBezel.position.set(2.55, benchTopY + 1.08, -1.36);
  monBezel.rotation.x = 0.08;
  benchGroup.add(monBezel);
  const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.66), mats.monitorScreen);
  monScreen.position.set(2.55, benchTopY + 1.08, -1.32);
  monScreen.rotation.x = 0.08;
  benchGroup.add(monScreen);

  scene.add(benchGroup);

  // Raycast click targets helper
  const clickables: THREE.Object3D[] = [];
  function registerClickable(targetId: InspectableId, mesh: THREE.Object3D) {
    mesh.userData.inspectId = targetId;
    clickables.push(mesh);
  }

  // =========================================================================
  // 2. 6-AXIS ARTICULATED ROBOTIC ARM + BEVELED BLADE ASSEMBLY
  // =========================================================================
  const robotRoot = new THREE.Group();
  robotRoot.position.set(-2.1, benchTopY, 0.05);
  scene.add(robotRoot);

  // Heavy circular bolted pedestal base
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.08, 32), mats.darkAnodized);
  basePlate.position.y = 0.04;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  robotRoot.add(basePlate);

  // Instanced bolts on robot base flange
  const boltGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.03, 6);
  const boltInst = new THREE.InstancedMesh(boltGeo, mats.chrome, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    _vec3.set(Math.cos(a) * 0.49, 0.09, Math.sin(a) * 0.49);
    _mat4.makeTranslation(_vec3.x, _vec3.y, _vec3.z);
    boltInst.setMatrixAt(i, _mat4);
  }
  boltInst.computeBoundingSphere();
  robotRoot.add(boltInst);

  // Waist turret (J1 yaw)
  const j1Waist = new THREE.Group();
  j1Waist.position.y = 0.08;
  robotRoot.add(j1Waist);

  const waistDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.28, 28), mats.aluminum);
  waistDrum.position.y = 0.14;
  waistDrum.castShadow = true;
  j1Waist.add(waistDrum);

  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.022, 12, 32), mats.accentAmber);
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.y = 0.26;
  j1Waist.add(waistRing);

  // Shoulder yoke cheeks
  const yokeBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.48), mats.darkAnodized);
  yokeBase.position.y = 0.34;
  yokeBase.castShadow = true;
  j1Waist.add(yokeBase);

  const cheekGeo = new THREE.BoxGeometry(0.32, 0.38, 0.08);
  const cheekL = new THREE.Mesh(cheekGeo, mats.darkAnodized);
  cheekL.position.set(0, 0.54, 0.19);
  cheekL.castShadow = true;
  j1Waist.add(cheekL);
  const cheekR = cheekL.clone();
  cheekR.position.z = -0.19;
  j1Waist.add(cheekR);

  // Shoulder servo cylinder housing
  const shoulderMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.54, 24), mats.aluminum);
  shoulderMotor.rotation.x = Math.PI / 2;
  shoulderMotor.position.set(0, 0.62, 0);
  shoulderMotor.castShadow = true;
  j1Waist.add(shoulderMotor);

  // J2 Shoulder Pivot + Beveled Extruded Lower Arm
  const j2Shoulder = new THREE.Group();
  j2Shoulder.position.set(0, 0.62, 0);
  j1Waist.add(j2Shoulder);

  const lowerArmShape = new THREE.Shape();
  lowerArmShape.moveTo(-0.14, -0.06);
  lowerArmShape.lineTo(0.14, -0.06);
  lowerArmShape.lineTo(0.10, 1.18);
  lowerArmShape.lineTo(-0.10, 1.18);
  lowerArmShape.closePath();
  const lowerArmGeo = new THREE.ExtrudeGeometry(lowerArmShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  lowerArmGeo.translate(0, 0, -0.09);
  const lowerArmMesh = new THREE.Mesh(lowerArmGeo, mats.aluminum);
  lowerArmMesh.castShadow = true;
  j2Shoulder.add(lowerArmMesh);

  // Dark side accent inlay on lower arm
  const armInlay = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.88, 0.25), mats.darkAnodized);
  armInlay.position.set(0, 0.58, 0);
  j2Shoulder.add(armInlay);

  // Hydraulic damper strut accent
  const damperCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.62, 16), mats.accentAmber);
  damperCyl.position.set(-0.16, 0.34, 0);
  damperCyl.rotation.z = 0.08;
  j2Shoulder.add(damperCyl);
  const damperRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 12), mats.chrome);
  damperRod.position.set(-0.19, 0.72, 0);
  damperRod.rotation.z = 0.08;
  j2Shoulder.add(damperRod);

  // Curved flexible cable conduit along lower arm
  const conduitCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.05, 0.16),
    new THREE.Vector3(-0.22, 0.45, 0.22),
    new THREE.Vector3(-0.16, 0.92, 0.18),
    new THREE.Vector3(0.0, 1.15, 0.15),
  ]);
  const conduitMesh1 = new THREE.Mesh(new THREE.TubeGeometry(conduitCurve1, 20, 0.024, 10, false), mats.rubberCable);
  j2Shoulder.add(conduitMesh1);

  // J3 Elbow Joint
  const j3Elbow = new THREE.Group();
  j3Elbow.position.set(0, 1.16, 0);
  j2Shoulder.add(j3Elbow);

  const elbowHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.34, 24), mats.darkAnodized);
  elbowHousing.rotation.x = Math.PI / 2;
  elbowHousing.castShadow = true;
  j3Elbow.add(elbowHousing);

  const elbowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.37, 20), mats.accentAmber);
  elbowCap.rotation.x = Math.PI / 2;
  j3Elbow.add(elbowCap);

  // Forearm boom extending toward digital twin
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.105, 1.05, 20), mats.aluminum);
  forearm.rotation.z = -Math.PI / 2;
  forearm.position.set(0.54, 0, 0);
  forearm.castShadow = true;
  j3Elbow.add(forearm);

  const forearmCollar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.21), mats.darkAnodized);
  forearmCollar.position.set(0.22, 0, 0);
  j3Elbow.add(forearmCollar);

  // J4/J5 Wrist Gimbal
  const j4Wrist = new THREE.Group();
  j4Wrist.position.set(1.06, 0, 0);
  j3Elbow.add(j4Wrist);

  const wristJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.21, 18), mats.darkAnodized);
  wristJoint.rotation.x = Math.PI / 2;
  j4Wrist.add(wristJoint);

  // Exploded-view Blade End-Effector Assembly
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0.18, -0.02, 0);
  j4Wrist.add(bladeGroup);

  const toolFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 20), mats.chrome);
  toolFlange.rotation.z = Math.PI / 2;
  bladeGroup.add(toolFlange);

  const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), mats.darkAnodized);
  bolster.position.set(0.10, 0, 0);
  bladeGroup.add(bolster);

  // Safety guard cowl
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.14), mats.accentAmber);
  guard.position.set(0.32, 0.068, 0);
  guard.castShadow = true;
  bladeGroup.add(guard);

  // Beveled precision stainless cutting blade (ExtrudeGeometry)
  const bladeProfile = new THREE.Shape();
  bladeProfile.moveTo(0, 0.052);
  bladeProfile.lineTo(0.48, 0.048);
  bladeProfile.quadraticCurveTo(0.58, 0.03, 0.62, -0.035);
  bladeProfile.quadraticCurveTo(0.48, -0.105, 0.0, -0.088);
  bladeProfile.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeProfile, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  bladeGeo.translate(0.14, 0, -0.006);
  const bladeMesh = new THREE.Mesh(bladeGeo, mats.steelBlade);
  bladeMesh.castShadow = true;
  bladeGroup.add(bladeMesh);

  // Register clickable proxies for Robot Arm & Blade
  const armProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.0, 0.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  armProxy.position.set(-0.05, 1.0, 0);
  robotRoot.add(armProxy);
  registerClickable('robotArm', armProxy);

  const bladeProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.35, 0.3),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  bladeProxy.position.set(0.38, 0, 0);
  bladeGroup.add(bladeProxy);
  registerClickable('blade', bladeProxy);

  // Initial arm pose
  j2Shoulder.rotation.z = -0.35;
  j3Elbow.rotation.z = 0.28;
  j4Wrist.rotation.z = -0.42;

  // =========================================================================
  // 3. 3D TISSUE DIGITAL TWIN (24 × 24 × 18 = 10,368 VOXELS via InstancedMesh)
  // =========================================================================
  const twinRoot = new THREE.Group();
  twinRoot.position.set(0.05, benchTopY, 0.05);
  scene.add(twinRoot);

  // Brushed stainless rotary turntable platter
  const platterBase = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.04, 0.09, 40), mats.darkAnodized);
  platterBase.position.y = 0.045;
  platterBase.castShadow = true;
  platterBase.receiveShadow = true;
  twinRoot.add(platterBase);

  const platterTop = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.88, 0.04, 40), mats.aluminum);
  platterTop.position.y = 0.11;
  platterTop.receiveShadow = true;
  twinRoot.add(platterTop);

  // Calibrated ring around specimen
  const twinRing = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.012, 10, 48), mats.accentCyan);
  twinRing.rotation.x = Math.PI / 2;
  twinRing.position.y = 0.132;
  twinRoot.add(twinRing);

  const specimenHolder = new THREE.Group();
  specimenHolder.position.y = 0.56;
  twinRoot.add(specimenHolder);

  const voxelSize = 0.044;
  const voxelGeo = new THREE.BoxGeometry(voxelSize * 0.94, voxelSize * 0.94, voxelSize * 0.94);
  const voxelMesh = new THREE.InstancedMesh(voxelGeo, mats.voxelMat, TOTAL_VOXELS);
  voxelMesh.castShadow = !isSoftwareGl;
  voxelMesh.receiveShadow = !isSoftwareGl;
  voxelMesh.visible = state.showVoxels;
  specimenHolder.add(voxelMesh);

  // Realistic sculpted marbled lamb/goat loin cut driven by the active volume slice
  const realisticMeat = createRealisticMeat(renderer);
  realisticMeat.setVisible(!state.showVoxels);
  realisticMeat.updateSlice(currentVolume, state.depthLayer);
  specimenHolder.add(realisticMeat.group);

  function rebuildTissueInstances() {
    const activeZ = state.depthLayer;
    let instanceIdx = 0;

    for (let z = 0; z < GRID_Z; z++) {
      const visibleLayer = z < activeZ;
      for (let y = 0; y < GRID_Y; y++) {
        const ny = (y - (GRID_Y - 1) / 2) / ((GRID_Y - 1) / 2);
        for (let x = 0; x < GRID_X; x++) {
          const nx = (x - (GRID_X - 1) / 2) / ((GRID_X - 1) / 2);
          const nz = (z - (GRID_Z - 1) / 2) / ((GRID_Z - 1) / 2);
          // Organic elliptical cross-section silhouette
          const dist = nx * nx * 0.95 + ny * ny * 1.12 + nz * nz * 0.25;
          const insideShape = dist <= 1.04;

          if (visibleLayer && insideShape) {
            const px = (x - (GRID_X - 1) / 2) * voxelSize;
            const py = (y - (GRID_Y - 1) / 2) * voxelSize;
            const pz = (z - (GRID_Z - 1) / 2) * voxelSize;
            _vec3.set(px, py, pz);
            // Highlight active slice front face slightly
            const s = z === activeZ - 1 ? 1.03 : 0.98;
            _scale.set(s, s, s);
            _mat4.compose(_vec3, _quat, _scale);
            voxelMesh.setMatrixAt(instanceIdx, _mat4);

            const cls = currentVolume[instanceIdx];
            if (cls === 1) _color.copy(TISSUE_COLORS.fat);
            else if (cls === 2) _color.copy(TISSUE_COLORS.fascia);
            else _color.copy(TISSUE_COLORS.lean);

            // Subtle slice depth shading
            const tint = 0.88 + (z / GRID_Z) * 0.16;
            _color.multiplyScalar(tint);
            voxelMesh.setColorAt(instanceIdx, _color);
          } else {
            _vec3.set(0, -100, 0);
            _scale.set(0, 0, 0);
            _mat4.compose(_vec3, _quat, _scale);
            voxelMesh.setMatrixAt(instanceIdx, _mat4);
          }
          instanceIdx++;
        }
      }
    }
    voxelMesh.instanceMatrix.needsUpdate = true;
    if (voxelMesh.instanceColor) voxelMesh.instanceColor.needsUpdate = true;
    voxelMesh.computeBoundingSphere();
  }
  rebuildTissueInstances();

  const twinProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.1, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  twinProxy.position.y = 0.56;
  twinRoot.add(twinProxy);
  registerClickable('digitalTwin', twinProxy);

  // =========================================================================
  // 4. MULTIMODAL SENSOR GANTRY (RGB Camera · Ultrasound Probe · Acoustic Mic)
  // =========================================================================
  const gantryRoot = new THREE.Group();
  gantryRoot.position.set(0.05, benchTopY, -1.08);
  scene.add(gantryRoot);

  // Twin vertical aluminum extrusion rails
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.08, 0.11), mats.benchFrame);
  postL.position.set(-0.78, 1.04, 0);
  postL.castShadow = true;
  gantryRoot.add(postL);
  const postR = postL.clone();
  postR.position.x = 0.78;
  gantryRoot.add(postR);

  // Top crossbeam gantry
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 0.14), mats.aluminum);
  crossBeam.position.set(0, 2.06, 0);
  crossBeam.castShadow = true;
  gantryRoot.add(crossBeam);

  // Cantilever arm reaching over the Digital Twin
  const sensorHead = new THREE.Group();
  sensorHead.position.set(0, 1.92, 1.05);
  gantryRoot.add(sensorHead);

  const cantArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 1.12), mats.aluminum);
  cantArm.position.set(0, 0.12, -0.52);
  sensorHead.add(cantArm);

  // RGB Camera pod (center)
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.24), mats.darkAnodized);
  camBody.castShadow = true;
  sensorHead.add(camBody);
  const camBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.12, 24), mats.aluminum);
  camBarrel.position.y = -0.12;
  sensorHead.add(camBarrel);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.02, 20), mats.lensGlass);
  camLens.position.y = -0.18;
  sensorHead.add(camLens);
  const camRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 10, 24), mats.accentAmber);
  camRing.rotation.x = Math.PI / 2;
  camRing.position.y = -0.175;
  sensorHead.add(camRing);

  // Ultrasound B-mode transducer probe (left offset)
  const usProbe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.058, 0.26, 16), mats.accentCyan);
  usProbe.position.set(-0.34, -0.06, 0);
  usProbe.rotation.z = -0.26;
  sensorHead.add(usProbe);

  // Translucent ultrasound scan fan
  const fanGeo = new THREE.ConeGeometry(0.42, 0.72, 24, 1, true, -0.65, 1.3);
  const fanMat = new THREE.MeshBasicMaterial({
    color: '#06b6d4',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const usFan = new THREE.Mesh(fanGeo, fanMat);
  usFan.position.set(-0.24, -0.45, 0);
  usFan.rotation.z = -0.26;
  sensorHead.add(usFan);

  // Acoustic resonance microphone capsule (right offset)
  const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.22, 16), mats.darkAnodized);
  micStem.position.set(0.32, -0.04, 0.04);
  micStem.rotation.z = 0.24;
  sensorHead.add(micStem);
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 16), mats.gold);
  micHead.position.set(0.35, -0.15, 0.04);
  sensorHead.add(micHead);

  // Subtle expanding acoustic rings
  const acousticRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(0.08 + i * 0.07, 0.006, 8, 28),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.45 - i * 0.12,
        depthWrite: false,
      }),
    );
    r.rotation.x = Math.PI / 2;
    r.position.set(0.35, -0.22 - i * 0.08, 0.04);
    sensorHead.add(r);
    acousticRings.push(r);
  }

  const sensorProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.65, 0.7),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  sensorHead.add(sensorProxy);
  registerClickable('sensorRig', sensorProxy);

  // =========================================================================
  // 5. RASPBERRY PI 5 EDGE COMPUTE STATION + PSU / SERVO DRIVER BAY
  // =========================================================================
  const rpiStand = new THREE.Group();
  rpiStand.position.set(2.35, benchTopY, 0.35);
  scene.add(rpiStand);

  // Angled polycarbonate display base
  const enclosureBase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.04), mats.darkAnodized);
  enclosureBase.position.y = 0.04;
  enclosureBase.castShadow = true;
  enclosureBase.receiveShadow = true;
  rpiStand.add(enclosureBase);

  const piBoardGroup = new THREE.Group();
  piBoardGroup.position.set(-0.08, 0.22, 0.02);
  piBoardGroup.rotation.x = 0.22;
  piBoardGroup.rotation.y = -0.18;
  rpiStand.add(piBoardGroup);

  // Brass standoffs
  const standoffCoords: [number, number][] = [
    [-0.44, -0.28],
    [0.44, -0.28],
    [-0.44, 0.28],
    [0.44, 0.28],
  ];
  for (const [sx, sz] of standoffCoords) {
    const so = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10), mats.gold);
    so.position.set(sx, -0.075, sz);
    piBoardGroup.add(so);
  }

  // Green Raspberry Pi 5 PCB
  const pcbMesh = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.028, 0.68), mats.pcbGreen);
  pcbMesh.castShadow = true;
  piBoardGroup.add(pcbMesh);

  // Active aluminum finned heatsink block + spinning fan
  const heatsinkGroup = new THREE.Group();
  heatsinkGroup.position.set(-0.1, 0.055, 0.04);
  piBoardGroup.add(heatsinkGroup);

  const hsBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.28), mats.darkAnodized);
  heatsinkGroup.add(hsBase);
  for (let f = -4; f <= 4; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.06, 0.012), mats.aluminum);
    fin.position.set(0, 0.04, f * 0.028);
    heatsinkGroup.add(fin);
  }

  const fanRotor = new THREE.Group();
  fanRotor.position.set(0, 0.085, 0);
  heatsinkGroup.add(fanRotor);
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 16), mats.accentAmber);
  fanRotor.add(fanHub);
  for (let b = 0; b < 7; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.008, 0.028), mats.darkAnodized);
    const ang = (b / 7) * Math.PI * 2;
    blade.position.set(Math.cos(ang) * 0.068, 0, Math.sin(ang) * 0.068);
    blade.rotation.y = -ang + 0.35;
    fanRotor.add(blade);
  }

  // 40-pin GPIO gold header array via InstancedMesh (2 x 20)
  const pinGeo = new THREE.BoxGeometry(0.012, 0.075, 0.012);
  const gpioPins = new THREE.InstancedMesh(pinGeo, mats.gold, 40);
  let pIdx = 0;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 20; col++) {
      _vec3.set(-0.34 + col * 0.028, 0.05, -0.255 + row * 0.03);
      _mat4.makeTranslation(_vec3.x, _vec3.y, _vec3.z);
      gpioPins.setMatrixAt(pIdx++, _mat4);
    }
  }
  gpioPins.computeBoundingSphere();
  piBoardGroup.add(gpioPins);

  // Ethernet + Dual USB 3.0 metallic ports
  const ethPort = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.18), mats.chrome);
  ethPort.position.set(0.41, 0.095, 0.21);
  piBoardGroup.add(ethPort);
  const usbA = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 0.16), mats.chrome);
  usbA.position.set(0.42, 0.105, -0.02);
  piBoardGroup.add(usbA);
  const usbBlue = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.12), mats.accentCyan);
  usbBlue.position.set(0.515, 0.105, -0.02);
  piBoardGroup.add(usbBlue);
  const usbB = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 0.16), mats.chrome);
  usbB.position.set(0.42, 0.105, -0.22);
  piBoardGroup.add(usbB);

  // USB-C power & Dual micro-HDMI along front edge
  const usbcPort = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.07), mats.chrome);
  usbcPort.position.set(-0.36, 0.03, 0.32);
  piBoardGroup.add(usbcPort);
  const hdmi1 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.042, 0.07), mats.chrome);
  hdmi1.position.set(-0.18, 0.03, 0.32);
  piBoardGroup.add(hdmi1);
  const hdmi2 = hdmi1.clone();
  hdmi2.position.x = -0.06;
  piBoardGroup.add(hdmi2);

  // Static tiny LED status dots on PCB corner
  const ledPwr = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.022), mats.ledGreen);
  ledPwr.position.set(-0.46, 0.022, 0.24);
  piBoardGroup.add(ledPwr);
  const ledAct = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.022), mats.ledAmber);
  ledAct.position.set(-0.42, 0.022, 0.24);
  piBoardGroup.add(ledAct);

  // Clear protective polycarbonate dust cover (slides upward on Exploded View!)
  const piCover = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.84), mats.polyGlass);
  piCover.position.set(0, 0.17, 0);
  piCover.renderOrder = 3;
  piBoardGroup.add(piCover);

  // CSI Ribbon cable sweeping cleanly from Raspberry Pi up to sensor gantry
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.25, benchTopY + 0.25, 0.1),
    new THREE.Vector3(1.95, benchTopY + 0.62, -0.52),
    new THREE.Vector3(1.25, benchTopY + 1.48, -0.96),
    new THREE.Vector3(0.42, benchTopY + 2.02, -0.96),
  ]);
  const csiCable = new THREE.Mesh(
    new THREE.TubeGeometry(ribbonCurve, 32, 0.018, 8, false),
    mats.accentAmber,
  );
  scene.add(csiCable);

  const rpiProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 0.62, 0.96),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  rpiProxy.position.set(-0.04, 0.26, 0);
  rpiStand.add(rpiProxy);
  registerClickable('raspberryPi', rpiProxy);

  // Companion 24V PSU & Stepper Driver Bay
  const controlBay = new THREE.Group();
  controlBay.position.set(2.35, benchTopY, -0.68);
  scene.add(controlBay);

  const psuBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.62), mats.benchFrame);
  psuBox.position.y = 0.16;
  psuBox.castShadow = true;
  controlBay.add(psuBox);

  const driverRail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.42), mats.aluminum);
  driverRail.position.set(-0.12, 0.4, 0);
  controlBay.add(driverRail);

  const estopBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.22), mats.accentAmber);
  estopBase.position.set(0.32, 0.38, 0.12);
  controlBay.add(estopBase);
  const estopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.075, 20), mats.redButton);
  estopCap.position.set(0.32, 0.46, 0.12);
  controlBay.add(estopCap);

  const bayLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.025), mats.ledCyan);
  bayLed.position.set(-0.34, 0.22, 0.315);
  controlBay.add(bayLed);

  registerClickable('controlBay', psuBox);

  // =========================================================================
  // 6. INLINE CONVEYOR BELT & AUTOMATED TRAY-SEAL PACKAGING SYSTEM
  // =========================================================================
  const conveyorPkg = createConveyorPackaging(renderer, isSoftwareGl);
  scene.add(conveyorPkg.group);
  for (const t of conveyorPkg.clickTargets) {
    registerClickable(t.id, t.mesh);
  }

  // =========================================================================
  // INTERACTION: Raycast click-to-inspect (distinguish click vs orbit drag)
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  let downX = 0;
  let downY = 0;

  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(_mouse, camera);
    const hits = raycaster.intersectObjects(clickables, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.inspectId as InspectableId | undefined;
      onSelectComponent(id ?? null);
    }
  };
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  // Responsive resize
  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(container);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Software-WebGL-safe frame pacing
  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  let simTime = 0;
  let lastWall = performance.now();

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const delta = Math.min(0.05, (now - lastWall) / 1000);
    lastWall = now;

    if (state.playing) {
      simTime += delta * state.speed;
    }

    // Smooth camera preset transitions
    if (camTransition) {
      const k = 1 - Math.exp(-5.0 * delta);
      camera.position.lerp(camTransition.pos, k);
      controls.target.lerp(camTransition.target, k);
      if (
        camera.position.distanceTo(camTransition.pos) < 0.025 &&
        controls.target.distanceTo(camTransition.target) < 0.025
      ) {
        camera.position.copy(camTransition.pos);
        controls.target.copy(camTransition.target);
        camTransition = null;
      }
    }
    controls.update();

    // Smooth exploded-view separation
    currentExploded = THREE.MathUtils.damp(currentExploded, state.exploded, 5.5, delta);
    bladeGroup.position.x = 0.18 + currentExploded * 0.42;
    guard.position.y = 0.068 + currentExploded * 0.22;
    piCover.position.y = 0.17 + currentExploded * 0.52;
    heatsinkGroup.position.y = 0.055 + currentExploded * 0.28;
    sensorHead.position.y = 1.92 + currentExploded * 0.35;
    realisticMeat.setExplode(currentExploded);

    // Animated robotic arm kinematics
    if (state.bladeDemo) {
      j1Waist.rotation.y = Math.sin(simTime * 0.85) * 0.24;
      j2Shoulder.rotation.z = -0.34 + Math.sin(simTime * 1.4) * 0.09;
      j3Elbow.rotation.z = 0.26 + Math.cos(simTime * 1.4) * 0.11;
      j4Wrist.rotation.z = -0.44 + Math.sin(simTime * 2.8) * 0.14;
      bladeMesh.position.z = Math.sin(simTime * 9.5) * 0.024;
    } else {
      j1Waist.rotation.y = Math.sin(simTime * 0.42) * 0.16;
      j2Shoulder.rotation.z = -0.36 + Math.sin(simTime * 0.72) * 0.04;
      j3Elbow.rotation.z = 0.30 + Math.cos(simTime * 0.72) * 0.05;
      j4Wrist.rotation.z = -0.40;
      bladeMesh.position.z = 0;
    }

    // Digital twin gentle turntable rotation
    specimenHolder.rotation.y = simTime * 0.22;

    // Raspberry Pi cooling fan spin
    fanRotor.rotation.y += delta * (state.playing ? 12.0 * state.speed : 0);

    // Inline conveyor belts, tray movement, film reels & heat-seal platen
    conveyorPkg.update(simTime, delta, currentExploded, state.playing, state.speed);

    // Multimodal sensor fan & acoustic rings
    usFan.visible = state.showUltrasonic;
    usFan.rotation.y = Math.sin(simTime * 1.6) * 0.28;
    for (let i = 0; i < acousticRings.length; i++) {
      const ring = acousticRings[i];
      ring.visible = state.showAcoustic;
      if (state.showAcoustic) {
        const phase = (simTime * 1.15 + i * 0.33) % 1;
        ring.scale.setScalar(0.7 + phase * 1.9);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.48;
      }
    }

    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  tick();

  return {
    setCameraPreset(id: CameraPresetId) {
      const p = CAMERA_PRESETS[id];
      camTransition = {
        pos: new THREE.Vector3(...p.pos),
        target: new THREE.Vector3(...p.target),
      };
    },
    updateState(next: Partial<SceneControlState>) {
      const prevDepth = state.depthLayer;
      Object.assign(state, next);
      if (next.depthLayer !== undefined && next.depthLayer !== prevDepth) {
        rebuildTissueInstances();
        realisticMeat.updateSlice(currentVolume, state.depthLayer);
      }
      if (next.showVoxels !== undefined) {
        voxelMesh.visible = state.showVoxels;
        realisticMeat.setVisible(!state.showVoxels);
      }
    },
    updateTissueVolume(volume: Uint8Array) {
      currentVolume = volume;
      rebuildTissueInstances();
      realisticMeat.updateSlice(currentVolume, state.depthLayer);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });

      conveyorPkg.dispose();
      realisticMeat.dispose();
      brushedSteelTex.dispose();
      benchGridTex.dispose();
      rpiPcbTex.dispose();
      monitorTex.dispose();
      contactShadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
