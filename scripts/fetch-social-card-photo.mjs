#!/usr/bin/env node
// One-off fetch for the homepage "Stay top of mind" (social content) bento card photo.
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

async function searchPexels(query, apiKey) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=5&orientation=landscape`;
  const res = await fetch(url, { headers: { Authorization: apiKey } });
  if (!res.ok) throw new Error(`Pexels search failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  if (!data.photos || !data.photos.length) throw new Error(`No Pexels results for "${query}"`);
  return data.photos;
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

  const query = "smartphone photographing construction site work";
  const alt = "Smartphone taking a photo of finished contractor work to post on social media";
  const outDir = path.join(ROOT, "src", "assets", "img", "portfolio");
  mkdirSync(outDir, { recursive: true });

  const photos = await searchPexels(query, apiKey);
  photos.slice(0, 5).forEach((p, i) => console.log(`${i}: ${p.url} (by ${p.photographer})`));

  const photo = photos[0];
  const destPath = path.join(outDir, "social-content-concept.jpg");
  await downloadImage(photo.src.large, destPath);

  const creditsPath = path.join(ROOT, "content", "seo", "pexels-credits.json");
  const credits = existsSync(creditsPath) ? JSON.parse(readFileSync(creditsPath, "utf8")) : {};
  credits["homepage-bento-social"] = {
    alt, query, photographer: photo.photographer, photographerUrl: photo.photographer_url,
    pexelsUrl: photo.url, publicPath: "/assets/img/portfolio/social-content-concept.jpg",
  };
  writeFileSync(creditsPath, JSON.stringify(credits, null, 2) + "\n");
  console.log(`Saved to ${destPath} (photo by ${photo.photographer})`);
}

main();
