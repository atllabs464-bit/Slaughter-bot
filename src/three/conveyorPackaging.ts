import * as THREE from 'three';

export interface ConveyorPackagingHandle {
  group: THREE.Group;
  clickTargets: { id: 'conveyor' | 'packaging'; mesh: THREE.Object3D }[];
  update: (simTime: number, delta: number, exploded: number, playing: boolean, speed: number) => void;
  dispose: () => void;
}

function createBeltTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  // Food-grade hygienic slate-blue polyurethane belt
  ctx.fillStyle = '#1e3a4c';
  ctx.fillRect(0, 0, 512, 128);

  // Subtle longitudinal tracking weave
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 128; y += 8) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Transverse cleat ribs & directional chevrons
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = '#152a38';
    ctx.fillRect(x, 0, 10, 128);
    ctx.fillStyle = '#2d536b';
    ctx.fillRect(x + 10, 0, 4, 128);

    // Subtle chevron flow arrow
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 30, 46);
    ctx.lineTo(x + 42, 64);
    ctx.lineTo(x + 30, 82);
    ctx.stroke();
  }

  // Clean edge trim lines
  ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.fillRect(0, 4, 512, 4);
  ctx.fillRect(0, 120, 512, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

function createPackageLabelTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.fillText('SYNTHETIC CUT', 16, 34);
  ctx.font = '13px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#334155';
  ctx.fillText('SLAUGHTERBOT 3.1', 16, 56);
  ctx.fillText('GRADE: TIER A / DEMO', 16, 76);

  // Crisp barcode bars
  ctx.fillStyle = '#0f172a';
  const bars = [3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 2, 3, 1, 2, 1, 3];
  let bx = 16;
  for (let i = 0; i < bars.length; i++) {
    if (i % 2 === 0) ctx.fillRect(bx, 88, bars[i] * 2.4, 26);
    bx += bars[i] * 3.1;
  }

  // Mini QR block on right
  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < 5; r++) {
    for (let col = 0; col < 5; col++) {
      if ((r * 3 + col * 5 + r * col) % 2 === 0) {
        ctx.fillRect(190 + col * 9, 44 + r * 9, 7, 7);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

function createMiniMeatCutTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(58, 60, 10, 64, 64, 62);
  grad.addColorStop(0, '#b92d36');
  grad.addColorStop(0.7, '#841b24');
  grad.addColorStop(1, '#581219');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle marbling ribbons
  ctx.strokeStyle = 'rgba(241, 228, 200, 0.72)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(14 + i * 16, 18);
    ctx.bezierCurveTo(26 + i * 14, 52, 8 + i * 18, 86, 30 + i * 15, 112);
    ctx.stroke();
  }
  // Dorsal creamy fat rim across top edge
  ctx.fillStyle = '#efe1c4';
  ctx.fillRect(0, 0, 128, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createConveyorPackaging(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): ConveyorPackagingHandle {
  const group = new THREE.Group();
  const clickTargets: { id: 'conveyor' | 'packaging'; mesh: THREE.Object3D }[] = [];

  // Line runs flush in front of the workbench apron (clears bench edge at z=1.81)
  const lineZ = 2.22;
  const beltTopY = 0.72;
  const beltWidth = 0.68;
  const startX = -3.45;
  const endX = 3.85;
  const totalLen = endX - startX; // 7.30
  const midX = (startX + endX) / 2;

  const beltTex = createBeltTexture(renderer);
  const labelTex = createPackageLabelTexture(renderer);
  const meatTex = createMiniMeatCutTexture();

  const mats = {
    stainless: new THREE.MeshStandardMaterial({ color: '#a8b2be', roughness: 0.30, metalness: 0.88 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: '#26303d', roughness: 0.42, metalness: 0.74 }),
    belt: new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.72, metalness: 0.08 }),
    amber: new THREE.MeshStandardMaterial({ color: '#d98a16', roughness: 0.36, metalness: 0.34 }),
    cyan: new THREE.MeshStandardMaterial({ color: '#0891b2', roughness: 0.32, metalness: 0.45 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#14171c', roughness: 0.88, metalness: 0.05 }),
    trayBlack: new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.45, metalness: 0.12 }),
    meatTop: new THREE.MeshPhysicalMaterial({
      map: meatTex,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.24,
    }),
    meatFat: new THREE.MeshStandardMaterial({ color: '#ede0c4', roughness: 0.48, metalness: 0.02 }),
    filmClear: new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: isSoftwareGl ? 0.26 : 0.34,
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 1.0,
      depthWrite: false,
    }),
    filmRoll: new THREE.MeshPhysicalMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: isSoftwareGl ? 0.48 : 0.56,
      roughness: 0.18,
      clearcoat: 0.9,
    }),
    label: new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.65, metalness: 0.02 }),
    heatGlow: new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.5,
    }),
    laserCurtain: new THREE.MeshBasicMaterial({
      color: '#06b6d4',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };

  // =========================================================================
  // 1. CONTINUOUS CONVEYOR FRAME, SCROLLING BELT, ROLLERS & DRIVE MOTOR
  // =========================================================================
  const conveyorGroup = new THREE.Group();
  conveyorGroup.position.set(0, 0, lineZ);
  group.add(conveyorGroup);

  // Main scrolling belt deck
  const beltSlab = new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.055, beltWidth), mats.belt);
  beltSlab.position.set(midX, beltTopY - 0.0275, 0);
  beltSlab.receiveShadow = true;
  beltSlab.castShadow = true;
  conveyorGroup.add(beltSlab);

  // Stainless side frame rails + guide cheeks
  const railGeo = new THREE.BoxGeometry(totalLen + 0.18, 0.11, 0.055);
  const railFront = new THREE.Mesh(railGeo, mats.stainless);
  railFront.position.set(midX, beltTopY - 0.04, beltWidth / 2 + 0.028);
  railFront.castShadow = true;
  conveyorGroup.add(railFront);
  const railBack = railFront.clone();
  railBack.position.z = -(beltWidth / 2 + 0.028);
  conveyorGroup.add(railBack);

  // Raised low-friction amber side bumper guide rails
  const guideGeo = new THREE.BoxGeometry(totalLen, 0.028, 0.018);
  const guideF = new THREE.Mesh(guideGeo, mats.amber);
  guideF.position.set(midX, beltTopY + 0.042, beltWidth / 2 - 0.015);
  conveyorGroup.add(guideF);
  const guideB = guideF.clone();
  guideB.position.z = -(beltWidth / 2 - 0.015);
  conveyorGroup.add(guideB);

  // Crowned end rollers + mid support rollers (rotating!)
  const rollers: THREE.Mesh[] = [];
  const endRollerGeo = new THREE.CylinderGeometry(0.052, 0.052, beltWidth + 0.04, 20);
  const rollerXs = [startX, endX, -1.25, 0.45, 2.05];
  for (let i = 0; i < rollerXs.length; i++) {
    const r = new THREE.Mesh(
      i < 2 ? endRollerGeo : new THREE.CylinderGeometry(0.028, 0.028, beltWidth + 0.02, 14),
      mats.stainless,
    );
    r.rotation.x = Math.PI / 2;
    r.position.set(rollerXs[i], i < 2 ? beltTopY - 0.052 : beltTopY - 0.068, 0);
    conveyorGroup.add(r);
    rollers.push(r);
  }

  // Grounded conveyor legs with rubber leveling feet (flush to y = 0)
  const legXs = [-3.15, -0.85, 1.45, 3.55];
  for (const lx of legXs) {
    for (const sz of [-1, 1]) {
      const z = sz * (beltWidth / 2 + 0.028);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.035, 12), mats.rubber);
      foot.position.set(lx, 0.0175, z);
      conveyorGroup.add(foot);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, beltTopY - 0.11, 0.055), mats.darkSteel);
      post.position.set(lx, (beltTopY - 0.11) / 2 + 0.035, z);
      post.castShadow = true;
      conveyorGroup.add(post);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, beltWidth + 0.05), mats.darkSteel);
    cross.position.set(lx, 0.18, 0);
    conveyorGroup.add(cross);
  }

  // Electric drive gearbox motor mounted cleanly on left rear apron
  const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 18), mats.darkSteel);
  motorBody.rotation.x = Math.PI / 2;
  motorBody.position.set(startX + 0.18, beltTopY - 0.14, -(beltWidth / 2 + 0.18));
  conveyorGroup.add(motorBody);
  const motorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 18), mats.cyan);
  motorCap.rotation.x = Math.PI / 2;
  motorCap.position.set(startX + 0.18, beltTopY - 0.14, -(beltWidth / 2 + 0.30));
  conveyorGroup.add(motorCap);

  // Subtle overhead optical check-weigher / inspection arch above infeed
  const archX = -0.35;
  const archGroup = new THREE.Group();
  archGroup.position.set(archX, beltTopY, 0);
  conveyorGroup.add(archGroup);
  const archColGeo = new THREE.BoxGeometry(0.06, 0.62, 0.06);
  const archL = new THREE.Mesh(archColGeo, mats.stainless);
  archL.position.set(0, 0.31, -(beltWidth / 2 + 0.05));
  archGroup.add(archL);
  const archR = archL.clone();
  archR.position.z = beltWidth / 2 + 0.05;
  archGroup.add(archR);
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, beltWidth + 0.16), mats.darkSteel);
  archTop.position.set(0, 0.64, 0);
  archGroup.add(archTop);
  const archLaser = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.56), mats.laserCurtain);
  archLaser.rotation.y = Math.PI / 2;
  archLaser.position.set(0, 0.31, 0);
  archLaser.scale.x = 34; // spans width cleanly
  archGroup.add(archLaser);

  // Clickable proxy for Conveyor
  const convProxy = new THREE.Mesh(
    new THREE.BoxGeometry(totalLen, 0.35, beltWidth + 0.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  convProxy.position.set(midX, beltTopY - 0.05, 0);
  conveyorGroup.add(convProxy);
  clickTargets.push({ id: 'conveyor', mesh: convProxy });

  // =========================================================================
  // 2. OUT-FEED ACCUMULATION GRAVITY ROLLER RAMP (x = 3.85 → 4.75)
  // =========================================================================
  const rampGroup = new THREE.Group();
  rampGroup.position.set(endX + 0.42, beltTopY - 0.04, 0);
  rampGroup.rotation.z = -0.06;
  conveyorGroup.add(rampGroup);

  const rampRailGeo = new THREE.BoxGeometry(0.86, 0.075, 0.04);
  const rrf = new THREE.Mesh(rampRailGeo, mats.stainless);
  rrf.position.set(0, 0, beltWidth / 2 + 0.02);
  rampGroup.add(rrf);
  const rrb = rrf.clone();
  rrb.position.z = -(beltWidth / 2 + 0.02);
  rampGroup.add(rrb);
  for (let i = 0; i < 6; i++) {
    const gr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, beltWidth, 12),
      mats.stainless,
    );
    gr.rotation.x = Math.PI / 2;
    gr.position.set(-0.34 + i * 0.136, 0.015, 0);
    rampGroup.add(gr);
    rollers.push(gr);
  }

  // =========================================================================
  // 3. AUTOMATED TRAY-SEAL & FILM-WRAP PACKAGING SYSTEM (x = 2.05)
  // =========================================================================
  const pkgX = 2.05;
  const pkgGroup = new THREE.Group();
  pkgGroup.position.set(pkgX, beltTopY, 0);
  conveyorGroup.add(pkgGroup);

  // Heavy stainless four-post gantry frame
  const frameH = 1.06;
  const frameW = 1.12;
  const frameD = beltWidth + 0.18;
  const postGeo = new THREE.BoxGeometry(0.075, frameH, 0.075);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, mats.stainless);
      p.position.set(sx * (frameW / 2 - 0.04), frameH / 2, sz * (frameD / 2 - 0.04));
      p.castShadow = true;
      pkgGroup.add(p);
    }
  }

  // Upper machine cabinet hood (slides upward on Exploded View!)
  const pkgHood = new THREE.Group();
  pkgHood.position.y = frameH;
  pkgGroup.add(pkgHood);
  const topBox = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.22, frameD), mats.darkSteel);
  topBox.position.y = 0.11;
  topBox.castShadow = true;
  pkgHood.add(topBox);
  const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.02, 0.036, frameD + 0.02), mats.amber);
  accentStrip.position.y = 0.025;
  pkgHood.add(accentStrip);

  // Clear polycarbonate safety side shields
  const shieldGeo = new THREE.BoxGeometry(frameW - 0.12, 0.42, 0.018);
  const shieldF = new THREE.Mesh(shieldGeo, mats.filmClear);
  shieldF.position.set(0, 0.52, frameD / 2 - 0.02);
  shieldF.renderOrder = 3;
  pkgGroup.add(shieldF);
  const shieldB = shieldF.clone();
  shieldB.position.z = -(frameD / 2 - 0.02);
  pkgGroup.add(shieldB);

  // Film Supply Roll (left upper spindle) & Take-up Rewind Reel (right upper spindle)
  const supplyRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, beltWidth - 0.06, 24),
    mats.filmRoll,
  );
  supplyRoll.rotation.x = Math.PI / 2;
  supplyRoll.position.set(-0.42, 0.86, 0);
  pkgHood.add(supplyRoll);
  const supplyCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, beltWidth + 0.04, 16),
    mats.amber,
  );
  supplyCore.rotation.x = Math.PI / 2;
  supplyCore.position.set(-0.42, 0.86, 0);
  pkgHood.add(supplyCore);

  const rewindRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, beltWidth - 0.06, 20),
    mats.filmRoll,
  );
  rewindRoll.rotation.x = Math.PI / 2;
  rewindRoll.position.set(0.42, 0.86, 0);
  pkgHood.add(rewindRoll);
  const rewindCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, beltWidth + 0.04, 16),
    mats.cyan,
  );
  rewindCore.rotation.x = Math.PI / 2;
  rewindCore.position.set(0.42, 0.86, 0);
  pkgHood.add(rewindCore);

  // Animated Thermal Heat-Seal Platen Head (plunges vertically onto trays!)
  const sealPlaten = new THREE.Group();
  sealPlaten.position.set(0, 0.42, 0);
  pkgGroup.add(sealPlaten);

  const platenBlock = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, beltWidth - 0.06), mats.stainless);
  platenBlock.castShadow = true;
  sealPlaten.add(platenBlock);
  const heaterRim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.025, beltWidth - 0.10), mats.heatGlow);
  heaterRim.position.y = -0.072;
  sealPlaten.add(heaterRim);

  // Pneumatic guide rods rising from seal platen
  const rodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 12);
  for (const sx of [-0.18, 0.18]) {
    const rod = new THREE.Mesh(rodGeo, mats.stainless);
    rod.position.set(sx, 0.36, 0);
    sealPlaten.add(rod);
  }

  // Downstream Inline Thermal Label Applicator Head (x = pkgX + 0.88)
  const labeler = new THREE.Group();
  labeler.position.set(0.92, 0.0, 0);
  pkgGroup.add(labeler);
  const labArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.08), mats.stainless);
  labArm.position.set(0, 0.31, -(beltWidth / 2 + 0.08));
  labeler.add(labArm);
  const labHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.24), mats.darkSteel);
  labHead.position.set(0, 0.52, -(beltWidth / 2 - 0.06));
  labeler.add(labHead);
  const labelRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.14, 20),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 }),
  );
  labelRoll.rotation.x = Math.PI / 2;
  labelRoll.position.set(-0.08, 0.64, -(beltWidth / 2 - 0.04));
  labeler.add(labelRoll);

  // Clickable proxy for Packaging System
  const pkgProxy = new THREE.Mesh(
    new THREE.BoxGeometry(frameW + 0.45, frameH + 0.3, frameD + 0.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  pkgProxy.position.set(0.18, frameH / 2, 0);
  pkgGroup.add(pkgProxy);
  clickTargets.push({ id: 'packaging', mesh: pkgProxy });

  // =========================================================================
  // 4. MOVING MEAT TRAYS (Raw Infeed → Heat-Sealed Film → Labeled Exit!)
  // =========================================================================
  interface MovingTray {
    root: THREE.Group;
    filmLid: THREE.Mesh;
    labelMesh: THREE.Mesh;
    phaseOffset: number;
  }

  const TRAY_COUNT = 6;
  const trays: MovingTray[] = [];

  const trayBaseGeo = new THREE.BoxGeometry(0.42, 0.045, 0.32);
  const trayLipGeo = new THREE.BoxGeometry(0.45, 0.014, 0.35);
  const meatBlockGeo = new THREE.BoxGeometry(0.32, 0.055, 0.22);
  const filmGeo = new THREE.BoxGeometry(0.44, 0.008, 0.34);
  const labelGeo = new THREE.PlaneGeometry(0.20, 0.10);

  for (let i = 0; i < TRAY_COUNT; i++) {
    const tRoot = new THREE.Group();
    const base = new THREE.Mesh(trayBaseGeo, mats.trayBlack);
    base.position.y = 0.0225;
    base.castShadow = true;
    tRoot.add(base);

    const lip = new THREE.Mesh(trayLipGeo, mats.trayBlack);
    lip.position.y = 0.048;
    tRoot.add(lip);

    const meatCut = new THREE.Mesh(meatBlockGeo, mats.meatTop);
    meatCut.position.set(0, 0.068, 0);
    meatCut.castShadow = true;
    tRoot.add(meatCut);

    // Subtle organic creamy fat corner trim on tray cut
    const fatRim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.04), mats.meatFat);
    fatRim.position.set(0, 0.088, -0.092);
    tRoot.add(fatRim);

    const filmLid = new THREE.Mesh(filmGeo, mats.filmClear);
    filmLid.position.y = 0.102;
    filmLid.renderOrder = 4;
    filmLid.visible = false;
    tRoot.add(filmLid);

    const labelMesh = new THREE.Mesh(labelGeo, mats.label);
    labelMesh.rotation.x = -Math.PI / 2;
    labelMesh.position.set(0.05, 0.109, 0.04);
    labelMesh.visible = false;
    tRoot.add(labelMesh);

    tRoot.position.set(startX, beltTopY, 0);
    conveyorGroup.add(tRoot);
    trays.push({
      root: tRoot,
      filmLid,
      labelMesh,
      phaseOffset: i / TRAY_COUNT,
    });
  }

  let scrollAccum = 0;

  return {
    group,
    clickTargets,
    update(simTime: number, delta: number, exploded: number, playing: boolean, speed: number) {
      const beltSpeed = playing ? 0.55 * speed : 0;
      scrollAccum += delta * beltSpeed;

      // Scroll belt texture seamlessly
      beltTex.offset.x = -(scrollAccum * 0.85) % 1;

      // Rotate all rollers, film reels, and label roll
      for (const r of rollers) {
        r.rotation.y -= delta * beltSpeed * 5.2;
      }
      supplyRoll.rotation.y -= delta * beltSpeed * 2.1;
      rewindRoll.rotation.y += delta * beltSpeed * 2.8;
      labelRoll.rotation.y -= delta * beltSpeed * 3.0;

      // Exploded view smoothly lifts upper packaging hood & check arch
      pkgHood.position.y = frameH + exploded * 0.45;
      archGroup.position.y = beltTopY + exploded * 0.25;

      // Move trays smoothly from startX to endX + 0.35 and determine sealing trigger
      let sealProximity = 0;
      for (const tr of trays) {
        const u = (tr.phaseOffset + scrollAccum * 0.125) % 1;
        const x = startX + 0.22 + u * (totalLen + 0.15);
        tr.root.position.x = x;

        // Apply gentle downward tilt once tray enters accumulation roller ramp
        if (x > endX) {
          const d = x - endX;
          tr.root.position.y = beltTopY - d * 0.06;
          tr.root.rotation.z = -0.06;
        } else {
          tr.root.position.y = beltTopY;
          tr.root.rotation.z = 0;
        }

        // Toggle clear sealed film once past the heat-seal station
        tr.filmLid.visible = x > pkgX + 0.02;
        // Toggle printed QR thermal label once past label applicator
        tr.labelMesh.visible = x > pkgX + 0.92;

        const dist = Math.abs(x - pkgX);
        if (dist < 0.24) {
          sealProximity = Math.max(sealProximity, 1 - dist / 0.24);
        }
      }

      // Heat-seal platen plunges smoothly onto trays entering sealing bay
      const plunge = Math.pow(sealProximity, 1.5);
      sealPlaten.position.y = 0.44 - plunge * 0.26 + exploded * 0.24;
      mats.heatGlow.emissiveIntensity = 0.2 + plunge * 1.45;

      // Subtle laser curtain scan shimmer at optical check arch
      mats.laserCurtain.opacity = 0.12 + 0.06 * Math.sin(simTime * 5.0);
    },
    dispose() {
      beltTex.dispose();
      labelTex.dispose();
      meatTex.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
    },
  };
}
