import * as THREE from 'three';
import { GRID_X, GRID_Y, GRID_Z } from '../lib/syntheticEngine';

export interface RealisticMeatHandle {
  group: THREE.Group;
  updateSlice: (volume: Uint8Array, depthLayer: number) => void;
  setVisible: (visible: boolean) => void;
  setExplode: (amount: number) => void;
  dispose: () => void;
}

// Fast deterministic 2D hash & smooth value noise for lacy marbling & muscle fiber grain
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2(x: number, y: number, seed: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * vnoise2(x * freq, y * freq, seed + i * 31);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

// Organic lamb / goat loin roast cross-section contour (in normalized [-0.6, 0.6] units)
function sampleContourPoint(angle: number): [number, number] {
  // Asymmetric kidney/teardrop chop contour: plump dorsal eye, slight ventral curve, spine notch
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  let rx = 0.56;
  let ry = 0.44;

  // Slightly fuller dorsal top lobe
  const dorsal = Math.max(0, sinA);
  ry += dorsal * 0.08;

  // Gentle inward spine notch at bottom-left
  const spineNotch = Math.exp(-Math.pow((angle - Math.PI * 1.18) / 0.36, 2));
  rx -= spineNotch * 0.095;
  ry -= spineNotch * 0.055;

  // Natural rib tail sweep at lower-right
  const tail = Math.exp(-Math.pow((angle - Math.PI * 1.82) / 0.42, 2));
  rx += tail * 0.11;
  ry -= tail * 0.025;

  // Subtle organic lobing
  const organic =
    Math.sin(angle * 2 + 0.4) * 0.024 +
    Math.cos(angle * 3 - 0.8) * 0.014 +
    Math.sin(angle * 5 + 1.1) * 0.006;

  return [(rx + organic) * cosA, (ry + organic) * sinA];
}

// Build UV-mapped organic cap geometry matching the exact contour
function buildOrganicCapGeometry(segments = 72): THREE.BufferGeometry {
  const positions: number[] = [0, 0, 0];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const [x, y] = sampleContourPoint(a);
    // Slight fleshy dome bulge near center for specular catch
    positions.push(x, y, 0);
    uvs.push(0.5 + x / 1.38, 0.5 + y / 1.24);
  }

  // Add an inner ring for realistic gently pillowed freshly-cut surface
  const innerOffset = segments + 2;
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const [x, y] = sampleContourPoint(a);
    const ix = x * 0.58;
    const iy = y * 0.58;
    positions.push(ix, iy, 0.016);
    uvs.push(0.5 + ix / 1.38, 0.5 + iy / 1.24);
  }

  // Center fan -> inner ring
  for (let i = 0; i < segments; i++) {
    indices.push(0, innerOffset + i, innerOffset + i + 1);
  }
  // Inner ring -> outer contour
  for (let i = 0; i < segments; i++) {
    const o0 = 1 + i;
    const o1 = 1 + i + 1;
    const i0 = innerOffset + i;
    const i1 = innerOffset + i + 1;
    indices.push(i0, o0, o1);
    indices.push(i0, o1, i1);
  }

  // Set gentle pillow height on center vertex
  positions[2] = 0.024;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Build organic sculpted tubular side rind geometry (centered along Z from -0.5 to +0.5)
function buildOrganicSideGeometry(radialSegs = 72, lengthSegs = 20): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let l = 0; l <= lengthSegs; l++) {
    const v = l / lengthSegs;
    const z = v - 0.5;
    // Natural gentle longitudinal bulge & subtle twist like a real lamb loin roast
    const bulge = 1.0 + Math.sin(v * Math.PI) * 0.065;
    const twist = (v - 0.5) * 0.14;
    const shiftX = Math.sin(v * Math.PI) * 0.018;

    for (let r = 0; r <= radialSegs; r++) {
      const u = r / radialSegs;
      const a = u * Math.PI * 2 + twist;
      const [bx, by] = sampleContourPoint(a);
      // Subtle surface ripple along the fat cap / flank
      const ripple = 1.0 + (fbm2(u * 6.0, v * 3.5, 41, 2) - 0.5) * 0.055;
      positions.push(bx * bulge * ripple + shiftX, by * bulge * ripple, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let l = 0; l < lengthSegs; l++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = l * stride + r;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Smooth bilinear sample of the 24x24 tissue slice probabilities [lean, fat, fascia]
function sampleVolumeSliceWeights(
  volume: Uint8Array,
  zLayer: number,
  u: number,
  v: number,
): [number, number, number] {
  const gx = Math.max(0, Math.min(GRID_X - 1.001, u * (GRID_X - 1)));
  const gy = Math.max(0, Math.min(GRID_Y - 1.001, v * (GRID_Y - 1)));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = gx - x0;
  const ty = gy - y0;
  const offset = zLayer * GRID_X * GRID_Y;

  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;

  let lean = 0;
  let fat = 0;
  let fascia = 0;

  const add = (cls: number, w: number) => {
    if (cls === 1) fat += w;
    else if (cls === 2) fascia += w;
    else lean += w;
  };

  add(volume[offset + y0 * GRID_X + x0], w00);
  add(volume[offset + y0 * GRID_X + (x0 + 1)], w10);
  add(volume[offset + (y0 + 1) * GRID_X + x0], w01);
  add(volume[offset + (y0 + 1) * GRID_X + (x0 + 1)], w11);

  return [lean, fat, fascia];
}

export function createRealisticMeat(renderer: THREE.WebGLRenderer): RealisticMeatHandle {
  const group = new THREE.Group();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const TEX_SIZE = 384;

  // Offscreen canvases reused cleanly on depth slice changes
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = TEX_SIZE;
  albedoCanvas.height = TEX_SIZE;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(TEX_SIZE, TEX_SIZE);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = TEX_SIZE;
  bumpCanvas.height = TEX_SIZE;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(TEX_SIZE, TEX_SIZE);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = TEX_SIZE;
  roughCanvas.height = TEX_SIZE;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(TEX_SIZE, TEX_SIZE);

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = maxAniso;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.colorSpace = THREE.NoColorSpace;
  bumpTex.anisotropy = maxAniso;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.colorSpace = THREE.NoColorSpace;
  roughTex.anisotropy = maxAniso;

  // Outer fat-cap & trimmed loin side wrap texture (generated once with rich organic detail)
  const sideW = 512;
  const sideH = 256;
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = sideW;
  sideCanvas.height = sideH;
  const sideCtx = sideCanvas.getContext('2d')!;
  const sideImg = sideCtx.createImageData(sideW, sideH);

  const sideBumpCanvas = document.createElement('canvas');
  sideBumpCanvas.width = sideW;
  sideBumpCanvas.height = sideH;
  const sideBumpCtx = sideBumpCanvas.getContext('2d')!;
  const sideBumpImg = sideBumpCtx.createImageData(sideW, sideH);

  for (let py = 0; py < sideH; py++) {
    const v = py / (sideH - 1);
    for (let px = 0; px < sideW; px++) {
      const u = px / sideW;
      const angle = u * Math.PI * 2;
      const sinA = Math.sin(angle);
      const n1 = fbm2(u * 14, v * 7, 73, 4);
      const n2 = fbm2(u * 30, v * 16, 129, 3);
      const fiber = Math.sin(v * 95 + n1 * 7.5) * 0.5 + 0.5;

      // Dorsal fat cap wraps naturally over the top ~150° arc
      const fatCapMask = Math.max(0, Math.min(1, (sinA - 0.14 + (n1 - 0.5) * 0.34) * 3.8));
      // Subtle trimmed fascia web on the lean sides
      const silverSkin = Math.max(0, Math.min(1, (n1 - 0.56) * 4.5)) * (1 - fatCapMask) * 0.55;

      // Rich trimmed red lamb muscle outer bark
      let r = 132 + n1 * 38 + fiber * 16;
      let g = 28 + n1 * 18 + fiber * 8;
      let b = 34 + n1 * 18 + fiber * 8;

      // Silver-skin connective sheen blend
      r = r * (1 - silverSkin) + 218 * silverSkin;
      g = g * (1 - silverSkin) + 206 * silverSkin;
      b = b * (1 - silverSkin) + 196 * silverSkin;

      // Creamy warm subcutaneous fat rind
      const fr = 238 - n2 * 18 + (v - 0.5) * 6;
      const fg = 220 - n2 * 22;
      const fb = 186 - n2 * 28;

      r = r * (1 - fatCapMask) + fr * fatCapMask;
      g = g * (1 - fatCapMask) + fg * fatCapMask;
      b = b * (1 - fatCapMask) + fb * fatCapMask;

      // Subtle darker trimmed crease near ends
      const endShade = 0.88 + 0.12 * Math.sin(v * Math.PI);
      const idx = (py * sideW + px) * 4;
      sideImg.data[idx] = Math.min(255, Math.max(0, Math.round(r * endShade)));
      sideImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g * endShade)));
      sideImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b * endShade)));
      sideImg.data[idx + 3] = 255;

      const bh = Math.round(90 + fatCapMask * 75 + n2 * 45 + fiber * 25);
      sideBumpImg.data[idx] = bh;
      sideBumpImg.data[idx + 1] = bh;
      sideBumpImg.data[idx + 2] = bh;
      sideBumpImg.data[idx + 3] = 255;
    }
  }
  sideCtx.putImageData(sideImg, 0, 0);
  sideBumpCtx.putImageData(sideBumpImg, 0, 0);

  const sideTex = new THREE.CanvasTexture(sideCanvas);
  sideTex.colorSpace = THREE.SRGBColorSpace;
  sideTex.wrapS = THREE.RepeatWrapping;
  sideTex.anisotropy = maxAniso;

  const sideBumpTex = new THREE.CanvasTexture(sideBumpCanvas);
  sideBumpTex.colorSpace = THREE.NoColorSpace;
  sideBumpTex.wrapS = THREE.RepeatWrapping;
  sideBumpTex.anisotropy = maxAniso;

  // PBR Materials calibrated for fresh chilled moist meat
  const cutFaceMat = new THREE.MeshPhysicalMaterial({
    map: albedoTex,
    bumpMap: bumpTex,
    bumpScale: 0.018,
    roughnessMap: roughTex,
    roughness: 1.0, // Driven by roughTex (wet lean ~0.24, fat ~0.46, bone ~0.65)
    metalness: 0.02,
    clearcoat: 0.68,
    clearcoatRoughness: 0.22,
    sheen: 0.35,
    sheenColor: new THREE.Color('#e88a8c'),
    sheenRoughness: 0.45,
  });

  const outerRindMat = new THREE.MeshPhysicalMaterial({
    map: sideTex,
    bumpMap: sideBumpTex,
    bumpScale: 0.022,
    roughness: 0.44,
    metalness: 0.01,
    clearcoat: 0.52,
    clearcoatRoughness: 0.28,
    sheen: 0.28,
    sheenColor: new THREE.Color('#f5e8d0'),
  });

  // Geometries
  const sideGeo = buildOrganicSideGeometry(72, 20);
  const frontCapGeo = buildOrganicCapGeometry(72);
  const backCapGeo = buildOrganicCapGeometry(72);
  backCapGeo.rotateY(Math.PI);

  const roastGroup = new THREE.Group();
  // Ground roast naturally resting slightly tilted/settled on the stainless turntable
  const sideMesh = new THREE.Mesh(sideGeo, outerRindMat);
  sideMesh.castShadow = true;
  sideMesh.receiveShadow = true;
  roastGroup.add(sideMesh);

  const frontCapMesh = new THREE.Mesh(frontCapGeo, cutFaceMat);
  frontCapMesh.position.z = 0.5;
  frontCapMesh.castShadow = true;
  frontCapMesh.receiveShadow = true;
  roastGroup.add(frontCapMesh);

  const backCapMesh = new THREE.Mesh(backCapGeo, cutFaceMat);
  backCapMesh.position.z = -0.5;
  backCapMesh.castShadow = true;
  backCapMesh.receiveShadow = true;
  roastGroup.add(backCapMesh);

  // Subtle embedded rib-bone nub protruding gently from spine notch
  const boneMat = new THREE.MeshStandardMaterial({
    color: '#e8dec8',
    roughness: 0.68,
    metalness: 0.02,
  });
  const marrowMat = new THREE.MeshStandardMaterial({
    color: '#6b2024',
    roughness: 0.52,
    metalness: 0.02,
  });
  const ribGroup = new THREE.Group();
  ribGroup.position.set(-0.42, -0.22, 0);
  const ribCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.96, 16), boneMat);
  ribCyl.rotation.x = Math.PI / 2;
  ribCyl.castShadow = true;
  ribGroup.add(ribCyl);
  const marrowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.042, 16), marrowMat);
  marrowDisc.position.z = 0.482;
  ribGroup.add(marrowDisc);
  roastGroup.add(ribGroup);

  // Natural chilled moisture / subtle jus ring resting beneath the roast on the platter
  const juiceCanvas = document.createElement('canvas');
  juiceCanvas.width = 256;
  juiceCanvas.height = 256;
  const jCtx = juiceCanvas.getContext('2d')!;
  const jGrad = jCtx.createRadialGradient(128, 128, 22, 128, 128, 118);
  jGrad.addColorStop(0, 'rgba(110, 20, 28, 0.55)');
  jGrad.addColorStop(0.55, 'rgba(135, 28, 36, 0.25)');
  jGrad.addColorStop(1, 'rgba(135, 28, 36, 0)');
  jCtx.fillStyle = jGrad;
  jCtx.fillRect(0, 0, 256, 256);
  const juiceTex = new THREE.CanvasTexture(juiceCanvas);
  juiceTex.colorSpace = THREE.SRGBColorSpace;
  const juiceMat = new THREE.MeshPhysicalMaterial({
    map: juiceTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.08,
    clearcoat: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const juicePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.3), juiceMat);
  juicePlane.rotation.x = -Math.PI / 2;
  juicePlane.position.y = -0.43; // sits flush just over platter top relative to specimenHolder
  group.add(juicePlane);

  // Delicate subtle freshly-sliced glass guide ring around front cut face
  const cutGuide = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 72 }, (_, i) => {
        const [cx, cy] = sampleContourPoint((i / 72) * Math.PI * 2);
        return new THREE.Vector3(cx * 1.03, cy * 1.03, 0);
      }),
    ),
    new THREE.LineBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.38 }),
  );
  roastGroup.add(cutGuide);

  // Slightly rest the roast naturally on the turntable surface
  roastGroup.position.set(0, -0.02, 0);
  group.add(roastGroup);

  const MAX_LEN = 0.86;
  let currentDepth = 14;

  function renderSlice(volume: Uint8Array, depthLayer: number) {
    currentDepth = Math.max(1, Math.min(GRID_Z, depthLayer));
    const zIdx = currentDepth - 1;
    const seed = 311 + zIdx * 17;

    const aData = albedoImg.data;
    const bData = bumpImg.data;
    const rData = roughImg.data;

    for (let py = 0; py < TEX_SIZE; py++) {
      const v = 1 - py / (TEX_SIZE - 1);
      const ny = (v - 0.5) * 2;
      for (let px = 0; px < TEX_SIZE; px++) {
        const u = px / (TEX_SIZE - 1);
        const nx = (u - 0.5) * 2;
        const idx = (py * TEX_SIZE + px) * 4;

        // Smooth bilinear blend from the 24x24 digital twin slice
        const [wLean, wFat, wFascia] = sampleVolumeSliceWeights(volume, zIdx, u, v);

        // Domain warping so tissue regions look organically marbled, NEVER blocky
        const wx = fbm2(u * 6.5, v * 6.5, seed, 3) - 0.5;
        const wy = fbm2(u * 6.5 + 4.1, v * 6.5 + 2.3, seed + 53, 3) - 0.5;
        const grain = fbm2((u + wx * 0.28) * 18, (v + wy * 0.28) * 18, seed + 101, 4);
        const fineGrain = fbm2((u + wx * 0.14) * 42, (v + wy * 0.14) * 42, seed + 199, 3);

        // Lacy intramuscular marbling ridges driven by fat voxel density
        const ridge = 1 - Math.abs(grain * 2 - 1);
        const marbling = Math.max(0, Math.min(1, (ridge - (0.76 - wFat * 0.44)) * 5.2));
        // Muscle bundle endomysium fascia lines
        const fasciaVein = Math.max(0, Math.min(1, (wFascia * 0.85 + Math.pow(ridge, 6) * 0.35 - 0.32) * 3.1));

        // Subcutaneous dorsal fat cap around outer top-right rim
        const rad = Math.sqrt(nx * nx * 0.88 + ny * ny * 1.15);
        const rimArc = Math.max(0, ny * 0.82 + nx * 0.32 + 0.15);
        const outerFat = Math.max(0, Math.min(1, (rad - 0.68 + rimArc * 0.14 + (grain - 0.5) * 0.12) * 7.5)) *
          Math.max(0.12, Math.min(1, rimArc * 1.35));

        const totalFat = Math.max(outerFat, marbling * 0.92, wFat * 0.38);

        // Rich deep ruby-crimson lamb/goat lean meat with subtle fiber mottling
        let r = 128 + fineGrain * 44 - (1 - grain) * 26 + wLean * 14;
        let g = 22 + fineGrain * 18 - (1 - grain) * 6;
        let b = 28 + fineGrain * 20 - (1 - grain) * 6;

        // Slightly darker oxygenated outer lean edge ring
        const edgeDarken = 1 - Math.max(0, (rad - 0.72) * 0.55) * (1 - outerFat);
        r *= edgeDarken;
        g *= edgeDarken;
        b *= edgeDarken;

        // Pearlescent fascia silver-skin blend
        r = r * (1 - fasciaVein) + 224 * fasciaVein;
        g = g * (1 - fasciaVein) + 214 * fasciaVein;
        b = b * (1 - fasciaVein) + 202 * fasciaVein;

        // Creamy ivory lamb fat marbling & dorsal cap
        const fatR = 240 - fineGrain * 16;
        const fatG = 226 - fineGrain * 22;
        const fatB = 192 - fineGrain * 28;
        r = r * (1 - totalFat) + fatR * totalFat;
        g = g * (1 - totalFat) + fatG * totalFat;
        b = b * (1 - totalFat) + fatB * totalFat;

        // Embedded cross-section bone & spongy marrow near spine notch (bottom-left)
        const bx = (u - 0.24) * 1.05;
        const by = (v - 0.28) * 1.15;
        const bDist = Math.sqrt(bx * bx + by * by);
        let roughVal = 66 + totalFat * 48 + fasciaVein * 18 - fineGrain * 14; // wet lean gloss
        let bumpVal = 112 + fineGrain * 38 + totalFat * 46 + fasciaVein * 20;

        if (bDist < 0.088) {
          if (bDist > 0.056) {
            // Ivory cortical bone ring
            r = 232 - fineGrain * 18;
            g = 220 - fineGrain * 22;
            b = 196 - fineGrain * 25;
            roughVal = 165;
            bumpVal = 195;
          } else {
            // Porous crimson-brown marrow center
            const marrowTex = fbm2(u * 55, v * 55, seed + 251, 2);
            r = 118 + marrowTex * 52;
            g = 36 + marrowTex * 24;
            b = 34 + marrowTex * 20;
            roughVal = 132;
            bumpVal = 84 + marrowTex * 40;
          }
        }

        aData[idx] = Math.min(255, Math.max(0, Math.round(r)));
        aData[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
        aData[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
        aData[idx + 3] = 255;

        const bv = Math.min(255, Math.max(0, Math.round(bumpVal)));
        bData[idx] = bv;
        bData[idx + 1] = bv;
        bData[idx + 2] = bv;
        bData[idx + 3] = 255;

        const rv = Math.min(255, Math.max(35, Math.round(roughVal)));
        rData[idx] = rv;
        rData[idx + 1] = rv;
        rData[idx + 2] = rv;
        rData[idx + 3] = 255;
      }
    }

    albedoCtx.putImageData(albedoImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);
    roughCtx.putImageData(roughImg, 0, 0);

    albedoTex.needsUpdate = true;
    bumpTex.needsUpdate = true;
    roughTex.needsUpdate = true;

    // Physically slice roast length proportionally to depthLayer (1..18)
    const frac = Math.max(0.1, currentDepth / GRID_Z);
    const len = frac * MAX_LEN;
    sideMesh.scale.z = len;
    ribCyl.scale.y = len;
    frontCapMesh.position.z = len / 2;
    backCapMesh.position.z = -len / 2;
    marrowDisc.position.z = len / 2 + 0.004;
    cutGuide.position.z = len / 2 + 0.008;
    cutGuide.visible = currentDepth < GRID_Z;
  }

  return {
    group,
    updateSlice: renderSlice,
    setVisible(v: boolean) {
      group.visible = v;
    },
    setExplode(amount: number) {
      frontCapMesh.position.z = (Math.max(0.1, currentDepth / GRID_Z) * MAX_LEN) / 2 + amount * 0.28;
      ribGroup.position.x = -0.42 - amount * 0.26;
      cutGuide.position.z = frontCapMesh.position.z + 0.008;
    },
    dispose() {
      sideGeo.dispose();
      frontCapGeo.dispose();
      backCapGeo.dispose();
      ribCyl.geometry.dispose();
      marrowDisc.geometry.dispose();
      juicePlane.geometry.dispose();
      cutGuide.geometry.dispose();
      cutFaceMat.dispose();
      outerRindMat.dispose();
      boneMat.dispose();
      marrowMat.dispose();
      juiceMat.dispose();
      (cutGuide.material as THREE.Material).dispose();
      albedoTex.dispose();
      bumpTex.dispose();
      roughTex.dispose();
      sideTex.dispose();
      sideBumpTex.dispose();
      juiceTex.dispose();
    },
  };
}
