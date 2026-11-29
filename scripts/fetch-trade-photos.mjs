// One-off: fetch a few more industry photos from Pexels for trade landing pages that don't yet
// have one (src/assets/img/industries/ currently only has roofing, plumbing, renovations).
// Requires PEXELS_API_KEY in .env. Run once; not part of the regular build.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

function loadEnv() {
  const envPath = path.join(ROOT, ".env");
  if (!existsSync(envPath)) return {};
  const out = {};
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const requests = {
  hvac: { query: "hvac technician air conditioner repair", alt: "HVAC technician servicing an air conditioning unit" },
  electrical: { query: "electrician working panel", alt: "Electrician working on an electrical panel" },
  painting: { query: "painter painting interior wall", alt: "Professional painter painting an interior wall" },
  "general-contracting": { query: "general contractor construction site", alt: "General contractor reviewing plans at a construction site" },
};

async function searchPexels(query, apiKey) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=5&orientation=landscape`;
  const res = await fetch(url, { headers: { Authorization: apiKey } });
  if (!res.ok) throw new Error(`Pexels search failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  if (!data.photos || !data.photos.length) throw new Error(`No Pexels results for "${query}"`);
  return data.photos[0];
}

async function downloadImage(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(destPath, buf);
}

async function main() {
  const env = { ...loadEnv(), ...process.env };
  const apiKey = env.PEXELS_API_KEY;
  if (!apiKey) { console.error("No PEXELS_API_KEY found."); process.exit(1); }

  const outDir = path.join(ROOT, "src", "assets", "img", "industries");
  mkdirSync(outDir, { recursive: true });

  const creditsPath = path.join(ROOT, "content", "seo", "pexels-credits.json");
  const credits = existsSync(creditsPath) ? JSON.parse(readFileSync(creditsPath, "utf8")) : {};
  credits.industries = credits.industries || {};

  for (const [key, { query, alt }] of Object.entries(requests)) {
    try {
      const photo = await searchPexels(query, apiKey);
      const destPath = path.join(outDir, `${key}.jpg`);
      await downloadImage(photo.src.large, destPath);
      credits.industries[key] = {
        alt, query,
        photographer: photo.photographer,
        photographerUrl: photo.photographer_url,
        pexelsUrl: photo.url,
        publicPath: `/assets/img/industries/${key}.jpg`,
      };
      console.log(`OK  ${key} <- "${query}" by ${photo.photographer}`);
    } catch (err) {
      console.error(`FAIL ${key}: ${err.message}`);
    }
  }
  writeFileSync(creditsPath, JSON.stringify(credits, null, 2));
}

main();
