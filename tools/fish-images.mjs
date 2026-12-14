// Run by hand: node tools/fish-images.mjs. Pictures and credits come from
// Wikimedia, and Wikimedia rate-limits, hence the pauses and retries.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { LIMITS } from '../js/limits-content.js';
import { RELEASE } from '../js/release-content.js';

const OUT_DIR = new URL('../images/fish/', import.meta.url);
const OUT_JS = new URL('../js/fish-images.js', import.meta.url);
const HEADERS = { 'User-Agent': 'fishing-conditions-image-fetch/1.0 (static site build script)' };
const WIDTH = 360;

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const stripTags = (html) => {
  const text = String(html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  const half = text.slice(0, text.length / 2);
  return text === half + half ? half : text;
};

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await pause(1500);
    const res = await fetch(url, { headers: HEADERS });
    if (res.status === 429) { await pause(5000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res;
  }
  throw new Error(`rate-limited ${url}`);
}
const json = async (url) => (await get(url)).json();

async function pictureFor(sci) {
  const q = await json('https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1'
    + `&prop=pageimages&piprop=name&titles=${encodeURIComponent(sci)}`);
  const file = Object.values(q.query?.pages ?? {})[0]?.pageimage;
  if (!file) return null;
  const info = await json('https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo'
    + `&iiprop=url|extmetadata&iiurlwidth=${WIDTH}&titles=${encodeURIComponent(`File:${file}`)}`);
  const page = Object.values(info.query.pages)[0];
  const ii = page?.imageinfo?.[0];
  if (!ii) return null;
  const meta = ii.extmetadata ?? {};
  return {
    thumb: ii.thumburl ?? ii.url,
    page: ii.descriptionurl,
    credit: stripTags(meta.Artist?.value) || 'Unknown',
    license: stripTags(meta.LicenseShortName?.value) || 'See source',
  };
}

mkdirSync(OUT_DIR, { recursive: true });
// Keeps pictures already fetched, so a rerun only asks for new fish.
const found = existsSync(OUT_JS) ? { ...(await import(OUT_JS)).FISH_IMAGES } : {};
const FISH = [...LIMITS, ...RELEASE];
for (const rule of FISH) {
  if (found[rule.name]) continue;
  try {
    const pic = await pictureFor(rule.sci);
    if (!pic) { console.log(`no picture: ${rule.name} (${rule.sci})`); continue; }
    const ext = (pic.thumb.match(/\.(jpe?g|png|webp)(?:$|\?)/i)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    const name = `${slug(rule.sci)}.${ext}`;
    const res = await get(pic.thumb);
    writeFileSync(new URL(name, OUT_DIR), Buffer.from(await res.arrayBuffer()));
    found[rule.name] = { src: `images/fish/${name}`, credit: pic.credit, license: pic.license, page: pic.page };
    console.log(`ok: ${rule.name} -> ${name} (${pic.license}, ${pic.credit})`);
  } catch (err) {
    console.log(`failed: ${rule.name} (${rule.sci}): ${err.message}`);
  }
}

writeFileSync(OUT_JS, `// Written by tools/fish-images.mjs. Pictures from Wikimedia Commons, each\n// under the licence named, credited on the page beside it.\n\nexport const FISH_IMAGES = Object.freeze(${JSON.stringify(found, null, 2)});\n`);
console.log(`${Object.keys(found).length} fish have a picture`);
