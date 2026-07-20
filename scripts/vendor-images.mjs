// Vendor the rights-clean photographs into the repo (handoff step 2).
// Reads web/credits.json, downloads each image to web/assets/images/, and
// writes web/assets/images/local-map.json so the app swaps hotlinks for
// local files at load time (wayside-data.json itself stays untouched).
// Licenses permit redistribution with attribution; credits.json IS the
// attribution record and ships alongside the files.
//
// Run where outbound network is open (GitHub runner or a dev machine):
//   node scripts/vendor-images.mjs
import { readFile, writeFile, mkdir } from "node:fs/promises";

const CREDITS = "web/credits.json";
const OUTDIR = "web/assets/images";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const manifest = JSON.parse(await readFile(CREDITS, "utf8"));
await mkdir(OUTDIR, { recursive: true });

const localMap = {};
let ok = 0, fail = 0;

for (const [key, rec] of Object.entries(manifest)) {
  const url = rec.url;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "WaysideVendor/1.0 (image vendoring; contact: repo owner)" } });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.startsWith("image/")) {
      throw new Error(`status ${res.status} type ${type}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1024) throw new Error(`suspiciously small (${buf.length} bytes)`);
    const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    const file = `${key}.${ext}`;
    await writeFile(`${OUTDIR}/${file}`, buf);
    localMap[key] = `assets/images/${file}`;
    ok++;
    console.log(`ok   ${key}  ${(buf.length / 1024).toFixed(0)}KB  ${file}`);
  } catch (e) {
    fail++;
    console.error(`FAIL ${key}  ${url}  ${e.message}`);
  }
  await sleep(1500); // be polite to Commons; their API 429s fast (handoff gotcha)
}

await writeFile(`${OUTDIR}/local-map.json`, JSON.stringify(localMap, null, 2));
console.log(`\nvendored ${ok}/${ok + fail}; local-map.json written with ${Object.keys(localMap).length} entries`);
if (fail > 0) process.exit(1);
