import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(ROOT, 'public', 'assets', 'models');
const CC0_DIR = path.join(ROOT, 'public', 'assets', 'cc0');
const HEADERS = { 'User-Agent': 'QuaChinGioHorror/0.2 (local-dev)' };

// Lightweight (<15k tris) CC0 rural props suitable for real-time 120 FPS WebGL
const MODELS = [
  'vintage_oil_lamp',
  'plastic_monobloc_chair_01',
  'wooden_bowl_01',
  'pot_enamel_01',
  'fern_02',
  'WoodenTable_01',
  'Television_01',
  'chinese_tea_table',
  'chinese_console_table',
  'brass_vase_03',
  'vintage_lighter',
];

const TEXTURES = [
  'corrugated_iron_02',
  'brown_mud_02',
  'damaged_plaster',
  'clay_roof_tiles',
];

async function downloadFile(url, destPath) {
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  try {
    const stat = await fs.stat(destPath);
    if (stat.size > 0) return 'cached';
  } catch {
    // not cached yet
  }
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
  return 'downloaded';
}

async function fetchModel(id) {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`API ${res.status} for model ${id}`);
  const meta = await res.json();
  const gltfEntry = meta.gltf?.['1k']?.gltf ?? meta.gltf?.['2k']?.gltf;
  if (!gltfEntry?.url) throw new Error(`No 1k/2k gltf for ${id}`);

  const modelDir = path.join(MODELS_DIR, id);
  const gltfName = path.basename(new URL(gltfEntry.url).pathname);
  await downloadFile(gltfEntry.url, path.join(modelDir, gltfName));

  const includes = gltfEntry.include ?? {};
  for (const [relPath, info] of Object.entries(includes)) {
    if (!info?.url) continue;
    await downloadFile(info.url, path.join(modelDir, relPath));
  }
  return { id, file: `./assets/models/${id}/${gltfName}` };
}

async function fetchTexture(id) {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`API ${res.status} for texture ${id}`);
  const meta = await res.json();
  const diffUrl = meta.Diffuse?.['1k']?.jpg?.url ?? meta.Diffuse?.['1k']?.png?.url;
  if (!diffUrl) throw new Error(`No diffuse map for ${id}`);
  const ext = path.extname(new URL(diffUrl).pathname) || '.jpg';
  const out = path.join(CC0_DIR, `${id}${ext}`);
  await downloadFile(diffUrl, out);
  return `${id}${ext}`;
}

async function main() {
  await fs.mkdir(MODELS_DIR, { recursive: true });
  await fs.mkdir(CC0_DIR, { recursive: true });

  const modelManifest = {};
  for (const id of MODELS) {
    try {
      const info = await fetchModel(id);
      modelManifest[id] = info.file;
      console.log(`OK MODEL: ${id} -> ${info.file}`);
    } catch (err) {
      console.warn(`SKIP MODEL ${id}: ${err.message}`);
    }
  }

  for (const id of TEXTURES) {
    try {
      const file = await fetchTexture(id);
      console.log(`OK TEX:   ${id} -> ${file}`);
    } catch (err) {
      console.warn(`SKIP TEX ${id}: ${err.message}`);
    }
  }

  await fs.writeFile(
    path.join(MODELS_DIR, 'manifest.json'),
    JSON.stringify(modelManifest, null, 2),
    'utf8'
  );
  console.log(`\nDone! Saved ${Object.keys(modelManifest).length} CC0 models.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
