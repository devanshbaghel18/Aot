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

  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  ctx.fillStyle = plasterHex;
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, 512, 512);

  // Fine plaster surface grain & subtle aging stains
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 4 + rand() * 24;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(235,230,220,0.06)' : 'rgba(52,48,42,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = rand() > 0.5 ? 148 : 118;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 3, 3);
  }

  // Subtle top/bottom ambient occlusion & rain grime
  const grime = ctx.createLinearGradient(0, 0, 0, 512);
  grime.addColorStop(0, 'rgba(32,34,36,0.24)');
  grime.addColorStop(0.18, 'rgba(32,34,36,0.0)');
  grime.addColorStop(0.75, 'rgba(32,30,26,0.05)');
  grime.addColorStop(1, 'rgba(28,28,24,0.34)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, 512, 512);

  // Weathered ashlar stone plinth base
  ctx.fillStyle = stoneHex;
  ctx.fillRect(0, 408, 512, 104);
  ctx.strokeStyle = 'rgba(28,26,24,0.42)';
  ctx.lineWidth = 2;
  for (let row = 408; row < 512; row += 26) {
    ctx.beginPath();
    ctx.moveTo(0, row);
    ctx.lineTo(512, row);
    ctx.stroke();
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, row - 1, 512, 2);
    const offset = ((row - 408) / 26) % 2 === 0 ? 0 : 28;
    for (let col = offset; col < 512; col += 56) {
      ctx.beginPath();
      ctx.moveTo(col, row);
      ctx.lineTo(col, row + 26);
      ctx.stroke();
    }
  }

  // Restrained, thinner aged oak timber framing (looks architectural, not comic-book thick!)
  ctx.fillStyle = beamHex;
  bCtx.fillStyle = '#B8B8B8';
  const floors = [0, 108, 214, 316, 408];
  for (const fy of floors) {
    ctx.fillRect(0, fy - 4, 512, 8);
    bCtx.fillRect(0, fy - 4, 512, 8);
  }
  const cols = [0, 128, 256, 384, 512];
  for (const cx of cols) {
    ctx.fillRect(cx - 4, 0, 8, 412);
    bCtx.fillRect(cx - 4, 0, 8, 412);
  }

  // Recessed shadowed windows with subtle realistic reflection (no garish glowing squares)
  for (let f = 0; f < 4; f++) {
    const top = floors[f] + 22;
    const winH = f === 3 ? 48 : 56;
    for (let c = 0; c < 4; c++) {
      const left = cols[c] + 36;
      const winW = 54;

      // Deep shadowed reveal recess
      ctx.fillStyle = '#252320';
      ctx.fillRect(left - 4, top - 3, winW + 8, winH + 6);
      bCtx.fillStyle = '#262626';
      bCtx.fillRect(left - 2, top - 2, winW + 4, winH + 4);

      // Muted weathered shutters
      ctx.fillStyle = f % 2 === 0 ? '#323E38' : '#4A3A32';
      ctx.fillRect(left - 13, top, 9, winH);
      ctx.fillRect(left + winW + 4, top, 9, winH);

      // Realistic cool sky-reflecting dark glass (very occasional dim amber interior)
      const warm = rand() > 0.86;
      const grad = ctx.createLinearGradient(left, top, left, top + winH);
      if (warm) {
        grad.addColorStop(0, '#9E7D52');
        grad.addColorStop(1, '#4A3A28');
      } else {
        grad.addColorStop(0, '#364652');
        grad.addColorStop(0.55, '#1B242B');
        grad.addColorStop(1, '#2B363F');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(left, top, winW, winH);

      // Thin wooden mullions
      ctx.fillStyle = '#241F1B';
      ctx.fillRect(left + winW / 2 - 1.5, top, 3, winH);
      ctx.fillRect(left, top + winH / 2 - 1.5, winW, 3);

      // Worn stone sill
      ctx.fillStyle = '#8F8A80';
      ctx.fillRect(left - 6, top + winH + 2, winW + 12, 6);
      bCtx.fillStyle = '#D4D4D4';
      bCtx.fillRect(left - 6, top + winH + 2, winW + 12, 6);
    }
  }

  return {
    map: makeTexture(canvas, 1, 1, true),
    bumpMap: makeTexture(bumpCanvas, 1, 1, false),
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

  ctx.fillStyle = '#484642';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, 512, 512);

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
      const v = 114 + Math.floor((rand() - 0.5) * 28);
      ctx.fillStyle = `rgb(${v + 3}, ${v + 1}, ${v - 4})`;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, colW - 3, rowH - 3, 3);
      ctx.fill();

      const bv = 175 + Math.floor((rand() - 0.5) * 40);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
  }

  return {
    map: makeTexture(canvas, 128, 128, true),
    bumpMap: makeTexture(bumpCanvas, 128, 128, false),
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

export function createCityMaterials(): CityMaterialSet {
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
    f0.map, f0.bumpMap, f1.map, f1.bumpMap, f2.map, f2.bumpMap, f3.map, f3.bumpMap,
    wall.map, wall.bumpMap, tower.map, tower.bumpMap,
    terra.map, terra.bumpMap, slate.map, slate.bumpMap,
    cobble.map, cobble.bumpMap, grassTex,
  ];

  const plasters = [f0, f1, f2, f3].map(
    (f) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        bumpMap: f.bumpMap,
        bumpScale: 0.1,
        roughness: 0.9,
        metalness: 0.03,
      }),
  );

  const stoneWall = new THREE.MeshStandardMaterial({
    color: '#C7C1B7',
    map: wall.map,
    bumpMap: wall.bumpMap,
    bumpScale: 0.16,
    roughness: 0.92,
    metalness: 0.04,
  });

  const stoneTower = new THREE.MeshStandardMaterial({
    color: '#C8C2B8',
    map: tower.map,
    bumpMap: tower.bumpMap,
    bumpScale: 0.14,
    roughness: 0.9,
    metalness: 0.04,
  });

  const stoneTrim = new THREE.MeshStandardMaterial({
    color: '#999389',
    roughness: 0.88,
    metalness: 0.05,
  });

  const roofTerracotta = new THREE.MeshStandardMaterial({
    map: terra.map,
    bumpMap: terra.bumpMap,
    bumpScale: 0.1,
    roughness: 0.86,
    metalness: 0.04,
  });

  const roofSlate = new THREE.MeshStandardMaterial({
    map: slate.map,
    bumpMap: slate.bumpMap,
    bumpScale: 0.09,
    roughness: 0.78,
    metalness: 0.12,
  });

  const timber = new THREE.MeshStandardMaterial({
    color: '#3C2F25',
    roughness: 0.94,
    metalness: 0.02,
  });

  const cobbleMat = new THREE.MeshStandardMaterial({
    map: cobble.map,
    bumpMap: cobble.bumpMap,
    bumpScale: 0.1,
    roughness: 0.96,
    metalness: 0.02,
  });

  const plazaAccent = (() => {
    const [pc, pCtx] = createCanvas(256, 256);
    const [pb, pbCtx] = createCanvas(256, 256);
    pCtx.fillStyle = '#858077';
    pCtx.fillRect(0, 0, 256, 256);
    pbCtx.fillStyle = '#555555';
    pbCtx.fillRect(0, 0, 256, 256);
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
        const bv = 148 + Math.floor((rand() - 0.5) * 44);
        pbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        pbCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      }
    }
    const pMap = makeTexture(pc, 8, 8, true);
    const pBump = makeTexture(pb, 8, 8, false);
    textures.push(pMap, pBump);
    return new THREE.MeshStandardMaterial({
      map: pMap,
      bumpMap: pBump,
      bumpScale: 0.06,
      roughness: 0.92,
      metalness: 0.03,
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
