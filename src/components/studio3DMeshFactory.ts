/**
 * SETU 3D Studio Procedural Mesh Builders & Smooth Architectural Animation Engine
 * Renders refined multi-mesh Three.js assemblies with piece-by-piece smooth
 * progression (plank-by-plank floor, tread-by-tread stairs, slat-by-slat pergola,
 * rise-up walls & spring-settled furniture) matching architectural timelapse videos.
 */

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
  const c1 = 1.45;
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

export interface ThreeTexturePack {
  texTile?: any;
  texWood?: any;
  texFabric?: any;
  texPlaster?: any;
  isNight?: boolean;
}

/**
 * Maps overly dark architectural palette colors into warm, modern natural materials.
 */
function refineMaterialHex(rawHex: string, type: string): string {
  const h = String(rawHex || '').toUpperCase();
  if (h === '#78350F' || h === '#7F1D1D' || h === '#9A3412') return '#D2A373'; // warm light oak
  if (h === '#92400E' || h === '#8E5A31') return '#C4915C'; // warm natural teak
  if (h === '#0F172A' && !/shop_shutter|sink_counter|tv_unit/.test(type)) return '#334155';
  if ((h === '#CBD5E1' || h === '#94A3B8') && /wall_/.test(type)) return '#F1F5F9';
  return rawHex || '#CBD5E1';
}

export function buildRealisticStudioItemMesh(
  THREE: any,
  it: any,
  packs: ThreeTexturePack
) {
  const { texTile, texWood, texFabric, texPlaster, isNight } = packs;
  const grp = new THREE.Group();
  const type = String(it?.type || 'cabinet_base');
  const col = refineMaterialHex(it?.colorHex || '#CBD5E1', type);
  const w = Math.max(0.2, Number(it?.w) || 2);
  const h = Math.max(0.12, Number(it?.h) || 2);
  const d = Math.max(0.2, Number(it?.d) || 2);

  const isWood = /wood|bed|wardrobe|cabinet|stair|dining|desk|tv_unit|door/.test(type) || ['#D97706', '#B45309', '#92400E', '#B8844F', '#8E5A31'].includes(col);
  const isFloorTile = type === 'floor' && !isWood;
  const isFabric = /sofa|rug|curtain/.test(type);
  const isLight = type === 'cove_light' || type === 'pendant_light';
  const isWater = type === 'water_feature';
  const isGlass = /glass_shelf|window|railing|shower_enclosure/.test(type);
  const isWallSurface = /wall_|partition_wall/.test(type);

  const scaleTexture = (srcTex: any, repeatX: number, repeatY: number) => {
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
    const rawMap = opts.noMap ? null : isFloorTile ? texTile : isWood ? texWood : isFabric ? texFabric : isWallSurface ? texPlaster : null;
    const mapped = rawMap ? scaleTexture(rawMap, opts.rx ?? Math.max(1, w / 4), opts.ry ?? Math.max(1, (isWallSurface ? h : d) / 4)) : null;
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: isGlass ? 0.12 : isLight ? 0.2 : isFloorTile ? 0.32 : isWood ? 0.48 : 0.72,
      metalness: isGlass || /counter|sink_counter|fridge|pergola|joist_beam|chimney/.test(type) ? 0.22 : 0.05,
      transparent: Boolean(isGlass || isWater || opts.transparent),
      opacity: opts.opacity ?? (isGlass ? 0.38 : isWater ? 0.78 : 1.0),
      emissive: isLight ? new THREE.Color('#FDE047') : opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: isLight ? (isNight ? 2.1 : 0.9) : opts.emissiveIntensity ?? 0,
      map: mapped,
    });
    if (isLight || opts.emissive) {
      mat.userDataStaticEmissive = true;
    }
    return mat;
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
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.04, bw), Math.max(0.04, bh), Math.max(0.04, bd)), mat);
    const targetY = by + bh / 2;
    m.position.set(bx, targetY, bz);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.userData = { seqStart, seqSpan, baseY: targetY, baseScale: 1 };
    grp.add(m);
    return m;
  };

  let animKind: 'slab' | 'extrude_up' | 'stepped_wave' | 'furniture_settle' | 'glow' | 'unroll_rug' = 'furniture_settle';

  if (type === 'floor' && !it?.locked) {
    animKind = 'stepped_wave';
    const strips = 6;
    const stripMat = makeMat(col);
    const altMat = makeMat(isWood ? '#D4A36A' : col, { noMap: !isWood });
    const stripD = d / strips;
    for (let s = 0; s < strips; s += 1) {
      addBox(
        0,
        0,
        -d / 2 + (s + 0.5) * stripD,
        w,
        h,
        stripD * 0.96,
        s % 2 === 0 ? stripMat : altMat,
        false,
        (s / strips) * 0.72,
        0.28
      );
    }
  } else if (type === 'bed') {
    animKind = 'furniture_settle';
    const frameMat = makeMat('#B8844F');
    const mattMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.84, map: texFabric });
    const throwMat = new THREE.MeshStandardMaterial({ color: '#0F766E', roughness: 0.78, map: texFabric });
    addBox(0, 0, 0, w, Math.max(0.45, h * 0.38), d, frameMat, true, 0, 0.45);
    addBox(0, Math.max(0.45, h * 0.38), 0, w * 0.94, Math.max(0.55, h * 0.42), d * 0.94, mattMat, true, 0.25, 0.5);
    addBox(0, h * 0.8, d * 0.16, w * 0.95, 0.14, d * 0.56, throwMat, true, 0.45, 0.4);
    addBox(0, 0, -d / 2 + 0.18, w * 1.02, Math.max(2.6, h * 1.35), 0.32, frameMat, true, 0.15, 0.55);
    addBox(-w * 0.24, h * 0.84, -d / 2 + 0.85, w * 0.36, 0.28, 1.0, mattMat, true, 0.6, 0.4);
    addBox(w * 0.24, h * 0.84, -d / 2 + 0.85, w * 0.36, 0.28, 1.0, mattMat, true, 0.7, 0.3);
  } else if (type === 'sofa') {
    animKind = 'furniture_settle';
    const sofaMat = makeMat(col);
    addBox(0, 0.12, 0, w, h * 0.38, d, sofaMat, true, 0, 0.55);
    addBox(0, 0.12, -d * 0.38, w, h * 0.85, d * 0.24, sofaMat, true, 0.15, 0.55);
    addBox(-w * 0.45, 0.12, 0, w * 0.1, h * 0.62, d, sofaMat, true, 0.25, 0.5);
    addBox(w * 0.45, 0.12, 0, w * 0.1, h * 0.62, d, sofaMat, true, 0.3, 0.5);
    addBox(-w * 0.3, h * 0.5, -d * 0.18, 0.75, 0.55, 0.35, makeMat('#F59E0B', { noMap: true }), true, 0.62, 0.38);
    addBox(w * 0.3, h * 0.5, -d * 0.18, 0.75, 0.55, 0.35, makeMat('#F8FAFC', { noMap: true }), true, 0.7, 0.3);
  } else if (type === 'wardrobe' || type === 'cabinet_upper' || type === 'cabinet_base') {
    animKind = 'extrude_up';
    const cabMat = makeMat(col);
    const trimMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.3, metalness: 0.75 });
    const stripEmissive = isNight ? '#FDE047' : '#FEF3C7';
    addBox(0, 0, 0, w, h, d, cabMat);
    const doorCount = Math.max(2, Math.min(4, Math.round(w / 2.2)));
    for (let dc = 1; dc < doorCount; dc += 1) {
      const dx = -w / 2 + (w / doorCount) * dc;
      addBox(dx, 0.1, d / 2 + 0.02, 0.05, h * 0.55, 0.05, trimMat, false);
    }
    if (type === 'wardrobe') {
      addBox(0, 0.15, d / 2 + 0.03, w * 0.03, h * 0.82, 0.04, makeMat('#FDE047', { noMap: true, emissive: stripEmissive, emissiveIntensity: isNight ? 1.2 : 0.28 }), false);
    }
  } else if (type === 'partition_wall') {
    animKind = 'extrude_up';
    const wallMat = makeMat(col);
    const skirtingMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 });
    const baseH = Math.min(0.45, h * 0.06);
    addBox(0, 0, 0, w * 1.01, baseH, d * 1.06, skirtingMat, true);
    addBox(0, baseH, 0, w, Math.max(0.2, h - baseH), d, wallMat, true);
  } else if (type === 'wc_toilet') {
    animKind = 'stepped_wave';
    const ceramicMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.15, metalness: 0.08 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.2, metalness: 0.85 });
    addBox(0, 0, -d * 0.34, w * 0.88, h * 0.92, d * 0.28, ceramicMat, true, 0, 0.45);
    addBox(0, h * 0.92, -d * 0.34, w * 0.28, 0.06, d * 0.14, chromeMat, false, 0.35, 0.35);
    addBox(0, 0, d * 0.14, w * 0.52, h * 0.48, d * 0.52, ceramicMat, true, 0.25, 0.45);
    addBox(0, h * 0.48, d * 0.14, w * 0.78, h * 0.14, d * 0.68, ceramicMat, true, 0.55, 0.45);
  } else if (type === 'shower_enclosure') {
    animKind = 'stepped_wave';
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.6, roughness: 0.3 });
    const glassMat = makeMat('#7DD3FC', { transparent: true, opacity: 0.32 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.88, roughness: 0.18 });
    addBox(0, 0, 0, w, 0.14, d, frameMat, true, 0, 0.3);
    addBox(-w / 2 + 0.06, 0.14, 0, 0.08, h - 0.14, d, glassMat, false, 0.2, 0.45);
    addBox(0, 0.14, d / 2 - 0.06, w, h - 0.14, 0.08, glassMat, false, 0.35, 0.45);
    addBox(0, h * 0.88, -d * 0.25, 0.14, 0.14, d * 0.45, chromeMat, true, 0.65, 0.35);
    addBox(0, h * 0.83, -d * 0.04, 0.72, 0.08, 0.72, chromeMat, true, 0.72, 0.28);
  } else if (type === 'chimney') {
    animKind = 'stepped_wave';
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.28 });
    const glassMat = makeMat('#0F172A', { noMap: true });
    const taskLight = makeMat('#FEF08A', { noMap: true, emissive: '#FDE047', emissiveIntensity: isNight ? 1.4 : 0.45 });
    addBox(0, 0, 0, w, h * 0.22, d, glassMat, true, 0, 0.45);
    addBox(0, -0.04, d * 0.18, w * 0.72, 0.05, d * 0.18, taskLight, false, 0.55, 0.45);
    addBox(0, h * 0.22, -d * 0.15, w * 0.38, h * 0.78, d * 0.46, bodyMat, true, 0.25, 0.55);
  } else if (type === 'curtain') {
    animKind = 'stepped_wave';
    const rodMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.3 });
    const drapeMat = makeMat(col);
    addBox(0, h - 0.12, 0, w * 1.06, 0.12, d * 0.5, rodMat, true, 0, 0.3);
    const pleats = Math.max(6, Math.round(w * 2));
    const pleatW = w / pleats;
    for (let pi = 0; pi < pleats; pi += 1) {
      addBox(
        -w / 2 + (pi + 0.5) * pleatW,
        0,
        pi % 2 === 0 ? d * 0.18 : -d * 0.1,
        pleatW * 0.92,
        h - 0.14,
        d * 0.55,
        drapeMat,
        true,
        (pi / pleats) * 0.65,
        0.35
      );
    }
  } else if (type === 'pendant_light') {
    animKind = 'glow';
    const cordMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.4, roughness: 0.5 });
    const bulbMat = makeMat(col, { noMap: true, emissive: '#FDE047', emissiveIntensity: isNight ? 2.1 : 0.9 });
    const count = w > 2.2 || d > 2.2 ? 3 : 1;
    for (let ci = 0; ci < count; ci += 1) {
      const offset = count === 1 ? 0 : (ci - 1) * (Math.max(w, d) * 0.34);
      const px = w >= d ? offset : 0;
      const pz = d > w ? offset : 0;
      addBox(px, h * 0.34, pz, 0.06, h * 0.66, 0.06, cordMat, false);
      addBox(px, 0, pz, 0.56, Math.min(0.65, h * 0.34), 0.56, bulbMat, false);
    }
    const pLight = new THREE.PointLight('#FDE047', isNight ? 1.6 : 0.35, 16);
    pLight.position.set(0, -0.35, 0);
    grp.add(pLight);
  } else if (type === 'staircase') {
    animKind = 'stepped_wave';
    const stepMat = makeMat('#D2A373');
    const riserMat = makeMat('#F8FAFC', { noMap: true });
    const railMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#7DD3FC', transparent: true, opacity: 0.38, roughness: 0.12 });
    const treads = 7;
    const treadH = h / treads;
    const treadD = d / treads;
    for (let s = 0; s < treads; s += 1) {
      const st = (s / treads) * 0.68;
      addBox(0, s * treadH, -d / 2 + (s + 0.5) * treadD, w * 0.9, treadH * 0.42, treadD * 0.86, riserMat, true, st, 0.25);
      addBox(0, s * treadH + treadH * 0.42, -d / 2 + (s + 0.5) * treadD, w * 0.94, treadH * 0.24, treadD * 0.98, stepMat, true, st + 0.04, 0.25);
    }
    addBox(-w * 0.47, 0.2, 0, 0.08, h * 0.92, d * 0.96, glassMat, false, 0.68, 0.32);
    addBox(-w * 0.47, h * 0.95, 0, 0.13, 0.13, d, railMat, true, 0.72, 0.28);
  } else if (type === 'pergola') {
    animKind = 'stepped_wave';
    const beamMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.45, roughness: 0.38 });
    const slatMat = new THREE.MeshStandardMaterial({ color: '#C5935B', roughness: 0.5, map: texWood });
    const pw = 0.28;
    addBox(-w / 2 + pw, 0, -d / 2 + pw, pw, h, pw, beamMat, true, 0, 0.32);
    addBox(w / 2 - pw, 0, -d / 2 + pw, pw, h, pw, beamMat, true, 0.06, 0.32);
    addBox(-w / 2 + pw, 0, d / 2 - pw, pw, h, pw, beamMat, true, 0.12, 0.32);
    addBox(w / 2 - pw, 0, d / 2 - pw, pw, h, pw, beamMat, true, 0.18, 0.32);
    const slats = Math.max(5, Math.min(10, Math.round(d / 1.0)));
    for (let i = 0; i < slats; i += 1) {
      const sz = -d / 2 + ((i + 0.5) / slats) * d;
      addBox(0, h - 0.28, sz, w, 0.22, 0.3, slatMat, true, 0.32 + (i / slats) * 0.56, 0.18);
    }
  } else if (type === 'dining_table') {
    animKind = 'stepped_wave';
    const topMat = makeMat('#C5935B');
    const legMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.4, roughness: 0.45 });
    const chairMat = makeMat('#B8844F');
    addBox(0, h - 0.2, 0, w, 0.2, d, topMat, true, 0.1, 0.38);
    addBox(-w * 0.42, 0, -d * 0.4, 0.18, h - 0.2, 0.18, legMat, true, 0, 0.35);
    addBox(w * 0.42, 0, -d * 0.4, 0.18, h - 0.2, 0.18, legMat, true, 0, 0.35);
    addBox(-w * 0.42, 0, d * 0.4, 0.18, h - 0.2, 0.18, legMat, true, 0, 0.35);
    addBox(w * 0.42, 0, d * 0.4, 0.18, h - 0.2, 0.18, legMat, true, 0, 0.35);
    addBox(-w * 0.52, 0, -d * 0.18, 0.9, h * 0.55, 0.9, chairMat, true, 0.45, 0.3);
    addBox(-w * 0.52, 0, d * 0.18, 0.9, h * 0.55, 0.9, chairMat, true, 0.55, 0.3);
    addBox(w * 0.52, 0, -d * 0.18, 0.9, h * 0.55, 0.9, chairMat, true, 0.65, 0.3);
    addBox(w * 0.52, 0, d * 0.18, 0.9, h * 0.55, 0.9, chairMat, true, 0.72, 0.28);
  } else if (type === 'sink_counter') {
    animKind = 'stepped_wave';
    const stoneMat = makeMat('#1E293B', { noMap: true });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.85, roughness: 0.18 });
    const bodyMat = makeMat('#0F766E', { noMap: true });
    addBox(0, 0, 0, w, Math.max(0.25, h * 0.85), d, bodyMat, true, 0, 0.45);
    addBox(0, Math.max(0.25, h * 0.85), 0, w * 1.02, 0.24, d * 1.04, stoneMat, true, 0.35, 0.35);
    addBox(w * 0.18, h * 0.9, 0, Math.min(1.8, w * 0.28), 0.14, d * 0.62, steelMat, true, 0.6, 0.25);
    addBox(w * 0.18, h * 1.02, -d * 0.34, 0.12, 0.85, 0.12, steelMat, true, 0.72, 0.28);
    addBox(w * 0.18, h * 1.02 + 0.78, -d * 0.18, 0.1, 0.1, 0.42, steelMat, true, 0.76, 0.24);
  } else if (type === 'water_feature') {
    animKind = 'slab';
    const curbMat = makeMat('#334155', { noMap: true });
    const waterMat = makeMat('#0EA5E9', { transparent: true, opacity: 0.78, emissive: '#0284C7', emissiveIntensity: isNight ? 0.6 : 0.18 });
    addBox(0, 0, 0, w, h, d, curbMat);
    addBox(0, h * 0.28, 0, w * 0.84, h * 0.76, d * 0.84, waterMat, false);
  } else if (type === 'desk') {
    animKind = 'stepped_wave';
    const topMat = makeMat('#C5935B');
    const legMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.4 });
    const screenMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: isNight ? 1.2 : 0.5,
      roughness: 0.18,
    }) as any;
    screenMat.userDataStaticEmissive = true;
    addBox(-w * 0.42, 0, -d * 0.42, 0.16, h - 0.18, 0.16, legMat, true, 0, 0.35);
    addBox(-w * 0.42, 0, d * 0.42, 0.16, h - 0.18, 0.16, legMat, true, 0, 0.35);
    addBox(w * 0.42, 0, -d * 0.42, 0.16, h - 0.18, 0.16, legMat, true, 0, 0.35);
    addBox(w * 0.42, 0, d * 0.42, 0.16, h - 0.18, 0.16, legMat, true, 0, 0.35);
    addBox(0, h - 0.18, 0, w, 0.18, d, topMat, true, 0.25, 0.4);
    addBox(0, h, -d * 0.18, 0.2, 1.35, Math.min(2.2, d * 0.36), screenMat, true, 0.58, 0.28);
    addBox(0, h, d * 0.2, 0.2, 1.35, Math.min(2.0, d * 0.34), screenMat, true, 0.72, 0.28);
  } else if (type === 'tv_unit') {
    animKind = 'stepped_wave';
    const consoleMat = makeMat('#C5935B');
    const panelMat = makeMat('#334155', { noMap: true });
    const screenMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: isNight ? 1.0 : 0.32,
      roughness: 0.16,
    }) as any;
    screenMat.userDataStaticEmissive = true;
    addBox(0, 0, 0, w, h * 0.26, d, consoleMat, true, 0, 0.4);
    addBox(0, h * 0.28, -d * 0.32, w * 0.92, h * 0.68, 0.18, panelMat, true, 0.28, 0.4);
    addBox(0, h * 0.36, -d * 0.14, w * 0.72, h * 0.5, 0.14, screenMat, true, 0.58, 0.42);
  } else if (type === 'glass_shelf' || type === 'railing') {
    animKind = 'extrude_up';
    const glassMat = makeMat(col, { transparent: true, opacity: 0.38 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.35 });
    addBox(0, 0, 0, w, h, d, glassMat, false);
    addBox(0, h - 0.12, 0, w, 0.12, Math.max(0.14, d * 1.15), railMat);
  } else if (type === 'plant' || type === 'planter_box') {
    animKind = 'furniture_settle';
    const potMat = new THREE.MeshStandardMaterial({ color: type === 'planter_box' ? '#64748B' : '#B45309', roughness: 0.7 });
    const crownBase = Math.min(1.4, h * 0.36);
    addBox(0, 0, 0, w * 0.7, crownBase, d * 0.7, potMat, true, 0, 0.5);
    const crownMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(Math.max(0.65, Math.min(w, d) * 0.46), 1),
      new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.72 })
    );
    crownMesh.position.set(0, crownBase + (h - crownBase) * 0.5, 0);
    crownMesh.castShadow = true;
    crownMesh.userData = { seqStart: 0.35, seqSpan: 0.65, baseY: crownMesh.position.y, baseScale: 1 };
    grp.add(crownMesh);
  } else if (/^wall_|^column$|^door$|^window$|^shop_shutter$|^fridge$|^mirror$/.test(type)) {
    animKind = 'extrude_up';
    addBox(0, 0, 0, w, h, d, makeMat(col), !isLight);
  } else if (type === 'rug') {
    animKind = 'unroll_rug';
    addBox(0, 0, 0, w, h, d, makeMat(col), false);
  } else if (type === 'floor' || type === 'joist_beam') {
    animKind = 'slab';
    addBox(0, 0, 0, w, h, d, makeMat(col), false);
  } else if (isLight) {
    animKind = 'glow';
    addBox(0, 0, 0, w, h, d, makeMat(col), false);
    const pLight = new THREE.PointLight('#FDE047', isNight ? 2.0 : 0.2, 22);
    pLight.position.set(0, -0.35, 0);
    grp.add(pLight);
  } else {
    animKind = 'furniture_settle';
    addBox(0, 0, 0, w, h, d, makeMat(col), true);
  }

  // Subtle floating 3D room-zone tag when blueprint item defines it::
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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(10, 10, 236, 44, 18);
    } else {
      ctx.rect(10, 10, 236, 44);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 18), 128, 33);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }) as any;
    mat.userDataStaticEmissive = true;
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.8, 1.2, 1);
    return sprite;
  } catch {
    return null;
  }
}

/**
 * Smooth 60fps per-item architectural animation controller (0..1 reveal).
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

  // Subtle warm highlight while piece is actively building (clears seamlessly on completion)
  if (itemType !== 'cove_light' && itemType !== 'floor' && itemType !== 'wall_back' && itemType !== 'wall_left') {
    const highlightStrength = p > 0.03 && p < 0.94 ? (1 - p) * 0.35 : 0;
    grp.traverse((ch: any) => {
      if (ch.isMesh && ch.material && ch.material.emissive && !ch.material.userDataStaticEmissive) {
        if (highlightStrength > 0.01) {
          ch.material.emissive.setHex(0xf59e0b);
          ch.material.emissiveIntensity = highlightStrength;
        } else if (ch.material.emissiveIntensity > 0 && itemType !== 'tv_unit' && itemType !== 'desk' && itemType !== 'water_feature') {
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
      if (!child?.isMesh) return;
      const st = Number(child.userData?.seqStart ?? 0);
      const sp = Math.max(0.08, Number(child.userData?.seqSpan ?? 0.35));
      const cp = clamp01((p - st) / sp);
      if (cp <= 0.005) {
        child.visible = false;
      } else {
        child.visible = true;
        const eb = easeOutBack(cp);
        child.scale.set(Math.max(0.05, eb), Math.max(0.05, eb), Math.max(0.05, eb));
        const baseY = Number(child.userData?.baseY ?? 0);
        child.position.y = baseY + (1 - easeOutCubic(cp)) * 0.45;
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
        child.material.emissiveIntensity = (isNight ? 2.2 : 0.9) * e;
      }
      if (child.isPointLight) {
        child.intensity = (isNight ? 2.1 : 0.25) * e;
      }
    });
    return;
  }

  // Smooth spring furniture arrival with tiny cushion float (never sky-drop)
  const eb = Math.max(0.15, easeOutBack(p));
  const ec = easeOutCubic(p);
  grp.scale.set(eb, eb, eb);
  grp.position.y = targetY + (1 - ec) * 0.85;
  grp.children.forEach((child: any) => {
    if (!child?.isMesh) return;
    const st = Number(child.userData?.seqStart ?? 0);
    const sp = Math.max(0.1, Number(child.userData?.seqSpan ?? 1));
    const cp = clamp01((p - st) / sp);
    child.visible = cp > 0.01;
    const cb = Math.max(0.05, easeOutBack(cp));
    child.scale.set(cb, cb, cb);
  });
}
