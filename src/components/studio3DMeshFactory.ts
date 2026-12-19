/**
 * SETU 3D Studio — Architectural Diorama Mesh Factory & Smooth Animation Engine
 * Replaces flat sharp-edged cubes with sculpted architectural & interior assemblies:
 * beveled cushions, tapered walnut legs, curved gooseneck faucets, framed mullioned
 * windows/doors, fluted TV panels, layered botanical plants, baseboard skirting,
 * crown cornice mouldings, brass pendant domes, and recessed LED accent lighting.
 */

import type { StudioPbrPack } from './studio3DTextures';

export const STUDIO_SEC_PER_STEP = 2.4;
export const STUDIO_FINAL_ORBIT_HOLD_SEC = 3.2;

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(p: number): number {
  const x = clamp01(p);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutBack(p: number): number {
  const x = clamp01(p);
  const c1 = 1.15;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function getStudioTotalDurationSec(stepCount: number): number {
  const safeSteps = Math.max(4, Math.min(14, Number(stepCount) || 10));
  return Number((safeSteps * STUDIO_SEC_PER_STEP + STUDIO_FINAL_ORBIT_HOLD_SEC).toFixed(1));
}

export function getStudioStepStartSec(stepNum: number): number {
  return Math.max(0, (Math.max(1, Number(stepNum) || 1) - 1) * STUDIO_SEC_PER_STEP);
}

export function getStudioActiveStepAtTime(tSec: number, stepCount: number): number {
  const safeSteps = Math.max(4, Math.min(14, Number(stepCount) || 10));
  const raw = Math.floor(Math.max(0, tSec) / STUDIO_SEC_PER_STEP) + 1;
  return Math.max(1, Math.min(safeSteps, raw));
}

export function getStudioSeekTimeForStep(stepNum: number, stepCount: number): number {
  const safeSteps = Math.max(4, Math.min(14, Number(stepCount) || 10));
  const clamped = Math.max(1, Math.min(safeSteps, Number(stepNum) || 1));
  return Number((clamped * STUDIO_SEC_PER_STEP - 0.25).toFixed(1));
}

export type ThreeTexturePack = StudioPbrPack;

function refineMaterialHex(rawHex: string, type: string): string {
  const h = String(rawHex || '').toUpperCase();
  if (h === '#78350F' || h === '#7F1D1D' || h === '#9A3412') return '#CFA172'; // warm white oak
  if (h === '#92400E' || h === '#8E5A31') return '#C48E5A'; // natural teak
  if (h === '#0F172A' && !/shop_shutter|sink_counter|tv_unit/.test(type)) return '#2D3748';
  if ((h === '#CBD5E1' || h === '#94A3B8') && /wall_/.test(type)) return '#F3EFE8'; // warm lime cream
  if (h === '#0D9488' && type === 'sofa') return '#3E6259'; // sophisticated sage-emerald
  if (h === '#10B981' && type === 'sofa') return '#5B7B6B';
  return rawHex || '#E6E1D8';
}

function makeRoundedBoxGeometry(THREE: any, w: number, h: number, d: number, rRaw = 0.08) {
  const bw = Math.max(0.06, w);
  const bh = Math.max(0.06, h);
  const bd = Math.max(0.06, d);
  const r = Math.min(rRaw, bw * 0.28, bd * 0.28);
  const bevel = Math.min(r * 0.6, bh * 0.25, 0.07);
  try {
    const hw = Math.max(0.02, bw / 2 - bevel);
    const hd = Math.max(0.02, bd / 2 - bevel);
    const cr = Math.min(r, hw * 0.7, hd * 0.7);
    const shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo(hw - cr, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
    shape.lineTo(hw, hd - cr);
    shape.quadraticCurveTo(hw, hd, hw - cr, hd);
    shape.lineTo(-hw + cr, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
    shape.lineTo(-hw, -hd + cr);
    shape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);

    const extrudeDepth = Math.max(0.02, bh - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: extrudeDepth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    });
    geo.rotateX(-Math.PI / 2);
    geo.center();
    return geo;
  } catch {
    return new THREE.BoxGeometry(bw, bh, bd);
  }
}

export function buildRealisticStudioItemMesh(
  THREE: any,
  it: any,
  packs: ThreeTexturePack
) {
  const {
    texTile,
    bumpTile,
    texWood,
    bumpWood,
    texFabric,
    bumpFabric,
    texPlaster,
    bumpPlaster,
    texRug,
    texShutter,
    bumpShutter,
    texScreen,
    texArt,
    isNight,
  } = packs;

  const grp = new THREE.Group();
  const type = String(it?.type || 'cabinet_base');
  const col = refineMaterialHex(it?.colorHex || '#E6E1D8', type);
  const w = Math.max(0.2, Number(it?.w) || 2);
  const h = Math.max(0.12, Number(it?.h) || 2);
  const d = Math.max(0.2, Number(it?.d) || 2);

  const isWood =
    /wood|bed|wardrobe|cabinet|stair|dining|desk|tv_unit|door/.test(type) ||
    ['#D97706', '#B45309', '#92400E', '#B8844F', '#8E5A31'].includes(String(it?.colorHex || ''));
  const isFloorTile = type === 'floor' && !isWood;
  const isFabric = /sofa|rug|curtain/.test(type);
  const isLight = type === 'cove_light' || type === 'pendant_light';
  const isWater = type === 'water_feature';
  const isGlass = /glass_shelf|window|railing|shower_enclosure/.test(type);
  const isWallSurface = /wall_|partition_wall/.test(type);

  const scaleTex = (srcTex: any, repeatX: number, repeatY: number) => {
    if (!srcTex || typeof srcTex.clone !== 'function') return srcTex || null;
    try {
      const cloned = srcTex.clone();
      cloned.needsUpdate = true;
      if (THREE.RepeatWrapping) {
        cloned.wrapS = THREE.RepeatWrapping;
        cloned.wrapT = THREE.RepeatWrapping;
      }
      cloned.repeat.set(Math.max(1, Math.round(repeatX)), Math.max(1, Math.round(repeatY)));
      return cloned;
    } catch {
      return srcTex;
    }
  };

  const makeMat = (colorHex = col, opts: any = {}) => {
    const rawMap = opts.mapOverride
      ? opts.mapOverride
      : opts.noMap
      ? null
      : isFloorTile
      ? texTile
      : isWood
      ? texWood
      : isFabric
      ? texFabric
      : isWallSurface
      ? texPlaster
      : null;

    const rawBump = opts.bumpOverride
      ? opts.bumpOverride
      : opts.noMap
      ? null
      : isFloorTile
      ? bumpTile
      : isWood
      ? bumpWood
      : isFabric
      ? bumpFabric
      : isWallSurface
      ? bumpPlaster
      : null;

    const rx = opts.rx ?? Math.max(1, w / 5);
    const ry = opts.ry ?? Math.max(1, (isWallSurface ? h : d) / 5);
    const mapped = rawMap ? (opts.noRepeat ? rawMap : scaleTex(rawMap, rx, ry)) : null;
    const bumped = rawBump ? (opts.noRepeat ? rawBump : scaleTex(rawBump, rx, ry)) : null;

    const matParams: any = {
      color: colorHex,
      roughness:
        opts.roughness ??
        (isGlass ? 0.08 : isLight ? 0.18 : isFloorTile ? 0.24 : isWood ? 0.44 : isFabric ? 0.88 : 0.78),
      metalness:
        opts.metalness ??
        (isGlass ? 0.12 : /counter|sink_counter|fridge|pergola|joist_beam|chimney/.test(type) ? 0.28 : 0.04),
      transparent: Boolean(isGlass || isWater || opts.transparent),
      opacity: opts.opacity ?? (isGlass ? 0.3 : isWater ? 0.76 : 1.0),
      emissive: isLight
        ? new THREE.Color('#FFE4A0')
        : opts.emissive
        ? new THREE.Color(opts.emissive)
        : new THREE.Color(0x000000),
      emissiveIntensity: isLight ? (isNight ? 2.4 : 0.85) : opts.emissiveIntensity ?? 0,
      map: mapped,
      envMapIntensity: opts.envMapIntensity ?? (isGlass ? 1.55 : isFloorTile ? 0.95 : 0.75),
    };
    if (bumped) {
      matParams.bumpMap = bumped;
      matParams.bumpScale = opts.bumpScale ?? (isFloorTile ? 0.03 : isWood ? 0.025 : isWallSurface ? 0.02 : 0.028);
    }

    const mat = new THREE.MeshStandardMaterial(matParams);
    if (isLight || opts.emissive) {
      mat.userDataStaticEmissive = true;
    }
    return mat;
  };

  // Reusable architectural metal / ceramic / walnut accents
  const matWalnut = () =>
    new THREE.MeshStandardMaterial({ color: '#6E4C32', roughness: 0.48, metalness: 0.06, envMapIntensity: 0.65 });
  const matBrass = () =>
    new THREE.MeshStandardMaterial({ color: '#D4AF5A', roughness: 0.24, metalness: 0.92, envMapIntensity: 1.35 });
  const matChrome = () =>
    new THREE.MeshStandardMaterial({ color: '#E5E7EB', roughness: 0.14, metalness: 0.96, envMapIntensity: 1.5 });
  const matBlackSteel = () =>
    new THREE.MeshStandardMaterial({ color: '#1F242D', roughness: 0.36, metalness: 0.78, envMapIntensity: 1.0 });
  const matCeramic = () =>
    new THREE.MeshStandardMaterial({ color: '#FAF8F5', roughness: 0.14, metalness: 0.06, envMapIntensity: 1.15 });
  const matGlass = (tint = '#B8E0F6', opacity = 0.28) =>
    new THREE.MeshStandardMaterial({
      color: tint,
      roughness: 0.06,
      metalness: 0.14,
      transparent: true,
      opacity,
      envMapIntensity: 1.75,
    });

  const registerChild = (m: any, bx: number, targetY: number, bz: number, cast = true, seqStart = 0, seqSpan = 1) => {
    m.position.set(bx, targetY, bz);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.userData = { seqStart, seqSpan, baseY: targetY, baseScale: 1 };
    grp.add(m);
    return m;
  };

  const addBox = (
    bx: number,
    by: number,
    bz: number,
    bw: number,
    bh: number,
    bd: number,
    mat: any,
    cast = true,
    seqStart = 0,
    seqSpan = 1
  ) => registerChild(new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.03, bw), Math.max(0.03, bh), Math.max(0.03, bd)), mat), bx, by + bh / 2, bz, cast, seqStart, seqSpan);

  const addRoundBox = (
    bx: number,
    by: number,
    bz: number,
    bw: number,
    bh: number,
    bd: number,
    radius: number,
    mat: any,
    cast = true,
    seqStart = 0,
    seqSpan = 1
  ) => registerChild(new THREE.Mesh(makeRoundedBoxGeometry(THREE, bw, bh, bd, radius), mat), bx, by + bh / 2, bz, cast, seqStart, seqSpan);

  const addCyl = (
    bx: number,
    by: number,
    bz: number,
    rt: number,
    rb: number,
    bh: number,
    mat: any,
    segs = 18,
    cast = true,
    seqStart = 0,
    seqSpan = 1
  ) => registerChild(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, Math.max(0.03, bh), segs), mat), bx, by + bh / 2, bz, cast, seqStart, seqSpan);

  const addSphere = (
    bx: number,
    cy: number,
    bz: number,
    radius: number,
    mat: any,
    sx = 1,
    sy = 1,
    sz = 1,
    cast = true,
    seqStart = 0,
    seqSpan = 1
  ) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 14), mat);
    m.scale.set(sx, sy, sz);
    return registerChild(m, bx, cy, bz, cast, seqStart, seqSpan);
  };

  let animKind: 'slab' | 'extrude_up' | 'stepped_wave' | 'furniture_settle' | 'glow' | 'unroll_rug' = 'furniture_settle';

  // ---------------- FLOOR ----------------
  if (type === 'floor' && !it?.locked) {
    animKind = 'stepped_wave';
    const strips = 6;
    const stripMat = makeMat(col);
    const altMat = makeMat(isWood ? '#CFA778' : col, { roughness: isWood ? 0.42 : 0.22 });
    const stripD = d / strips;
    for (let s = 0; s < strips; s += 1) {
      addBox(0, 0, -d / 2 + (s + 0.5) * stripD, w, h, stripD * 0.992, s % 2 === 0 ? stripMat : altMat, false, (s / strips) * 0.66, 0.34);
    }
    // Crisp architectural oak/slate edge trim wrapping deck slab
    addBox(0, -0.02, d / 2 + 0.04, w + 0.08, h * 0.9, 0.08, isWood ? matWalnut() : matBlackSteel(), true, 0.6, 0.4);
  } else if (type === 'floor' && it?.locked) {
    animKind = 'slab';
    // Diorama plinth base beneath locked floor slab for gallery presentation
    addBox(0, -0.22, 0, w + 0.9, 0.22, d + 0.9, new THREE.MeshStandardMaterial({ color: isNight ? '#1E293B' : '#CBD5E1', roughness: 0.72 }), true);
    addBox(0, 0, 0, w, h, d, makeMat(col, { rx: Math.max(1, w / 6), ry: Math.max(1, d / 6) }), false);
  }

  // ---------------- WALLS WITH SKIRTING & CROWN CORNICE ----------------
  else if (/^wall_|^partition_wall$/.test(type)) {
    animKind = 'extrude_up';
    const wallMat = makeMat(col, { rx: Math.max(1, w / 6), ry: Math.max(1, h / 5) });
    const skirtMat = new THREE.MeshStandardMaterial({ color: isNight ? '#1E293B' : '#3E3833', roughness: 0.52 });
    const corniceMat = new THREE.MeshStandardMaterial({ color: '#FAF8F5', roughness: 0.68 });
    const baseH = Math.min(0.42, h * 0.055);
    const capH = Math.min(0.24, h * 0.032);
    const alongX = w >= d;
    addBox(0, 0, 0, w + (alongX ? 0.04 : 0.09), baseH, d + (alongX ? 0.09 : 0.04), skirtMat, true);
    addBox(0, baseH, 0, w, Math.max(0.2, h - baseH - capH), d, wallMat, true);
    addBox(0, h - capH, 0, w + (alongX ? 0.05 : 0.14), capH, d + (alongX ? 0.14 : 0.05), corniceMat, true);
  }

  // ---------------- COLUMN WITH BASE PLINTH & CAPITAL ----------------
  else if (type === 'column') {
    animKind = 'extrude_up';
    const shaftMat = makeMat(col, { noMap: false, rx: 1, ry: 3 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#DDD6CA', roughness: 0.55 });
    addBox(0, 0, 0, w * 1.24, Math.min(0.55, h * 0.07), d * 1.24, trimMat, true);
    addBox(0, Math.min(0.55, h * 0.07), 0, w, Math.max(0.3, h - Math.min(0.95, h * 0.12)), d, shaftMat, true);
    addBox(0, h - Math.min(0.4, h * 0.05), 0, w * 1.22, Math.min(0.4, h * 0.05), d * 1.22, trimMat, true);
  }

  // ---------------- FRAMED TEAK DOOR WITH PANELS & BRASS HANDLE ----------------
  else if (type === 'door') {
    animKind = 'extrude_up';
    const frameMat = matWalnut();
    const leafMat = makeMat(col, { rx: 1, ry: 2 });
    const brass = matBrass();
    const sideW = Math.max(0.18, w * 0.08);
    // Architrave casing
    addBox(-w / 2 + sideW / 2, 0, 0, sideW, h, d * 1.18, frameMat, true);
    addBox(w / 2 - sideW / 2, 0, 0, sideW, h, d * 1.18, frameMat, true);
    addBox(0, h - sideW, 0, w * 1.04, sideW, d * 1.18, frameMat, true);
    // Solid leaf + recessed moulding panels
    addRoundBox(0, 0.04, 0, w - sideW * 2, h - sideW - 0.04, d * 0.72, 0.04, leafMat, true);
    addBox(0, h * 0.52, d * 0.39, (w - sideW * 2) * 0.72, h * 0.32, 0.05, frameMat, false);
    addBox(0, h * 0.12, d * 0.39, (w - sideW * 2) * 0.72, h * 0.3, 0.05, frameMat, false);
    // Lever handle & backplate
    addBox(w * 0.28, h * 0.44, d * 0.44, 0.1, 0.42, 0.04, brass, false);
    addCyl(w * 0.24, h * 0.47, d * 0.52, 0.04, 0.04, 0.28, brass, 10, false);
  }

  // ---------------- RECESSED ALUMINUM WINDOW WITH MULLIONS & SILL ----------------
  else if (type === 'window') {
    animKind = 'extrude_up';
    const aluMat = matBlackSteel();
    const sillMat = new THREE.MeshStandardMaterial({ color: '#E5E0D7', roughness: 0.42 });
    const glassM = matGlass('#BCE3FA', isNight ? 0.42 : 0.34);
    const ft = Math.max(0.14, Math.min(w, h) * 0.045);
    addBox(0, 0, 0, w * 1.06, 0.18, d * 1.45, sillMat, true);
    addBox(0, h - ft, 0, w, ft, d * 1.12, aluMat, true);
    addBox(-w / 2 + ft / 2, 0.16, 0, ft, h - 0.16 - ft, d * 1.12, aluMat, true);
    addBox(w / 2 - ft / 2, 0.16, 0, ft, h - 0.16 - ft, d * 1.12, aluMat, true);
    // Center mullion & horizontal transom
    addBox(0, 0.16, 0, ft * 0.75, h - 0.16 - ft, d * 0.72, aluMat, false);
    addBox(0, h * 0.55, 0, w - ft * 2, ft * 0.65, d * 0.65, aluMat, false);
    // Clear reflective glass pane (soft golden exterior bounce in night mode)
    const paneMat = isNight
      ? makeMat('#1E3A5F', { noMap: true, emissive: '#3B5998', emissiveIntensity: 0.32, transparent: true, opacity: 0.68, roughness: 0.08 })
      : glassM;
    addBox(0, 0.18, 0, w - ft * 2, h - 0.18 - ft, 0.06, paneMat, false);
  }

  // ---------------- CORRUGATED ROLLING SHOP SHUTTER ----------------
  else if (type === 'shop_shutter') {
    animKind = 'extrude_up';
    const guideMat = matBlackSteel();
    const slatMat = makeMat('#64748B', {
      mapOverride: texShutter,
      bumpOverride: bumpShutter,
      bumpScale: 0.07,
      metalness: 0.65,
      roughness: 0.36,
      rx: Math.max(1, w / 4),
      ry: Math.max(2, h / 3),
    });
    addBox(-w / 2 + 0.12, 0, 0, 0.24, h, d * 1.2, guideMat, true);
    addBox(w / 2 - 0.12, 0, 0, 0.24, h, d * 1.2, guideMat, true);
    addBox(0, h - 0.52, d * 0.12, w * 1.02, 0.52, d * 1.45, guideMat, true);
    addBox(0, 0, 0, w - 0.44, h - 0.52, d * 0.78, slatMat, true);
    addBox(0, 0.18, d * 0.44, w - 0.44, 0.12, 0.14, guideMat, false);
  }

  // ---------------- LUXURY BED (HEADBOARD, LED STRIP, PLUMP PILLOWS, DUVET) ----------------
  else if (type === 'bed') {
    animKind = 'furniture_settle';
    const legH = 0.28;
    const frameH = Math.max(0.45, h * 0.3);
    const mattH = Math.max(0.55, h * 0.36);
    const bedY = legH;
    const mattY = bedY + frameH;
    const oakMat = makeMat('#C99B6B', { rx: 2, ry: 2 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: '#272320', roughness: 0.65 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: '#FAF8F5', roughness: 0.88, map: texFabric, bumpMap: bumpFabric, bumpScale: 0.025 });
    const duvetMat = new THREE.MeshStandardMaterial({ color: '#E8E2D8', roughness: 0.9, map: texFabric, bumpMap: bumpFabric, bumpScale: 0.03 });
    const runnerMat = new THREE.MeshStandardMaterial({ color: '#2F665E', roughness: 0.82, map: texFabric, bumpMap: bumpFabric, bumpScale: 0.03 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#8A8074', roughness: 0.86, map: texFabric, bumpMap: bumpFabric, bumpScale: 0.035 });
    const brass = matBrass();

    // Recessed floating plinth + subtle warm under-bed LED glow
    addBox(0, 0, 0, w * 0.86, legH, d * 0.88, plinthMat, true, 0, 0.3);
    if (isNight) {
      const ledMat = makeMat('#FDE68A', { noMap: true, emissive: '#FBBF24', emissiveIntensity: 1.8 });
      addBox(0, 0.08, d * 0.45, w * 0.78, 0.06, 0.06, ledMat, false, 0.8, 0.2);
    }
    // Beveled oak bed frame
    addRoundBox(0, bedY, 0, w, frameH, d, 0.14, oakMat, true, 0.05, 0.42);
    // Fluted upholstered headboard + brass accent trim
    const headH = Math.max(3.0, h * 1.48);
    addRoundBox(0, bedY, -d / 2 + 0.18, w * 1.06, headH, 0.34, 0.12, oakMat, true, 0.12, 0.45);
    const slats = Math.max(4, Math.min(8, Math.round(w * 1.1)));
    const slatW = (w * 0.96) / slats;
    for (let i = 0; i < slats; i += 1) {
      addRoundBox(-w * 0.48 + (i + 0.5) * slatW, bedY + 0.45, -d / 2 + 0.36, slatW * 0.92, headH - 0.65, 0.18, 0.09, headMat, true, 0.2 + i * 0.03, 0.35);
    }
    addBox(0, bedY + headH - 0.16, -d / 2 + 0.36, w * 0.98, 0.06, 0.08, brass, false, 0.45, 0.3);
    // Plump rounded mattress
    addRoundBox(0, mattY, 0.05, w * 0.94, mattH, d * 0.92, 0.22, sheetMat, true, 0.25, 0.45);
    // Folded duvet blanket + emerald runner throw
    addRoundBox(0, mattY + mattH * 0.15, d * 0.11, w * 0.96, mattH * 0.98, d * 0.64, 0.2, duvetMat, true, 0.42, 0.4);
    addRoundBox(0, mattY + mattH * 0.22, d * 0.31, w * 0.97, mattH * 0.98, d * 0.26, 0.12, runnerMat, true, 0.56, 0.35);
    // 4 layered plump sculpted pillows
    const py = mattY + mattH + 0.18;
    addSphere(-w * 0.23, py, -d / 2 + 0.92, 0.45, sheetMat, w * 0.4, 0.48, 0.85, true, 0.62, 0.32);
    addSphere(w * 0.23, py, -d / 2 + 0.92, 0.45, sheetMat, w * 0.4, 0.48, 0.85, true, 0.66, 0.32);
    addSphere(-w * 0.22, py + 0.06, -d / 2 + 1.38, 0.32, runnerMat, w * 0.34, 0.52, 0.72, true, 0.72, 0.28);
    addSphere(w * 0.22, py + 0.06, -d / 2 + 1.38, 0.32, new THREE.MeshStandardMaterial({ color: '#D49A4A', roughness: 0.86 }), w * 0.3, 0.52, 0.7, true, 0.76, 0.24);
  }

  // ---------------- DESIGNER SOFA (TAPERED LEGS, BEVELED CUSHIONS, THROW PILLOWS) ----------------
  else if (type === 'sofa') {
    animKind = 'furniture_settle';
    const legH = 0.34;
    const seatMat = makeMat(col, { roughness: 0.9, bumpScale: 0.03 });
    const legMat = matWalnut();
    const brass = matBrass();
    const armW = Math.max(0.38, w * 0.09);
    const innerW = w - armW * 2;
    const seatBaseH = Math.max(0.34, h * 0.22);
    const cushH = Math.max(0.38, h * 0.25);

    // 4 tapered angled walnut legs with brass ferrule caps
    const legPts: [number, number][] = [
      [-w * 0.43, -d * 0.36],
      [w * 0.43, -d * 0.36],
      [-w * 0.43, d * 0.36],
      [w * 0.43, d * 0.36],
    ];
    legPts.forEach(([lx, lz], i) => {
      addCyl(lx, 0, lz, 0.09, 0.055, legH, legMat, 12, true, i * 0.04, 0.28);
      addCyl(lx, 0, lz, 0.062, 0.052, 0.1, brass, 12, false, i * 0.04, 0.28);
    });
    // Base deck frame
    addRoundBox(0, legH, 0, w, seatBaseH, d, 0.14, seatMat, true, 0.1, 0.4);
    // Split plump seat cushions (2 or 3 depending on width)
    const nCush = w >= 6.5 ? 3 : 2;
    const cw = innerW / nCush;
    for (let i = 0; i < nCush; i += 1) {
      addRoundBox(-innerW / 2 + (i + 0.5) * cw, legH + seatBaseH - 0.02, d * 0.08, cw * 0.97, cushH, d * 0.78, 0.16, seatMat, true, 0.24 + i * 0.06, 0.36);
    }
    // Back frame + plump backrest cushions
    addRoundBox(0, legH + seatBaseH * 0.5, -d * 0.37, w, h * 0.78, d * 0.24, 0.18, seatMat, true, 0.18, 0.42);
    for (let i = 0; i < nCush; i += 1) {
      addRoundBox(-innerW / 2 + (i + 0.5) * cw, legH + seatBaseH + cushH * 0.75, -d * 0.2, cw * 0.94, h * 0.44, d * 0.28, 0.18, seatMat, true, 0.38 + i * 0.06, 0.36);
    }
    // Rounded wide arms
    addRoundBox(-w / 2 + armW / 2, legH + seatBaseH * 0.5, 0.02, armW, h * 0.5, d * 0.94, 0.16, seatMat, true, 0.28, 0.4);
    addRoundBox(w / 2 - armW / 2, legH + seatBaseH * 0.5, 0.02, armW, h * 0.5, d * 0.94, 0.16, seatMat, true, 0.32, 0.4);
    // Angled accent throw pillows
    const p1 = addSphere(-innerW * 0.36, legH + seatBaseH + cushH + 0.28, -d * 0.08, 0.46, new THREE.MeshStandardMaterial({ color: '#D48A4A', roughness: 0.9, map: texFabric }), 0.9, 0.92, 0.46, true, 0.65, 0.3);
    p1.rotation.z = 0.22;
    const p2 = addSphere(innerW * 0.36, legH + seatBaseH + cushH + 0.28, -d * 0.08, 0.44, new THREE.MeshStandardMaterial({ color: '#F5EFE6', roughness: 0.9, map: texFabric }), 0.88, 0.9, 0.45, true, 0.72, 0.28);
    p2.rotation.z = -0.2;
  }

  // ---------------- WARDROBE / KITCHEN CABINETS (RECESSED DOORS, TOE-KICK, BRASS PULLS) ----------------
  else if (type === 'wardrobe' || type === 'cabinet_upper' || type === 'cabinet_base') {
    animKind = 'extrude_up';
    const cabMat = makeMat(col, { rx: Math.max(1, w / 3), ry: Math.max(1, h / 3) });
    const innerMat = new THREE.MeshStandardMaterial({ color: '#E8DFD2', roughness: 0.75 });
    const toeMat = matBlackSteel();
    const brass = matBrass();
    const toeH = type === 'cabinet_upper' ? 0 : Math.min(0.32, h * 0.06);

    if (toeH > 0) addBox(0, 0, -0.06, w, toeH, d * 0.9, toeMat, true);
    addRoundBox(0, toeH, -0.02, w, h - toeH, d * 0.94, 0.05, cabMat, true);

    const doorCount = Math.max(2, Math.min(4, Math.round(w / 2.0)));
    const doorW = w / doorCount;
    for (let dc = 0; dc < doorCount; dc += 1) {
      const dx = -w / 2 + (dc + 0.5) * doorW;
      addRoundBox(dx, toeH + 0.08, d * 0.48, doorW * 0.94, h - toeH - 0.16, 0.08, 0.04, innerMat, false);
      const handleX = dc % 2 === 0 ? dx + doorW * 0.34 : dx - doorW * 0.34;
      const handleY = type === 'cabinet_upper' ? 0.22 : type === 'cabinet_base' ? h * 0.65 : h * 0.42;
      addCyl(handleX, handleY, d * 0.56, 0.032, 0.032, type === 'wardrobe' ? 0.95 : 0.42, brass, 10, false);
    }
    if (type === 'wardrobe') {
      const ledMat = makeMat('#FDE68A', { noMap: true, emissive: '#FBBF24', emissiveIntensity: isNight ? 1.5 : 0.32 });
      addBox(0, h - 0.08, d * 0.52, w * 0.96, 0.05, 0.06, ledMat, false);
    }
  }

  // ---------------- WC TOILET (CONTOURED BOWL, DUAL-FLUSH CISTERN) ----------------
  else if (type === 'wc_toilet') {
    animKind = 'stepped_wave';
    const ceramic = matCeramic();
    const chrome = matChrome();
    addRoundBox(0, h * 0.26, -d * 0.34, w * 0.86, h * 0.68, d * 0.28, 0.12, ceramic, true, 0, 0.4);
    addCyl(0, h * 0.94, -d * 0.34, 0.16, 0.16, 0.06, chrome, 16, false, 0.35, 0.35);
    addCyl(0, 0, d * 0.14, w * 0.34, w * 0.26, h * 0.46, ceramic, 20, true, 0.22, 0.42);
    addSphere(0, h * 0.46, d * 0.16, w * 0.4, ceramic, 0.95, 0.32, 1.22, true, 0.48, 0.38);
    addRoundBox(0, h * 0.52, d * 0.16, w * 0.72, 0.09, d * 0.56, 0.24, ceramic, true, 0.62, 0.38);
  }

  // ---------------- SHOWER ENCLOSURE (GLASS, CLAMPS, RAIN HEAD) ----------------
  else if (type === 'shower_enclosure') {
    animKind = 'stepped_wave';
    const trayMat = new THREE.MeshStandardMaterial({ color: '#E5E7EB', roughness: 0.52 });
    const drainMat = matChrome();
    const blackMat = matBlackSteel();
    const glassM = matGlass('#BFE6FA', 0.24);
    addRoundBox(0, 0, 0, w, 0.18, d, 0.08, trayMat, true, 0, 0.3);
    addBox(0, 0.18, -d * 0.38, w * 0.65, 0.03, 0.14, drainMat, false, 0.18, 0.3);
    addBox(-w / 2 + 0.05, 0.18, 0, 0.06, h - 0.18, d, glassM, false, 0.22, 0.45);
    addBox(0, 0.18, d / 2 - 0.05, w, h - 0.18, 0.06, glassM, false, 0.34, 0.45);
    // Matte-black top channel + vertical handle bar
    addBox(-w / 2 + 0.05, h - 0.08, 0, 0.1, 0.08, d, blackMat, true, 0.52, 0.3);
    addBox(0, h - 0.08, d / 2 - 0.05, w, 0.08, 0.1, blackMat, true, 0.56, 0.3);
    addCyl(w * 0.24, h * 0.42, d / 2 + 0.08, 0.035, 0.035, 0.9, blackMat, 10, false, 0.66, 0.26);
    // Overhead rain shower column & disc
    addCyl(0, h * 0.32, -d * 0.44, 0.045, 0.045, h * 0.6, drainMat, 12, true, 0.64, 0.28);
    addBox(0, h * 0.9, -d * 0.26, 0.07, 0.07, d * 0.36, drainMat, true, 0.72, 0.25);
    addCyl(0, h * 0.85, -d * 0.08, 0.42, 0.42, 0.06, drainMat, 22, true, 0.78, 0.22);
  }

  // ---------------- KITCHEN CHIMNEY ----------------
  else if (type === 'chimney') {
    animKind = 'stepped_wave';
    const bodyMat = matBlackSteel();
    const steelMat = matChrome();
    const ledMat = makeMat('#FEF3C7', { noMap: true, emissive: '#FDE047', emissiveIntensity: isNight ? 1.8 : 0.45 });
    addRoundBox(0, 0, 0, w, h * 0.18, d, 0.08, bodyMat, true, 0, 0.42);
    const angledGlass = addBox(0, h * 0.16, d * 0.06, w * 0.96, 0.08, d * 0.82, matGlass('#0F172A', 0.85), true, 0.16, 0.4);
    angledGlass.rotation.x = -0.32;
    addBox(0, 0.02, d * 0.26, w * 0.68, 0.04, 0.14, ledMat, false, 0.56, 0.4);
    addBox(0, h * 0.18, -d * 0.18, w * 0.36, h * 0.82, d * 0.4, steelMat, true, 0.28, 0.52);
  }

  // ---------------- PLEATED CURTAIN WITH ROD & FINIALS ----------------
  else if (type === 'curtain') {
    animKind = 'stepped_wave';
    const rodMat = matBrass();
    const drapeMain = makeMat(col, { roughness: 0.94, bumpScale: 0.035 });
    const drapeAlt = makeMat('#E9E4DC', { roughness: 0.94, bumpScale: 0.03 });
    addCyl(0, h - 0.1, 0, 0.06, 0.06, w * 1.12, rodMat, 12, true, 0, 0.28).rotation.z = Math.PI / 2;
    addSphere(-w * 0.58, h - 0.04, 0, 0.11, rodMat, 1, 1, 1, false, 0.15, 0.25);
    addSphere(w * 0.58, h - 0.04, 0, 0.11, rodMat, 1, 1, 1, false, 0.15, 0.25);
    const pleats = Math.max(6, Math.min(14, Math.round(w * 2.2)));
    const pleatW = w / pleats;
    for (let pi = 0; pi < pleats; pi += 1) {
      addCyl(
        -w / 2 + (pi + 0.5) * pleatW,
        0,
        pi % 2 === 0 ? d * 0.16 : -d * 0.1,
        pleatW * 0.54,
        pleatW * 0.62,
        h - 0.12,
        pi % 3 === 1 ? drapeAlt : drapeMain,
        10,
        true,
        (pi / pleats) * 0.65,
        0.35
      );
    }
  }

  // ---------------- ARCHITECTURAL PENDANT DOME LIGHTS ----------------
  else if (type === 'pendant_light') {
    animKind = 'glow';
    const cordMat = matBlackSteel();
    const brassShade = matBrass();
    const bulbMat = makeMat('#FFF7ED', { noMap: true, emissive: '#FDE68A', emissiveIntensity: isNight ? 2.6 : 0.9 });
    const count = w > 2.2 || d > 2.2 ? 3 : 1;
    for (let ci = 0; ci < count; ci += 1) {
      const offset = count === 1 ? 0 : (ci - 1) * (Math.max(w, d) * 0.34);
      const px = w >= d ? offset : 0;
      const pz = d > w ? offset : 0;
      addCyl(px, h - 0.08, pz, 0.16, 0.16, 0.08, cordMat, 14, false);
      addCyl(px, h * 0.3, pz, 0.025, 0.025, h * 0.68, cordMat, 8, false);
      addCyl(px, 0.14, pz, 0.12, 0.42, 0.34, brassShade, 20, false);
      addSphere(px, 0.1, pz, 0.14, bulbMat, 1, 1, 1, false);
    }
    const pLight = new THREE.PointLight('#FFCF7D', isNight ? 2.8 : 0.45, 20, 1.5);
    pLight.position.set(0, -0.35, 0);
    grp.add(pLight);
  }

  // ---------------- FLOATING OAK STAIRCASE WITH GLASS RAIL & LED TREADS ----------------
  else if (type === 'staircase') {
    animKind = 'stepped_wave';
    const treadMat = makeMat('#CFA172', { rx: 1, ry: 1 });
    const steelMat = matBlackSteel();
    const glassM = matGlass('#C7E9FC', 0.3);
    const ledMat = makeMat('#FDE68A', { noMap: true, emissive: '#FBBF24', emissiveIntensity: isNight ? 1.8 : 0.35 });
    const treads = 8;
    const treadH = h / treads;
    const treadD = d / treads;
    // Central slim dark steel spine stringer
    const spine = addBox(0, h * 0.45, 0, 0.32, 0.36, Math.hypot(h, d) * 0.96, steelMat, true, 0, 0.35);
    spine.rotation.x = -Math.atan2(h, d);
    for (let s = 0; s < treads; s += 1) {
      const st = (s / treads) * 0.65;
      const zPos = -d / 2 + (s + 0.5) * treadD;
      const yPos = s * treadH + treadH * 0.55;
      addRoundBox(0, yPos, zPos, w * 0.94, 0.22, treadD * 1.06, 0.04, treadMat, true, st, 0.28);
      if (isNight) addBox(0, yPos - 0.04, zPos + treadD * 0.42, w * 0.84, 0.04, 0.06, ledMat, false, st + 0.06, 0.22);
    }
    addBox(-w * 0.47, 0.2, 0, 0.07, h * 0.92, d * 0.96, glassM, false, 0.65, 0.32);
    const rail = addCyl(-w * 0.47, h * 0.55, 0, 0.075, 0.075, Math.hypot(h, d) * 0.98, treadMat, 12, true, 0.72, 0.28);
    rail.rotation.x = Math.PI / 2 - Math.atan2(h, d);
  }

  // ---------------- PERGOLA WITH STEEL POSTS & CEDAR LOUVERS ----------------
  else if (type === 'pergola') {
    animKind = 'stepped_wave';
    const steelMat = matBlackSteel();
    const slatMat = makeMat('#C48E5A', { rx: 2, ry: 1 });
    const pw = 0.28;
    const cols: [number, number][] = [
      [-w / 2 + pw, -d / 2 + pw],
      [w / 2 - pw, -d / 2 + pw],
      [-w / 2 + pw, d / 2 - pw],
      [w / 2 - pw, d / 2 - pw],
    ];
    cols.forEach(([cx, cz], i) => {
      addBox(cx, 0, cz, pw * 1.45, 0.14, pw * 1.45, steelMat, true, i * 0.04, 0.25);
      addBox(cx, 0.14, cz, pw, h - 0.14, pw, steelMat, true, i * 0.04, 0.3);
    });
    // Outer ring tie-beams
    addBox(0, h - 0.26, -d / 2 + pw, w, 0.26, pw, steelMat, true, 0.2, 0.28);
    addBox(0, h - 0.26, d / 2 - pw, w, 0.26, pw, steelMat, true, 0.24, 0.28);
    addBox(-w / 2 + pw, h - 0.26, 0, pw, 0.26, d, steelMat, true, 0.24, 0.28);
    addBox(w / 2 - pw, h - 0.26, 0, pw, 0.26, d, steelMat, true, 0.24, 0.28);
    const slats = Math.max(6, Math.min(12, Math.round(d / 0.9)));
    for (let i = 0; i < slats; i += 1) {
      const sz = -d / 2 + ((i + 0.5) / slats) * d;
      addRoundBox(0, h - 0.22, sz, w * 0.96, 0.18, 0.26, 0.04, slatMat, true, 0.32 + (i / slats) * 0.52, 0.2);
    }
  }

  // ---------------- DEDICATED LOW COFFEE TABLE (NO DINING CHAIRS!) ----------------
  else if (type === 'coffee_table') {
    animKind = 'furniture_settle';
    const topMat = makeMat('#C99A69', { rx: 2, ry: 2 });
    const legMat = matBlackSteel();
    const brass = matBrass();
    const trayMat = matCeramic();
    addRoundBox(0, h - 0.18, 0, w, 0.18, d, 0.22, topMat, true, 0.14, 0.42);
    // Lower slatted oak magazine shelf
    addRoundBox(0, h * 0.34, 0, w * 0.78, 0.08, d * 0.68, 0.1, topMat, true, 0.35, 0.35);
    const legCoords: [number, number][] = [
      [-w * 0.38, -d * 0.34],
      [w * 0.38, -d * 0.34],
      [-w * 0.38, d * 0.34],
      [w * 0.38, d * 0.34],
    ];
    legCoords.forEach(([lx, lz], i) => {
      addCyl(lx, 0, lz, 0.065, 0.048, h - 0.18, legMat, 12, true, i * 0.05, 0.32);
      addCyl(lx, 0, lz, 0.056, 0.046, 0.08, brass, 12, false, i * 0.05, 0.32);
    });
    // Minimalist styling: ceramic tray + hardcover coffee book + warm votive candle
    addCyl(-w * 0.14, h, 0, 0.38, 0.42, 0.06, trayMat, 18, true, 0.6, 0.3);
    addRoundBox(w * 0.18, h, 0.08, Math.min(0.95, w * 0.26), 0.1, Math.min(0.72, d * 0.34), 0.03, new THREE.MeshStandardMaterial({ color: '#3E5C52', roughness: 0.78 }), true, 0.68, 0.28);
    addCyl(-w * 0.14, h + 0.06, 0, 0.1, 0.1, 0.2, makeMat('#FFF7ED', { noMap: true, emissive: '#FBBF24', emissiveIntensity: isNight ? 1.8 : 0.35 }), 12, false, 0.74, 0.26);
  }

  // ---------------- DINING TABLE + 4 SCULPTED CHAIRS + CENTERPIECE VASE ----------------
  else if (type === 'dining_table') {
    animKind = 'stepped_wave';
    const topMat = makeMat('#C99A69', { rx: 2, ry: 2 });
    const legMat = matBlackSteel();
    const cushionMat = new THREE.MeshStandardMaterial({ color: '#EAE3D8', roughness: 0.88, map: texFabric });
    const chairWood = matWalnut();

    addRoundBox(0, h - 0.22, 0, w, 0.22, d, 0.2, topMat, true, 0.08, 0.35);
    const legCoords: [number, number][] = [
      [-w * 0.4, -d * 0.36],
      [w * 0.4, -d * 0.36],
      [-w * 0.4, d * 0.36],
      [w * 0.4, d * 0.36],
    ];
    legCoords.forEach(([lx, lz]) => {
      addCyl(lx, 0, lz, 0.1, 0.06, h - 0.22, legMat, 12, true, 0, 0.3);
    });
    // Sculpted ceramic centerpiece vase + eucalyptus stem
    addCyl(0, h, 0, 0.14, 0.22, 0.52, matCeramic(), 16, true, 0.72, 0.25);
    addSphere(0, h + 0.66, 0, 0.24, new THREE.MeshStandardMaterial({ color: '#3F6B4E', roughness: 0.72 }), 1.1, 0.9, 1.1, true, 0.78, 0.22);

    // 4 proper multi-part dining chairs
    const chairSpots: [number, number, number][] = [
      [-w * 0.26, -d * 0.62, 0],
      [w * 0.26, -d * 0.62, 0],
      [-w * 0.26, d * 0.62, Math.PI],
      [w * 0.26, d * 0.62, Math.PI],
    ];
    chairSpots.forEach(([cx, cz, rotY], ci) => {
      const cGrp = new THREE.Group();
      const seatY = h * 0.46;
      const addPart = (mesh: any, x: number, y: number, z: number) => {
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        cGrp.add(mesh);
      };
      addPart(new THREE.Mesh(makeRoundedBoxGeometry(THREE, 1.1, 0.14, 1.05, 0.14), cushionMat), 0, seatY, 0);
      [[-0.42, -0.4], [0.42, -0.4], [-0.42, 0.4], [0.42, 0.4]].forEach(([lx, lz]) => {
        addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, seatY, 10), chairWood), lx, seatY / 2, lz);
      });
      addPart(new THREE.Mesh(makeRoundedBoxGeometry(THREE, 1.06, 0.95, 0.12, 0.1), chairWood), 0, seatY + 0.56, -0.46);
      cGrp.rotation.y = rotY;
      registerChild(cGrp, cx, 0, cz, true, 0.38 + ci * 0.08, 0.34);
    });
  }

  // ---------------- KITCHEN SINK COUNTER (QUARTZ, BASIN, CURVED GOOSENECK FAUCET) ----------------
  else if (type === 'sink_counter') {
    animKind = 'stepped_wave';
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#EAE5DC', roughness: 0.22, metalness: 0.08, envMapIntensity: 1.0 });
    const steelMat = matChrome();
    const bodyMat = makeMat('#2F665E', { noMap: true, roughness: 0.45 });
    addRoundBox(0, 0, 0, w, Math.max(0.25, h * 0.86), d, 0.06, bodyMat, true, 0, 0.42);
    addRoundBox(0, Math.max(0.25, h * 0.86), 0, w * 1.02, 0.24, d * 1.05, 0.08, stoneMat, true, 0.32, 0.32);
    // Recessed stainless steel basin
    addRoundBox(w * 0.16, h * 0.92, 0, Math.min(1.85, w * 0.3), 0.16, d * 0.62, 0.1, steelMat, true, 0.55, 0.26);
    // Curved chrome gooseneck faucet (real Torus arc!)
    addCyl(w * 0.16, h * 1.04, -d * 0.34, 0.07, 0.09, 0.55, steelMat, 12, true, 0.68, 0.26);
    const spout = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 10, 20, Math.PI), steelMat);
    spout.rotation.y = Math.PI / 2;
    registerChild(spout, w * 0.16, h * 1.04 + 0.54, -d * 0.34 + 0.24, true, 0.74, 0.24);
    addCyl(-w * 0.18, h * 1.04, -d * 0.24, 0.1, 0.12, 0.28, matCeramic(), 12, true, 0.78, 0.22);
  }

  // ---------------- WATER FEATURE ----------------
  else if (type === 'water_feature') {
    animKind = 'slab';
    const curbMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 });
    const waterMat = makeMat('#0EA5E9', {
      noMap: true,
      transparent: true,
      opacity: 0.76,
      roughness: 0.08,
      metalness: 0.18,
      emissive: '#0284C7',
      emissiveIntensity: isNight ? 0.65 : 0.16,
      envMapIntensity: 1.6,
    });
    addRoundBox(0, 0, 0, w, h, d, 0.12, curbMat, true);
    addBox(0, h * 0.28, 0, w * 0.84, h * 0.68, d * 0.84, waterMat, false);
  }

  // ---------------- WORKSTATION DESK + ERGONOMIC CHAIR + DUAL MONITORS ----------------
  else if (type === 'desk') {
    animKind = 'stepped_wave';
    const topMat = makeMat('#CFA172', { rx: 2, ry: 1 });
    const legMat = matBlackSteel();
    const screenMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: texScreen || null,
      emissive: new THREE.Color(texScreen ? '#FFFFFF' : '#38BDF8'),
      emissiveMap: texScreen || null,
      emissiveIntensity: isNight ? 0.95 : 0.42,
      roughness: 0.16,
    }) as any;
    screenMat.userDataStaticEmissive = true;

    [[-w * 0.42, -d * 0.38], [-w * 0.42, d * 0.38], [w * 0.42, -d * 0.38], [w * 0.42, d * 0.38]].forEach(([lx, lz]) => {
      addCyl(lx, 0, lz, 0.07, 0.055, h - 0.18, legMat, 10, true, 0, 0.32);
    });
    addRoundBox(0, h - 0.18, 0, w, 0.18, d, 0.08, topMat, true, 0.22, 0.36);
    // Dual thin-bezel monitors with rich artwork texture
    addCyl(-0.2, h, -d * 0.16, 0.05, 0.05, 0.52, legMat, 8, true, 0.45, 0.25);
    addBox(-0.2, h + 0.42, -d * 0.14, 0.1, 1.15, Math.min(2.1, d * 0.34), legMat, true, 0.52, 0.25);
    addBox(-0.14, h + 0.46, -d * 0.14, 0.04, 1.05, Math.min(1.98, d * 0.32), screenMat, false, 0.58, 0.25);
    // Warm desk lamp
    addCyl(-w * 0.34, h, d * 0.22, 0.12, 0.16, 0.08, legMat, 12, true, 0.68, 0.2);
    addCyl(-w * 0.34, h + 0.08, d * 0.22, 0.03, 0.03, 0.72, legMat, 8, true, 0.7, 0.2);
    addSphere(-w * 0.3, h + 0.82, d * 0.22, 0.18, makeMat('#FFF7ED', { noMap: true, emissive: '#FDE68A', emissiveIntensity: isNight ? 2.2 : 0.75 }), 1, 0.9, 1, false, 0.74, 0.22);
    // Compact ergonomic chair beside desk
    addCyl(w * 0.62, 0, 0, 0.06, 0.06, h * 0.44, legMat, 10, true, 0.62, 0.25);
    addCyl(w * 0.62, 0.06, 0, 0.65, 0.65, 0.06, legMat, 5, true, 0.62, 0.25);
    addRoundBox(w * 0.62, h * 0.44, 0, 1.25, 0.18, 1.2, 0.18, new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.82 }), true, 0.68, 0.25);
    addRoundBox(w * 0.88, h * 0.54, 0, 0.18, 1.25, 1.12, 0.12, new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.82 }), true, 0.74, 0.24);
  }

  // ---------------- FLUTED OAK TV FEATURE WALL & OLED SCREEN ----------------
  else if (type === 'tv_unit') {
    animKind = 'stepped_wave';
    const consoleMat = makeMat('#C99B6B', { rx: 2, ry: 1 });
    const slateMat = new THREE.MeshStandardMaterial({ color: '#27303F', roughness: 0.6 });
    const slatMat = matWalnut();
    const screenMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: texScreen || null,
      emissive: new THREE.Color(texScreen ? '#FFFFFF' : '#38BDF8'),
      emissiveMap: texScreen || null,
      emissiveIntensity: isNight ? 1.1 : 0.45,
      roughness: 0.14,
    }) as any;
    screenMat.userDataStaticEmissive = true;

    // Floating console drawer
    addRoundBox(0, 0.22, 0, w, h * 0.22, d, 0.08, consoleMat, true, 0, 0.35);
    // Fluted slatted accent panel behind TV
    addBox(0, h * 0.26, -d * 0.36, w * 0.94, h * 0.72, 0.14, slateMat, true, 0.22, 0.34);
    const fluteCount = Math.max(8, Math.min(18, Math.round(w * 2.2)));
    const fw = (w * 0.92) / fluteCount;
    for (let i = 0; i < fluteCount; i += 1) {
      addBox(-w * 0.46 + (i + 0.5) * fw, h * 0.28, -d * 0.28, fw * 0.55, h * 0.68, 0.08, slatMat, false, 0.28 + (i / fluteCount) * 0.24, 0.24);
    }
    // Thin-bezel OLED TV with ambient warm backlight strip
    if (isNight) {
      const glow = makeMat('#FDE68A', { noMap: true, emissive: '#FBBF24', emissiveIntensity: 1.4 });
      addBox(0, h * 0.36, -d * 0.22, w * 0.75, h * 0.5, 0.05, glow, false, 0.5, 0.3);
    }
    addRoundBox(0, h * 0.35, -d * 0.16, w * 0.74, h * 0.52, 0.12, 0.04, matBlackSteel(), true, 0.52, 0.34);
    addBox(0, h * 0.38, -d * 0.09, w * 0.7, h * 0.46, 0.03, screenMat, false, 0.6, 0.36);
    // Soundbar on console
    addRoundBox(0, h * 0.24 + 0.22, d * 0.1, w * 0.42, 0.16, 0.22, 0.06, matBlackSteel(), true, 0.7, 0.28);
  }

  // ---------------- FRAMED MINIMALIST WALL ART ----------------
  else if (type === 'wall_art') {
    animKind = 'furniture_settle';
    const frameMat = matWalnut();
    const artMat = new THREE.MeshStandardMaterial({
      color: '#FAF6EE',
      map: texArt || null,
      roughness: 0.72,
    });
    addRoundBox(0, 0, 0, w, h, Math.max(0.14, d), 0.04, frameMat, true, 0, 0.5);
    addBox(0, 0.16, Math.max(0.08, d * 0.55), Math.max(0.1, w - 0.32), Math.max(0.1, h - 0.32), 0.04, artMat, false, 0.35, 0.55);
  }

  // ---------------- GLASS RAILING / SHELF ----------------
  else if (type === 'glass_shelf' || type === 'railing') {
    animKind = 'extrude_up';
    const glassM = matGlass('#BFE6FA', 0.32);
    const railMat = matWalnut();
    const postMat = matChrome();
    addBox(0, 0, 0, w, h, Math.min(0.12, d), glassM, false);
    addRoundBox(0, h - 0.12, 0, w + 0.08, 0.14, Math.max(0.18, d * 1.2), 0.05, railMat, true);
    const posts = Math.max(2, Math.min(6, Math.round(w / 2.8) + 1));
    for (let i = 0; i < posts; i += 1) {
      const px = -w / 2 + (w / Math.max(1, posts - 1)) * i;
      addCyl(px, 0, 0, 0.05, 0.05, h * 0.94, postMat, 8, false);
    }
  }

  // ---------------- BOTANICAL INDOOR PLANT / PLANTER ----------------
  else if (type === 'plant' || type === 'planter_box') {
    animKind = 'furniture_settle';
    const potMat = new THREE.MeshStandardMaterial({
      color: type === 'planter_box' ? '#5A616C' : '#C67B52',
      roughness: 0.62,
      metalness: 0.05,
    });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#3E2F23', roughness: 0.95 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#5D4432', roughness: 0.88 });
    const crownBase = Math.min(1.5, h * 0.34);

    if (type === 'planter_box') {
      addRoundBox(0, 0, 0, w * 0.88, crownBase, d * 0.88, 0.14, potMat, true, 0, 0.42);
      addBox(0, crownBase - 0.08, 0, w * 0.78, 0.1, d * 0.78, soilMat, false, 0.15, 0.35);
    } else {
      const rPot = Math.max(0.38, Math.min(w, d) * 0.34);
      addCyl(0, 0, 0, rPot * 1.16, rPot * 0.78, crownBase, potMat, 20, true, 0, 0.42);
      addCyl(0, crownBase - 0.08, 0, rPot * 1.06, rPot * 1.06, 0.08, soilMat, 18, false, 0.16, 0.32);
    }

    // Arching radial tropical Areca palm fronds (flat tapered leaf blades — zero broccoli spheres!)
    const leafCols = ['#245C42', '#2D6A4F', '#3A815E', '#40916C', '#4E9A6E'];
    const stemCount = type === 'planter_box' ? 4 : 3;
    const frondsPerStem = type === 'planter_box' ? 5 : 6;
    const baseStemH = Math.max(1.1, (h - crownBase) * 0.56);
    for (let st = 0; st < stemCount; st += 1) {
      const sAng = (st / stemCount) * Math.PI * 2 + 0.3;
      const sx = Math.cos(sAng) * (type === 'planter_box' ? w * 0.22 : 0.18);
      const sz = Math.sin(sAng) * (type === 'planter_box' ? d * 0.22 : 0.18);
      const sh = baseStemH * (0.78 + (st % 2) * 0.26);
      const trunk = addCyl(sx * 0.45, crownBase, sz * 0.45, 0.032, 0.055, sh, stemMat, 8, true, 0.2 + st * 0.05, 0.34);
      trunk.rotation.z = -sx * 0.22;
      trunk.rotation.x = sz * 0.22;

      for (let f = 0; f < frondsPerStem; f += 1) {
        const fAng = (f / frondsPerStem) * Math.PI * 2 + st * 0.55;
        const frondLen = Math.max(1.2, Math.min(w, d) * (0.68 + (f % 2) * 0.18));
        const frondGrp = new THREE.Group();
        const lMat = new THREE.MeshStandardMaterial({
          color: leafCols[(st + f) % leafCols.length],
          roughness: 0.48,
          metalness: 0.04,
          side: THREE.DoubleSide,
        });
        // Petiole stalk
        const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, frondLen, 6), lMat);
        petiole.position.set(0, frondLen * 0.5, 0);
        petiole.castShadow = true;
        frondGrp.add(petiole);
        // Paired slender palm leaflets along the frond spine
        const pairs = 5;
        for (let p = 0; p < pairs; p += 1) {
          const t = (p + 1) / (pairs + 1);
          const bladeW = 0.16 * (1 - t * 0.35);
          const bladeL = frondLen * (0.48 - t * 0.18);
          for (const side of [-1, 1]) {
            const blade = new THREE.Mesh(new THREE.ConeGeometry(bladeW, bladeL, 4), lMat);
            blade.scale.set(0.32, 1, 1);
            blade.position.set(side * bladeL * 0.34, t * frondLen, 0);
            blade.rotation.z = side * -1.08;
            blade.rotation.x = 0.18;
            blade.castShadow = true;
            frondGrp.add(blade);
          }
        }
        frondGrp.rotation.order = 'YXZ';
        frondGrp.rotation.y = fAng;
        frondGrp.rotation.x = 0.52 + (f % 3) * 0.24;
        registerChild(frondGrp, sx * 0.72, crownBase + sh * 0.96, sz * 0.72, true, 0.34 + f * 0.05, 0.45);
      }
    }
  }

  // ---------------- SPLIT INVERTER AC UNIT ----------------
  else if (type === 'ac_unit') {
    animKind = 'furniture_settle';
    const shellMat = new THREE.MeshStandardMaterial({ color: '#FAF8F5', roughness: 0.22, metalness: 0.08, envMapIntensity: 1.1 });
    addRoundBox(0, 0, 0, w, h, d, 0.16, shellMat, true, 0, 0.6);
    addBox(0, 0.08, d * 0.46, w * 0.88, h * 0.18, 0.08, matBlackSteel(), false, 0.4, 0.4);
    addBox(w * 0.32, h * 0.46, d * 0.52, 0.22, 0.1, 0.04, makeMat('#38BDF8', { noMap: true, emissive: '#38BDF8', emissiveIntensity: 1.2 }), false, 0.6, 0.35);
  }

  // ---------------- WOVEN RUG ----------------
  else if (type === 'rug') {
    animKind = 'unroll_rug';
    const rugMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: texRug || texFabric || null,
      bumpMap: bumpFabric || null,
      bumpScale: 0.04,
      roughness: 0.96,
    });
    addRoundBox(0, 0, 0, w, Math.max(0.05, h), d, 0.08, rugMat, false);
  }

  // ---------------- APPLIANCES / FRIDGE / MIRROR ----------------
  else if (type === 'fridge') {
    animKind = 'extrude_up';
    const body = new THREE.MeshStandardMaterial({ color: '#D1D5DB', roughness: 0.22, metalness: 0.72, envMapIntensity: 1.3 });
    addRoundBox(0, 0, 0, w, h, d, 0.12, body, true);
    addBox(0, h * 0.64, d * 0.5, w * 0.98, 0.06, 0.05, matBlackSteel(), false);
    addCyl(w * 0.36, h * 0.7, d * 0.56, 0.04, 0.04, h * 0.2, matChrome(), 10, false);
    addCyl(w * 0.36, h * 0.26, d * 0.56, 0.04, 0.04, h * 0.32, matChrome(), 10, false);
  } else if (type === 'mirror') {
    animKind = 'extrude_up';
    addRoundBox(0, 0, 0, w, h, Math.max(0.08, d), 0.14, matBrass(), true);
    addBox(0, 0.1, Math.max(0.05, d * 0.52), w - 0.18, h - 0.18, 0.04, matChrome(), false);
  }

  // ---------------- JOIST BEAM ----------------
  else if (type === 'joist_beam') {
    animKind = 'slab';
    addBox(0, 0, 0, w, h, d, makeMat(col), false);
  }

  // ---------------- COVE LED LIGHTS ----------------
  else if (isLight) {
    animKind = 'glow';
    addBox(0, 0, 0, w, h, d, makeMat(col, { noMap: true, emissive: '#FFE4A0', emissiveIntensity: isNight ? 2.4 : 0.75 }), false);
    const pLight = new THREE.PointLight('#FFD38A', isNight ? 2.4 : 0.35, 24, 1.5);
    pLight.position.set(0, -0.35, 0);
    grp.add(pLight);
  }

  // ---------------- DEFAULT ROUNDED ARCHITECTURAL ELEMENT ----------------
  else {
    animKind = 'furniture_settle';
    addRoundBox(0, 0, 0, w, h, d, 0.08, makeMat(col), true);
  }

  if (typeof it?.zone === 'string' && it.zone.trim()) {
    const sprite = buildRoomZoneLabelSprite(THREE, it.zone.trim());
    if (sprite) {
      sprite.position.set(0, h + 1.45, 0);
      grp.add(sprite);
    }
  }

  grp.userData.animKind = animKind;
  return grp;
}

export function buildRoomZoneLabelSprite(THREE: any, label: string) {
  if (typeof document === 'undefined' || !label) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(12, 12, 232, 40, 20);
    } else {
      ctx.rect(12, 12, 232, 40);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 18), 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }) as any;
    mat.userDataStaticEmissive = true;
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.5, 1.12, 1);
    return sprite;
  } catch {
    return null;
  }
}

/**
 * Smooth 60fps per-item architectural animation controller (0..1 reveal).
 * Eliminates double-bounce overshoot so furniture glides calmly into place.
 */
export function animateStudioItemGroup(grp: any, pRaw: number, targetY: number, isNight: boolean) {
  const p = clamp01(pRaw);
  const kind = grp?.userData?.animKind || 'furniture_settle';
  const itemType = String(grp?.userData?.itemType || '');

  if (p <= 0.001) {
    grp.visible = false;
    return;
  }
  grp.visible = true;

  // Gentle warm highlight while actively installing
  if (!/^(cove_light|pendant_light|floor|wall_back|wall_left|wall_right|rug)$/.test(itemType)) {
    const highlightStrength = p > 0.04 && p < 0.92 ? (1 - p) * 0.24 : 0;
    grp.traverse((ch: any) => {
      if (ch.isMesh && ch.material && ch.material.emissive && !ch.material.userDataStaticEmissive) {
        if (highlightStrength > 0.01) {
          ch.material.emissive.setHex(0xf59e0b);
          ch.material.emissiveIntensity = highlightStrength;
        } else if (ch.material.emissiveIntensity > 0) {
          ch.material.emissiveIntensity = 0;
        }
      }
    });
  }

  grp.children.forEach((child: any) => {
    if (child?.isSprite) {
      child.visible = p >= 0.88;
    }
  });

  if (kind === 'extrude_up') {
    const e = easeOutCubic(p);
    grp.position.y = targetY;
    grp.scale.set(1, Math.max(0.02, e), 1);
    return;
  }

  if (kind === 'unroll_rug') {
    const e = easeOutCubic(p);
    grp.position.y = targetY;
    grp.scale.set(1, 1, Math.max(0.04, e));
    return;
  }

  if (kind === 'slab') {
    const e = easeOutCubic(p);
    grp.position.y = targetY;
    grp.scale.set(Math.max(0.02, e), 1, Math.max(0.02, e));
    return;
  }

  if (kind === 'stepped_wave') {
    grp.position.y = targetY;
    grp.scale.set(1, 1, 1);
    grp.children.forEach((child: any) => {
      if (!child?.isMesh && !child?.isGroup) return;
      const st = Number(child.userData?.seqStart ?? 0);
      const sp = Math.max(0.08, Number(child.userData?.seqSpan ?? 0.35));
      const cp = clamp01((p - st) / sp);
      if (cp <= 0.005) {
        child.visible = false;
      } else {
        child.visible = true;
        const ec = easeOutCubic(cp);
        const eb = easeOutBack(cp);
        child.scale.set(Math.max(0.08, ec), Math.max(0.08, eb), Math.max(0.08, ec));
        const baseY = Number(child.userData?.baseY ?? 0);
        child.position.y = baseY + (1 - ec) * 0.36;
      }
    });
    return;
  }

  if (kind === 'glow') {
    const e = easeOutCubic(p);
    grp.position.y = targetY;
    grp.scale.set(Math.max(0.05, e), 1, 1);
    grp.traverse((child: any) => {
      if (child.isMesh && child.material && child.material.emissive && child.material.emissive.getHex() > 0 && typeof child.material.emissiveIntensity === 'number') {
        child.material.emissiveIntensity = (isNight ? 2.4 : 0.85) * e;
      }
      if (child.isPointLight) {
        child.intensity = (isNight ? 2.6 : 0.38) * e;
      }
    });
    return;
  }

  // Calm architectural furniture settle (no double-bounce rubber scaling!)
  const ec = easeOutCubic(p);
  grp.scale.set(1, 1, 1);
  grp.position.y = targetY + (1 - ec) * 0.65;
  grp.children.forEach((child: any) => {
    if (!child?.isMesh && !child?.isGroup) return;
    const st = Number(child.userData?.seqStart ?? 0);
    const sp = Math.max(0.12, Number(child.userData?.seqSpan ?? 1));
    const cp = clamp01((p - st) / sp);
    if (cp <= 0.01) {
      child.visible = false;
    } else {
      child.visible = true;
      const cEase = easeOutCubic(cp);
      child.scale.set(Math.max(0.12, cEase), Math.max(0.12, cEase), Math.max(0.12, cEase));
    }
  });
}
