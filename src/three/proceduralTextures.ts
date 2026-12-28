import * as THREE from 'three';

function applySharpness(tex: THREE.CanvasTexture, renderer: THREE.WebGLRenderer, srgb = true) {
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

export function createBrushedSteelTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c2c8cf';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const y = Math.random() * 512;
    const x = Math.random() * 512;
    const len = 40 + Math.random() * 180;
    const lum = 175 + Math.floor((Math.random() - 0.5) * 48);
    ctx.strokeStyle = `rgba(${lum},${lum + 2},${lum + 5},0.18)`;
    ctx.lineWidth = Math.random() < 0.7 ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return applySharpness(tex, renderer, true);
}

export function createBenchGridTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle brushed anodized grain
  for (let i = 0; i < 2000; i++) {
    const y = Math.random() * 512;
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.015})`;
    ctx.fillRect(0, y, 1024, 1);
  }

  // Fine metric grid
  ctx.strokeStyle = 'rgba(148,163,184,0.11)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Major calibration lines
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= 1024; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Subtle crosshair markers & station zone outlines
  ctx.strokeStyle = 'rgba(245,158,11,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(360, 120, 304, 272); // Digital twin bay

  ctx.strokeStyle = 'rgba(6,182,212,0.32)';
  ctx.strokeRect(720, 110, 250, 290); // Raspberry Pi & control bay

  // Corner station typography (subtle etched look)
  ctx.fillStyle = 'rgba(226,232,240,0.45)';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText('ZONE A  ROBOTIC KINEMATICS', 54, 430);
  ctx.fillText('ZONE B  DIGITAL TWIN 24x24x18', 376, 412);
  ctx.fillText('ZONE C  EDGE COMPUTE (RPi 5)', 732, 420);

  const tex = new THREE.CanvasTexture(c);
  return applySharpness(tex, renderer, true);
}

export function createRaspberryPiPcbTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 336;
  const ctx = c.getContext('2d')!;

  // Classic Raspberry Pi emerald-green solder mask
  const grad = ctx.createLinearGradient(0, 0, 512, 336);
  grad.addColorStop(0, '#0c6b3a');
  grad.addColorStop(1, '#08522d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 336);

  // Subtle copper PCB traces
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const y = 30 + i * 6.5;
    ctx.beginPath();
    ctx.moveTo(40 + (i % 5) * 16, y);
    ctx.lineTo(180 + (i % 7) * 18, y);
    ctx.lineTo(220 + (i % 7) * 18, y + (i % 2 === 0 ? 12 : -12));
    ctx.lineTo(440, y + (i % 2 === 0 ? 12 : -12));
    ctx.stroke();
  }

  // Gold mounting hole rings (4 corners)
  const holes = [
    [26, 26],
    [340, 26],
    [26, 310],
    [340, 310],
  ];
  for (const [hx, hy] of holes) {
    ctx.beginPath();
    ctx.arc(hx, hy, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#d4a64a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
  }

  // Silkscreen border & text
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 12, 304, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.fillText('Raspberry Pi 5  8GB', 96, 108);
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
  ctx.fillText('BCM2712 · 4-CORE ARM · EDGE NODE', 96, 126);
  ctx.fillText('GPIO 40-PIN', 148, 56);
  ctx.fillText('CSI/DSI', 190, 272);
  ctx.fillText('PWR / ACT', 46, 272);

  // Tiny SMD capacitor/resistor pads
  for (let i = 0; i < 65; i++) {
    const px = 60 + Math.random() * 340;
    const py = 65 + Math.random() * 220;
    ctx.fillStyle = i % 3 === 0 ? '#cbd5e1' : '#a16207';
    ctx.fillRect(px, py, 5, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  return applySharpness(tex, renderer, true);
}

export function createConsoleScreenTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#071018';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#06b6d4';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText('SLAUGHTERBOT 3.1  EDGE MONITOR', 26, 44);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px "IBM Plex Mono", monospace';
  ctx.fillText('MODE: DIGITAL TWIN (SYNTHETIC)', 26, 82);
  ctx.fillText('GRID: 24 x 24 x 18 = 10,368 VOXELS', 26, 108);
  ctx.fillText('VISION: MobileNetV3 + Tiny U-Net', 26, 134);
  ctx.fillText('FUSION: Acoustic [1] + Ultrasound [1]', 26, 160);

  // Mini waveform line
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 26; x <= 486; x += 4) {
    const t = (x - 26) / 460;
    const y = 205 + Math.sin(t * Math.PI * 10) * Math.exp(-t * 2.1) * 24;
    if (x === 26) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  return applySharpness(tex, renderer, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 120);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTissueFiberTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9e2a35';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = Math.random() * 256;
    ctx.strokeStyle =
      i % 5 === 0
        ? 'rgba(245, 208, 138, 0.25)'
        : i % 3 === 0
          ? 'rgba(230, 120, 128, 0.22)'
          : 'rgba(92, 16, 24, 0.35)';
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (Math.random() - 0.5) * 18, 170, y + (Math.random() - 0.5) * 18, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return applySharpness(tex, renderer, true);
}
