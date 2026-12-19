/**
 * Procedural PBR Texture & Studio Environment Map Generator for SETU 3D Studio.
 * Zero external downloads, zero API cost — runs instantaneously in the browser.
 * Produces rich 512x512 albedo + bump maps for marble tiles, warm oak planks,
 * lime plaster, bouclé fabric, woven rugs, corrugated shutters, framed art,
 * OLED screen displays, and a soft studio PMREM environment reflection map.
 */

export interface StudioPbrPack {
  texTile?: any;
  bumpTile?: any;
  texWood?: any;
  bumpWood?: any;
  texFabric?: any;
  bumpFabric?: any;
  texPlaster?: any;
  bumpPlaster?: any;
  texRug?: any;
  texShutter?: any;
  bumpShutter?: any;
  texScreen?: any;
  texArt?: any;
  texBackdropDay?: any;
  texBackdropNight?: any;
  isNight?: boolean;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTex(THREE: any, canvas: HTMLCanvasElement, repeat = true, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = 4;
  if (isColor && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createStudioEnvironmentMap(THREE: any, renderer: any, isNight: boolean) {
  if (typeof document === 'undefined' || !THREE.PMREMGenerator || !renderer) return null;
  try {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (isNight) {
      grad.addColorStop(0.0, '#1B2A4A');
      grad.addColorStop(0.45, '#111827');
      grad.addColorStop(0.55, '#1F1A17');
      grad.addColorStop(1.0, '#090D16');
    } else {
      grad.addColorStop(0.0, '#FFFFFF');
      grad.addColorStop(0.32, '#EBF3FA');
      grad.addColorStop(0.52, '#F7F2E8');
      grad.addColorStop(1.0, '#CBD5E1');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Softbox studio light panels for crisp specular highlights on chrome, glass & marble
    const drawSoftbox = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.save();
      const rg = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, Math.max(w, h) * 0.72);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    };

    if (isNight) {
      drawSoftbox(60, 28, 160, 72, 'rgba(255,214,153,0.82)');
      drawSoftbox(300, 44, 150, 70, 'rgba(251,191,36,0.58)');
      drawSoftbox(190, 86, 120, 62, 'rgba(125,211,252,0.42)');
    } else {
      drawSoftbox(55, 18, 190, 78, 'rgba(255,252,242,0.96)');
      drawSoftbox(295, 30, 165, 76, 'rgba(224,242,254,0.86)');
      drawSoftbox(185, 84, 150, 68, 'rgba(255,247,237,0.72)');
    }

    const eqTex = new THREE.CanvasTexture(c);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.SRGBColorSpace) eqTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envTarget = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmrem.dispose();
    return envTarget.texture;
  } catch {
    return null;
  }
}

export function createStudioBackdropTexture(THREE: any, isNight: boolean) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(256, 200, 40, 256, 256, 390);
  if (isNight) {
    grad.addColorStop(0.0, '#1E2A42');
    grad.addColorStop(0.55, '#111827');
    grad.addColorStop(1.0, '#070B14');
  } else {
    grad.addColorStop(0.0, '#FFFFFF');
    grad.addColorStop(0.52, '#EEF2F7');
    grad.addColorStop(1.0, '#DCE4EF');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  return configureTex(THREE, c, false, true);
}

export function createStudioPbrPack(THREE: any, isNight: boolean): StudioPbrPack {
  if (typeof document === 'undefined') return { isNight };

  // 1. Honed Italian Marble / Vitrified Tile (512x512 + Bump)
  const tileCanvas = document.createElement('canvas');
  const tileBump = document.createElement('canvas');
  tileCanvas.width = tileBump.width = 512;
  tileCanvas.height = tileBump.height = 512;
  const tCtx = tileCanvas.getContext('2d');
  const tbCtx = tileBump.getContext('2d');
  if (tCtx && tbCtx) {
    const r = mulberry32(101);
    tCtx.fillStyle = '#F7F5F1';
    tCtx.fillRect(0, 0, 512, 512);
    tbCtx.fillStyle = '#DCDCDC';
    tbCtx.fillRect(0, 0, 512, 512);

    // Subtle per-tile tonal variation (2x2 large format slabs)
    const slabSize = 256;
    for (let gy = 0; gy < 2; gy += 1) {
      for (let gx = 0; gx < 2; gx += 1) {
        const shade = 243 + Math.floor(r() * 8);
        tCtx.fillStyle = `rgb(${shade},${shade - 2},${shade - 5})`;
        tCtx.fillRect(gx * slabSize, gy * slabSize, slabSize, slabSize);

        // Organic Calacatta marble veins
        for (let v = 0; v < 5; v += 1) {
          tCtx.beginPath();
          let vx = gx * slabSize + r() * slabSize;
          let vy = gy * slabSize + r() * slabSize;
          tCtx.moveTo(vx, vy);
          for (let seg = 0; seg < 6; seg += 1) {
            vx += (r() - 0.35) * 68;
            vy += (r() - 0.35) * 58;
            tCtx.quadraticCurveTo(
              vx + (r() - 0.5) * 20,
              vy + (r() - 0.5) * 20,
              Math.max(gx * slabSize, Math.min((gx + 1) * slabSize, vx)),
              Math.max(gy * slabSize, Math.min((gy + 1) * slabSize, vy))
            );
          }
          tCtx.strokeStyle = v % 3 === 0 ? 'rgba(148,140,130,0.16)' : 'rgba(180,174,165,0.11)';
          tCtx.lineWidth = v % 2 === 0 ? 1.8 : 0.9;
          tCtx.stroke();
        }
      }
    }

    // Crisp recessed grout lines
    tCtx.strokeStyle = 'rgba(120,126,136,0.38)';
    tCtx.lineWidth = 4;
    tbCtx.strokeStyle = '#404040';
    tbCtx.lineWidth = 5;
    for (let i = 0; i <= 512; i += 256) {
      tCtx.beginPath();
      tCtx.moveTo(i, 0);
      tCtx.lineTo(i, 512);
      tCtx.stroke();
      tCtx.beginPath();
      tCtx.moveTo(0, i);
      tCtx.lineTo(512, i);
      tCtx.stroke();

      tbCtx.beginPath();
      tbCtx.moveTo(i, 0);
      tbCtx.lineTo(i, 512);
      tbCtx.stroke();
      tbCtx.beginPath();
      tbCtx.moveTo(0, i);
      tbCtx.lineTo(512, i);
      tbCtx.stroke();
    }
  }

  // 2. Warm Natural Oak / Teak Staggered Planks (512x512 + Bump)
  const woodCanvas = document.createElement('canvas');
  const woodBump = document.createElement('canvas');
  woodCanvas.width = woodBump.width = 512;
  woodCanvas.height = woodBump.height = 512;
  const wCtx = woodCanvas.getContext('2d');
  const wbCtx = woodBump.getContext('2d');
  if (wCtx && wbCtx) {
    const r = mulberry32(202);
    wCtx.fillStyle = '#D9BE9B';
    wCtx.fillRect(0, 0, 512, 512);
    wbCtx.fillStyle = '#C8C8C8';
    wbCtx.fillRect(0, 0, 512, 512);

    const plankH = 64;
    for (let row = 0; row < 8; row += 1) {
      const y0 = row * plankH;
      const offset = (row % 2) * 180;
      const toneShift = Math.floor((r() - 0.5) * 18);
      wCtx.fillStyle = `rgb(${216 + toneShift},${184 + Math.floor(toneShift * 0.85)},${146 + Math.floor(toneShift * 0.7)})`;
      wCtx.fillRect(0, y0, 512, plankH);

      // Fine wood grain striations
      for (let g = 0; g < 18; g += 1) {
        const gy = y0 + (g / 18) * plankH;
        wCtx.beginPath();
        wCtx.moveTo(0, gy);
        for (let x = 0; x <= 512; x += 64) {
          wCtx.lineTo(x, gy + Math.sin((x + row * 40 + g * 19) * 0.03) * 1.8);
        }
        wCtx.strokeStyle = g % 3 === 0 ? 'rgba(92,58,28,0.14)' : 'rgba(130,86,44,0.08)';
        wCtx.lineWidth = g % 4 === 0 ? 1.5 : 0.8;
        wCtx.stroke();
        wbCtx.strokeStyle = 'rgba(80,80,80,0.22)';
        wbCtx.lineWidth = 1;
        wbCtx.stroke();
      }

      // Plank seams
      wCtx.strokeStyle = 'rgba(66,38,18,0.34)';
      wCtx.lineWidth = 2;
      wCtx.beginPath();
      wCtx.moveTo(0, y0);
      wCtx.lineTo(512, y0);
      wCtx.stroke();

      wbCtx.strokeStyle = '#383838';
      wbCtx.lineWidth = 3;
      wbCtx.beginPath();
      wbCtx.moveTo(0, y0);
      wbCtx.lineTo(512, y0);
      wbCtx.stroke();

      const jointX = (offset + Math.floor(r() * 40)) % 512;
      wCtx.beginPath();
      wCtx.moveTo(jointX, y0);
      wCtx.lineTo(jointX, y0 + plankH);
      wCtx.stroke();
    }
  }

  // 3. Venetian Lime Plaster Wall (512x512 + Bump)
  const plasterCanvas = document.createElement('canvas');
  const plasterBump = document.createElement('canvas');
  plasterCanvas.width = plasterBump.width = 512;
  plasterCanvas.height = plasterBump.height = 512;
  const pCtx = plasterCanvas.getContext('2d');
  const pbCtx = plasterBump.getContext('2d');
  if (pCtx && pbCtx) {
    const r = mulberry32(303);
    pCtx.fillStyle = '#F7F5F0';
    pCtx.fillRect(0, 0, 512, 512);
    pbCtx.fillStyle = '#B8B8B8';
    pbCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 650; i += 1) {
      const px = r() * 512;
      const py = r() * 512;
      const rad = 6 + r() * 28;
      pCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.015)' : 'rgba(255,255,255,0.025)';
      pCtx.beginPath();
      pCtx.arc(px, py, rad, 0, Math.PI * 2);
      pCtx.fill();
      pbCtx.fillStyle = i % 2 === 0 ? 'rgba(130,130,130,0.09)' : 'rgba(220,220,220,0.09)';
      pbCtx.beginPath();
      pbCtx.arc(px, py, rad * 0.65, 0, Math.PI * 2);
      pbCtx.fill();
    }
  }

  // 4. Woven Bouclé / Linen Upholstery (512x512 + Bump)
  const fabricCanvas = document.createElement('canvas');
  const fabricBump = document.createElement('canvas');
  fabricCanvas.width = fabricBump.width = 512;
  fabricCanvas.height = fabricBump.height = 512;
  const fCtx = fabricCanvas.getContext('2d');
  const fbCtx = fabricBump.getContext('2d');
  if (fCtx && fbCtx) {
    fCtx.fillStyle = '#FFFFFF';
    fCtx.fillRect(0, 0, 512, 512);
    fbCtx.fillStyle = '#A0A0A0';
    fbCtx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 4) {
      fCtx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.055)' : 'rgba(255,255,255,0.06)';
      fCtx.fillRect(0, y, 512, 2);
      fbCtx.fillStyle = y % 8 === 0 ? '#787878' : '#CFCFCF';
      fbCtx.fillRect(0, y, 512, 2);
    }
    for (let x = 0; x < 512; x += 4) {
      fCtx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
      fCtx.fillRect(x, 0, 2, 512);
      fbCtx.fillStyle = x % 8 === 0 ? 'rgba(100,100,100,0.45)' : 'rgba(220,220,220,0.35)';
      fbCtx.fillRect(x, 0, 2, 512);
    }
  }

  // 5. Modern Geometric Woven Rug (512x512)
  const rugCanvas = document.createElement('canvas');
  rugCanvas.width = rugCanvas.height = 512;
  const rCtx = rugCanvas.getContext('2d');
  if (rCtx) {
    rCtx.fillStyle = '#EFE9DD';
    rCtx.fillRect(0, 0, 512, 512);
    rCtx.strokeStyle = '#C9BFA9';
    rCtx.lineWidth = 10;
    rCtx.strokeRect(26, 26, 460, 460);
    rCtx.strokeStyle = '#B87B4C';
    rCtx.lineWidth = 4;
    rCtx.strokeRect(48, 48, 416, 416);

    rCtx.strokeStyle = 'rgba(71,85,105,0.22)';
    rCtx.lineWidth = 3;
    for (let d = 0; d < 4; d += 1) {
      const y = 110 + d * 95;
      rCtx.beginPath();
      rCtx.moveTo(78, y);
      rCtx.lineTo(192, y - 34);
      rCtx.lineTo(320, y + 34);
      rCtx.lineTo(434, y);
      rCtx.stroke();
    }
    for (let y = 0; y < 512; y += 6) {
      rCtx.fillStyle = 'rgba(0,0,0,0.025)';
      rCtx.fillRect(0, y, 512, 2);
    }
  }

  // 6. Corrugated Steel Shop Shutter (512x512 + Bump)
  const shutterCanvas = document.createElement('canvas');
  const shutterBump = document.createElement('canvas');
  shutterCanvas.width = shutterBump.width = 512;
  shutterCanvas.height = shutterBump.height = 512;
  const sCtx = shutterCanvas.getContext('2d');
  const sbCtx = shutterBump.getContext('2d');
  if (sCtx && sbCtx) {
    sCtx.fillStyle = '#475569';
    sCtx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 24) {
      const lg = sCtx.createLinearGradient(0, y, 0, y + 24);
      lg.addColorStop(0.0, '#64748B');
      lg.addColorStop(0.5, '#334155');
      lg.addColorStop(1.0, '#1E293B');
      sCtx.fillStyle = lg;
      sCtx.fillRect(0, y, 512, 24);

      const bg = sbCtx.createLinearGradient(0, y, 0, y + 24);
      bg.addColorStop(0.0, '#F0F0F0');
      bg.addColorStop(0.5, '#707070');
      bg.addColorStop(1.0, '#202020');
      sbCtx.fillStyle = bg;
      sbCtx.fillRect(0, y, 512, 24);
    }
  }

  // 7. Rich OLED Architectural / Sunset Display Texture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 288;
  const scCtx = screenCanvas.getContext('2d');
  if (scCtx) {
    const sg = scCtx.createLinearGradient(0, 0, 512, 288);
    sg.addColorStop(0.0, '#0F172A');
    sg.addColorStop(0.42, '#1E3A5F');
    sg.addColorStop(0.75, '#D97706');
    sg.addColorStop(1.0, '#FDE68A');
    scCtx.fillStyle = sg;
    scCtx.fillRect(0, 0, 512, 288);

    // Subtle mountain silhouette + warm sun reflection
    scCtx.fillStyle = 'rgba(255,250,235,0.85)';
    scCtx.beginPath();
    scCtx.arc(365, 112, 34, 0, Math.PI * 2);
    scCtx.fill();
    scCtx.fillStyle = 'rgba(15,23,42,0.76)';
    scCtx.beginPath();
    scCtx.moveTo(0, 288);
    scCtx.lineTo(0, 210);
    scCtx.lineTo(120, 148);
    scCtx.lineTo(240, 198);
    scCtx.lineTo(355, 165);
    scCtx.lineTo(512, 224);
    scCtx.lineTo(512, 288);
    scCtx.closePath();
    scCtx.fill();
  }

  // 8. Minimalist Abstract Framed Wall Art
  const artCanvas = document.createElement('canvas');
  artCanvas.width = 512;
  artCanvas.height = 512;
  const aCtx = artCanvas.getContext('2d');
  if (aCtx) {
    aCtx.fillStyle = '#FAF6EE';
    aCtx.fillRect(0, 0, 512, 512);
    aCtx.fillStyle = '#C97B4B';
    aCtx.beginPath();
    aCtx.arc(210, 230, 128, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.fillStyle = '#2B4C59';
    aCtx.fillRect(195, 220, 190, 210);
    aCtx.strokeStyle = '#1E293B';
    aCtx.lineWidth = 8;
    aCtx.beginPath();
    aCtx.arc(310, 180, 72, Math.PI * 0.2, Math.PI * 1.45);
    aCtx.stroke();
  }

  return {
    texTile: configureTex(THREE, tileCanvas, true, true),
    bumpTile: configureTex(THREE, tileBump, true, false),
    texWood: configureTex(THREE, woodCanvas, true, true),
    bumpWood: configureTex(THREE, woodBump, true, false),
    texPlaster: configureTex(THREE, plasterCanvas, true, true),
    bumpPlaster: configureTex(THREE, plasterBump, true, false),
    texFabric: configureTex(THREE, fabricCanvas, true, true),
    bumpFabric: configureTex(THREE, fabricBump, true, false),
    texRug: configureTex(THREE, rugCanvas, false, true),
    texShutter: configureTex(THREE, shutterCanvas, true, true),
    bumpShutter: configureTex(THREE, shutterBump, true, false),
    texScreen: configureTex(THREE, screenCanvas, false, true),
    texArt: configureTex(THREE, artCanvas, false, true),
    texBackdropDay: createStudioBackdropTexture(THREE, false),
    texBackdropNight: createStudioBackdropTexture(THREE, true),
    isNight,
  };
}

export function disposeStudioPbrPack(pack: StudioPbrPack | null | undefined) {
  if (!pack) return;
  Object.values(pack).forEach((val) => {
    if (val && typeof val === 'object' && typeof (val as any).dispose === 'function') {
      try {
        (val as any).dispose();
      } catch {}
    }
  });
}
