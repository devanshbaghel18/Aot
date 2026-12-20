import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates paired albedo + bump textures for grounded, weathered European timber-framed facades.
 */
function buildFacadeTextures(plasterHex: string, beamHex: string, stoneHex: string, seed: number) {
  const [canvas, ctx] = createCanvas(512, 512);
  const [bumpCanvas, bCtx] = createCanvas(512, 512);
  const [roughCanvas, rCtx] = createCanvas(512, 512);

  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  ctx.fillStyle = plasterHex;
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, 512, 512);
  // Matte plaster default roughness (~0.92)
  rCtx.fillStyle = '#EAEAEA';
  rCtx.fillRect(0, 0, 512, 512);

  // Rich stucco grain, chipped plaster exposing aged brick/mortar & water stains
  for (let i = 0; i < 950; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 3 + rand() * 22;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(240,234,222,0.08)' : 'rgba(54,46,38,0.09)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = rand() > 0.5 ? 156 : 108;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 4, 4);
  }
  // Occasional exposed weathered brick patch behind plaster
  for (let p = 0; p < 5; p++) {
    const px = 20 + rand() * 420;
    const py = 60 + rand() * 310;
    ctx.fillStyle = 'rgba(130, 86, 68, 0.28)';
    ctx.fillRect(px, py, 32 + rand() * 24, 18 + rand() * 14);
  }

  // Deep eaves shadow & lower splash grime for natural vertical grounding
  const grime = ctx.createLinearGradient(0, 0, 0, 512);
  grime.addColorStop(0, 'rgba(24,26,28,0.34)');
  grime.addColorStop(0.18, 'rgba(28,30,32,0.0)');
  grime.addColorStop(0.72, 'rgba(32,30,26,0.06)');
  grime.addColorStop(1, 'rgba(22,22,18,0.44)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, 512, 512);

  // Weathered ashlar stone plinth base
  ctx.fillStyle = stoneHex;
  ctx.fillRect(0, 408, 512, 104);
  ctx.strokeStyle = 'rgba(24,22,20,0.48)';
  ctx.lineWidth = 2;
  for (let row = 408; row < 512; row += 26) {
    ctx.beginPath();
    ctx.moveTo(0, row);
    ctx.lineTo(512, row);
    ctx.stroke();
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, row - 1, 512, 2.5);
    const offset = ((row - 408) / 26) % 2 === 0 ? 0 : 28;
    for (let col = offset; col < 512; col += 56) {
      ctx.beginPath();
      ctx.moveTo(col, row);
      ctx.lineTo(col, row + 26);
      ctx.stroke();
      const shade = Math.floor((rand() - 0.5) * 20);
      ctx.fillStyle = `rgba(${128 + shade},${122 + shade},${112 + shade},0.22)`;
      ctx.fillRect(col + 2, row + 2, 52, 22);
    }
  }

  // Authentic Bavarian aged oak half-timber framing + diagonal corner bracing
  ctx.fillStyle = beamHex;
  bCtx.fillStyle = '#C2C2C2';
  const floors = [0, 108, 214, 316, 408];
  const cols = [0, 128, 256, 384, 512];
  ctx.globalAlpha = 0.78;
  for (const fy of floors) {
    ctx.fillRect(0, fy - 4, 512, 8);
    bCtx.fillRect(0, fy - 4, 512, 8);
  }
  for (const cx of cols) {
    ctx.fillRect(cx - 4, 0, 8, 412);
    bCtx.fillRect(cx - 4, 0, 8, 412);
  }
  // Subtle diagonal cross-braces on outer corner bays
  ctx.strokeStyle = beamHex;
  ctx.lineWidth = 6;
  ctx.globalAlpha = 0.52;
  for (let f = 0; f < 3; f++) {
    ctx.beginPath();
    ctx.moveTo(4, floors[f + 1]);
    ctx.lineTo(30, floors[f] + 4);
    ctx.moveTo(508, floors[f + 1]);
    ctx.lineTo(482, floors[f] + 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;

  // Recessed shadowed windows with GLOSSY sky-reflecting glass roughnessMap!
  for (let f = 0; f < 4; f++) {
    const top = floors[f] + 22;
    const winH = f === 3 ? 48 : 56;
    for (let c = 0; c < 4; c++) {
      const left = cols[c] + 36;
      const winW = 54;

      // Deep shadowed reveal recess
      ctx.fillStyle = '#201D1A';
      ctx.fillRect(left - 5, top - 4, winW + 10, winH + 8);
      bCtx.fillStyle = '#1E1E1E';
      bCtx.fillRect(left - 3, top - 3, winW + 6, winH + 6);

      // Louvered weathered wooden shutters
      ctx.fillStyle = f % 2 === 0 ? '#2F3D36' : '#4A362E';
      ctx.fillRect(left - 13, top, 9, winH);
      ctx.fillRect(left + winW + 4, top, 9, winH);

      // Glossy glass pane (low roughness #343434 catches real sky IBL reflections!)
      const warm = rand() > 0.86;
      const grad = ctx.createLinearGradient(left, top, left + 12, top + winH);
      if (warm) {
        grad.addColorStop(0, '#B08A56');
        grad.addColorStop(1, '#4B3926');
      } else {
        grad.addColorStop(0, '#3C505E');
        grad.addColorStop(0.5, '#192229');
        grad.addColorStop(1, '#2D3A44');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(left, top, winW, winH);
      rCtx.fillStyle = '#343434';
      rCtx.fillRect(left, top, winW, winH);

      // Thin wooden mullions (matte again)
      ctx.fillStyle = '#241F1B';
      ctx.fillRect(left + winW / 2 - 1.5, top, 3, winH);
      ctx.fillRect(left, top + winH / 2 - 1.5, winW, 3);
      rCtx.fillStyle = '#DCDCDC';
      rCtx.fillRect(left + winW / 2 - 1.5, top, 3, winH);
      rCtx.fillRect(left, top + winH / 2 - 1.5, winW, 3);

      // Worn stone sill
      ctx.fillStyle = '#928C82';
      ctx.fillRect(left - 7, top + winH + 2, winW + 14, 7);
      bCtx.fillStyle = '#E0E0E0';
      bCtx.fillRect(left - 7, top + winH + 2, winW + 14, 7);
    }
  }

  return {
    map: makeTexture(canvas, 1, 1, true),
    bumpMap: makeTexture(bumpCanvas, 1, 1, false),
    roughnessMap: makeTexture(roughCanvas, 1, 1, false),
  };
}

/**
 * Heavy weathered ashlar masonry paired albedo + bump maps for massive 46m walls & towers.
 */
function buildStoneTextures(repeatX = 3, repeatY = 2) {
  const [canvas, ctx] = createCanvas(512, 512);
  const [bumpCanvas, bCtx] = createCanvas(512, 512);

  ctx.fillStyle = '#4B4842';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, 512, 512);

  let s = 918273;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const rows = 16;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 8;
    const colW = 512 / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const v = 132 + Math.floor((rand() - 0.5) * 32);
      const warm = Math.floor((rand() - 0.3) * 8);
      ctx.fillStyle = `rgb(${v + warm}, ${v + warm - 3}, ${v - 8})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      const bv = 165 + Math.floor((rand() - 0.5) * 35);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
  }

  // Dramatic vertical weathering & moss streaks
  const streak = ctx.createLinearGradient(0, 0, 0, 512);
  streak.addColorStop(0, 'rgba(30,32,30,0.32)');
  streak.addColorStop(0.28, 'rgba(30,32,30,0.06)');
  streak.addColorStop(0.76, 'rgba(38,44,34,0.12)');
  streak.addColorStop(1, 'rgba(30,34,26,0.42)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, 0, 512, 512);

  return {
    map: makeTexture(canvas, repeatX, repeatY, true),
    bumpMap: makeTexture(bumpCanvas, repeatX, repeatY, false),
  };
}

/**
 * Weathered clay/slate roofing tiles with subtle height bump.
 */
function buildRoofTextures(baseHex: string, lightHex: string, shadowHex: string) {
  const [canvas, ctx] = createCanvas(256, 256);
  const [bumpCanvas, bCtx] = createCanvas(256, 256);

  ctx.fillStyle = shadowHex;
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, 256, 256);

  let s = 44771;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const rows = 12;
  const rowH = 256 / rows;
  const cols = 10;
  const colW = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      ctx.fillStyle = rand() > 0.68 ? lightHex : baseHex;
      ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 1, y + rowH - 4, colW - 2, 3);
      bCtx.fillStyle = rand() > 0.5 ? '#B8B8B8' : '#969696';
      bCtx.fillRect(x + 1, y + 1, colW - 2, rowH - 3);
    }
  }

  return {
    map: makeTexture(canvas, 3, 2, true),
    bumpMap: makeTexture(bumpCanvas, 3, 2, false),
  };
}

function buildCobbleTextures() {
  const [canvas, ctx] = createCanvas(512, 512);
  const [bumpCanvas, bCtx] = createCanvas(512, 512);
  const [roughCanvas, rCtx] = createCanvas(512, 512);

  ctx.fillStyle = '#3C3935';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, 512, 512);
  // Dusty dirt mortar joints stay completely matte
  rCtx.fillStyle = '#FFFFFF';
  rCtx.fillRect(0, 0, 512, 512);

  let s = 123456;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const rows = 18;
  const rowH = 512 / rows;
  const cols = 14;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const v = 108 + Math.floor((rand() - 0.5) * 34);
      const warm = Math.floor((rand() - 0.4) * 10);
      ctx.fillStyle = `rgb(${v + warm + 2}, ${v + warm}, ${v - 6})`;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, colW - 3, rowH - 3, 4);
      ctx.fill();

      const bv = 175 + Math.floor((rand() - 0.5) * 48);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Worn stone crowns glint slightly under directional sunlight!
      const rv = 158 + Math.floor((rand() - 0.5) * 48);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
    }
  }

  return {
    map: makeTexture(canvas, 68, 68, true),
    bumpMap: makeTexture(bumpCanvas, 68, 68, false),
    roughnessMap: makeTexture(roughCanvas, 68, 68, false),
  };
}

function buildGrassTexture() {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#4B5A3E';
  ctx.fillRect(0, 0, 256, 256);
  let s = 7777;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = rand() > 0.48 ? 'rgba(92,108,70,0.3)' : 'rgba(42,54,34,0.34)';
    ctx.fillRect(rand() * 256, rand() * 256, 4 + rand() * 8, 2 + rand() * 5);
  }
  return makeTexture(canvas, 56, 56, true);
}

export interface CityMaterialSet {
  plasters: THREE.MeshStandardMaterial[];
  stoneWall: THREE.MeshStandardMaterial;
  stoneTower: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  roofTerracotta: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  plazaAccent: THREE.MeshStandardMaterial;
  drillYard: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  chimney: THREE.MeshStandardMaterial;
  goldAccent: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

export function createCityMaterials(lite = false): CityMaterialSet {
  // Unified Milestone 07 palette: weathered limestone cream, aged slate-plaster, muted olive-stone, charcoal guild masonry
  const f0 = buildFacadeTextures('#D4CCC0', '#382C23', '#8B857B', 11);
  const f1 = buildFacadeTextures('#BDB4A4', '#312720', '#7D786F', 23);
  const f2 = buildFacadeTextures('#9AA195', '#2F2721', '#71736B', 37);
  const f3 = buildFacadeTextures('#A9A49B', '#3A342E', '#6D6962', 53);

  const wall = buildStoneTextures(4, 2);
  const tower = buildStoneTextures(2, 4);
  // Muted weathered terracotta-clay and dark European slate — zero cartoon fire-engine red!
  const terra = buildRoofTextures('#6E4C42', '#825B4F', '#4A322B');
  const slate = buildRoofTextures('#343F49', '#44525E', '#21282F');
  const cobble = buildCobbleTextures();
  const grassTex = buildGrassTexture();

  const textures: THREE.Texture[] = [
    f0.map, f0.bumpMap, f0.roughnessMap,
    f1.map, f1.bumpMap, f1.roughnessMap,
    f2.map, f2.bumpMap, f2.roughnessMap,
    f3.map, f3.bumpMap, f3.roughnessMap,
    wall.map, wall.bumpMap, tower.map, tower.bumpMap,
    terra.map, terra.bumpMap, slate.map, slate.bumpMap,
    cobble.map, cobble.bumpMap, cobble.roughnessMap, grassTex,
  ];
  if (lite) {
    textures.forEach((t) => { t.anisotropy = 1; });
  }

  const plasters = [f0, f1, f2, f3].map(
    (f) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        bumpMap: lite ? null : f.bumpMap,
        bumpScale: 0.16,
        roughnessMap: lite ? null : f.roughnessMap,
        roughness: lite ? 0.88 : 1.0,
        metalness: 0.08,
      }),
  );

  const stoneWall = new THREE.MeshStandardMaterial({
    color: '#C2BCB2',
    map: wall.map,
    bumpMap: lite ? null : wall.bumpMap,
    bumpScale: 0.24,
    roughness: 0.9,
    metalness: 0.04,
  });

  const stoneTower = new THREE.MeshStandardMaterial({
    color: '#C2BCB2',
    map: tower.map,
    bumpMap: lite ? null : tower.bumpMap,
    bumpScale: 0.2,
    roughness: 0.88,
    metalness: 0.05,
  });

  const stoneTrim = new THREE.MeshStandardMaterial({
    color: '#999389',
    roughness: 0.86,
    metalness: 0.05,
  });

  const roofTerracotta = new THREE.MeshStandardMaterial({
    map: terra.map,
    bumpMap: lite ? null : terra.bumpMap,
    bumpScale: 0.18,
    roughness: 0.82,
    metalness: 0.06,
  });

  const roofSlate = new THREE.MeshStandardMaterial({
    map: slate.map,
    bumpMap: lite ? null : slate.bumpMap,
    bumpScale: 0.16,
    roughness: 0.68,
    metalness: 0.16,
  });

  const timber = new THREE.MeshStandardMaterial({
    color: '#3C2F25',
    roughness: 0.94,
    metalness: 0.02,
  });

  const cobbleMat = new THREE.MeshStandardMaterial({
    map: cobble.map,
    bumpMap: lite ? null : cobble.bumpMap,
    bumpScale: 0.16,
    roughnessMap: lite ? null : cobble.roughnessMap,
    roughness: lite ? 0.95 : 1.0,
    metalness: 0.05,
  });

  const plazaAccent = (() => {
    const [pc, pCtx] = createCanvas(256, 256);
    pCtx.fillStyle = '#858077';
    pCtx.fillRect(0, 0, 256, 256);
    let ps = 909;
    const rand = () => {
      ps = (ps * 1664525 + 1013904223) >>> 0;
      return ps / 4294967296;
    };
    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 0 ? 0 : cw / 2;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off;
        const y = r * rh;
        const lum = 148 + Math.floor((rand() - 0.5) * 24);
        const warm = Math.floor((rand() - 0.5) * 8);
        pCtx.fillStyle = `rgb(${lum + 4 + warm}, ${lum + warm}, ${lum - 6})`;
        pCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      }
    }
    const pMap = makeTexture(pc, 4, 4, true);
    textures.push(pMap);
    return new THREE.MeshStandardMaterial({
      map: pMap,
      roughness: 0.94,
      metalness: 0.02,
      color: '#ACA79C',
    });
  })();

  const drillYard = new THREE.MeshStandardMaterial({
    color: '#877F70',
    roughness: 0.98,
    metalness: 0.0,
  });

  const grass = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 1.0,
    metalness: 0.0,
  });

  const chimney = new THREE.MeshStandardMaterial({
    color: '#5C4B43',
    roughness: 0.94,
    metalness: 0.02,
  });

  const goldAccent = new THREE.MeshStandardMaterial({
    color: '#9F834B',
    roughness: 0.42,
    metalness: 0.72,
  });

  const allMaterials = [
    ...plasters, stoneWall, stoneTower, stoneTrim, roofTerracotta,
    roofSlate, timber, cobbleMat, plazaAccent, drillYard, grass, chimney, goldAccent,
  ];

  return {
    plasters, stoneWall, stoneTower, stoneTrim, roofTerracotta, roofSlate,
    timber, cobble: cobbleMat, plazaAccent, drillYard, grass, chimney, goldAccent,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
