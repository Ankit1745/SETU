/**
 * SETU 3D Studio Procedural Mesh Builders & Dynamic Step Timeline Math
 * Produces realistic multi-part Three.js geometry matching real construction
 * assemblies (stairs, pergola slats, sunken fountain, fluted TV, dual-monitor desk,
 * loft railing, sink & faucet, illuminated wardrobe, bed & cushions) and keeps
 * step timing synced across WebGL 3D, 2D fallback, step pills, and 9:16 export.
 */

export const STUDIO_SEC_PER_STEP = 2.6;
export const STUDIO_FINAL_ORBIT_HOLD_SEC = 3.2;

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
  return Number((clamped * STUDIO_SEC_PER_STEP - 0.35).toFixed(1));
}

export interface ThreeTexturePack {
  texTile?: any;
  texWood?: any;
  texFabric?: any;
  texPlaster?: any;
  isNight?: boolean;
}

export function buildRealisticStudioItemMesh(
  THREE: any,
  it: any,
  packs: ThreeTexturePack
) {
  const { texTile, texWood, texFabric, texPlaster, isNight } = packs;
  const grp = new THREE.Group();
  const type = String(it?.type || 'cabinet_base');
  const col = it?.colorHex || '#CBD5E1';
  const w = Math.max(0.2, Number(it?.w) || 2);
  const h = Math.max(0.12, Number(it?.h) || 2);
  const d = Math.max(0.2, Number(it?.d) || 2);

  const isWood = /wood|bed|wardrobe|cabinet|stair|dining|desk|tv_unit|door/.test(type) || col === '#D97706' || col === '#B45309' || col === '#92400E';
  const isFloorTile = type === 'floor' && !isWood;
  const isFabric = /sofa|rug/.test(type);
  const isLight = type === 'cove_light';
  const isWater = type === 'water_feature';
  const isGlass = /glass_shelf|window|railing/.test(type);

  const makeMat = (colorHex = col, opts: any = {}) =>
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: isGlass ? 0.14 : isLight ? 0.25 : isFloorTile ? 0.38 : isWood ? 0.54 : 0.78,
      metalness: isGlass || /counter|sink_counter|fridge|pergola|joist_beam/.test(type) ? 0.24 : 0.06,
      transparent: Boolean(isGlass || isWater || opts.transparent),
      opacity: opts.opacity ?? (isGlass ? 0.44 : isWater ? 0.78 : 1.0),
      emissive: isLight ? new THREE.Color('#FDE047') : opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: isLight ? (isNight ? 2.1 : 0.85) : opts.emissiveIntensity ?? 0,
      map: opts.noMap ? null : isFloorTile ? texTile : isWood ? texWood : isFabric ? texFabric : /wall_/.test(type) ? texPlaster : null,
    });

  const addBox = (bx: number, by: number, bz: number, bw: number, bh: number, bd: number, mat: any, cast = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.05, bw), Math.max(0.05, bh), Math.max(0.05, bd)), mat);
    m.position.set(bx, by + bh / 2, bz);
    m.castShadow = cast;
    m.receiveShadow = true;
    grp.add(m);
    return m;
  };

  if (type === 'bed') {
    const frameMat = makeMat('#78350F');
    const mattMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.88, map: texFabric });
    const throwMat = new THREE.MeshStandardMaterial({ color: '#0F766E', roughness: 0.82, map: texFabric });
    // Platform base + headboard
    addBox(0, 0, 0, w, Math.max(0.45, h * 0.38), d, frameMat);
    addBox(0, Math.max(0.45, h * 0.38), 0, w * 0.94, Math.max(0.55, h * 0.42), d * 0.94, mattMat);
    addBox(0, h * 0.8, d * 0.16, w * 0.95, 0.14, d * 0.56, throwMat);
    addBox(0, 0, -d / 2 + 0.18, w * 1.02, Math.max(2.6, h * 1.35), 0.34, frameMat);
    // Two plump pillows
    addBox(-w * 0.24, h * 0.82, -d / 2 + 0.85, w * 0.36, 0.28, 1.0, mattMat);
    addBox(w * 0.24, h * 0.82, -d / 2 + 0.85, w * 0.36, 0.28, 1.0, mattMat);
  } else if (type === 'sofa') {
    const sofaMat = makeMat(col);
    const cushionMat = makeMat(col, { opacity: 1 });
    addBox(0, 0.12, 0, w, h * 0.38, d, sofaMat);
    addBox(0, 0.12, -d * 0.38, w, h * 0.85, d * 0.24, sofaMat);
    addBox(-w * 0.45, 0.12, 0, w * 0.1, h * 0.62, d, sofaMat);
    addBox(w * 0.45, 0.12, 0, w * 0.1, h * 0.62, d, sofaMat);
    // Accent throw pillows
    addBox(-w * 0.3, h * 0.5, -d * 0.18, 0.75, 0.55, 0.35, makeMat('#F59E0B', { noMap: true }));
    addBox(w * 0.3, h * 0.5, -d * 0.18, 0.75, 0.55, 0.35, cushionMat);
  } else if (type === 'wardrobe' || type === 'cabinet_upper' || type === 'cabinet_base') {
    const cabMat = makeMat(col);
    const trimMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.35, metalness: 0.5 });
    const stripEmissive = isNight ? '#FDE047' : '#FEF3C7';
    addBox(0, 0, 0, w, h, d, cabMat);
    const doorCount = Math.max(2, Math.min(4, Math.round(w / 2.2)));
    for (let dc = 1; dc < doorCount; dc++) {
      const dx = -w / 2 + (w / doorCount) * dc;
      addBox(dx, 0.08, d / 2 + 0.02, 0.05, h - 0.16, 0.05, trimMat, false);
    }
    if (type === 'wardrobe') {
      addBox(0, 0.15, d / 2 + 0.03, w * 0.04, h * 0.82, 0.04, makeMat('#FDE047', { noMap: true, emissive: stripEmissive, emissiveIntensity: isNight ? 1.1 : 0.2 }), false);
    }
  } else if (type === 'staircase') {
    const stepMat = makeMat('#B45309');
    const railMat = new THREE.MeshStandardMaterial({ color: '#0F172A', metalness: 0.6, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#7DD3FC', transparent: true, opacity: 0.4, roughness: 0.12 });
    const treads = 7;
    const treadH = h / treads;
    const treadD = d / treads;
    for (let s = 0; s < treads; s++) {
      addBox(0, s * treadH, -d / 2 + (s + 0.5) * treadD, w * 0.92, treadH * 0.75, treadD * 0.96, stepMat);
    }
    // Side glass + rail baluster
    addBox(-w * 0.47, 0.2, 0, 0.08, h * 0.92, d * 0.96, glassMat, false);
    addBox(-w * 0.47, h * 0.95, 0, 0.14, 0.14, d, railMat);
  } else if (type === 'pergola') {
    const beamMat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.45, roughness: 0.4 });
    const slatMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.55, map: texWood });
    const pw = 0.28;
    // 4 posts
    addBox(-w / 2 + pw, 0, -d / 2 + pw, pw, h, pw, beamMat);
    addBox(w / 2 - pw, 0, -d / 2 + pw, pw, h, pw, beamMat);
    addBox(-w / 2 + pw, 0, d / 2 - pw, pw, h, pw, beamMat);
    addBox(w / 2 - pw, 0, d / 2 - pw, pw, h, pw, beamMat);
    // Louvered roof slats
    const slats = Math.max(4, Math.min(9, Math.round(d / 1.1)));
    for (let i = 0; i < slats; i++) {
      const sz = -d / 2 + ((i + 0.5) / slats) * d;
      addBox(0, h - 0.28, sz, w, 0.24, 0.32, slatMat);
    }
  } else if (type === 'dining_table') {
    const topMat = makeMat(col);
    const legMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.4, roughness: 0.45 });
    const chairMat = makeMat('#B45309');
    addBox(0, h - 0.2, 0, w, 0.2, d, topMat);
    addBox(-w * 0.42, 0, -d * 0.4, 0.18, h - 0.2, 0.18, legMat);
    addBox(w * 0.42, 0, -d * 0.4, 0.18, h - 0.2, 0.18, legMat);
    addBox(-w * 0.42, 0, d * 0.4, 0.18, h - 0.2, 0.18, legMat);
    addBox(w * 0.42, 0, d * 0.4, 0.18, h - 0.2, 0.18, legMat);
    // Side chairs
    addBox(-w * 0.52, 0, -d * 0.18, 0.9, h * 0.55, 0.9, chairMat);
    addBox(-w * 0.52, 0, d * 0.18, 0.9, h * 0.55, 0.9, chairMat);
    addBox(w * 0.52, 0, -d * 0.18, 0.9, h * 0.55, 0.9, chairMat);
    addBox(w * 0.52, 0, d * 0.18, 0.9, h * 0.55, 0.9, chairMat);
  } else if (type === 'sink_counter') {
    const stoneMat = makeMat('#0F172A', { noMap: true });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', metalness: 0.82, roughness: 0.22 });
    const bodyMat = makeMat('#1E293B', { noMap: true });
    addBox(0, 0, 0, w, Math.max(0.25, h * 0.85), d, bodyMat);
    addBox(0, Math.max(0.25, h * 0.85), 0, w * 1.02, 0.24, d * 1.04, stoneMat);
    // Stainless basin & faucet stem
    addBox(w * 0.18, h * 0.9, 0, Math.min(1.8, w * 0.28), 0.14, d * 0.62, steelMat);
    addBox(w * 0.18, h * 1.02, -d * 0.34, 0.12, 0.85, 0.12, steelMat);
    addBox(w * 0.18, h * 1.02 + 0.78, -d * 0.18, 0.1, 0.1, 0.42, steelMat);
  } else if (type === 'water_feature') {
    const curbMat = makeMat('#334155', { noMap: true });
    const waterMat = makeMat('#0EA5E9', { transparent: true, opacity: 0.76, emissive: '#0284C7', emissiveIntensity: isNight ? 0.55 : 0.15 });
    addBox(0, 0, 0, w, h, d, curbMat);
    addBox(0, h * 0.28, 0, w * 0.84, h * 0.76, d * 0.84, waterMat, false);
  } else if (type === 'desk') {
    const topMat = makeMat(col);
    const legMat = new THREE.MeshStandardMaterial({ color: '#0F172A', metalness: 0.5, roughness: 0.4 });
    const screenMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: isNight ? 1.1 : 0.45,
      roughness: 0.2,
    });
    addBox(0, h - 0.18, 0, w, 0.18, d, topMat);
    addBox(-w * 0.42, 0, -d * 0.42, 0.16, h - 0.18, 0.16, legMat);
    addBox(-w * 0.42, 0, d * 0.42, 0.16, h - 0.18, 0.16, legMat);
    addBox(w * 0.42, 0, -d * 0.42, 0.16, h - 0.18, 0.16, legMat);
    addBox(w * 0.42, 0, d * 0.42, 0.16, h - 0.18, 0.16, legMat);
    // Dual monitor screen setup
    addBox(0, h, -d * 0.18, 0.22, 1.35, Math.min(2.2, d * 0.36), screenMat);
    addBox(0, h, d * 0.2, 0.22, 1.35, Math.min(2.0, d * 0.34), screenMat);
  } else if (type === 'tv_unit') {
    const consoleMat = makeMat('#78350F');
    const panelMat = makeMat(col);
    const screenMat = new THREE.MeshStandardMaterial({
      color: '#090D16',
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: isNight ? 0.9 : 0.28,
      roughness: 0.18,
    });
    addBox(0, 0, 0, w, h * 0.26, d, consoleMat);
    addBox(0, h * 0.28, -d * 0.32, w * 0.92, h * 0.68, 0.18, panelMat);
    addBox(0, h * 0.36, -d * 0.14, w * 0.72, h * 0.5, 0.14, screenMat);
  } else if (type === 'glass_shelf' || type === 'railing') {
    const glassMat = makeMat(col, { transparent: true, opacity: 0.42 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#0F172A', metalness: 0.55, roughness: 0.35 });
    addBox(0, 0, 0, w, h, d, glassMat, false);
    addBox(0, h - 0.12, 0, w, 0.12, Math.max(0.14, d * 1.15), railMat);
  } else if (type === 'plant' || type === 'planter_box') {
    const potMat = new THREE.MeshStandardMaterial({ color: type === 'planter_box' ? '#475569' : '#7C2D12', roughness: 0.78 });
    addBox(0, 0, 0, w * 0.7, Math.min(1.4, h * 0.36), d * 0.7, potMat);
    const crownBase = Math.min(1.4, h * 0.36);
    const crownMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(Math.max(0.65, Math.min(w, d) * 0.46), 1),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 })
    );
    crownMesh.position.set(0, crownBase + (h - crownBase) * 0.5, 0);
    crownMesh.castShadow = true;
    grp.add(crownMesh);
  } else {
    addBox(0, 0, 0, w, h, d, makeMat(col), !isLight);
    if (isLight && isNight) {
      const pLight = new THREE.PointLight('#FDE047', 1.8, 18);
      pLight.position.set(0, -0.35, 0);
      grp.add(pLight);
    }
  }

  return grp;
}
