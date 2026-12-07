// One-off generator for public/india-cities.json (offline city search + GPS → name
// in HomePrayerWidget). Data: GeoNames (CC BY 4.0, https://www.geonames.org).
// Re-run only to refresh the list:
//   curl -O https://download.geonames.org/export/dump/cities1000.zip && unzip cities1000.zip
//   curl -O https://download.geonames.org/export/dump/admin1CodesASCII.txt
//   node scripts/build-india-cities.js <dir with those two .txt files>
// Output (ASCII names, so "bilaspur" matches Bilāspur): [[name, state, lat, lon], ...] sorted by population (biggest first).
const fs = require("fs");
const path = require("path");

const dir = process.argv[2];
if (!dir) throw new Error("usage: node scripts/build-india-cities.js <geonames dir>");

const states = {};
for (const line of fs.readFileSync(path.join(dir, "admin1CodesASCII.txt"), "utf8").split("\n")) {
    const [code, name] = line.split("\t");
    if (code?.startsWith("IN.")) states[code.slice(3)] = name;
}

// Neighbourhoods / abandoned / historical places would beat the real city name.
const SKIP = new Set(["PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"]);
const rows = [];
for (const line of fs.readFileSync(path.join(dir, "cities1000.txt"), "utf8").split("\n")) {
    const c = line.split("\t");
    if (c[8] !== "IN" || c[6] !== "P" || SKIP.has(c[7])) continue;
    rows.push({ pop: +c[14] || 0, r: [c[2] || c[1], states[c[10]] || "", +(+c[4]).toFixed(3), +(+c[5]).toFixed(3)] });
}
rows.sort((a, b) => b.pop - a.pop);

const out = path.join(__dirname, "..", "public", "india-cities.json");
fs.writeFileSync(out, JSON.stringify(rows.map((x) => x.r)));
console.log(`${rows.length} cities → ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
