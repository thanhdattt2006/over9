import * as THREE from 'three';
import { AssetManager, loadBlackKeyedPS1Texture, loadPS1PhotoTexture } from './assetManager';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function toPS1Texture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function loadCrunchedCC0(
  url: string,
  fallbackBase: [number, number, number],
  size = 160,
  repeatX = 1,
  repeatY = 1,
  darken = 0.72
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const imgData = ctx.createImageData(size, size);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 24;
    imgData.data[i] = Math.max(0, Math.min(255, fallbackBase[0] + n));
    imgData.data[i + 1] = Math.max(0, Math.min(255, fallbackBase[1] + n));
    imgData.data[i + 2] = Math.max(0, Math.min(255, fallbackBase[2] + n));
    imgData.data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  const tex = toPS1Texture(canvas, repeatX, repeatY);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.round((d[i] * darken) / 14) * 14;
      d[i + 1] = Math.round((d[i + 1] * darken) / 14) * 14;
      d[i + 2] = Math.round((d[i + 2] * darken) / 14) * 14;
    }
    ctx.putImageData(data, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

export interface RuralTextureSet {
  concreteRoad: THREE.CanvasTexture;
  mudGround: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  palmTrunkBark: THREE.CanvasTexture;
  corrugatedTin: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  clayRoof: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  courtyardTile: THREE.CanvasTexture;
  b40Fence: THREE.CanvasTexture;
  ironGate: THREE.CanvasTexture;
  altarWindow: THREE.CanvasTexture;
  spiritMoney: THREE.CanvasTexture;
  blobShadow: THREE.CanvasTexture;
  lampHalo: THREE.CanvasTexture;
  tvWindow: THREE.CanvasTexture;
  shutterDoor: THREE.CanvasTexture;
  tombStele: THREE.CanvasTexture;
  moonSoft: THREE.CanvasTexture;
  riceStalks: THREE.CanvasTexture;
  nipaPalm: THREE.CanvasTexture;
  coconutFrond: THREE.CanvasTexture;
  bananaLeaf: THREE.CanvasTexture;
  apparitionBaBa: THREE.CanvasTexture;
  apparitionNonLa: THREE.CanvasTexture;
  apparitionBanana: THREE.CanvasTexture;
  apparitionTallShadow: THREE.CanvasTexture;
  apparitionMaDaWater: THREE.CanvasTexture;
  jumpscareFace: THREE.CanvasTexture;
  jumpscareMaDa: THREE.CanvasTexture;
  jumpscareFakeGrandma: THREE.CanvasTexture;
  jumpscareBananaGhost: THREE.CanvasTexture;
  jumpscareNonLa: THREE.CanvasTexture;
  jumpscareNonLaFaceless: THREE.CanvasTexture;
  jumpscareDarknessLure: THREE.CanvasTexture;
  canalDrownedFace: THREE.CanvasTexture;
}

export function createSignTexture(
  lines: string[],
  options: {
    bg?: string;
    fg?: string;
    border?: string;
    smeared?: boolean;
    width?: number;
    height?: number;
  } = {}
): THREE.CanvasTexture {
  const w = options.width ?? 512;
  const h = options.height ?? 256;
  const [canvas, ctx] = makeCanvas(w, h);
  ctx.fillStyle = options.bg ?? '#c8c0a8';
  ctx.fillRect(0, 0, w, h);

  // Weathered rural grime streaks
  const dirtCount = Math.round((w * h) / 140);
  for (let i = 0; i < dirtCount; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(30,36,24,0.13)' : 'rgba(65,42,22,0.13)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 4, 8 + Math.random() * 18);
  }

  const pad = Math.round(Math.min(w, h) * 0.065);
  ctx.strokeStyle = options.border ?? '#1d325c';
  ctx.lineWidth = Math.max(6, Math.round(h * 0.04));
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  ctx.fillStyle = options.fg ?? '#101b33';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Auto-fit every line cleanly inside inner margins so ZERO Vietnamese signs can ever clip!
  const maxTextW = w - pad * 2 - 44;
  const startY = lines.length === 1 ? h * 0.5 : lines.length === 2 ? h * 0.35 : h * 0.25;
  const stepY = lines.length === 2 ? h * 0.32 : h * 0.25;

  lines.forEach((line, idx) => {
    const weight = idx === 0 ? '900' : '800';
    let fontSize = Math.round(h * (idx === 0 ? 0.24 : 0.17));
    const minSize = 18;
    ctx.font = `${weight} ${fontSize}px Arial, sans-serif`;
    while (fontSize > minSize && ctx.measureText(line).width > maxTextW) {
      fontSize -= 2;
      ctx.font = `${weight} ${fontSize}px Arial, sans-serif`;
    }

    const y = startY + idx * stepY;
    if (options.smeared) {
      ctx.fillStyle = 'rgba(130, 18, 18, 0.55)';
      ctx.fillText(line, w * 0.5 + 3, y + 3, maxTextW);
      ctx.fillStyle = options.fg ?? '#280a0a';
    }
    ctx.fillText(line, w * 0.5, y, maxTextW);
  });

  const tex = toPS1Texture(canvas, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createRuralTextures(assets: AssetManager): RuralTextureSet {
  const concreteRoad = loadCrunchedCC0('./assets/cc0/concrete_floor_02.jpg', [82, 78, 72], 160, 1, 28, 0.68);
  const mudGround = loadCrunchedCC0('./assets/cc0/brown_mud_02.jpg', [46, 42, 34], 160, 14, 48, 0.64);
  const bark = loadCrunchedCC0('./assets/cc0/bark_brown_02.jpg', [62, 50, 40], 128, 1, 6, 0.68);

  // Authentic ringed coconut palm trunk bark (real CC0 photo bark + horizontal coconut growth rings & damp moss!)
  const [pbC, pbCtx] = makeCanvas(128, 256);
  const paintPalmRings = () => {
    for (let y = 0; y < 256; y += 16) {
      // Dark underside groove of each growth ring scar (đốt thân dừa)
      pbCtx.fillStyle = 'rgba(18, 14, 10, 0.65)';
      pbCtx.fillRect(0, y, 128, 3);
      // Pale weathered fibrous ridge right above ring scar
      pbCtx.fillStyle = 'rgba(148, 134, 110, 0.24)';
      pbCtx.fillRect(0, y + 3, 128, 2);
      // Subtle diagonal moss blotches in rural humid night
      if (y % 32 === 0) {
        pbCtx.fillStyle = 'rgba(34, 52, 26, 0.26)';
        pbCtx.fillRect((y * 3) % 90, y + 4, 34, 9);
      }
    }
  };
  pbCtx.fillStyle = '#4e4234';
  pbCtx.fillRect(0, 0, 128, 256);
  paintPalmRings();
  const palmTrunkBark = toPS1Texture(pbC, 1, 5);
  const pbImg = new Image();
  pbImg.crossOrigin = 'anonymous';
  pbImg.onload = () => {
    pbCtx.imageSmoothingEnabled = true;
    pbCtx.drawImage(pbImg, 0, 0, 128, 128);
    pbCtx.drawImage(pbImg, 0, 128, 128, 128);
    // Darken & crunch slightly before overlaying pronounced palm trunk rings
    pbCtx.fillStyle = 'rgba(18, 16, 12, 0.34)';
    pbCtx.fillRect(0, 0, 128, 256);
    paintPalmRings();
    palmTrunkBark.needsUpdate = true;
  };
  pbImg.src = './assets/cc0/bark_brown_02.jpg';
  const corrugatedTin = loadCrunchedCC0('./assets/cc0/corrugated_iron_02.jpg', [82, 80, 76], 160, 3, 2, 0.7);
  const plasterWall = loadCrunchedCC0('./assets/cc0/damaged_plaster.jpg', [130, 122, 98], 160, 2, 2, 0.74);
  const clayRoof = loadCrunchedCC0('./assets/cc0/clay_roof_tiles.jpg', [92, 50, 36], 160, 3, 2, 0.68);
  const woodPlanks = loadCrunchedCC0('./assets/cc0/weathered_brown_planks.jpg', [70, 52, 38], 128, 2, 8, 0.68);

  // Courtyard terracotta tiles
  const [tileC, tileCtx] = makeCanvas(128, 128);
  tileCtx.fillStyle = '#5c2c21';
  tileCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 128; x += 32) {
      const shade = (Math.random() - 0.5) * 14;
      tileCtx.fillStyle = `rgb(${92 + shade}, ${44 + shade * 0.5}, ${34 + shade * 0.4})`;
      tileCtx.fillRect(x + 2, y + 2, 28, 28);
    }
  }
  const courtyardTile = toPS1Texture(tileC, 4, 4);

  // Authentic Vietnamese B40 diamond wire mesh fence (low-poly crisp alpha texture!)
  const [b40C, b40Ctx] = makeCanvas(128, 128);
  b40Ctx.clearRect(0, 0, 128, 128);
  b40Ctx.strokeStyle = '#525954';
  b40Ctx.lineWidth = 3;
  for (let i = -128; i <= 256; i += 24) {
    b40Ctx.beginPath();
    b40Ctx.moveTo(i, 0);
    b40Ctx.lineTo(i + 128, 128);
    b40Ctx.stroke();
    b40Ctx.beginPath();
    b40Ctx.moveTo(i + 128, 0);
    b40Ctx.lineTo(i, 128);
    b40Ctx.stroke();
  }
  b40Ctx.fillStyle = '#383e3a';
  b40Ctx.fillRect(0, 0, 128, 6);
  b40Ctx.fillRect(0, 122, 128, 6);
  const b40Fence = toPS1Texture(b40C, 3, 1);

  // Rusted rural iron gate alpha texture
  const [gateC, gateCtx] = makeCanvas(128, 128);
  gateCtx.clearRect(0, 0, 128, 128);
  gateCtx.fillStyle = '#2d3b38';
  gateCtx.fillRect(0, 0, 128, 10);
  gateCtx.fillRect(0, 118, 128, 10);
  gateCtx.fillRect(0, 60, 128, 8);
  gateCtx.fillRect(0, 0, 10, 128);
  gateCtx.fillRect(118, 0, 10, 128);
  for (let x = 22; x < 114; x += 18) {
    gateCtx.fillStyle = '#2a3532';
    gateCtx.fillRect(x, 8, 6, 112);
    gateCtx.fillStyle = 'rgba(115, 55, 25, 0.65)';
    gateCtx.fillRect(x, 22 + (x % 30), 6, 18);
  }
  const ironGate = toPS1Texture(gateC, 1, 1);

  // Glowing ancestral altar frosted window
  const [altC, altCtx] = makeCanvas(128, 128);
  altCtx.fillStyle = '#140807';
  altCtx.fillRect(0, 0, 128, 128);
  const grad = altCtx.createRadialGradient(64, 72, 6, 64, 72, 58);
  grad.addColorStop(0, '#ff4d1a');
  grad.addColorStop(0.35, '#991b0c');
  grad.addColorStop(1, '#120807');
  altCtx.fillStyle = grad;
  altCtx.fillRect(8, 8, 112, 112);
  altCtx.fillStyle = '#1b1410';
  altCtx.fillRect(0, 0, 128, 8);
  altCtx.fillRect(0, 120, 128, 8);
  altCtx.fillRect(0, 0, 8, 128);
  altCtx.fillRect(120, 0, 8, 128);
  altCtx.fillRect(60, 0, 8, 128);
  altCtx.fillRect(0, 60, 128, 8);
  const altarWindow = toPS1Texture(altC, 1, 1);

  // Spirit money
  const [monC, monCtx] = makeCanvas(64, 32);
  monCtx.fillStyle = '#c8aa58';
  monCtx.fillRect(0, 0, 64, 32);
  monCtx.strokeStyle = '#7a2518';
  monCtx.lineWidth = 3;
  monCtx.strokeRect(4, 4, 56, 24);
  monCtx.fillStyle = '#b48a28';
  monCtx.fillRect(22, 8, 20, 16);
  const spiritMoney = toPS1Texture(monC, 1, 1);

  // Blob shadow
  const [shC, shCtx] = makeCanvas(64, 64);
  const shGrad = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.88)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.48)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 64, 64);
  const blobShadow = toPS1Texture(shC, 1, 1);
  blobShadow.wrapS = THREE.ClampToEdgeWrapping;
  blobShadow.wrapT = THREE.ClampToEdgeWrapping;

  // Soft warm amber streetlamp halo sprite (glows softly around steady rural bulbs)
  const [hlC, hlCtx] = makeCanvas(128, 128);
  const hlGrad = hlCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  hlGrad.addColorStop(0, 'rgba(255, 210, 120, 0.72)');
  hlGrad.addColorStop(0.28, 'rgba(255, 165, 62, 0.28)');
  hlGrad.addColorStop(0.65, 'rgba(180, 95, 25, 0.07)');
  hlGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  hlCtx.fillStyle = hlGrad;
  hlCtx.fillRect(0, 0, 128, 128);
  const lampHalo = toPS1Texture(hlC, 1, 1);
  lampHalo.wrapS = THREE.ClampToEdgeWrapping;
  lampHalo.wrapT = THREE.ClampToEdgeWrapping;

  // Faint blue-white neighbor TV glow through closed curtain window
  const [tvC, tvCtx] = makeCanvas(128, 128);
  tvCtx.fillStyle = '#090e16';
  tvCtx.fillRect(0, 0, 128, 128);
  const tvGrad = tvCtx.createRadialGradient(64, 68, 8, 64, 68, 56);
  tvGrad.addColorStop(0, '#5a8ab8');
  tvGrad.addColorStop(0.45, '#223e5e');
  tvGrad.addColorStop(1, '#080c12');
  tvCtx.fillStyle = tvGrad;
  tvCtx.fillRect(8, 8, 112, 112);
  // Curtain folds + wooden frame
  tvCtx.fillStyle = 'rgba(10,16,26,0.38)';
  for (let x = 14; x < 114; x += 14) tvCtx.fillRect(x, 8, 5, 112);
  tvCtx.fillStyle = '#181412';
  tvCtx.fillRect(0, 0, 128, 8);
  tvCtx.fillRect(0, 120, 128, 8);
  tvCtx.fillRect(0, 0, 8, 128);
  tvCtx.fillRect(120, 0, 8, 128);
  tvCtx.fillRect(60, 0, 8, 128);
  const tvWindow = toPS1Texture(tvC, 1, 1);

  // Rolled-down rusted metal grocery shutter (cửa kéo tiệm tạp hóa quê)
  const [shdC, shdCtx] = makeCanvas(128, 128);
  shdCtx.fillStyle = '#334648';
  shdCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 10) {
    shdCtx.fillStyle = '#1f2b2d';
    shdCtx.fillRect(0, y, 128, 3);
    shdCtx.fillStyle = 'rgba(120,62,30,0.32)';
    if (y % 20 === 0) shdCtx.fillRect((y * 3) % 90, y + 3, 28, 6);
  }
  const shutterDoor = toPS1Texture(shdC, 1, 1);

  // Authentic weathered Southern Vietnamese gravestone stele (bia mộ vôi khắc chữ mờ & rêu mốc)
  const [stC, stCtx] = makeCanvas(128, 160);
  stCtx.fillStyle = '#8b908d';
  stCtx.fillRect(0, 0, 128, 160);
  // Damp plaster cracks & moss patches
  for (let i = 0; i < 360; i++) {
    stCtx.fillStyle = Math.random() > 0.45 ? 'rgba(32, 42, 30, 0.16)' : 'rgba(20, 22, 24, 0.14)';
    stCtx.fillRect(Math.random() * 128, Math.random() * 160, 4, 6 + Math.random() * 14);
  }
  // Recessed inner border frame
  stCtx.strokeStyle = '#3a403d';
  stCtx.lineWidth = 4;
  stCtx.strokeRect(10, 12, 108, 136);
  // Small faded ceramic portrait oval + weathered epitaph lines
  stCtx.fillStyle = '#484d4a';
  stCtx.beginPath();
  stCtx.ellipse(64, 42, 14, 18, 0, 0, Math.PI * 2);
  stCtx.fill();
  stCtx.strokeStyle = '#2c302e';
  stCtx.lineWidth = 2;
  stCtx.stroke();
  // Faded carved text bars (uncanny unreadable aged epitaph)
  stCtx.fillStyle = '#333836';
  for (let r = 0; r < 5; r++) {
    const rw = r === 0 ? 54 : 38 + ((r * 13) % 24);
    stCtx.fillRect(64 - rw * 0.5, 72 + r * 14, rw, 4);
  }
  const tombStele = toPS1Texture(stC, 1, 1);
  tombStele.wrapS = THREE.ClampToEdgeWrapping;
  tombStele.wrapT = THREE.ClampToEdgeWrapping;

  // Soft diffused hazy night moon behind clouds (no harsh neon disk!)
  const [moonC, moonCtx] = makeCanvas(128, 128);
  const moonGrad = moonCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  moonGrad.addColorStop(0, 'rgba(182, 198, 220, 0.82)');
  moonGrad.addColorStop(0.24, 'rgba(140, 162, 192, 0.45)');
  moonGrad.addColorStop(0.55, 'rgba(54, 74, 104, 0.16)');
  moonGrad.addColorStop(1, 'rgba(10, 16, 26, 0.0)');
  moonCtx.fillStyle = moonGrad;
  moonCtx.fillRect(0, 0, 128, 128);
  const moonSoft = toPS1Texture(moonC, 1, 1);
  moonSoft.wrapS = THREE.ClampToEdgeWrapping;
  moonSoft.wrapT = THREE.ClampToEdgeWrapping;

  const riceStalks = loadBlackKeyedPS1Texture('./assets/generated/rice_stalks.jpg', {
    size: 256,
    lumaLow: 16,
    lumaHigh: 42,
    darken: 0.85,
  });

  const nipaPalm = loadBlackKeyedPS1Texture('./assets/generated/nipa_palm.jpg', {
    size: 256,
    lumaLow: 16,
    lumaHigh: 42,
    darken: 0.84,
  });

  // Dedicated photoreal single feathery coconut palm frond (12 curved 3D fronds per palm!)
  const coconutFrond = loadBlackKeyedPS1Texture('./assets/generated/coconut_frond_single.jpg', {
    size: 256,
    lumaLow: 14,
    lumaHigh: 40,
    darken: 0.88,
  });
  coconutFrond.wrapS = THREE.ClampToEdgeWrapping;
  coconutFrond.wrapT = THREE.ClampToEdgeWrapping;

  // Dedicated photoreal rural wild banana plant clump (bụi chuối hột thật!)
  const bananaLeaf = loadBlackKeyedPS1Texture('./assets/generated/banana_clump.jpg', {
    size: 256,
    lumaLow: 14,
    lumaHigh: 40,
    darken: 0.86,
  });
  bananaLeaf.wrapS = THREE.ClampToEdgeWrapping;
  bananaLeaf.wrapT = THREE.ClampToEdgeWrapping;

  const apparitionBaBa = loadBlackKeyedPS1Texture(
    assets.getImageUrl('apparition_baba', './assets/generated/apparition_baba.jpg'),
    { size: 256, lumaLow: 15, darken: 0.88, floodFillExterior: true }
  );

  const apparitionNonLa = loadBlackKeyedPS1Texture(
    assets.getImageUrl('apparition_nonla', './assets/generated/apparition_nonla.jpg'),
    { size: 256, lumaLow: 15, darken: 0.88, floodFillExterior: true }
  );

  const apparitionBanana = loadBlackKeyedPS1Texture('./assets/generated/apparition_banana.jpg', {
    size: 256,
    lumaLow: 15,
    darken: 0.9,
    floodFillExterior: true,
  });

  const apparitionTallShadow = loadBlackKeyedPS1Texture('./assets/generated/apparition_tall_shadow.jpg', {
    size: 256,
    lumaLow: 15,
    darken: 0.9,
    floodFillExterior: true,
  });

  const apparitionMaDaWater = loadBlackKeyedPS1Texture('./assets/generated/apparition_mada_water.jpg', {
    size: 256,
    lumaLow: 15,
    darken: 0.9,
    floodFillExterior: true,
  });

  const jumpscareFace = loadPS1PhotoTexture(
    assets.getImageUrl('jumpscare_face', './assets/generated/jumpscare_face_vhs.jpg'),
    256
  );

  const jumpscareMaDa = loadPS1PhotoTexture('./assets/generated/jumpscare_mada.jpg', 256);
  const jumpscareFakeGrandma = loadPS1PhotoTexture('./assets/generated/jumpscare_fake_grandma.jpg', 256);
  const jumpscareBananaGhost = loadPS1PhotoTexture('./assets/generated/jumpscare_banana_ghost.jpg', 256);
  const jumpscareNonLa = loadPS1PhotoTexture('./assets/generated/jumpscare_nonla.jpg', 256);
  const jumpscareNonLaFaceless = loadPS1PhotoTexture('./assets/generated/jumpscare_nonla_faceless.jpg', 256);
  const jumpscareDarknessLure = loadPS1PhotoTexture('./assets/generated/jumpscare_darkness_lure.jpg', 256);

  const canalDrownedFace = loadBlackKeyedPS1Texture(
    assets.getImageUrl('canal_drowned_face', './assets/generated/canal_drowned_face.jpg'),
    { size: 256, lumaLow: 14, lumaHigh: 44, darken: 0.85, edgeFade: true }
  );

  return {
    concreteRoad,
    mudGround,
    bark,
    palmTrunkBark,
    corrugatedTin,
    plasterWall,
    clayRoof,
    woodPlanks,
    courtyardTile,
    b40Fence,
    ironGate,
    altarWindow,
    spiritMoney,
    blobShadow,
    lampHalo,
    tvWindow,
    shutterDoor,
    tombStele,
    moonSoft,
    riceStalks,
    nipaPalm,
    coconutFrond,
    bananaLeaf,
    apparitionBaBa,
    apparitionNonLa,
    apparitionBanana,
    apparitionTallShadow,
    apparitionMaDaWater,
    jumpscareFace,
    jumpscareMaDa,
    jumpscareFakeGrandma,
    jumpscareBananaGhost,
    jumpscareNonLa,
    jumpscareNonLaFaceless,
    jumpscareDarknessLure,
    canalDrownedFace,
  };
}
