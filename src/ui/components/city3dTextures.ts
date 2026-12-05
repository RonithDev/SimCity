import * as THREE from 'three';

export interface City3DTextures {
  glassCurtainNight: THREE.CanvasTexture;
  glassCurtainDay: THREE.CanvasTexture;
  glassRibbonWarm: THREE.CanvasTexture;
  glassWarning: THREE.CanvasTexture;
  glassDark: THREE.CanvasTexture;
  glassEmerald: THREE.CanvasTexture;
  roadMainNight: THREE.CanvasTexture;
  roadLocalNight: THREE.CanvasTexture;
  roadMainDay: THREE.CanvasTexture;
  roadLocalDay: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  campusField: THREE.CanvasTexture;
  disposeAll: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Clean architectural curtain-wall glass bands (horizontal floor slabs + vertical mullions)
 * Avoids noisy random-pixel speckling so buildings read as sleek modern architecture.
 */
function makeArchitecturalGlassTexture(
  spandrelColor: string,
  glassBaseColor: string,
  glassHighlightColor: string,
  mullionColor: string,
  floors = 12,
  bays = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);

  // Clean structural facade base
  ctx.fillStyle = spandrelColor;
  ctx.fillRect(0, 0, 128, 256);

  const floorH = 256 / floors;
  const bayW = 128 / bays;

  for (let f = 0; f < floors; f++) {
    const y = f * floorH;
    const glassY = y + floorH * 0.28;
    const glassH = floorH * 0.58;

    // Smooth vertical glass gradient per floor
    const grad = ctx.createLinearGradient(0, glassY, 0, glassY + glassH);
    grad.addColorStop(0, glassHighlightColor);
    grad.addColorStop(1, glassBaseColor);
    ctx.fillStyle = grad;
    ctx.fillRect(4, glassY, 120, glassH);

    // Subtle crisp vertical structural mullions
    ctx.fillStyle = mullionColor;
    for (let b = 1; b < bays; b++) {
      ctx.fillRect(b * bayW - 1, y, 2, floorH);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  return tex;
}

function makeRoadCanvasTexture(isMain: boolean, isDay: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);

  // Clean smooth asphalt
  ctx.fillStyle = isDay ? '#334155' : '#0f172a';
  ctx.fillRect(0, 0, 128, 256);

  // Subtle shoulder lines
  ctx.fillStyle = isDay ? 'rgba(248, 250, 252, 0.55)' : 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(6, 0, 2.5, 256);
  ctx.fillRect(119.5, 0, 2.5, 256);

  if (isMain) {
    // Clean median line
    ctx.fillStyle = isDay ? 'rgba(250, 204, 21, 0.85)' : 'rgba(234, 179, 8, 0.55)';
    ctx.fillRect(61.5, 0, 2, 256);
    ctx.fillRect(64.5, 0, 2, 256);

    // Crisp dashed lane dividers
    ctx.fillStyle = isDay ? 'rgba(248, 250, 252, 0.72)' : 'rgba(203, 213, 225, 0.35)';
    for (let y = 12; y < 256; y += 44) {
      ctx.fillRect(34, y, 2, 20);
      ctx.fillRect(92, y, 2, 20);
    }
  } else {
    // Dashed centerline for local streets
    ctx.fillStyle = isDay ? 'rgba(248, 250, 252, 0.55)' : 'rgba(148, 163, 184, 0.28)';
    for (let y = 14; y < 256; y += 48) {
      ctx.fillRect(63, y, 2, 20);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.shared = true;
  return tex;
}

function makeHelipadTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 38, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(42, 34, 10, 60);
  ctx.fillRect(76, 34, 10, 60);
  ctx.fillRect(42, 59, 44, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

function makeCampusFieldTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  // Lush green turf background
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#16a34a';
  for (let i = 0; i < 128; i += 16) {
    ctx.fillRect(i, 0, 8, 128);
  }

  // Terracotta athletic running track oval
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(16, 16, 96, 96, 30);
  ctx.stroke();

  // Crisp white track lane line
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(16, 16, 96, 96, 30);
  ctx.stroke();

  // Soccer pitch markings in center
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 34, 64, 60);
  ctx.beginPath();
  ctx.arc(64, 64, 12, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

export function createCity3DTextures(): City3DTextures {
  const glassCurtainNight = makeArchitecturalGlassTexture('#1e293b', '#0ea5e9', '#38bdf8', '#0f172a', 10, 4);
  const glassCurtainDay = makeArchitecturalGlassTexture('#cbd5e1', '#38bdf8', '#bae6fd', '#94a3b8', 10, 4);
  const glassRibbonWarm = makeArchitecturalGlassTexture('#273244', '#64748b', '#93c5fd', '#1e293b', 8, 4);
  const glassWarning = makeArchitecturalGlassTexture('#451a03', '#d97706', '#fbbf24', '#292524', 8, 4);
  const glassDark = makeArchitecturalGlassTexture('#1c1917', '#450a0a', '#7f1d1d', '#09090b', 8, 4);
  const glassEmerald = makeArchitecturalGlassTexture('#064e3b', '#10b981', '#6ee7b7', '#022c22', 10, 4);

  const roadMainNight = makeRoadCanvasTexture(true, false);
  const roadLocalNight = makeRoadCanvasTexture(false, false);
  const roadMainDay = makeRoadCanvasTexture(true, true);
  const roadLocalDay = makeRoadCanvasTexture(false, true);
  const helipad = makeHelipadTexture();
  const campusField = makeCampusFieldTexture();

  return {
    glassCurtainNight,
    glassCurtainDay,
    glassRibbonWarm,
    glassWarning,
    glassDark,
    glassEmerald,
    roadMainNight,
    roadLocalNight,
    roadMainDay,
    roadLocalDay,
    helipad,
    campusField,
    disposeAll: () => {
      glassCurtainNight.dispose();
      glassCurtainDay.dispose();
      glassRibbonWarm.dispose();
      glassWarning.dispose();
      glassDark.dispose();
      glassEmerald.dispose();
      roadMainNight.dispose();
      roadLocalNight.dispose();
      roadMainDay.dispose();
      roadLocalDay.dispose();
      helipad.dispose();
      campusField.dispose();
    },
  };
}
