// 3D models of the "Nanha Bagh" game, built in code: plain triangle meshes (positions, normals, linear
// colours, material ids). Used live by baghScene.js (three.js) and offline by scripts/render-bagh.mjs.

// ---------- small maths ----------
const { sin, cos, PI, sqrt, abs, min, max, pow, floor, atan2 } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const hex = (h) => [1, 3, 5].map((i) => pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)); // sRGB → linear
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash3 = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
function noise(x, y, z) {
    const X = floor(x), Y = floor(y), Z = floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
    const h = (a, b, c) => hash3(X + a, Y + b, Z + c);
    return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

// ---------- mesh building ----------
const MATS = [];
// rough: gloss width, metal, coat: strength of the clear shiny layer, trans: light passing through (petals, leaves), emit, pass: see-through share
const mat = (o) => MATS.push({ rough: 0.4, metal: 0, coat: 0.5, trans: 0, emit: null, pass: 0, tex: 0, ...o }) - 1;
const M = {
    leaf: mat({ rough: 0.35, coat: 0.7, trans: 0.35 }),
    petal: mat({ rough: 0.5, coat: 0.35, trans: 0.4 }),
    matte: mat({ rough: 0.6, coat: 0.25 }),
    shiny: mat({ rough: 0.12, coat: 1.2 }),
    tile: mat({ rough: 0.16, coat: 1.3 }),
    gold: mat({ rough: 0.22, metal: 1 }),
    gem: mat({ rough: 0, coat: 0, gem: true }),
    stone: mat({ rough: 0.55, coat: 0.3, tex: 1 }),
    grass: mat({ rough: 0.5, coat: 0.3, trans: 0.4 }),
    amber: mat({ rough: 0.08, coat: 1, trans: 0.5, pass: 0.35, emit: [0.85, 0.32, 0.03] }),
    firefly: mat({ rough: 1, coat: 0, emit: [1.5, 1.1, 0.2] }),
    flame: mat({ rough: 1, coat: 0, emit: [9, 5.4, 1.6] }),
};

class Mesh {
    P = []; N = []; C = []; I = []; T = [];
    // fn(u, v) → point; col: [r,g,b] or (u, v, p) → colour
    grid(nu, nv, fn, m, col, wrap = false) {
        const base = this.P.length / 3, W = nu + 1, pts = [];
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(fn(i / nu, j / nv));
        const nrm = pts.map(() => [0, 0, 0]);
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
            for (const [x, y, z] of [[a, b, d], [a, d, c]]) {
                const n = cross(add(pts[y], pts[x], -1), add(pts[z], pts[x], -1));
                if (Math.hypot(...n) < 1e-14) continue;
                this.I.push(base + x, base + y, base + z); this.T.push(m);
                for (const k of [x, y, z]) nrm[k] = add(nrm[k], n);
            }
        }
        if (wrap) for (let j = 0; j <= nv; j++) { const a = j * W, b = a + nu; nrm[a] = nrm[b] = add(nrm[a], nrm[b]); }
        pts.forEach((p, k) => {
            this.P.push(...p); this.N.push(...norm(nrm[k]));
            this.C.push(...(typeof col === "function" ? col((k % W) / nu, floor(k / W) / nv, p) : col));
        });
    }
    // Everything added by fn, moved by map(point) (rotation/translation only)
    place(map, fn) {
        const from = this.P.length;
        fn();
        const o = map([0, 0, 0]);
        for (let i = from; i < this.P.length; i += 3) {
            const p = map([this.P[i], this.P[i + 1], this.P[i + 2]]);
            const n = add(map([this.N[i], this.N[i + 1], this.N[i + 2]]), o, -1);
            for (let k = 0; k < 3; k++) { this.P[i + k] = p[k]; this.N[i + k] = n[k]; }
        }
    }
    sphere(c, r, m, col, n = 24, sy = 1) {
        this.grid(n, floor(n * 0.7), (u, v) => [c[0] + r * cos(u * 2 * PI) * sin(v * PI), c[1] - r * sy * cos(v * PI), c[2] - r * sin(u * 2 * PI) * sin(v * PI)], m, col, true);
    }
    // profile: [[radius, y], ...] turned round the y axis
    lathe(c, prof, m, col, n = 48, steps = 4) {
        const at = (v) => { const x = v * (prof.length - 1), i = min(prof.length - 2, floor(x)), t = x - i; return [lerp(prof[i][0], prof[i + 1][0], t), lerp(prof[i][1], prof[i + 1][1], t)]; };
        this.grid(n, (prof.length - 1) * steps, (u, v) => { const [r, y] = at(v); return [c[0] + r * cos(u * 2 * PI), c[1] + y, c[2] - r * sin(u * 2 * PI)]; }, m, col, true);
    }
    // sharp-edged lathe: every profile segment gets its own normals
    turned(c, prof, m, col, n = 48) { for (let i = 0; i < prof.length - 1; i++) this.lathe(c, [prof[i], prof[i + 1]], m, col, n, 1); }
    tube(pts, rad, m, col, n = 10) {
        const L = pts.length - 1;
        this.grid(n, L, (u, v) => {
            const i = Math.round(v * L), d = norm(add(pts[min(L, i + 1)], pts[max(0, i - 1)], -1));
            const s = norm(cross(d, abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), t = cross(d, s), r = typeof rad === "function" ? rad(v, u) : rad;
            return add(add(pts[i], s, r * cos(u * 2 * PI)), t, r * sin(u * 2 * PI));
        }, m, col, true);
    }
    box(a, b, m, col) {
        const f = (o, x, y) => this.grid(1, 1, (u, v) => add(add(o, x, u), y, v), m, col);
        const X = [b[0] - a[0], 0, 0], Y = [0, b[1] - a[1], 0], Z = [0, 0, b[2] - a[2]];
        f([a[0], a[1], b[2]], X, Y); f([a[0], a[1], a[2]], Y, X); f(a, Z, Y); f([b[0], a[1], a[2]], Y, Z); f([a[0], b[1], a[2]], Z, X); f(a, X, Z);
    }
    // curved leaf from o along d, facing n
    leaf(o, d, n, len, wid, m, col, droop = 0.25, nu = 4, nv = 6) {
        d = norm(d); const s = norm(cross(d, n)), up = norm(cross(s, d));
        this.grid(nu, nv, (u, v) => {
            const x = u * 2 - 1, w = wid * pow(sin(PI * pow(v, 0.8)), 0.8) * x;
            return add(add(add(o, d, len * v), s, w), up, len * (0.16 * abs(x) * sin(PI * v) - droop * v * v));
        }, m, col);
    }
}
const bez = (a, b, c, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return mix(mix(a, b, t), mix(b, c, t), t); });
const rotX = (a, o) => ([x, y, z]) => [x + o[0], y * cos(a) - z * sin(a) + o[1], y * sin(a) + z * cos(a) + o[2]];

// ---------- models (ground items stand on y = 0) ----------
const GOLD = hex("#ffb637"), STEM = hex("#3f8f3a"), LEAF1 = hex("#2f8a34"), LEAF2 = hex("#6fbf4a");

function stemAndLeaves(m, top, leaves) {
    m.tube(bez([0.03, 0, 0], [-0.06, top[1] * 0.5, 0], top, 24), (v) => lerp(0.05, 0.038, v), M.leaf, STEM);
    for (const [y, a, len] of leaves) {
        const o = [0, y, 0], d = [cos(a), 0.62, sin(a)];
        m.leaf(o, d, [0, 1, 0], len, len * 0.3, M.leaf, (u, v) => mix(abs(u - 0.5) < 0.06 ? LEAF2 : LEAF1, LEAF2, 0.25 + 0.25 * sin(v * 60 + abs(u - 0.5) * 30)), 0.32, 14, 22);
    }
}

// q = level of detail: 1 for the offline pictures, lower for the live three.js garden
export function rose(q = 1) {
    const n = (k) => Math.max(2, Math.round(k * q));
    const m = new Mesh(), r = rng(5), N = 38, top = [0, 1.22, 0];
    stemAndLeaves(m, top, [[0.42, 0.35, 0.78], [0.3, 2.75, 0.74], [0.68, 2.2, 0.5]]);
    m.place(rotX(0.72, top), () => {
        for (let k = 0; k < 5; k++) { const a = k * 1.257; m.leaf([0, -0.02, 0], [cos(a), 0.05, sin(a)], [0, 1, 0], 0.55, 0.1, M.leaf, LEAF1, 0.2, 6, 10); }
        m.sphere([0, 0, 0], 0.13, M.leaf, STEM);
        for (let i = 0; i < N; i++) {
            const f = i / (N - 1), th = i * 2.39996 + r() * 0.25, phi = lerp(0.02, 1.12, pow(f, 1.25)), len = lerp(0.62, 0.86, f) * lerp(0.95, 1.05, r());
            const half = lerp(0.24, 0.47, f), r0 = lerp(0.012, 0.09, f), y0 = lerp(0.12, 0, f), ph = r() * 6;
            m.grid(n(16), n(20), (u, v) => {
                const x = u * 2 - 1, ve = v * (1 - 0.2 * x * x);
                let R = r0, y = y0;
                for (let s = 0; s < 14; s++) {
                    const t = (s + 0.5) / 14 * ve, psi = phi + 0.75 * cos(PI * min(1, t * 1.15)) * (0.25 + 0.55 * f) + smooth(0.72, 1, t) * (0.35 + 1.1 * f);
                    R += sin(psi) * len * ve / 14; y += cos(psi) * len * ve / 14;
                }
                const w = half * (0.3 + 0.7 * sin(PI * 0.5 * min(1, ve * 1.5))), ang = th + x * min(2.3, w / max(0.07, R));
                y += 0.018 * sin(x * 5 + ph) * smooth(0.6, 1, v) * (0.4 + f);
                return [R * cos(ang), y, R * sin(ang)];
            }, M.petal, (u, v) => mix(hex("#5e0008"), mix(hex("#b3000f"), hex("#e3142a"), f), smooth(0.1, 0.85, v)));
        }
    });
    return { mesh: m, w: 420, h: 560, eye: [0, 1.75, 7], at: [0, 0.98, 0], view: 2.2 };
}

export function flower(q = 1) {
    const grains = q < 1 ? 110 : 330;
    const m = new Mesh(), r = rng(9), top = [0, 1.32, 0.05];
    stemAndLeaves(m, top, [[0.4, 0.3, 0.7], [0.28, 2.85, 0.72]]);
    m.place(rotX(1.08, top), () => {
        m.lathe([0, -0.1, 0], [[0.03, -0.03], [0.14, 0.01], [0.24, 0.1]], M.leaf, STEM);
        for (const [n, len, y, tilt] of [[17, 0.68, 0, 0.1], [15, 0.6, 0.035, 0.26]]) for (let k = 0; k < n; k++) {
            const a = (k + (n === 15 ? 0.5 : 0) + r() * 0.25) * 2 * PI / n, L = len * lerp(0.93, 1.06, r()), t = tilt + r() * 0.12, dr = 0.1 + r() * 0.14;
            const d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)];
            m.grid(Math.round(10 * q), Math.round(16 * q), (u, v) => {
                const x = u * 2 - 1, ve = v * (1 - 0.1 * x * x - 0.015 * cos(x * 9) * smooth(0.8, 1, v));
                const w = 0.115 * pow(sin(PI * lerp(0.14, 0.8, ve)), 0.7) * x * (1 - 0.35 * smooth(0.85, 1, v) * abs(x));
                return add(add([0, y + L * ve * t - dr * ve * ve + 0.022 * x * x - 0.007 * cos(x * 11), 0], d, 0.16 + L * ve), s, w);
            }, M.petal, (u, v) => mix(hex("#fff1c4"), hex("#fffdf8"), smooth(0, 0.4, v)));
        }
        m.sphere([0, 0.02, 0], 0.25, M.matte, hex("#c98500"), 30, 0.5);
        for (let i = 0; i < grains; i++) {
            const w = sqrt((i + 0.5) / grains), a = i * 2.39996, R = 0.25 * w;
            m.sphere([R * cos(a), 0.03 + 0.125 * sqrt(1 - w * w * 0.92), R * sin(a)], 0.0155 * sqrt(330 / grains), M.matte, mix(hex("#ffb300"), hex("#ffe14a"), smooth(0.15, 0.75, w) * 0.8 + r() * 0.2), q < 1 ? 5 : 7);
        }
    });
    return { mesh: m, w: 420, h: 560, eye: [0, 1.75, 7], at: [0, 1.0, 0], view: 2.36 };
}

function growTree(m, r, q) {
    const bark = (u, v, p) => mix(hex("#5b3a1e"), hex("#a77b4c"), clamp(noise(atan2(p[2], p[0]) * 7, p[1] * 5, 3) * 0.75 + noise(p[0] * 30, p[1] * 14, p[2] * 30) * 0.35));
    m.tube(bez([0, -0.02, 0], [0.05, 0.5, 0], [-0.02, 1.15, 0], 30), (v, u) => lerp(0.125, 0.085, v) + 0.13 * pow(1 - v, 7) * (1 + 0.5 * sin(u * 2 * PI * 5)) + 0.012 * sin(u * 2 * PI * 9 + v * 6), M.matte, bark, q < 1 ? 16 : 40);
    const big = Math.min(2.1, 1 / sqrt(q));
    const clumps = [[0, 1.75, 0, 0.6], [-0.55, 1.38, 0.1, 0.44], [0.56, 1.42, 0.08, 0.45], [0.02, 1.32, 0.42, 0.42], [-0.3, 1.98, 0.1, 0.4], [0.34, 1.95, 0.06, 0.4], [0.05, 1.4, -0.4, 0.45]];
    for (const [x, y, z] of clumps.slice(1, 4)) m.tube(bez([0, 0.8, 0], [x * 0.35, 1.0, z * 0.4], [x * 0.8, y, z * 0.8], 10), (v) => lerp(0.06, 0.03, v), M.matte, bark);
    const inside = (p, skip) => clumps.some((c, i) => i !== skip && Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < c[3] * 0.86);
    clumps.forEach(([x, y, z, R], i) => {
        m.sphere([x, y, z], R * 0.84, M.matte, hex("#14501f"), q < 1 ? 12 : 28);
        for (let k = 0, n = floor(R * R * 5200 * q); k < n; k++) {
            const cy = r() * 2 - 1, a = r() * 2 * PI, s = sqrt(1 - cy * cy), d = [s * cos(a), cy, s * sin(a)], o = add([x, y, z], d, R * lerp(0.82, 1.02, r()));
            if (inside(o, i)) continue;
            const dir = norm([d[0] + r() * 1.4 - 0.7, d[1] + r() * 1.2 - 0.75, d[2] + r() * 1.4 - 0.7]);
            const c = mix(mix(hex("#1f7a2a"), hex("#4fae35"), r()), hex("#a5d64c"), max(0, d[1]) * 0.35 * r());
            m.leaf(o, dir, d, lerp(0.1, 0.15, r()) * big, 0.032 * big, M.leaf, c, 0.3, q < 1 ? 1 : 2, q < 1 ? 3 : 4);
        }
    });
    for (const [a, y, q] of [[1.5, 1.3, 0], [0.75, 1.62, 0], [2.4, 1.6, 0], [1.75, 1.95, 0], [2.75, 1.25, 0], [0.3, 1.3, 0], [1.1, 2.12, 0], [2.1, 1.3, 0], [1.3, 1.68, 0], [2.0, 2.2, 0], [0.95, 1.22, 0]]) {
        let R = 1.4; // slide in from outside until the fruit sits on the leaves
        while (R > 0 && !clumps.some((c) => Math.hypot(R * cos(a) - c[0], y - c[1], R * sin(a) - c[2]) < c[3] * 1.04)) R -= 0.01;
        m.sphere([R * cos(a), y + q, R * sin(a)], 0.083, M.shiny, (u, v, p) => mix(hex("#ff9d00"), hex("#ffcf26"), noise(p[0] * 9, p[1] * 9, p[2] * 9)), q < 1 ? 12 : 26);
    }
}
export function tree(q = 1) {
    const m = new Mesh();
    growTree(m, rng(21), q);
    return { mesh: m, w: 480, h: 560, eye: [0, 1.9, 8], at: [0, 1.17, 0], view: 2.84 };
}

// Cut like a diamond: flat facets, traced as real refracting glass (see "gem" in the path tracer)
export function star() {
    const m = new Mesh(), W = [1, 1, 1], tri = (a, b, c) => m.grid(1, 1, (u, v) => (v ? c : u ? b : a), M.gem, W);
    const ring = (k, z, turn = 0) => Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + (i + turn) * PI / 5, R = k * (i % 2 ? 0.53 : 1); return [R * cos(a), R * sin(a), z]; });
    m.place(([x, y, z]) => [x * cos(0.22) + z * sin(0.22), y, -x * sin(0.22) + z * cos(0.22)], () => {
        for (const s of [1, -1]) {
            const g = ring(1, 0.035 * s), a = ring(0.74, 0.2 * s), b = ring(0.36, 0.31 * s), top = [0, 0, (s > 0 ? 0.35 : 0.42) * s];
            for (let i = 0; i < 10; i++) {
                const j = (i + 1) % 10, mid = mix(mix(g[i], g[j], 0.5), mix(a[i], a[j], 0.5), 0.55); mid[2] += 0.035 * s;
                tri(g[i], g[j], mid); tri(g[j], a[j], mid); tri(a[j], a[i], mid); tri(a[i], g[i], mid);
                const q = mix(mix(a[i], a[j], 0.5), mix(b[i], b[j], 0.5), 0.5); q[2] += 0.02 * s;
                tri(a[i], a[j], q); tri(a[j], b[j], q); tri(b[j], b[i], q); tri(b[i], a[i], q);
                tri(b[i], b[j], top);
                if (s > 0) { const h = ring(1, -0.035); tri(g[i], g[j], h[i]); tri(g[j], h[j], h[i]); }
            }
        }
    });
    return { mesh: m, w: 420, h: 420, eye: [0, 0.4, 7], at: [0, 0.06, 0], view: 2.14, sky: "", gem: true };
}

export function lantern() {
    const m = new Mesh(), n = 6, ring = (k, R, y) => { const a = (k + 0.5) * 2 * PI / n + 0.2; return [R * cos(a), y, R * sin(a)]; };
    m.turned([0, 0, 0], [[0, 0], [0.42, 0], [0.45, 0.05], [0.4, 0.09], [0.46, 0.13], [0.46, 0.19], [0.36, 0.24]], M.gold, GOLD, 60);
    const lo = 0.22, mid = 0.72, hi = 1.2, R = (y) => (y < mid ? lerp(0.34, 0.5, (y - lo) / (mid - lo)) : lerp(0.5, 0.34, (y - mid) / (hi - mid)));
    for (let k = 0; k < n; k++) {
        const P = (u, y) => mix(ring(k, R(y), y), ring(k + 1, R(y), y), u);
        m.grid(4, 2, (u, v) => P(u, lerp(lo, hi, v)), M.amber, hex("#ff9a1f"));
        for (const [a, b] of [[lo, mid], [mid, hi]]) {
            m.tube([P(0, a), P(0, b)], 0.03, M.gold, GOLD);
            const o = (p) => [p[0] * 1.012, p[1], p[2] * 1.012];
            m.tube([o(P(0, a)), o(P(1, b))], 0.011, M.gold, GOLD, 8); m.tube([o(P(1, a)), o(P(0, b))], 0.011, M.gold, GOLD, 8);
        }
        m.tube([P(0, mid), P(1, mid)], 0.026, M.gold, GOLD); m.sphere(P(0, mid), 0.05, M.gold, GOLD, 16);
    }
    m.lathe([0, 0.2, 0], [[0.12, 0], [0.12, 0.34], [0, 0.36]], M.matte, hex("#fff3d6"));
    m.sphere([0, 0.68, 0], 0.07, M.flame, [1, 1, 1], 16, 1.9);
    m.turned([0, 1.18, 0], [[0.34, 0], [0.47, 0.02], [0.49, 0.07], [0.44, 0.12]], M.gold, GOLD, 60);
    m.lathe([0, 1.3, 0], [[0.43, 0], [0.45, 0.08], [0.43, 0.18], [0.36, 0.3], [0.25, 0.41], [0.13, 0.5], [0.07, 0.58], [0.05, 0.64]], M.gold, GOLD, 60);
    m.sphere([0, 1.97, 0], 0.075, M.gold, GOLD);
    m.tube(Array.from({ length: 33 }, (_, i) => [0.1 * cos(i * PI / 16), 2.13 + 0.1 * sin(i * PI / 16), 0]), 0.022, M.gold, GOLD);
    return { mesh: m, w: 340, h: 640, eye: [0, 0.75, 8], at: [0, 1.115, 0], view: 2.44 };
}

export { lerp, clamp, smooth, add, cross, norm, mix, hex, rng, hash3, noise, MATS, M, Mesh, bez, rotX, GOLD, STEM, LEAF1, LEAF2 };
