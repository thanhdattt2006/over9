import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'audio', 'cc0');
const TMP_DIR = path.join(ROOT, '.tmp_audio_dl');
const HEADERS = { 'User-Agent': 'QuaChinGioHorror/0.6 (local-dev)' };

const DIRECT_FILES = [
  { slot: 'breathing_tired', url: 'https://opengameart.org/sites/default/files/breathing%20tired.wav', out: 'breathing_tired.wav' },
  { slot: 'scream_horror', url: 'https://opengameart.org/sites/default/files/scream_horror1_0.mp3', out: 'scream_horror.mp3' },
  { slot: 'scream_female', url: 'https://opengameart.org/sites/default/files/female_scream_1.ogg', out: 'scream_female.ogg' },
  { slot: 'scream_female_high', url: 'https://opengameart.org/sites/default/files/screams_0.ogg', out: 'scream_female_high.ogg' },
  { slot: 'female_distressed', url: 'https://opengameart.org/sites/default/files/female_distressed_no_no_no.ogg', out: 'female_distressed.ogg' },
  { slot: 'evil_cackle', url: 'https://opengameart.org/sites/default/files/evil_cackle_laugh_1.ogg', out: 'evil_cackle.ogg' },
  { slot: 'evil_screech', url: 'https://opengameart.org/sites/default/files/evil_screech_1.ogg', out: 'evil_screech.ogg' },
  { slot: 'dog_bark', url: 'https://opengameart.org/sites/default/files/dog_barking_mono.wav', out: 'dog_bark.wav' },
  { slot: 'wolf_howl', url: 'https://opengameart.org/sites/default/files/wolf_monster_6.mp3', out: 'wolf_howl.mp3' },
  { slot: 'tree_creak', url: 'https://opengameart.org/sites/default/files/tree_creak_0.ogg', out: 'tree_creak.ogg' },
  { slot: 'crickets_loop', url: 'https://opengameart.org/sites/default/files/crickets_1.mp3', out: 'crickets_loop.mp3' },
  { slot: 'thunder_long', url: 'https://opengameart.org/sites/default/files/rain-thunder.ogg', out: 'thunder_long.ogg' },
  { slot: 'drowning_gurgle', url: 'https://opengameart.org/sites/default/files/drowning_0.wav', out: 'drowning_gurgle.wav' },
  { slot: 'splash_heavy_a', url: 'https://opengameart.org/sites/default/files/splash1_0.wav', out: 'splash_heavy_a.wav' },
  { slot: 'splash_heavy_b', url: 'https://opengameart.org/sites/default/files/splash2_0.wav', out: 'splash_heavy_b.wav' },
  { slot: 'sand_footsteps', url: 'https://opengameart.org/sites/default/files/sand_footsteps_0.mp3', out: 'sand_footsteps.mp3' },
  { slot: 'lighter_flick', url: 'https://opengameart.org/sites/default/files/z.mp3', out: 'lighter_flick.mp3' },
  { slot: 'lighter_ignite', url: 'https://opengameart.org/sites/default/files/flame.ogg', out: 'lighter_ignite.ogg' },
  { slot: 'lighter_burn', url: 'https://opengameart.org/sites/default/files/fire-1.ogg', out: 'lighter_burn.ogg' },
];

const ZIP_PACKS = [
  {
    name: 'oga_footsteps',
    url: 'https://opengameart.org/sites/default/files/footsteps.zip',
    extractRules: [
      { group: 'footstep_real', match: /\.(ogg|wav|mp3)$/i, max: 8 },
    ],
  },
  {
    name: 'oga_breathing',
    url: 'https://opengameart.org/sites/default/files/horrorbreathing.zip',
    extractRules: [{ group: 'horror_breathing', match: /\.(ogg|wav|mp3)$/i, max: 4 }],
  },
  {
    name: 'oga_ghast',
    url: 'https://opengameart.org/sites/default/files/ghast_-_starninjas.zip',
    extractRules: [{ group: 'ghost_cry', match: /\.(ogg|wav|mp3)$/i, max: 4 }],
  },
  {
    name: 'oga_ghost_moans',
    url: 'https://opengameart.org/sites/default/files/qubodup-GhostMoans.zip',
    extractRules: [{ group: 'ghost_moan', match: /\.(ogg|wav|mp3)$/i, max: 4 }],
  },
  {
    name: 'oga_water_splash',
    url: 'https://opengameart.org/sites/default/files/water-splash-slime-sfx.zip',
    extractRules: [{ group: 'water_splash', match: /(splash|water).*\.(ogg|wav|mp3)$/i, max: 4 }],
  },
  {
    name: 'oga_horror_sfx',
    url: 'https://opengameart.org/sites/default/files/horror_sfx.zip',
    extractRules: [{ group: 'horror_stinger', match: /\.(ogg|wav|mp3)$/i, max: 3 }],
  },
];

async function downloadBuffer(url) {
  const res = await fetch(url, { headers: HEADERS, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function walkFiles(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await walkFiles(full)));
    } else {
      out.push(full);
    }
  }
  return out;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(TMP_DIR, { recursive: true });

  const manifest = {};
  const addToManifest = (group, relPath) => {
    if (!manifest[group]) manifest[group] = [];
    if (!manifest[group].includes(relPath)) manifest[group].push(relPath);
  };

  // 1. Direct CC0 audio downloads
  for (const item of DIRECT_FILES) {
    const dest = path.join(OUT_DIR, item.out);
    try {
      try {
        const st = await fs.stat(dest);
        if (st.size > 1000) {
          addToManifest(item.slot, `./assets/audio/cc0/${item.out}`);
          console.log(`CACHED: ${item.out}`);
          continue;
        }
      } catch {
        // download fresh
      }
      const buf = await downloadBuffer(item.url);
      if (buf.length > 500) {
        await fs.writeFile(dest, buf);
        addToManifest(item.slot, `./assets/audio/cc0/${item.out}`);
        console.log(`OK AUDIO: ${item.out} (${Math.round(buf.length / 1024)} KB)`);
      }
    } catch (err) {
      console.warn(`SKIP AUDIO ${item.slot}: ${err.message}`);
    }
  }

  // 2. Zip CC0 audio packs
  for (const pack of ZIP_PACKS) {
    const zipPath = path.join(TMP_DIR, `${pack.name}.zip`);
    const extDir = path.join(TMP_DIR, pack.name);
    try {
      const buf = await downloadBuffer(pack.url);
      await fs.writeFile(zipPath, buf);
      await fs.rm(extDir, { recursive: true, force: true });
      await fs.mkdir(extDir, { recursive: true });
      execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zipPath}' -DestinationPath '${extDir}' -Force`],
        { stdio: 'ignore' }
      );

      const files = (await walkFiles(extDir)).sort();
      for (const rule of pack.extractRules) {
        let picked = 0;
        for (const f of files) {
          if (picked >= rule.max) break;
          const base = path.basename(f);
          if (base.startsWith('._') || f.includes('__MACOSX')) continue;
          if (!rule.match.test(base)) continue;
          const st = await fs.stat(f);
          if (st.size < 800 || st.size > 950_000) continue; // keep lightweight for browser load
          const ext = path.extname(base).toLowerCase();
          const outName = `${rule.group}_${picked}${ext}`;
          await fs.copyFile(f, path.join(OUT_DIR, outName));
          addToManifest(rule.group, `./assets/audio/cc0/${outName}`);
          picked++;
          console.log(`OK PACK [${pack.name}]: ${outName} (${Math.round(st.size / 1024)} KB)`);
        }
        // Fallback if specific name pattern matched 0 in water_splash
        if (picked === 0 && pack.name === 'oga_water_splash') {
          for (const f of files) {
            if (picked >= rule.max) break;
            const base = path.basename(f);
            if (base.startsWith('._') || f.includes('__MACOSX') || !/\.(ogg|wav|mp3)$/i.test(base)) continue;
            const st = await fs.stat(f);
            if (st.size < 800 || st.size > 950_000) continue;
            const ext = path.extname(base).toLowerCase();
            const outName = `${rule.group}_${picked}${ext}`;
            await fs.copyFile(f, path.join(OUT_DIR, outName));
            addToManifest(rule.group, `./assets/audio/cc0/${outName}`);
            picked++;
            console.log(`OK PACK-FALLBACK [${pack.name}]: ${outName} (${Math.round(st.size / 1024)} KB)`);
          }
        }
      }
    } catch (err) {
      console.warn(`SKIP PACK ${pack.name}: ${err.message}`);
    }
  }

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  await fs.rm(TMP_DIR, { recursive: true, force: true });
  const totalFiles = Object.values(manifest).reduce((acc, arr) => acc + arr.length, 0);
  console.log(`\nDone! Indexed ${totalFiles} CC0 real audio files across ${Object.keys(manifest).length} categories.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
