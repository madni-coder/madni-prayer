// Self-check for src/lib/indiaCities.js: node scripts/check-india-cities.mjs
import fs from "fs";
const json = fs.readFileSync("public/india-cities.json", "utf8");
globalThis.fetch = async (u) => ({ json: async () => (u.startsWith("/") ? JSON.parse(json) : [{ place_id: 1, lat: "1", lon: "1", display_name: "Tinyvillage, X, India" }]) });
const { placeName, searchCities } = await import(process.cwd() + "/src/lib/indiaCities.js");
const assert = (c, m) => { if (!c) throw new Error(m); };
const raipur = await placeName(21.25, 81.63);
const subRaipur = await placeName(21.20, 81.70);   // ~8 km out
const bsp = await placeName(22.0797, 82.1409);
const s = await searchCities("bilas");
console.log({ raipur, subRaipur, bsp, s: s.map(r => r.display_name) });
assert(raipur.startsWith("Raipur, Chhattisgarh"), "raipur");
assert(subRaipur.startsWith("Raipur"), "suburb");
assert(bsp.startsWith("Bilaspur, Chhattisgarh"), "bsp");
assert(s[0].display_name.startsWith("Bilaspur, Chhattisgarh"), "search");
const v = await searchCities("tinyvillage");
assert(v[0].display_name.startsWith("Tinyvillage"), "online fallback");
console.log("OK");
