// Offline city lookup from the bundled public/india-cities.json
// (built by scripts/build-india-cities.js; GeoNames, CC BY 4.0).
// Rows: [name, state, lat, lon], biggest population first. No network needed.

let citiesP = null;
const loadCities = () =>
    (citiesP ||= fetch("/india-cities.json")
        .then((r) => r.json())
        .catch(() => { citiesP = null; return []; }));

const toResult = (c) => ({
    place_id: `${c[0]}|${c[2]}|${c[3]}`,
    lat: String(c[2]),
    lon: String(c[3]),
    display_name: `${c[0]}, ${c[1]}, India`,
});

// GPS → "Raipur, Chhattisgarh". Takes the biggest town within ~15 km (so a
// suburb or nearby village still reads as the city), else the nearest one.
export async function placeName(lat, lon) {
    lat = +lat; lon = +lon;
    const k = Math.cos((lat * Math.PI) / 180);
    let near = null, best = null, bestD = Infinity;
    for (const c of await loadCities()) {
        const d = (c[2] - lat) ** 2 + ((c[3] - lon) * k) ** 2; // degrees²
        if (d < bestD) { bestD = d; best = c; }
        if (!near && d < 0.0182) near = c; // 0.135° ≈ 15 km
    }
    const c = near || best;
    if (c) return c[1] ? `${c[0]}, ${c[1]}` : c[0];
    // City list didn't load → ask Nominatim (online only).
    try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=${lat}&lon=${lon}`, { headers: { "Accept-Language": "en" } });
        const a = (await r.json()).address || {};
        const name = a.city || a.town || a.village || a.municipality || a.state_district || a.county || "";
        return name && a.state ? `${name}, ${a.state}` : name;
    } catch {
        return "";
    }
}

// Search by name: prefix matches first, then "contains", max 8. Fewer than 3
// local hits → also asks Nominatim online (villages under 1000 people).
// Same shape as the old Nominatim results (place_id, lat, lon, display_name).
export async function searchCities(q, limit = 8) {
    const t = String(q || "").trim().toLowerCase();
    if (t.length < 2) return [];
    const starts = [], has = [];
    for (const c of await loadCities()) {
        const n = c[0].toLowerCase();
        if (n.startsWith(t)) { if (starts.push(c) >= limit) break; }
        else if (has.length < limit && n.includes(t)) has.push(c);
    }
    const local = starts.concat(has).slice(0, limit).map(toResult);
    if (local.length >= 3) return local;
    // Small village not in the list → ask Nominatim (only works online).
    try {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=${limit}&countrycodes=in&q=${encodeURIComponent(t)}`, { headers: { "Accept-Language": "en" } });
        return local.concat(await r.json()).slice(0, limit);
    } catch {
        return local;
    }
}
