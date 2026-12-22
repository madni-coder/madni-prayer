// Renders the 3D pictures of the "Nanha Bagh" game (src/app/games/BaghGame.js) into public/bagh/*.webp.
// Self-contained: builds triangle meshes in code and path-traces them on all CPU cores.
//   node scripts/render-bagh.mjs                 all pictures, final quality
//   node scripts/render-bagh.mjs tree,mic 24     some pictures, 24 samples per pixel (quick look)
// Optional: 3rd argument = output folder, 4th = size factor (0.5 = half size, for quick looks).
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { rose, flower, tree, star, lantern, lerp, clamp, smooth, add, cross, norm, mix, hex, rng, hash3, MATS, M, Mesh, GOLD } from "../src/app/games/baghModels.js";

const { sin, cos, PI, sqrt, abs, min, max, pow, floor, atan2 } = Math;

function mic() {
    const m = new Mesh(), WHITE = hex("#fff6e0"), cap = (R, lo, hi) => Array.from({ length: 41 }, (_, i) => { const a = -PI / 2 + (i / 40) * PI; return [R * cos(a) + 0.0001, a < 0 ? lo + R * sin(a) : hi + R * sin(a)]; });
    m.place(([x, y, z]) => [x * cos(0.35) + z * sin(0.35), y, -x * sin(0.35) + z * cos(0.35)], () => {
        m.lathe([0, 0, 0], cap(0.33, 1.05, 1.6), M.shiny, WHITE, 64, 1);
        for (let k = 0; k < 5; k++) { const y = 1.36 + k * 0.095, R = y > 1.6 ? sqrt(0.33 * 0.33 - (y - 1.6) ** 2) : 0.33; m.tube(Array.from({ length: 65 }, (_, i) => [R * cos(i * PI / 32), y, R * sin(i * PI / 32)]), 0.02, M.gold, GOLD); }
        m.turned([0, 1.2, 0], [[0.33, 0], [0.36, 0.01], [0.36, 0.07], [0.33, 0.08]], M.gold, GOLD, 64);
        const arc = Array.from({ length: 41 }, (_, i) => { const a = PI + (i / 40) * PI; return [0.52 * cos(a), 1.08 + 0.52 * sin(a), 0]; });
        m.tube([[-0.52, 1.32, 0], ...arc, [0.52, 1.32, 0]], 0.055, M.gold, GOLD, 20);
        for (const x of [-0.52, 0.52]) m.sphere([x, 1.32, 0], 0.062, M.gold, GOLD);
        m.tube([[0, 0.56, 0], [0, 0.12, 0]], 0.055, M.gold, GOLD, 20);
        m.lathe([0, 0, 0], [[0, 0], [0.34, 0], [0.38, 0.04], [0.34, 0.09], [0.12, 0.13], [0.05, 0.17]], M.gold, GOLD, 64);
    });
    return { mesh: m, w: 260, h: 340, eye: [0, 1.7, 8], at: [0, 0.97, 0], view: 2.12 };
}

const SCENES = { mic, tree, diamond: star, "red-rose": rose, flower, lantern };

// ---------- BVH ----------
function buildBVH({ P, I }) {
    const n = I.length / 3, cen = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), order = new Uint32Array(n).map((_, i) => i);
    for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
        const a = P[I[t * 3] * 3 + k], b = P[I[t * 3 + 1] * 3 + k], c = P[I[t * 3 + 2] * 3 + k];
        lo[t * 3 + k] = min(a, b, c); hi[t * 3 + k] = max(a, b, c); cen[t * 3 + k] = (lo[t * 3 + k] + hi[t * 3 + k]) / 2;
    }
    const box = [], meta = []; // box: 6 per node; meta: [left/first, count] (count 0 = inner, right child stored in `right`)
    const right = [];
    const area = (b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
    const empty = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    const grow = (b, t) => { for (let k = 0; k < 3; k++) { if (lo[t * 3 + k] < b[k]) b[k] = lo[t * 3 + k]; if (hi[t * 3 + k] > b[k + 3]) b[k + 3] = hi[t * 3 + k]; } };
    const join = (a, b) => { for (let k = 0; k < 3; k++) { a[k] = min(a[k], b[k]); a[k + 3] = max(a[k + 3], b[k + 3]); } };
    (function build(s, e) {
        const id = meta.length / 2, b = empty();
        for (let i = s; i < e; i++) grow(b, order[i]);
        box.push(...b); meta.push(s, e - s); right.push(0);
        if (e - s <= 4) return id;
        let best = 1e30, ax = -1, cut = 0, c0 = 0, c1 = 0;
        for (let k = 0; k < 3; k++) {
            let a = 1e9, z = -1e9;
            for (let i = s; i < e; i++) { const c = cen[order[i] * 3 + k]; if (c < a) a = c; if (c > z) z = c; }
            if (z - a < 1e-7) continue;
            const B = 12, bins = Array.from({ length: B }, () => ({ b: empty(), n: 0 }));
            for (let i = s; i < e; i++) { const q = bins[min(B - 1, floor((cen[order[i] * 3 + k] - a) / (z - a) * B))]; q.n++; grow(q.b, order[i]); }
            const R = []; let acc = empty(), cnt = 0;
            for (let i = B - 1; i > 0; i--) { join(acc, bins[i].b); cnt += bins[i].n; R[i] = area(acc) * cnt; }
            acc = empty(); cnt = 0;
            for (let i = 0; i < B - 1; i++) { join(acc, bins[i].b); cnt += bins[i].n; const cost = area(acc) * cnt + R[i + 1]; if (cnt && cnt < e - s && cost < best) { best = cost; ax = k; cut = i; c0 = a; c1 = z; } }
        }
        let mid = s;
        if (ax >= 0) for (let i = s; i < e; i++) if (min(11, floor((cen[order[i] * 3 + ax] - c0) / (c1 - c0) * 12)) <= cut) { const t = order[i]; order[i] = order[mid]; order[mid++] = t; }
        if (mid === s || mid === e) { if (e - s < 64) return id; mid = (s + e) >> 1; }
        meta[id * 2 + 1] = 0; meta[id * 2] = build(s, mid); right[id] = build(mid, e);
        return id;
    })(0, n);
    return { box, meta, right, order };
}
const share = (Type, a) => { const s = new Type(new SharedArrayBuffer(a.length * Type.BYTES_PER_ELEMENT)); s.set(a); return s; };

// ---------- path tracer (worker) ----------
const SUN = norm([-0.55, 0.78, 0.62]), SUN_COL = [3.5, 3.15, 2.55];
function env(d, gloss) {
    const t = d[1] * 0.5 + 0.5;
    let c = t > 0.5 ? mix([1.0, 0.95, 0.82], [0.5, 0.72, 0.95], (t - 0.5) * 2) : mix([0.2, 0.17, 0.09], [0.88, 0.82, 0.66], pow(t * 2, 2.5));
    if (gloss) { // studio lights, seen only in reflections
        const s = d[0] * SUN[0] + d[1] * SUN[1] + d[2] * SUN[2];
        c = add(c, [9, 8.4, 7], smooth(0.93, 0.975, s));
        c = add(c, [2.4, 2.3, 2.1], smooth(0.75, 0.85, d[0] * 0.9 + d[1] * 0.25 + d[2] * 0.36));
        c = [c[0], c[1], c[2]].map((x) => x * (abs(d[1]) < 0.12 && d[2] > 0 ? 0.55 : 1));
    }
    return c;
}
// Jeweller's light tent: soft white with dark gaps and many small lamps, so facets flash
function gemEnv(d) {
    const u = atan2(d[0], d[2]) * 2.6, v = d[1] * 4.5, h = hash3(floor(u), floor(v), 3), q = Math.hypot(u - floor(u) - 0.5, v - floor(v) - 0.5);
    const base = lerp(0.35, 1.7, smooth(0.2, 0.8, h)) * lerp(0.75, 1.15, d[1] * 0.5 + 0.5), lampOn = h > 0.55 ? 7 * smooth(0.34, 0.2, q) : 0;
    return [base * 0.93 + lampOn, base * 0.99 + lampOn, base * 1.1 + lampOn];
}
function renderRows({ S, W, H, cam, spp, mats, gem, y0, y1, seed }) {
    const { P, N, C, I, T, box, meta, right, order } = S, rand = rng(seed), stack = new Int32Array(128);
    let hT, hI, hU, hV;
    const trace = (ox, oy, oz, dx, dy, dz, tmax, any) => {
        const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
        hT = tmax; hI = -1; let sp = 0; stack[sp++] = 0;
        while (sp) {
            const id = stack[--sp], b = id * 6;
            const x1 = (box[b] - ox) * ix, x2 = (box[b + 3] - ox) * ix, Y1 = (box[b + 1] - oy) * iy, Y2 = (box[b + 4] - oy) * iy, z1 = (box[b + 2] - oz) * iz, z2 = (box[b + 5] - oz) * iz;
            if (max(min(x1, x2), min(Y1, Y2), min(z1, z2), 0) > min(max(x1, x2), max(Y1, Y2), max(z1, z2), hT)) continue;
            const cnt = meta[id * 2 + 1], first = meta[id * 2];
            if (!cnt) { stack[sp++] = right[id]; stack[sp++] = first; continue; }
            for (let q = first; q < first + cnt; q++) {
                const t = order[q], a = I[t * 3] * 3, e = I[t * 3 + 1] * 3, f = I[t * 3 + 2] * 3;
                const ax = P[e] - P[a], ay = P[e + 1] - P[a + 1], az = P[e + 2] - P[a + 2], bx = P[f] - P[a], by = P[f + 1] - P[a + 1], bz = P[f + 2] - P[a + 2];
                const px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz;
                if (abs(det) < 1e-14) continue;
                const inv = 1 / det, tx = ox - P[a], ty = oy - P[a + 1], tz = oz - P[a + 2], u = (tx * px + ty * py + tz * pz) * inv;
                if (u < 0 || u > 1) continue;
                const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (dx * qx + dy * qy + dz * qz) * inv;
                if (v < 0 || u + v > 1) continue;
                const d = (bx * qx + by * qy + bz * qz) * inv;
                if (d > 1e-4 && d < hT) { if (any && !mats[T[t]].pass) { hI = t; return true; } if (!any) { hT = d; hI = t; hU = u; hV = v; } }
            }
        }
        return hI >= 0;
    };
    const ball = () => { const z = rand() * 2 - 1, a = rand() * 2 * PI, s = sqrt(1 - z * z); return [s * cos(a), s * sin(a), z]; };
    const path = (o, d) => {
        let L = [0, 0, 0], K = [1, 1, 1], gloss = false, inside = false, chan = -1, hit = false;
        for (let depth = 0; depth < (gem ? 14 : 7); depth++) {
            if (!trace(o[0], o[1], o[2], d[0], d[1], d[2], 1e9, false)) { if (!hit) return null; let e = gem ? gemEnv(d) : env(d, gloss); if (depth > 1 && !gem) e = e.map((x) => min(x, 2)); for (let k = 0; k < 3; k++) L[k] += K[k] * e[k]; break; }
            hit = true;
            const t = hI, a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], w = 1 - hU - hV, u = hU, v = hV, mt = mats[T[t]], p = add(o, d, hT);
            let n = norm([0, 1, 2].map((k) => N[a * 3 + k] * w + N[b * 3 + k] * u + N[c * 3 + k] * v)), col = [0, 1, 2].map((k) => C[a * 3 + k] * w + C[b * 3 + k] * u + C[c * 3 + k] * v);
            if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0) n = [-n[0], -n[1], -n[2]];
            if (mt.gem) { // refract / reflect; red, green and blue bend differently → rainbow fire
                if (chan < 0) { chan = floor(rand() * 3); K = [0, 0, 0]; K[chan] = 3; }
                const ior = [2.36, 2.42, 2.5][chan], e = inside ? ior : 1 / ior, ci = -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]), k = 1 - e * e * (1 - ci * ci), f0 = ((ior - 1) / (ior + 1)) ** 2;
                const Fr = k < 0 ? 1 : f0 + (1 - f0) * pow(1 - (inside ? sqrt(k) : ci), 5);
                if (rand() < Fr) d = norm(add(d, n, 2 * ci)); else { d = norm([0, 1, 2].map((q) => d[q] * e + n[q] * (e * ci - sqrt(k)))); inside = !inside; }
                o = add(p, d, 1e-4); continue;
            }
            if (mt.emit) for (let k = 0; k < 3; k++) L[k] += K[k] * mt.emit[k];
            if (mt.pass && rand() < mt.pass) { o = add(p, d, 1e-3); K = K.map((x, k) => x * (0.4 + 0.6 * col[k])); continue; }
            const nd = -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]), off = (s) => add(p, n, s * 1e-3), F = mt.metal ? 1 : mt.coat * (0.04 + 0.6 * pow(1 - nd, 5));
            // first hit: try the shiny reflection more often than it is strong, with less weight (less grain)
            const pr = mt.metal ? 1 : F && !depth ? max(F, 0.25) : F;
            if (rand() < pr) {
                const s = ball(), k = mt.rough * sqrt(rand());
                d = norm([d[0] + 2 * nd * n[0] + s[0] * k, d[1] + 2 * nd * n[1] + s[1] * k, d[2] + 2 * nd * n[2] + s[2] * k]);
                if (d[0] * n[0] + d[1] * n[1] + d[2] * n[2] <= 0) break;
                if (!mt.metal) K = K.map((x) => x * F / pr);
                else K = K.map((x, i) => x * lerp(col[i], 1, 0.5 * pow(1 - nd, 5)));
                o = off(1); gloss = true; continue;
            }
            K = K.map((x, k) => x * col[k] * (1 - F) / (1 - pr));
            const j = ball(), l = norm(add(SUN, j, 0.09)), nl = n[0] * l[0] + n[1] * l[1] + n[2] * l[2], share = nl > 0 ? 1 - mt.trans : mt.trans;
            if (share > 0) { const s = off(nl > 0 ? 1 : -1); if (!trace(s[0], s[1], s[2], l[0], l[1], l[2], 1e9, true)) for (let k = 0; k < 3; k++) L[k] += K[k] * SUN_COL[k] * abs(nl) * share; }
            const side = rand() < mt.trans ? -1 : 1, g = ball();
            d = norm([n[0] * side + g[0] * 0.999, n[1] * side + g[1] * 0.999, n[2] * side + g[2] * 0.999]);
            o = off(side); gloss = false;
            if (depth > 2) { const q = min(0.95, max(...K)); if (rand() > q) break; K = K.map((x) => x / q); }
        }
        return L.map((x) => min(x, 5));
    };
    const fw = norm(add(cam.at, cam.eye, -1)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), dist = Math.hypot(...add(cam.at, cam.eye, -1)), hh = cam.view / 2 / dist, hw = hh * W / H;
    const film = (x) => { x *= 0.52; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); };
    const out = new Uint8Array((y1 - y0) * W * 4), side = Math.ceil(sqrt(spp));
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
        let R = 0, G = 0, B = 0, hits = 0;
        for (let s = 0; s < side * side; s++) {
            const sx = (x + ((s % side) + rand()) / side) / W * 2 - 1, sy = 1 - (y + (floor(s / side) + rand()) / side) / H * 2;
            const c = path(cam.eye, norm(add(add(fw, rt, sx * hw), up, sy * hh)));
            if (c) { hits++; R += c[0]; G += c[1]; B += c[2]; }
        }
        const i = ((y - y0) * W + x) * 4;
        if (hits) { [R, G, B].forEach((q, k) => { out[i + k] = Math.round(255 * pow(film(q / hits), 1 / 2.2)); }); out[i + 3] = Math.round(255 * hits / (side * side)); }
    }
    return out;
}

if (!isMainThread) {
    parentPort.on("message", (job) => { const px = renderRows({ ...workerData, ...job }); parentPort.postMessage({ y0: job.y0, px }, [px.buffer]); });
} else {
    const sharp = (await import("sharp")).default;
    const names = process.argv[2] && process.argv[2] !== "all" ? process.argv[2].split(",") : Object.keys(SCENES);
    const SPP = Number(process.argv[3]) || 196, dir = process.argv[4] || path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/bagh"), SCALE = Number(process.argv[5]) || 1;
    mkdirSync(dir, { recursive: true });
    for (const name of names) {
        const t0 = Date.now(), { mesh, w, h, gem, ...cam } = SCENES[name](), bvh = buildBVH(mesh), W = Math.round(w * SCALE), H = Math.round(h * SCALE), built = Date.now();
        const S = { P: share(Float32Array, mesh.P), N: share(Float32Array, mesh.N), C: share(Float32Array, mesh.C), I: share(Uint32Array, mesh.I), T: share(Uint8Array, mesh.T), box: share(Float32Array, bvh.box), meta: share(Uint32Array, bvh.meta), right: share(Uint32Array, bvh.right), order: share(Uint32Array, bvh.order) };
        const img = Buffer.alloc(W * H * 4), ROWS = 8; let next = 0, left = Math.ceil(H / ROWS);
        await new Promise((ok, bad) => {
            for (let i = 0; i < max(1, availableParallelism() - 3); i++) {
                const wk = new Worker(fileURLToPath(import.meta.url), { workerData: { S, W, H, cam, spp: SPP, mats: MATS, gem } });
                const give = () => (next < H ? wk.postMessage({ y0: next, y1: min(H, (next += ROWS)), seed: next * 7919 + 13 }) : wk.terminate());
                wk.on("message", ({ y0, px }) => { img.set(px, y0 * W * 4); give(); if (!--left) ok(); });
                wk.on("error", bad); give();
            }
        });
        const info = await sharp(img, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 84, alphaQuality: 90 }).toFile(path.join(dir, `${name}.webp`));
        console.log(name, `${W}x${H}`, mesh.I.length / 3, "tris", `build ${((built - t0) / 1000).toFixed(1)}s`, `${Math.round(info.size / 1024)} KB`, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
}
