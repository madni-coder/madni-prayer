// The 3D world of "Safar-e-Madinah" (three.js, loaded only when the game opens).
// Everything is built in code, so there are no model files to ship. Units are metres.
// The journey runs along -z: Home → Miqat → Haram (Kaaba) → Safa/Marwah → Hotel → Masjid-e-Nabawi.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const { PI, sin, cos, abs, floor, min, max } = Math;
const KAABA_Z = -170, SAFA_Z = -258, MARWAH_Z = -304, MASA_X = 10, HOTEL_Z = -348, MADINA_Z = -480;
const KAABA_TURN = PI / 6; // Hajr-e-Aswad corner towards the camera
const HOME_Z = KAABA_Z + 66, GATE_Z = KAABA_Z + 54; // home is just outside the Haram: 5 steps that can really be walked
const LANE = 18.6; // the traveller's own ring in the crowd, so nobody has to be pushed aside
const START = 1.25 * PI + KAABA_TURN; // tawaf starts in line with Hajr-e-Aswad
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- the way: step → place ----------
function makeWay({ gate, rounds, sai, hotel }) {
    const tawaf = [rounds[0], rounds[7]];
    const curve = (...p) => new THREE.CatmullRomCurve3(p.map(([x, z]) => V(x, 0, z)));
    const ring = (a, r) => V(cos(a) * r, 0, KAABA_Z - sin(a) * r); // a grows anti-clockwise seen from above
    const endAngle = START + 14 * PI;
    const s0 = ring(START, LANE);
    const legs = [
        [0, curve([0, HOME_Z], [1.2, HOME_Z - 5], [0, GATE_Z])],
        [gate, curve([0, GATE_Z], [-1.2, GATE_Z - 12], [-3, GATE_Z - 24], [s0.x, s0.z])],
        [tawaf[0], (t) => { // 7 rounds, each ending at Hajr-e-Aswad on a whole step
            const s = tawaf[0] + t * (tawaf[1] - tawaf[0]);
            let i = 0;
            while (i < 6 && s >= rounds[i + 1]) i++;
            const u = i + (s - rounds[i]) / (rounds[i + 1] - rounds[i]);
            return ring(START + u * 2 * PI, LANE + u * 0.1);
        }],
        [tawaf[1], (() => {
            const a1 = 2.5 * PI + 12 * PI;
            const pts = [0, 0.25, 0.5, 0.75, 1].map((k) => ring(endAngle + (a1 + 2 * PI * (a1 < endAngle) - endAngle) * k, LANE + 0.7 + k * 6));
            return new THREE.CatmullRomCurve3([...pts, V(0, 0, -236), V(MASA_X, 0, SAFA_Z)]);
        })()],
        // 7 lengths Safa ⇄ Marwah, 3 steps each, ending at Marwah
        [sai[0], (t) => V(MASA_X + 3 * sin(t * 7 * PI), 0, SAFA_Z + (MARWAH_Z - SAFA_Z) * (1 - cos(t * 7 * PI)) / 2)],
        [sai[1], curve([MASA_X, MARWAH_Z], [7, -322], [0, HOTEL_Z])],
        [hotel, curve([0, HOTEL_Z], [-5, -368], [5, -388], [0, -405], [0, -425], [0, MADINA_Z + 38])],
        [100],
    ];
    return (s) => {
        s = clamp(s, 0, 100);
        let i = legs.length - 2;
        while (i > 0 && s < legs[i][0]) i--;
        const t = (s - legs[i][0]) / (legs[i + 1][0] - legs[i][0]);
        return typeof legs[i][1] === "function" ? legs[i][1](t) : legs[i][1].getPointAt(t);
    };
}

// ---------- textures ----------
function tex(w, h, draw, rx = 1, ry = 1) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    return t;
}
// noise is made once on a 256px tile and repeated: per pixel on a 2048px floor it took over a second
function grain(g, w, h, base, amount, seed = 7) {
    const c = document.createElement("canvas"), q = c.getContext("2d"), r = random(seed);
    c.width = c.height = 256;
    q.fillStyle = base;
    q.fillRect(0, 0, 256, 256);
    const d = q.getImageData(0, 0, 256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
        const n = (r() - 0.5) * amount;
        d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n;
    }
    q.putImageData(d, 0, 0);
    g.fillStyle = g.createPattern(c, "repeat");
    g.fillRect(0, 0, w, h);
}
const stoneTex = (base, line) => tex(256, 256, (g) => {
    grain(g, 256, 256, base, 16);
    g.strokeStyle = line;
    g.lineWidth = 2;
    for (let y = 0; y < 256; y += 64) {
        g.strokeRect(-2, y, 260, 64);
        for (let x = (y / 64) % 2 ? 64 : 0; x < 256; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); }
    }
});
const GOLD = "#d9ab3f";
// Kiswa: black silk with the woven pattern, the gold belt (hizam) and the lamps under it
const kiswaTex = (offset) => tex(1024, 1100, (g, w, h) => {
    grain(g, w, h, "#0d0d0f", 10);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.direction = "rtl";
    for (let y = 20, row = 0; y < h; y += 74, row++) {
        g.strokeStyle = "#232326";
        g.lineWidth = 5;
        for (const dy of [0, 50]) {
            g.beginPath();
            for (let x = 0; x <= w; x += 64) g.lineTo(x, y + dy + ((x / 64) % 2 ? 18 : 0));
            g.stroke();
        }
        g.fillStyle = "#2a2a2e";
        g.font = "bold 25px 'Geeza Pro','Noto Naskh Arabic',serif";
        for (let x = 64; x < w; x += 128) g.fillText(row % 2 ? "يا الله" : "الله", x, y + 36);
    }
    const y0 = h * 0.21, bh = h * 0.085;
    g.fillStyle = "#15120b";
    g.fillRect(0, y0, w, bh);
    g.fillStyle = GOLD;
    for (const y of [y0 - 5, y0 + 5, y0 + bh - 9, y0 + bh + 1]) g.fillRect(0, y, w, 4);
    g.font = "bold 58px 'Geeza Pro','Noto Naskh Arabic',serif";
    // Aal-e-Imran 3:96, one of the ayaat on the real belt
    g.fillText(offset ? "لَلَّذِي بِبَكَّةَ مُبَارَكًا وَهُدًى لِّلْعَالَمِينَ" : "إِنَّ أَوَّلَ بَيْتٍ وُضِعَ لِلنَّاسِ", w / 2, y0 + bh / 2, w - 60);
    for (let i = 0; i < 4; i++) {
        const x = w * (i + 0.5) / 4, y = y0 + bh + 62;
        g.strokeStyle = GOLD;
        g.lineWidth = 5;
        if (i % 2) { g.beginPath(); g.arc(x, y, 30, 0, 7); g.stroke(); } else g.strokeRect(x - 75, y - 26, 150, 52);
        g.font = "bold 28px 'Geeza Pro','Noto Naskh Arabic',serif";
        g.fillText(i % 2 ? "الله" : "يا حي يا قيوم", x, y);
    }
});
const windowsTex = (wall, lit) => tex(256, 512, (g) => {
    grain(g, 256, 512, wall, 10);
    const r = random(31);
    for (let y = 14; y < 512; y += 32) for (let x = 10; x < 256; x += 31) {
        g.fillStyle = lit && r() > 0.4 ? (r() > 0.5 ? "#ffd98a" : "#ffe9bd") : "#2c3b47";
        g.fillRect(x, y, 17, 20);
    }
});
const frondTex = () => tex(128, 512, (g) => {
    g.lineCap = "round";
    for (let y = 8; y < 505; y += 7) {
        const l = 60 * sin(PI * clamp(y / 512 * 0.85 + 0.12));
        g.strokeStyle = y % 2 ? "#4f7a32" : "#3b6227";
        g.lineWidth = 5;
        for (const d of [-1, 1]) { g.beginPath(); g.moveTo(64, y + 8); g.lineTo(64 + d * l, y - 20); g.stroke(); }
    }
    g.strokeStyle = "#8a8a4a";
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 512); g.stroke();
});

// ---------- shapes ----------
const at = (geo, x = 0, y = 0, z = 0) => geo.translate(x, y, z);
const box = (w, h, d, x = 0, y = 0, z = 0) => at(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z); // stands on y
const cyl = (r1, r2, h, y = 0, seg = 24) => at(new THREE.CylinderGeometry(r1, r2, h, seg), 0, y + h / 2, 0);
// wall with n pointed arches, standing on y=0 and centred on x
function arcade(n, pitch, h, depth, open = 0.68, rise = 0.55) {
    const s = new THREE.Shape(), W = n * pitch, r = pitch * open / 2, hs = h * rise, top = min(h * 0.93, hs + r * 1.3);
    s.moveTo(-W / 2, 0);
    for (let i = 0; i < n; i++) {
        const c = -W / 2 + (i + 0.5) * pitch;
        s.lineTo(c - r, 0);
        s.lineTo(c - r, hs);
        s.quadraticCurveTo(c - r, hs + (top - hs) * 0.7, c, top);
        s.quadraticCurveTo(c + r, hs + (top - hs) * 0.7, c + r, hs);
        s.lineTo(c + r, 0);
    }
    s.lineTo(W / 2, 0);
    s.lineTo(W / 2, h);
    s.lineTo(-W / 2, h);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -depth / 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5);
    return geo;
}
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const domeGeo = (r, tall = 1.08) => lathe(Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * PI / 2;
    return [max(0.001, r * cos(a) * (1 + 0.07 * sin(a * 2))), r * tall * (sin(a) + 0.07 * smooth(0.7, 1, i / 24))];
}));
const finialGeo = (s) => mergeGeometries([
    at(new THREE.SphereGeometry(0.5 * s, 16, 12), 0, 0.4 * s), cyl(0.09 * s, 0.13 * s, 2.6 * s, 0, 8),
    at(new THREE.SphereGeometry(0.32 * s, 16, 12), 0, 1.3 * s), at(new THREE.SphereGeometry(0.2 * s, 12, 10), 0, 2 * s),
    at(new THREE.TorusGeometry(0.5 * s, 0.1 * s, 8, 24, PI * 1.55).rotateZ(PI * 0.725), 0, 3.1 * s),
]);
const MINARET_H = 44;
const minaretGeo = () => mergeGeometries([
    box(5, 11, 5), box(5.8, 0.8, 5.8, 0, 11), cyl(2.1, 2.2, 10, 11.8, 8), cyl(3.2, 2.2, 1.2, 21.8, 8), cyl(3.2, 3.2, 0.9, 23, 8),
    cyl(1.6, 1.7, 9, 23.9), cyl(2.5, 1.7, 1, 32.9), cyl(2.5, 2.5, 0.7, 33.9), cyl(1.15, 1.2, 5, 34.6), cyl(1.6, 1.2, 0.5, 39.6), at(domeGeo(1.3, 1.9), 0, 40.1),
]);
// ---------- the people around you ----------
// Drawn by the hundred, so every body is one mesh. Per vertex: part (0 cloth, 1 skin, 2 own colour) and
// swing (how far it moves while walking, height of its joint).
const CLOTH = 0, SKIN = 1, OWN = 2;
function tag(geo, part, rgb = [1, 1, 1], amp = 0, joint = 0) {
    const n = geo.attributes.position.count, fill = (size, v) => new THREE.Float32BufferAttribute(Array.from({ length: n }, () => v).flat(), size);
    geo.deleteAttribute("uv");
    geo.setAttribute("color", fill(3, rgb));
    geo.setAttribute("part", fill(1, part));
    geo.setAttribute("swing", fill(2, [amp, joint]));
    return geo;
}
// a body in ehram taken from the traveller's own model
function ehramGeo(lod) {
    const put = (geo, mat, x, y, z, ry, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    const { body, limbs } = makePilgrim(put, SKIN, OWN, CLOTH, OWN, lod), geos = [];
    body.updateMatrixWorld(true);
    body.traverse((o) => {
        if (!o.isMesh) return;
        const [g, amp] = limbs.find(([l]) => l === o.parent) || [];
        geos.push(tag(o.geometry.applyMatrix4(o.matrixWorld), o.material, o.material === OWN ? [0.02, 0.015, 0.012] : [1, 1, 1], amp, g ? g.getWorldPosition(V(0, 0, 0)).y : 0));
    });
    return mergeGeometries(geos);
}
// kind: "ehram" | "woman" | "thobe"; n = segments round the body
function personGeo(kind, n) {
    const fine = n > 9, m = fine ? 8 : 4; // far away hands, feet and neck are smaller than a pixel: left out
    const ball = (r, sx, sy, sz, y, z = 0, x = 0) => at(new THREE.SphereGeometry(r, m + 1, m - 1).scale(sx, sy, sz), x, y, z);
    const robe = (pts, fold = 0) => {
        const g = lathe(pts, n).scale(1.14, 1, 0.8), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const k = 1 + fold * sin(Math.atan2(p.getZ(i), p.getX(i)) * 7) * clamp(1.1 - p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
        g.computeVertexNormals();
        return g;
    };
    const arm = (d, r1, r2, len, part, rgb, y = 1.36) => tag(at(new THREE.CylinderGeometry(r1, r2, len, m, 1, true).translate(0, -len / 2, 0).rotateZ(d * 0.16), d * 0.215, y), part, rgb, d * 0.28, y);
    const hand = (d) => tag(ball(0.042, 0.7, 1.3, 1, 0.76, 0, d * 0.315), SKIN, undefined, d * 0.28, 1.36);
    const foot = (d) => tag(ball(0.05, 0.85, 0.7, 2, 0.035, 0.05, d * 0.09), SKIN, undefined, d * -0.3, 0.85);
    const shin = (d) => tag(at(new THREE.CylinderGeometry(0.045, 0.036, 0.25, 4, 1, true), d * 0.09, 0.15), SKIN, undefined, d * -0.3, 0.85);
    const both = (f) => [f(-1), f(1)], small = (f) => (fine ? both(f) : []), black = [0.02, 0.015, 0.012];
    if (kind === "woman") return mergeGeometries([ // abaya and hijab
        tag(robe([[0.29, 0.02], [0.25, 0.45], [0.195, 0.95], [0.21, 1.2], [0.175, 1.36], [0.07, 1.46]], 0.07), CLOTH),
        tag(robe([[0.235, 1.12], [0.2, 1.3], [0.12, 1.45], [0.1, 1.52]], 0.04), CLOTH, [0.85, 0.85, 0.85]),
        tag(ball(0.13, 0.95, 1.15, 1.02, 1.6), CLOTH, [0.85, 0.85, 0.85]),
        tag(ball(0.093, 0.85, 1.12, 0.7, 1.595, 0.082), SKIN),
        ...both((d) => arm(d, 0.075, 0.105, 0.56, CLOTH)), ...small(hand), ...small(foot),
    ]);
    const headParts = [tag(ball(0.113, 0.9, 1.2, 1.02, 1.655), SKIN), ...(fine ? [tag(cyl(0.05, 0.065, 0.16, 1.44, m), SKIN)] : []), ...small(hand), ...small(foot)];
    const hair = tag(at(new THREE.SphereGeometry(0.12, m + 2, fine ? 7 : 2, 0, 2 * PI, 0, PI * 0.5).scale(0.94, 1.2, 1.04).rotateX(-0.42), 0, 1.66), OWN, black);
    if (kind === "thobe") return mergeGeometries([
        tag(robe([[0.215, 0.1], [0.2, 0.5], [0.185, 0.95], [0.205, 1.25], [0.17, 1.4], [0.06, 1.48]], 0.05), CLOTH),
        ...both((d) => arm(d, 0.07, 0.06, 0.56, CLOTH)), ...headParts, hair, ...(fine ? [tag(ball(0.1, 0.9, 0.75, 0.95, 1.59, 0.03), OWN, black)] : []),
        tag(cyl(0.1, 0.113, 0.075, 1.715, m + 2), OWN, [0.86, 0.84, 0.78]),
    ]);
    const chest = tag(robe([[0.205, 0.85], [0.2, 1.05], [0.215, 1.28], [0.15, 1.42], [0.06, 1.48]]), CLOTH), c = chest.attributes; // right shoulder bare
    for (let i = 0; i < c.part.count; i++) if (c.position.getY(i) > 1.2 && c.position.getX(i) < -0.03) c.part.setX(i, SKIN);
    return mergeGeometries([
        tag(robe([[0.24, 0.2], [0.22, 0.6], [0.205, 1.04]], 0.06), CLOTH), chest,
        arm(-1, 0.055, 0.035, 0.58, SKIN), arm(1, 0.095, 0.11, 0.46, CLOTH), ...both(shin), ...headParts, hair,
    ]);
}
// cloth and skin colour, and the walk, for each person
function crowdMaterial(mat, clock) {
    mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = clock;
        sh.vertexShader = "attribute float part; attribute vec2 swing; attribute vec3 tint; attribute vec3 tone; attribute vec2 gait; uniform float uTime;\n" + sh.vertexShader
            .replace("#include <color_vertex>", "vColor.rgb = color * (part < 0.5 ? tint : part < 1.5 ? tone : vec3(1.0));")
            .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat beat = uTime * 6.0 + gait.x;\ntransformed.z += sin(beat) * swing.x * gait.y * (swing.y - position.y);\ntransformed.y += abs(cos(beat)) * 0.03 * gait.y;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;");
    };
    return mat;
}
// surface from a grid: f(u, v) → [x, y, z], u and v go 0..1
function sheet(nu, nv, f) {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + 0.5, p.getY(i) + 0.5));
    g.computeVertexNormals();
    return g;
}
// The traveller, facing +z: two white ehram sheets, right shoulder bare, hands and feet visible. No face.
// lod < 1 = the same body with fewer polygons, for the people around you.
// cotton: also gets a white kurta, pajama and topi, worn after the Umrah: see dress().
function makePilgrim(put, skin, hair, cloth, nail, lod = 1, cotton = null) {
    const q = (n, lo) => max(lo, Math.round(n * lod));
    const weave = (nu, nv, f) => sheet(q(nu, 9), q(nv, 4), f);
    const all = new THREE.Group();
    const part = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const ball = (r, sx, sy, sz, x, y, z) => at(new THREE.SphereGeometry(r, q(14, 6), q(10, 4)).scale(sx, sy, sz), x, y, z);
    const limb = (r1, r2, h, x, y, z) => at(new THREE.CylinderGeometry(r1, r2, h, q(14, 5)), x, y - h / 2, z); // hangs from y
    // half width of the body at a height
    const girth = (y) => 0.165 + 0.045 * smooth(1.0, 1.32, y) - 0.15 * smooth(1.36, 1.5, y);
    const HIP = 0.95, NECK = 1.5;
    const upper = part(all, 0, HIP, 0), head = part(upper, 0, NECK - HIP, 0); // for bowing to Hajr-e-Aswad
    const around = (a, y, k) => { const w = girth(y) + k; return [cos(a) * w * 1.12, y, sin(a) * w * 0.72]; };

    put(mergeGeometries([
        weave(28, 14, (u, v) => around(-u * 2 * PI, 0.95 + v * 0.55, 0)), // bare torso
        limb(0.06, 0.068, 0.16, 0, 1.58, 0), // neck
        ball(0.082, 1.1, 0.9, 1, -0.2, 1.345, 0), // bare right shoulder
    ]), skin, 0, -HIP, 0, 0, upper);
    put(mergeGeometries([ball(0.115, 0.92, 1.2, 1.02, 0, 1.67, 0.01), ball(0.028, 0.5, 1.2, 0.9, -0.108, 1.66, 0), ball(0.028, 0.5, 1.2, 0.9, 0.108, 1.66, 0)]), skin, 0, -NECK, 0, 0, head);
    put(new THREE.SphereGeometry(0.121, q(20, 8), q(12, 4), 0, 2 * PI, 0, PI * 0.52).scale(0.95, 1.2, 1.04).rotateX(-0.42), hair, 0, 1.675 - NECK, 0.004, 0, head);

    // izar: the lower sheet, waist to ankle
    put(weave(64, 16, (u, v) => {
        const a = -u * 2 * PI, y = 0.21 + v * 0.84, k = 1 + (0.05 * sin(a * 7) + 0.025 * sin(a * 17 + 1)) * (1 - v * 0.8);
        const w = 0.205 + 0.03 * (1 - v);
        return [cos(a) * w * k * 1.04, y + 0.012 * sin(a * 3), sin(a) * w * k * 0.82];
    }), cloth, 0, 0, 0, 0, all);
    // rida: the upper sheet, under the right arm and over the left shoulder
    put(weave(64, 14, (u, v) => {
        const a = -u * 2 * PI, top = 1.33 + 0.165 * cos(a), low = 0.8 + 0.05 * sin(a * 2), y = low + (top - low) * v;
        return around(a, y, 0.028 + 0.013 * sin(a * 6 + y * 14) + 0.03 * (1 - v));
    }), cloth, 0, -HIP, 0, 0, upper);
    // its end, thrown over the left shoulder and hanging down the back
    const tail = part(upper, 0, NECK - HIP, 0);
    put(weave(18, 26, (u, v) => {
        const over = smooth(0.8, 1, v), x = 0.04 + u * 0.27, wave = 0.018 * sin(u * 19 + v * 3);
        const y = 0.6 + min(v / 0.86, 1) * 0.87 + 0.03 * sin(clamp((v - 0.8) / 0.2) * PI) - 0.55 * max(0, x - 0.17) * smooth(0.4, 0.86, v) - (v > 0.93 ? (v - 0.93) * 1.4 : 0);
        return [x, y, -0.215 + 0.33 * over + wave * (1 - over) + 0.03 * v];
    }), cloth, 0, -NECK, 0, 0, tail);

    const hand = (d) => [ball(0.045, 0.6, 1.15, 0.95, 0, -0.6, 0), ...(lod < 1 ? [ball(0.036, 0.5, 1.2, 1, 0, -0.69, 0)] : [...[-1.5, -0.5, 0.5, 1.5].map((f) => at(new THREE.CapsuleGeometry(0.0115, 0.065, 3, 6), 0, -0.68 + abs(f) * 0.006, f * 0.022)),
        at(new THREE.CapsuleGeometry(0.013, 0.05, 3, 6).rotateX(-0.6), d * 0.01, -0.61, 0.055)])];
    // right arm: bare
    const right = part(upper, -0.245, 1.345 - HIP, 0);
    right.rotation.z = -0.13;
    put(mergeGeometries([ball(0.064, 1, 1, 1, 0, 0, 0), limb(0.063, 0.049, 0.3, 0, 0.01, 0), ball(0.049, 1, 1, 1, 0, -0.28, 0), limb(0.049, 0.033, 0.29, 0, -0.27, 0), ...hand(1)]), skin, 0, 0, 0, 0, right);
    // left arm: under the sheet down to the wrist
    const left = part(upper, 0.255, 1.37 - HIP, 0);
    left.rotation.z = 0.15;
    put(mergeGeometries([limb(0.04, 0.03, 0.3, 0, -0.26, 0), ...hand(-1)]), skin, 0, 0, 0, 0, left);
    put(weave(30, 14, (u, v) => {
        const a = -u * 2 * PI, w = (0.082 + 0.05 * (1 - v)) * (1 + 0.13 * sin(a * 5 + v * 4) * (1 - v)) * (1 - 0.75 * smooth(0.86, 1, v));
        return [cos(a) * w, -0.46 + 0.05 * sin(a) + v * 0.49, sin(a) * w * 1.15];
    }), cloth, 0, 0, 0, 0, left);
    // legs from the hip, so they can walk; bare feet: heel, high instep, five separate toes with nails
    const sole = -0.845, TOES = [[-0.03, 0.156, 0.0135], [-0.0085, 0.16, 0.0105], [0.0095, 0.153, 0.0098], [0.0255, 0.143, 0.0092], [0.039, 0.13, 0.0086]];
    const legs = [-1, 1].map((d) => {
        const leg = part(all, d * 0.095, 0.85, 0);
        put(mergeGeometries([
            limb(0.06, 0.036, 0.78, 0, 0, -0.012), ball(0.014, 0.7, 1.2, 1, 0.031, -0.765, -0.012), ball(0.014, 0.7, 1.2, 1, -0.031, -0.765, -0.012), // shin, ankle bones
            weave(18, 14, (u, v) => {
                const a = u * 2 * PI, end = Math.sqrt(clamp(v / 0.16)) * Math.sqrt(clamp((1 - v) / 0.1 + 0.12));
                const w = (0.031 + 0.014 * smooth(0.35, 0.85, v)) * end, h = 0.062 + 0.034 * smooth(0, 0.3, v) - 0.068 * smooth(0.32, 0.95, v);
                const arch = 0.012 * sin(PI * clamp((v - 0.2) / 0.5)) * max(0, -d * cos(a)); // the inner side is lifted
                return [cos(a) * w + d * 0.006 * v, sole + max(arch, h * (0.45 + (sin(a) < 0 ? 0.45 : 0.55) * sin(a) * min(1, end * 1.1))), -0.068 + v * 0.212];
            }),
            ...(lod < 1 ? [] : TOES.map(([x, z, w]) => at(new THREE.CapsuleGeometry(w, 0.026, 4, 10).rotateX(PI / 2 + 0.12), d * x, sole + w, z))),
        ]), skin, 0, 0, 0, 0, leg);
        if (lod === 1) put(mergeGeometries(TOES.map(([x, z, w]) => ball(w * 0.72, 1, 0.35, 1.05, d * x, sole + w * 1.72, z + 0.014))), nail, 0, 0, 0, 0, leg);
        return leg;
    });
    const ehram = [], after = [];
    if (cotton) {
        all.traverse((o) => { if (o.material === cloth) ehram.push(o); });
        const wear = (...a) => after.push(put(...a));
        wear(weave(56, 30, (u, v) => { // kurta, neck to knee
            const a = -u * 2 * PI, y = 0.5 + v * 0.985, low = 1 - smooth(0.5, 1.05, y);
            const w = (girth(y) + 0.032 + 0.055 * low) * (1 + (0.035 * sin(a * 6 + 1) + 0.018 * sin(a * 13)) * low);
            return [cos(a) * w * 1.12, y, sin(a) * w * (0.74 + 0.08 * low)];
        }), cotton, 0, -HIP, 0, 0, upper);
        wear(mergeGeometries([cyl(0.077, 0.085, 0.05, 1.462, 24), ball(0.092, 1.1, 0.9, 1, -0.205, 1.345, 0), ball(0.092, 1.1, 0.9, 1, 0.205, 1.35, 0)]), cotton, 0, -HIP, 0, 0, upper); // collar, shoulders
        for (const arm of [right, left]) wear(mergeGeometries([ball(0.079, 1, 1, 1, 0, 0, 0), weave(24, 14, (u, v) => {
            const a = -u * 2 * PI, w = (0.06 + 0.02 * v) * (1 + 0.05 * sin(a * 3 + v * 14));
            return [cos(a) * w, -0.555 + v * 0.555, sin(a) * w * 1.08];
        })]), cotton, 0, 0, 0, 0, arm);
        for (const leg of legs) wear(weave(24, 14, (u, v) => {
            const a = -u * 2 * PI, w = (0.068 + 0.032 * v) * (1 + 0.05 * sin(a * 4 + v * 9));
            return [cos(a) * w, -0.735 + v * 0.735, sin(a) * w * 1.05 - 0.01];
        }), cotton, 0, 0, 0, 0, leg);
        wear(lathe([[0.117, 0], [0.118, 0.055], [0.107, 0.082], [0.06, 0.096], [0.001, 0.1]], 32).scale(0.97, 1, 1.07).rotateX(-0.1), cotton, 0, 1.742 - NECK, -0.004, 0, head); // topi
    }
    const dress = (done) => { for (const m of ehram) m.visible = !done; for (const m of after) m.visible = done; };
    if (cotton) dress(false);
    return {
        body: all,
        dress,
        limbs: [[legs[0], 0.24], [legs[1], -0.24], [right, -0.35], [left, 0.2]],
        move(k, bow) { // k: -1..1 swing of the walk, bow: 0..1 leaning in for the bosa, hands on the wall
            legs[0].rotation.x = k * 0.24;
            legs[1].rotation.x = -k * 0.24;
            upper.rotation.x = bow * 0.9;
            head.rotation.x = -bow * 0.6;
            tail.scale.y = 1 - bow * 0.42; // stays on the back instead of sticking out behind
            right.rotation.x = -k * 0.4 - bow * 2.2;
            left.rotation.x = k * 0.22 - bow * 2.2;
            right.rotation.z = -0.13 - bow * 0.3;
            left.rotation.z = 0.15 + bow * 0.3;
        },
    };
}

export function createMadinahScene(host, { dark, laps, stations, onReady }) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    let ratio = min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = dark ? 0.92 : 0.8;
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 1, 900);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = dark ? 0.12 : 0.35;
    pmrem.dispose();
    scene.fog = new THREE.Fog(dark ? "#10281f" : "#dfe3dc", 130, 460);

    // ---------- light + sky ----------
    scene.add(new THREE.HemisphereLight(dark ? "#8fb0d8" : "#cfe4ff", dark ? "#4a3a22" : "#c9a874", dark ? 0.5 : 1.0));
    const sun = new THREE.DirectionalLight(dark ? "#dfe6ff" : "#fff0d2", dark ? 1.05 : 2.9);
    const SUN = V(-55, 85, 50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 10, far: 260 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.08;
    scene.add(sun, sun.target);
    // warm floodlights that stay around the place you are at
    const flood = [-1, 1].map((d) => {
        const l = new THREE.PointLight("#ffd9a0", dark ? 900 : 0, 130, 1.7);
        l.userData.side = d;
        scene.add(l);
        return l;
    });
    const sky = new THREE.Mesh(
        new THREE.SphereGeometry(700, 24, 24),
        new THREE.MeshBasicMaterial({
            side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false,
            map: tex(4, 512, (g) => {
                const l = g.createLinearGradient(0, 0, 0, 512);
                (dark ? [[0, "#020a14"], [0.3, "#06182a"], [0.44, "#12392f"], [0.5, "#2b5540"], [1, "#10281f"]]
                    : [[0, "#3f86c9"], [0.3, "#7fb6e2"], [0.45, "#cfe3ea"], [0.5, "#f1e6cf"], [1, "#dfe3dc"]]).forEach(([k, c]) => l.addColorStop(k, c));
                g.fillStyle = l;
                g.fillRect(0, 0, 4, 512);
            }),
        }),
    );
    scene.add(sky);
    const rnd = random(1234);
    if (dark) {
        const p = [];
        for (let i = 0; i < 700; i++) { const a = rnd() * 2 * PI, y = 0.04 + rnd() * 0.96, r = Math.sqrt(1 - y * y); p.push(cos(a) * r * 680, y * 680, sin(a) * r * 680); }
        const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
        sky.add(new THREE.Points(g, new THREE.PointsMaterial({ color: "#fff6dd", size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));
    }

    // ---------- materials ----------
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
    const glow = (c, k) => ({ emissive: c, emissiveIntensity: dark ? k * 0.55 : 0 });
    const M = {
        sandstone: std({ map: stoneTex("#e3cda4", "rgba(120,90,50,.28)"), ...glow("#5a3c18", 0.35) }),
        marble: std({ map: stoneTex("#efece4", "rgba(120,120,120,.22)"), roughness: 0.4, ...glow("#3a3020", 0.4) }),
        plain: std({ color: "#eee6d3", roughness: 0.6, ...glow("#5a4526", 0.35) }),
        inside: std({ color: "#6e4a28", ...glow("#ffffff", 1.1), emissiveMap: tex(4, 128, (g) => { // lamps up in the arches
            const l = g.createLinearGradient(0, 0, 0, 128);
            l.addColorStop(0, "#d98a34"); l.addColorStop(0.45, "#8a4d18"); l.addColorStop(1, "#2a1607");
            g.fillStyle = l;
            g.fillRect(0, 0, 4, 128);
        }) }),
        gold: std({ color: "#e0a92e", metalness: 0.9, roughness: 0.28, ...glow("#7a5200", 0.5) }),
        green: std({ color: "#0d7a3b", roughness: 0.38, metalness: 0.1, ...glow("#0a6b30", 0.45) }),
        silver: std({ color: "#aeb8bd", roughness: 0.35, metalness: 0.45 }),
        wood: std({ color: "#5a3216", roughness: 0.6 }),
        rock: std({ color: "#6d5a48", roughness: 1, flatShading: true }),
        trunk: std({ color: "#7d6242", roughness: 1 }),
        frond: std({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 }),
        canopy: std({ color: "#f6f0e2", roughness: 0.7, side: THREE.DoubleSide, ...glow("#c79a55", 0.3) }),
    };
    const root = new THREE.Group();
    scene.add(root);
    const put = (geo, mat, x = 0, y = 0, z = 0, ry = 0, parent = root) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.rotation.y = ry;
        m.castShadow = m.receiveShadow = true;
        parent.add(m);
        return m;
    };
    const tmp = new THREE.Object3D();
    const many = (geo, mat, list, parent = root) => { // [x, y, z, turn, scale]
        const m = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach(([x, y, z, ry = 0, s = 1], i) => {
            tmp.position.set(x, y, z);
            tmp.rotation.set(0, ry, 0);
            tmp.scale.setScalar(s);
            tmp.updateMatrix();
            m.setMatrixAt(i, tmp.matrix);
        });
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        parent.add(m);
        return m;
    };
    const names = [];
    const label = (text, x, y, z, w = 11) => {
        const t = tex(512, 128, (g) => {
            g.fillStyle = "rgba(6,36,22,.92)";
            g.strokeStyle = "#e6b93f";
            g.lineWidth = 7;
            g.beginPath(); g.roundRect ? g.roundRect(8, 12, 496, 104, 52) : g.rect(8, 12, 496, 104); g.fill(); g.stroke();
            g.fillStyle = "#ffe9a8";
            g.font = "bold 60px system-ui,sans-serif";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(text, 256, 67, 440);
        });
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, toneMapped: false }));
        s.position.set(x, y, z);
        s.userData.w = w;
        names.push(s);
        root.add(s);
    };

    // ---------- desert and hills ----------
    const flat = (z) => 17 + 85 * smooth(-60, -115, z) * smooth(-275, -225, z) + 26 * smooth(-215, -250, z) * smooth(-330, -300, z) + 60 * smooth(-370, -430, z);
    const hill = (x, z) => {
        const n = sin(x * 0.045 + z * 0.021) + sin(z * 0.05 - x * 0.018) * 0.8 + sin(x * 0.12 + z * 0.09) * 0.3 + sin(z * 0.17 - x * 0.13) * 0.14;
        const w = flat(z);
        return smooth(w, w + 75, abs(x)) * (13 + 7 * n) - 0.08;
    };
    const land = new THREE.PlaneGeometry(520, 760, 110, 160).rotateX(-PI / 2).translate(0, 0, -270);
    const lp = land.attributes.position;
    for (let i = 0; i < lp.count; i++) lp.setY(i, hill(lp.getX(i), lp.getZ(i)));
    land.computeVertexNormals();
    put(land, std({ map: tex(256, 256, (g) => grain(g, 256, 256, "#d3b27c", 30), 90, 130), roughness: 1 })).castShadow = false;

    // ---------- the way ----------
    const way = makeWay(laps);
    const T0 = laps.rounds[0], T1 = laps.rounds[7]; // tawaf starts / ends
    const ribbon = (from, to, n, half, y) => {
        const p = [], uv = [], nor = [], idx = [];
        let len = 0, last = way(from);
        for (let i = 0; i <= n; i++) {
            const s = from + (to - from) * i / n, c = way(s), d = way(s + 0.03).sub(way(s - 0.03)).normalize();
            len += c.distanceTo(last);
            last = c;
            p.push(c.x + d.z * half, y, c.z - d.x * half, c.x - d.z * half, y, c.z + d.x * half);
            uv.push(0, len / 5, 1, len / 5);
            nor.push(0, 1, 0, 0, 1, 0);
            const k = i * 2;
            if (i < n) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
        return g.setIndex(idx);
    };
    const paving = std({ // polished white marble with grey veins and a green + gold border
        roughness: 0.22,
        ...glow("#4a4538", 0.4),
        map: tex(1024, 1024, (g) => {
            const q = random(77);
            grain(g, 1024, 1024, "#f1efea", 7);
            for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
                g.save();
                g.beginPath(); g.rect(tx * 256, ty * 256, 256, 256); g.clip();
                g.fillStyle = `rgba(${q() > 0.5 ? "205,200,190" : "225,228,232"},${0.15 + q() * 0.3})`;
                g.fillRect(tx * 256, ty * 256, 256, 256);
                for (let i = 0; i < 7; i++) {
                    let x = tx * 256 + q() * 256, y = ty * 256 - 10;
                    const lean = (q() - 0.3) * 40;
                    g.strokeStyle = `rgba(${q() > 0.75 ? "165,135,90" : "105,110,118"},${0.12 + q() * 0.3})`;
                    g.lineWidth = 1 + q() * q() * 7;
                    g.beginPath(); g.moveTo(x, y);
                    while (y < ty * 256 + 266) { x += lean + (q() - 0.5) * 46; y += 14 + q() * 26; g.lineTo(x, y); }
                    g.stroke();
                }
                g.restore();
                g.strokeStyle = "rgba(95,95,95,.55)";
                g.lineWidth = 4;
                g.strokeRect(tx * 256, ty * 256, 256, 256);
            }
            for (const [x, w, c] of [[0, 62, "#1c5a3c"], [62, 12, GOLD]]) {
                g.fillStyle = c;
                g.fillRect(x, 0, w, 1024);
                g.fillRect(1024 - x - w, 0, w, 1024);
            }
        }),
    });
    for (const [a, b, n] of [[0, laps.gate + (T0 - laps.gate) * 0.12, 40], [laps.sai[1], 99.9, 160]]) put(ribbon(a, b, n, 3, 0.05), paving).castShadow = false;
    // a little more of it behind the starting point, so it does not begin at your feet
    const first = way(0.05), run = new THREE.PlaneGeometry(6, 16).rotateX(-PI / 2).translate(0, 0, 8), ru = run.attributes.uv;
    for (let i = 0; i < ru.count; i++) ru.setY(i, ru.getY(i) * 3.2);
    put(run, paving, 0, 0.045, HOME_Z, Math.atan2(-first.x, -first.z)).castShadow = false;
    const TRAIL = 2400;
    const trail = put(ribbon(0, 100, TRAIL, 0.3, 0.08), new THREE.MeshBasicMaterial({ color: dark ? "#ffc83a" : "#e59a00", toneMapped: false, side: THREE.DoubleSide }));
    trail.castShadow = trail.receiveShadow = false;
    trail.frustumCulled = false;

    // ---------- date palms ----------
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 7, 9, 8).translate(0, 3.5, 0);
    const tp = trunkGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) tp.setX(i, tp.getX(i) + 0.9 * (tp.getY(i) / 7) ** 2);
    trunkGeo.computeVertexNormals();
    const crown = mergeGeometries(Array.from({ length: 18 }, (_, i) => {
        const f = new THREE.PlaneGeometry(1.5, 4.4, 2, 8).translate(0, 2.2, 0), p = f.attributes.position, up = i % 3 === 0 ? 1.5 : i % 3 === 1 ? 0.9 : 0.25;
        for (let k = 0; k < p.count; k++) {
            const x = p.getX(k), t = p.getY(k) / 4.4;
            p.setXYZ(k, x, up * t * 2.2 - 2.9 * t * t - abs(x) * 0.35, t * 3.9);
        }
        f.computeVertexNormals();
        return f.rotateY(i * 2.4);
    })).translate(0.9, 7, 0);
    const palms = [];
    const palm = (x, z, s = 0.8 + rnd() * 0.5) => palms.push([x, hill(x, z), z, rnd() * 6, s]);
    for (const z of [HOME_Z + 5, HOME_Z - 8]) { palm(-7.6 - rnd(), z, 0.8); palm(7.6 + rnd(), z - 1, 0.8); }
    for (let z = -362; z > -400; z -= 9) { palm(-10 - rnd() * 8, z, 1.2); palm(10 + rnd() * 8, z - 4, 1.2); }
    many(trunkGeo, M.trunk, palms);
    many(crown, M.frond, palms);

    // ---------- home ----------
    const finial = finialGeo(1);
    [[-14.5, HOME_Z - 1, "#ead9b8", 0.5], [15, HOME_Z, "#cfe0d6", -0.4], [-26, HOME_Z + 3, "#e7c6a6", 0.3], [27, HOME_Z + 4, "#dcd3ea", -0.5]].forEach(([x, z, c, ry]) => {
        const h = new THREE.Group();
        h.position.set(x, 0, z);
        h.rotation.y = ry;
        root.add(h);
        const wall = std({ color: c, ...glow("#5a4526", 0.3) }), pane = std({ color: "#33566b", roughness: 0.2, ...glow("#ffc766", 1.1) });
        put(box(8, 6.4, 7), wall, 0, 0, 0, 0, h);
        put(box(8.8, 0.35, 7.8), M.plain, 0, 3.2, 0, 0, h);
        put(mergeGeometries([box(8.6, 0.9, 0.25, 0, 0, 3.7), box(8.6, 0.9, 0.25, 0, 0, -3.7), box(0.25, 0.9, 7.6, 4.2), box(0.25, 0.9, 7.6, -4.2)]), M.plain, 0, 6.4, 0, 0, h);
        put(box(1.5, 2.5, 0.2), M.wood, 0, 0.2, 3.5, 0, h);
        put(box(2.4, 0.2, 1.4), M.marble, 0, 0, 4.1, 0, h);
        put(mergeGeometries([[-2.6, 1.1], [2.6, 1.1], [-2.6, 4.2], [0, 4.2], [2.6, 4.2]].flatMap(([a, b]) => [box(1.4, 1.5, 0.12, a, b, 3.5), box(0.12, 1.5, 1.4, 4, b, a), box(0.12, 1.5, 1.4, -4, b, a)])), pane, 0, 0, 0, 0, h);
    });

    // ---------- the gate over the road ----------
    put(arcade(1, 15, 10, 2, 0.74, 0.4), M.sandstone, 0, 0, GATE_Z);
    put(box(16, 0.9, 2.8), M.plain, 0, 10, GATE_Z);

    // ---------- Masjid-ul-Haram ----------
    const haram = new THREE.Group();
    haram.position.z = KAABA_Z;
    root.add(haram);
    const floor3d = put(new THREE.CircleGeometry(52, 96).rotateX(-PI / 2), std({
        roughness: 0.3,
        ...glow("#35322b", 0.6),
        map: tex(2048, 2048, (g) => { // white marble laid in circles around the Kaaba
            grain(g, 2048, 2048, "#f0eee8", 10);
            g.translate(1024, 1024);
            for (let r = 100, k = 0; r < 1024; r += 24, k++) {
                g.strokeStyle = k % 6 === 0 ? "rgba(130,115,90,.55)" : "rgba(120,120,125,.28)";
                g.lineWidth = k % 6 === 0 ? 5 : 2;
                g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
                const n = floor(r / 7);
                for (let i = 0; i < n; i++) {
                    const a = ((i + (k % 2) / 2) / n) * 2 * PI;
                    g.beginPath(); g.moveTo(cos(a) * r, sin(a) * r); g.lineTo(cos(a) * (r + 24), sin(a) * (r + 24)); g.lineWidth = 1.5; g.strokeStyle = "rgba(120,120,125,.25)"; g.stroke();
                }
            }
        }),
    }), 0, 0.02, 0, 0, haram);
    floor3d.castShadow = false;

    const kaaba = new THREE.Group();
    kaaba.rotation.y = KAABA_TURN;
    haram.add(kaaba);
    const cloth = (o) => { const map = kiswaTex(o); return std({ map, roughness: 0.75, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: dark ? 0.35 : 0.12 }); };
    const k1 = cloth(0), k2 = cloth(1);
    put(box(11.7, 13.1, 12.4), [k2, k2, M.marble, M.marble, k1, k1], 0, 0.3, 0, 0, kaaba); // +z is the door wall
    put(mergeGeometries([box(12.9, 0.5, 13.6), box(12.3, 0.9, 13)]), M.marble, 0, 0, 0, 0, kaaba); // shadharwan
    put(mergeGeometries([box(11.7, 0.5, 0.4, 0, 0, 6), box(11.7, 0.5, 0.4, 0, 0, -6), box(0.4, 0.5, 12, 5.65), box(0.4, 0.5, 12, -5.65)]), M.plain, 0, 13.4, 0, 0, kaaba);
    // Bab-ul-Kaaba, up from the ground and close to Hajr-e-Aswad
    put(box(2.7, 4, 0.16), M.gold, -2.4, 2.3, 6.24, 0, kaaba);
    put(mergeGeometries([-0.52, 0.52].flatMap((x) => [0.35, 1.75].map((y) => box(0.8, 1.15, 0.1, x, y)))), std({ color: "#a87414", metalness: 0.9, roughness: 0.35 }), -2.4, 2.6, 6.34, 0, kaaba);
    // the corner of Hajr-e-Aswad: bare stone blocks under the raised edge of the kiswa
    const blocks = (n) => std({ roughness: 0.8, ...glow("#2a1a10", 0.35), map: tex(512, 512, (g) => {
        const q = random(n);
        grain(g, 512, 512, "#a97f52", 26);
        for (let y = 0, k = 0; k < 4; y += 128, k++) for (let x = k % 2 ? -90 : 0; x < 512; x += 172) {
            const c = 34 + q() * 16;
            g.fillStyle = `rgb(${c + 12},${c + 1},${c - 5})`;
            g.beginPath(); g.roundRect ? g.roundRect(x + 6, y + 6, 160, 116, 10) : g.rect(x + 6, y + 6, 160, 116); g.fill();
            for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${q() > 0.5 ? "120,95,75" : "0,0,0"},${q() * 0.2})`; g.fillRect(x + 8 + q() * 150, y + 8 + q() * 106, 2 + q() * 16, 1 + q() * 5); }
        }
    }) });
    const band = (text) => std({ roughness: 0.6, ...glow("#5a4010", 0.5), map: tex(1024, 256, (g) => {
        grain(g, 1024, 256, "#17120a", 10);
        g.fillStyle = GOLD;
        for (const [y, h] of [[8, 12], [28, 5], [223, 5], [236, 12]]) g.fillRect(0, y, 1024, h);
        g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl";
        g.font = "bold 128px 'Geeza Pro','Noto Naskh Arabic',serif";
        g.fillText(text, 512, 128, 980);
    }) });
    put(box(2, 2.5, 0.08), blocks(11), -4.87, 0.9, 6.22, 0, kaaba);
    put(box(0.08, 2.5, 2.6), blocks(23), -5.87, 0.9, 4.94, 0, kaaba);
    put(box(2, 0.55, 0.14), band("إِنَّ أَوَّلَ بَيْتٍ وُضِعَ لِلنَّاسِ"), -4.9, 3.3, 6.25, 0, kaaba);
    put(box(0.14, 0.55, 2.65), band("لَلَّذِي بِبَكَّةَ مُبَارَكًا"), -5.9, 3.3, 4.98, 0, kaaba);
    // Hajr-e-Aswad: a silver frame folded around the corner, pointed at top and bottom, hollowed towards the oval opening
    const hajr = new THREE.Group();
    hajr.position.set(-5.9, 1.95, 6.25);
    hajr.rotation.y = -PI / 4; // its own +z points straight out of the corner
    kaaba.add(hajr);
    const silver = sheet(128, 44, (u, v) => {
        const a = u * 2 * PI, c = cos(a), n = sin(a);
        const ox = 1.16 * c, oy = 0.66 * n + 0.22 * Math.sign(n) * (1 - abs(c)); // outer edge
        const ix = 0.35 * c, iy = 0.36 * n; // opening
        const x = ox + (ix - ox) * v, y = oy + (iy - oy) * v;
        const back = Math.sqrt(x * x + 0.012) - 0.11; // follows both walls, softly rounded on the corner
        const lip = 0.12 * smooth(0, 0.07, v), hollow = 0.1 * sin(PI * smooth(0.12, 0.84, v)) * smooth(0.05, 0.6, abs(c));
        const rim = 0.13 * smooth(0.6, 0.9, v), inside = 0.24 * smooth(0.93, 1, v);
        const ridge = 0.05 * Math.exp(-((x / 0.075) ** 2)) * (1 - smooth(0.75, 0.95, v)) * smooth(0, 0.1, v);
        return [x * 0.7071, y, -back * 0.7071 + 0.02 + lip - hollow + rim - inside + ridge];
    });
    const shine = { envMap: env.texture, envMapIntensity: dark ? 0.85 : 1 };
    put(silver, std({ color: "#dcdcda", metalness: 1, roughness: 0.24, side: THREE.DoubleSide, ...shine, ...glow("#3a3a3c", 0.4) }), 0, 0, 0, 0, hajr);
    const pits = tex(256, 256, (g) => { // black with worn, reddish-brown pieces
        const q = random(99);
        grain(g, 256, 256, "#1b1210", 20);
        for (let i = 0; i < 130; i++) {
            g.fillStyle = `rgba(${["92,52,34", "10,6,6", "130,100,80", "60,34,26"][floor(q() * 4)]},${0.15 + q() * 0.4})`;
            g.beginPath(); g.ellipse(q() * 256, q() * 256, 1 + q() * 11, 1 + q() * 7, q() * 3, 0, 7); g.fill();
        }
    });
    put(new THREE.SphereGeometry(1, 40, 28).scale(0.275, 0.375, 0.17), std({ map: pits, bumpMap: pits, bumpScale: 2.5, roughness: 0.2, ...shine }), 0, 0, 0.03, 0, hajr);
    put(box(1.8, 0.28, 0.4), M.gold, 6.4, 13, 0, 0, kaaba); // Mizab-e-Rahmat, over the Hateem
    const arc = new THREE.Shape();
    arc.absarc(0, 0, 7.3, -PI / 2, PI / 2, false);
    arc.absarc(0, 0, 6, PI / 2, -PI / 2, true);
    put(new THREE.ExtrudeGeometry(arc, { depth: 1.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, curveSegments: 32 }).rotateX(-PI / 2), M.marble, 7.4, 0.05, 0, 0, kaaba); // Hateem
    // Maqam-e-Ibrahim
    put(cyl(1, 1.1, 0.8, 0, 8), M.marble, 1.6, 0, 13, 0, kaaba);
    put(cyl(0.75, 0.75, 1.8, 0, 8), std({ color: "#ffe2a0", metalness: 0.6, roughness: 0.15, transparent: true, opacity: 0.55, ...glow("#ffc34d", 0.9) }), 1.6, 0.8, 13, 0, kaaba);
    put(mergeGeometries([cyl(0.9, 0.9, 0.2, 0, 8), at(domeGeo(0.8, 1.2), 0, 0.2), cyl(0.05, 0.05, 1.7, 0, 6)]), M.gold, 1.6, 2.6, 13, 0, kaaba);

    // two storeys of arches all around, open at the front and back gates
    const inner = [], outer = [], back = [], SEG = 20;
    for (let i = 0; i < SEG; i++) {
        if (i === 5 || i === 15) continue;
        const a = (i / SEG) * 2 * PI, spot = (r, y) => [cos(a) * r, y, -sin(a) * r, a + PI / 2];
        inner.push(spot(45.5, 0), spot(45.5, 9));
        outer.push(spot(54, 0), spot(54, 9));
        back.push(spot(49.8, 0));
    }
    const bay = arcade(3, 4.65, 9, 1.2);
    many(bay, M.marble, inner, haram);
    many(arcade(3, 5.6, 9, 1.2), M.sandstone, outer, haram);
    many(box(15, 17.6, 1), M.inside, back, haram);
    const roof = new THREE.Shape().absarc(0, 0, 55.4, 0, 2 * PI, false);
    roof.holes.push(new THREE.Path().absarc(0, 0, 44.6, 0, 2 * PI, true));
    put(new THREE.ExtrudeGeometry(roof, { depth: 0.9, bevelEnabled: false, curveSegments: 56 }).rotateX(-PI / 2), M.plain, 0, 18, 0, 0, haram);
    const minaret = minaretGeo(), minarets = [];
    for (const g of [PI / 2, 1.5 * PI]) for (const d of [-0.5, 0.5]) minarets.push([cos(g + d) * 74, 0, KAABA_Z - sin(g + d) * 74, 0, 1.15]);
    // Makkah clock tower, far behind
    const tower = new THREE.Group();
    tower.position.set(-52, 0, -318);
    root.add(tower);
    const tw = windowsTex("#cdb48a", dark);
    const towerMat = std({ map: tw, ...(dark ? { emissiveMap: tw, emissive: "#ffffff", emissiveIntensity: 0.45 } : {}) });
    put(mergeGeometries([box(56, 46, 24), box(16, 70, 20, -20), box(16, 70, 20, 20), box(22, 96, 22)]), towerMat, 0, 0, 0, 0, tower);
    put(box(25, 25, 25), M.sandstone, 0, 96, 0, 0, tower);
    const face = std({ color: "#f5fff6", ...glow("#9dffc0", 0.9) });
    put(new THREE.CylinderGeometry(10.5, 10.5, 0.6, 48).rotateX(PI / 2), face, 0, 108.5, 12.7, 0, tower);
    put(mergeGeometries([box(0.9, 8, 0.4), box(0.9, 6, 0.4).rotateZ(-PI / 3)]), std({ color: "#0b3d22" }), 0, 108.5, 13.2, 0, tower);
    put(new THREE.ConeGeometry(12, 34, 4).rotateY(PI / 4), M.green, 0, 138, 0, 0, tower);
    put(finialGeo(4), M.gold, 0, 154, 0, 0, tower);

    // ---------- Safa and Marwah ----------
    const mid = (SAFA_Z + MARWAH_Z) / 2, masaLen = SAFA_Z - MARWAH_Z + 16;
    put(box(22, 0.1, masaLen), M.marble, MASA_X, -0.03, mid).castShadow = false;
    const side = arcade(10, masaLen / 10, 8.5, 1);
    for (const d of [-1, 1]) {
        put(side, M.marble, MASA_X + d * 10.5, 0, mid, PI / 2);
        put(box(1.8, 0.7, masaLen + 1), M.plain, MASA_X + d * 10.5, 8.5, mid);
        // the green lights
        put(box(0.25, 0.5, 14), std({ color: "#19c764", emissive: "#19ff7a", emissiveIntensity: 1.6 }), MASA_X + d * 9.8, 7, mid);
    }
    const rocks = [];
    for (const z of [SAFA_Z + 5.5, MARWAH_Z - 5.5]) for (let i = 0; i < 26; i++) rocks.push([MASA_X + (rnd() - 0.5) * 15, rnd() * 0.5, z + (rnd() - 0.5) * 4, rnd() * 6, 0.7 + rnd() * 1.1]);
    many(new THREE.DodecahedronGeometry(1, 0), M.rock, rocks);

    // ---------- hotel ----------
    const ht = windowsTex("#d8c6a4", dark);
    const hotelMat = std({ map: ht, ...(dark ? { emissiveMap: ht, emissive: "#ffffff", emissiveIntensity: 0.6 } : {}) });
    put(box(15, 30, 13), hotelMat, -15, 0, HOTEL_Z - 8, 0.25);
    put(box(17, 1, 15), M.plain, -15, 30, HOTEL_Z - 8, 0.25);
    put(box(13, 21, 12), hotelMat, 16, 0, HOTEL_Z - 14, -0.25);
    put(box(14, 0.9, 13), M.plain, 16, 21, HOTEL_Z - 14, -0.25);
    put(box(8, 0.4, 4), M.gold, -12.6, 4, HOTEL_Z + 0.3, 0.25);

    // ---------- Masjid-e-Nabawi ----------
    const nabawi = new THREE.Group();
    nabawi.position.z = MADINA_Z;
    root.add(nabawi);
    put(box(120, 0.1, 96), M.marble, 0, -0.04, 34, 0, nabawi).castShadow = false;
    put(box(84, 11.5, 34), M.sandstone, 0, 0, -20, 0, nabawi);
    put(box(80, 10, 0.4), M.inside, 0, 0, -2.6, 0, nabawi);
    put(arcade(6, 6, 11.5, 1.6), M.sandstone, -25, 0, 0, 0, nabawi);
    put(arcade(6, 6, 11.5, 1.6), M.sandstone, 25, 0, 0, 0, nabawi);
    put(arcade(1, 14, 12.4, 3, 0.6, 0.45), M.marble, 0, 0, 0.4, 0, nabawi); // main gate
    put(box(8.6, 11.3, 0.4), M.green, 0, 0, -1.6, 0, nabawi);
    put(box(15, 0.7, 4), M.plain, 0, 12.4, 0.4, 0, nabawi);
    put(box(88, 0.8, 38), M.plain, 0, 11.5, -19, 0, nabawi);
    // terracotta parapet with rounded, pointed merlons
    const terracotta = std({ color: "#b98a66", ...glow("#5a3418", 0.5) });
    const merlon = mergeGeometries([box(0.75, 0.7, 0.3), at(new THREE.SphereGeometry(0.46, 10, 8).scale(1, 1, 0.4), 0, 0.85), at(new THREE.ConeGeometry(0.2, 0.55, 8), 0, 1.45)]);
    many(merlon, terracotta, Array.from({ length: 80 }, (_, i) => [(i - 39.5) * 1.08, 12.3, 0]).filter(([x]) => abs(x) > 7.6), nabawi);
    many(merlon, terracotta, Array.from({ length: 14 }, (_, i) => [(i - 6.5) * 1.08, 13.1, 1.6]), nabawi);

    // Gumbad-e-Khazra
    const D = new THREE.Group();
    D.position.set(0, 0, -14);
    nabawi.add(D);
    const lead = tex(1024, 512, (g) => { // painted lead sheets, streaked by the weather
        grain(g, 1024, 512, "#1f7a3c", 14);
        const q = random(5);
        for (let i = 0; i < 420; i++) {
            g.fillStyle = q() > 0.55 ? `rgba(6,48,22,${q() * 0.22})` : `rgba(92,170,96,${q() * 0.13})`;
            g.fillRect(q() * 1024, q() * 400, 2 + q() * 9, 60 + q() * 300);
        }
        g.fillStyle = "rgba(5,40,18,.35)";
        for (let y = 40; y < 512; y += 78) g.fillRect(0, y, 1024, 2);
    });
    const dome = std({ map: lead, roughness: 0.5, metalness: 0.12, ...glow("#0d6a30", 0.4) });
    const curveD = new THREE.SplineCurve([[8.7, 0], [8.85, 1.2], [8.75, 2.8], [8.4, 4.5], [7.75, 6.2], [6.8, 7.9], [5.5, 9.5], [3.9, 10.9], [2.2, 12], [0.9, 12.7], [0.25, 13.1]].map(([x, y]) => new THREE.Vector2(x, y)));
    const line = curveD.getPoints(48);
    put(cyl(9.9, 12.2, 3.2, 12.2, 8).rotateY(PI / 8), M.plain, 0, 0, 0, 0, D); // cream shoulders
    put(cyl(9.7, 9.8, 3, 15.3, 8).rotateY(PI / 8), dome, 0, 0, 0, 0, D); // eight-sided base with blind arches
    const ringOf = (n, rad, y) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return [sin(a) * rad, y, cos(a) * rad, a]; });
    many(arcade(3, 2.4, 2.7, 0.3, 0.62, 0.5), dome, ringOf(8, 9.12, 15.35), D);
    put(cyl(9.9, 9.9, 0.3, 18.2, 8).rotateY(PI / 8), dome, 0, 0, 0, 0, D);
    put(cyl(8.6, 8.6, 2.4, 18.4, 48), std({ color: "#04240f", ...glow("#ffcf6b", 0.2) }), 0, 0, 0, 0, D); // small windows
    many(arcade(1, 2.02, 2.4, 0.35, 0.4, 0.4), dome, ringOf(28, 8.85, 18.4), D);
    put(cyl(9.15, 9.1, 0.3, 20.8, 56), dome, 0, 0, 0, 0, D);
    put(lathe(line.map((q) => [q.x, q.y]), 96), dome, 0, 21, 0, 0, D);
    many(arcade(1, 1.45, 1.5, 0.16, 0.72, 0.35), dome, ringOf(38, 8.88, 21.1), D); // scalloped band
    // raised seams from the band to the top
    const seam = new THREE.CatmullRomCurve3(line.slice(4).map((q) => V(0, q.y, q.x)));
    many(new THREE.TubeGeometry(seam, 30, 0.085, 5), dome, Array.from({ length: 48 }, (_, i) => [0, 21, 0, (i / 48) * 2 * PI]), D);
    const copper = std({ color: "#c67a35", metalness: 0.85, roughness: 0.3, ...glow("#7a3a08", 0.5) });
    put(mergeGeometries([cyl(0.25, 1.15, 0.9, 0, 20), ...[[0.55, 1.2], [0.34, 1.9], [0.46, 2.5], [0.28, 3.1], [0.2, 3.55]].map(([q, y]) => at(new THREE.SphereGeometry(q, 16, 10).scale(1, 0.75, 1), 0, y)), cyl(0.07, 0.12, 3.6, 0.6, 8),
        at(new THREE.TorusGeometry(0.36, 0.08, 8, 24, PI * 1.6).rotateZ(PI * 0.7), 0, 4.5)]), copper, 0, 33.7, 0, 0, D);
    // small silver dome in front of it, ribbed
    put(cyl(2.6, 2.7, 0.8, 12.3, 32), M.plain, 2.4, 0, -3.6, 0, nabawi);
    put(domeGeo(2.5, 1), M.silver, 2.4, 13.1, -3.6, 0, nabawi);
    many(new THREE.TorusGeometry(2.53, 0.04, 5, 24, PI / 2).scale(1.02, 1.05, 1), M.silver, Array.from({ length: 20 }, (_, i) => [2.4, 13.1, -3.6, (i / 20) * 2 * PI]), nabawi);
    put(finialGeo(0.5), copper, 2.4, 15.7, -3.6, 0, nabawi);
    many(domeGeo(3), M.silver, [[-19, 12.3, -14], [19, 12.3, -14], [28, 12.3, -14], [-28, 12.3, -14]], nabawi);

    // the two golden minarets behind it: carved balconies, open lantern, long bulb
    const loose = (g) => (g.index ? g.toNonIndexed() : g);
    const crownOf = (y, q) => [0, 1, 2, 3].map((i) => cyl(q + 0.32 * (i + 1), q + 0.32 * i, 0.42, y + i * 0.42, 16)); // stepped carving
    const rail = (y, q, n) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return arcade(2, (q * 2 * PI) / n / 2, 1, 0.14, 0.5, 0.3).rotateY(a).translate(sin(a) * q, y, cos(a) * q); });
    const spire = mergeGeometries([
        box(4.6, 17, 4.6), box(5.3, 0.6, 5.3, 0, 17), cyl(2.3, 2.4, 3.4, 17.6, 8), ...crownOf(21, 2.2), ...rail(22.7, 3.3, 12), cyl(3.45, 3.45, 0.18, 22.6, 16),
        ...Array.from({ length: 8 }, (_, i) => { const a = i * PI / 4; return arcade(1, 1.6, 5, 0.4, 0.62, 0.62).rotateY(a).translate(sin(a) * 1.9, 22.8, cos(a) * 1.9); }),
        cyl(2.2, 2.2, 0.35, 27.8, 16), ...crownOf(28.1, 1.7), ...rail(29.8, 2.8, 12), cyl(2.95, 2.95, 0.18, 29.7, 16),
        cyl(1.35, 1.5, 3, 29.9, 12), cyl(1.75, 1.4, 0.4, 32.9, 16), cyl(0.7, 1.45, 2.2, 33.3, 12), cyl(0.95, 0.95, 0.22, 35.5, 16),
        at(lathe([[0.55, 0], [0.98, 0.9], [1.08, 1.7], [0.95, 2.5], [0.55, 3.4], [0.15, 4]], 24), 0, 35.6),
    ].map(loose));
    const pair = [-15.5, 15.5].map((x) => [x, 0, -34, 0]);
    many(spire, std({ color: "#ecca86", roughness: 0.55, ...glow("#8a5a1c", 0.6) }), pair, nabawi);
    many(cyl(1.5, 1.5, 5, 22.8, 12), std({ color: "#7a4a1e", ...glow("#ffb04d", 0.7) }), pair, nabawi);
    many(finialGeo(0.85), copper, pair.map(([x, , z]) => [x, 39.4, z]), nabawi);
    minarets.push([48, 0, MADINA_Z - 4, 0, 1.12], [-48, 0, MADINA_Z - 4, 0, 1.12]);
    many(minaret, M.marble, minarets);
    many(finial, M.gold, minarets.map(([x, y, z, r, s]) => [x, y + (MINARET_H - 1.6) * s, z, r, s]));
    // the courtyard umbrellas
    const canopy = new THREE.PlaneGeometry(10.5, 10.5, 12, 12).rotateX(-PI / 2), cp = canopy.attributes.position;
    for (let i = 0; i < cp.count; i++) { const m = max(abs(cp.getX(i)), abs(cp.getZ(i))) / 5.25; cp.setY(i, 6.6 + 2 * m ** 1.6 - 0.35 * min(abs(cp.getX(i)), abs(cp.getZ(i))) / 5.25); }
    canopy.computeVertexNormals();
    const shades = [];
    for (const x of [-31, -19.5, 19.5, 31]) for (const z of [16, 28, 40, 52]) shades.push([x, 0, z]);
    many(canopy, M.canopy, shades, nabawi);
    many(mergeGeometries([cyl(0.22, 0.3, 7), cyl(0.6, 0.7, 1, 0, 8)]), M.gold, shades, nabawi);

    // ---------- names ----------
    const spots = [[-7.5, 9.6, HOME_Z - 5], [0, 9.7, GATE_Z + 2], [0, 19.5, KAABA_Z], [MASA_X, 11, MARWAH_Z - 8], [-13, 34.5, HOTEL_Z]];
    stations.forEach((n, i) => label(n, ...spots[i], [8, 5, 12, 12, 11][i]));
    label("Safa", MASA_X, 4.6, SAFA_Z + 5, 6.5);
    label("Marwah", MASA_X, 5.4, MARWAH_Z - 5, 8);
    label("Madina Sharif", 0, 43, MADINA_Z - 12, 22);
    const lastName = names[names.length - 1];

    // ---------- people ----------
    let s = 0; // where the traveller is, in steps
    const clock = { value: 0 }, NEAR = 45;
    const pick = (list) => new THREE.Color(list[floor(rnd() * list.length)]);
    const crowd = [];
    const person = (o, women = 0.3, thobe = 0.12) => {
        const k = rnd(), kind = k < women ? 1 : k < women + thobe ? 2 : 0;
        crowd.push({
            ...o, kind, size: 1.32 * (kind === 1 ? 0.93 : 1) * (0.94 + rnd() * 0.12), beat: rnd() * 6.3,
            tint: pick(kind === 1 ? ["#0b0b0d", "#0b0b0d", "#101014", "#1b2233", "#3b2a33", "#5a5148", "#ece7da"] : kind === 2 ? ["#f3f0e8", "#e4dcc8", "#b9b2a4", "#8d99a3"] : ["#f8f6f0", "#f1ede2", "#fbfaf6"]),
            tone: pick(["#c98f67", "#a9744f", "#8a5a3a", "#5d3a26", "#dcae8a", "#b98058"]),
        });
    };
    // filled from the Kaaba outwards, thicker near it; random order, so a slow phone can simply draw fewer
    // the first ones stand round Hajr-e-Aswad, waiting for their turn
    const QUEUE = 34;
    // near: 0..1 between the wall and the traveller's lane; the others are outside the lane
    for (let i = 0; i < 1500; i++) person(i < QUEUE ? { wait: i, r: 1, a: 0, v: 0 } : i % 5 < 2 ? { near: rnd() ** 1.2, r: 14, a: rnd() * 2 * PI, v: 1.15 + rnd() * 0.3 } : { r: LANE + 1.9 + rnd() ** 1.4 * 22, a: rnd() * 2 * PI, v: 1.15 + rnd() * 0.35 });
    for (let i = 0; i < 180; i++) person({ u: rnd() * 2, w: 1.5 + rnd() * 7.3, v: 0.035 + rnd() * 0.02 });
    for (let i = 0; i < 120; i++) { // Madina: walking loops on either side, never across the middle where you stand; some stand and say salaam
        const ax = 0.8 + rnd() * 4.5, az = 2.5 + rnd() * 7, loop = i % 5 ? { ax, az } : { ax: 0, az: 0 };
        person({ ...loop, x: (i % 2 ? 1 : -1) * (6 + loop.ax + rnd() * 18), z: MADINA_Z + 6 + loop.az + rnd() * (30 - 2 * loop.az), v: (rnd() < 0.5 ? 1 : -1) * (1.1 + rnd() * 0.5) }, 0.25, 0.55);
    }
    const perZone = [1500, 180, 120], from = [0, 1500, 1680];
    let crowdMax = 1; // share of them that is drawn
    const bodies = [["ehram", 0], ["woman", 1], ["thobe", 2]].map(([kind, k]) => {
        const total = crowd.filter((c) => c.kind === k).length;
        return [[kind === "ehram" ? ehramGeo(0.36) : personGeo(kind, 18), NEAR], [personGeo(kind, 6), total]].map(([geo, room]) => {
            for (const [name, size] of [["tint", 3], ["tone", 3], ["gait", 2]]) geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(room * size), size));
            const mesh = new THREE.InstancedMesh(geo, crowdMaterial(std({ vertexColors: true, side: THREE.DoubleSide, ...glow("#6a675e", 0.55) }), clock), room);
            mesh.frustumCulled = false;
            mesh.receiveShadow = true;
            root.add(mesh);
            return mesh;
        });
    });
    // a soft shadow on the floor under each: far cheaper than drawing the whole crowd again for real shadows
    const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.75, 2).translate(0, 0.75, 0).rotateX(-PI / 2).rotateY(Math.atan2(SUN.x, SUN.z)), new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, opacity: dark ? 0.4 : 0.36, map: tex(64, 64, (g) => {
            const l = g.createRadialGradient(32, 32, 2, 32, 32, 31);
            l.addColorStop(0, "rgba(0,0,0,1)"); l.addColorStop(0.45, "rgba(0,0,0,.7)"); l.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = l;
            g.fillRect(0, 0, 64, 64);
        }),
    }), crowd.length);
    shade.frustumCulled = false;
    root.add(shade);
    // how close one can walk to the Kaaba in each direction: round its walls and outside the Hateem
    const raw = Array.from({ length: 180 }, (_, i) => {
        const a = i * PI / 90 - KAABA_TURN, x = cos(a), z = -sin(a); // direction in the Kaaba's own frame
        const wall = min(7.4 / max(abs(x), 1e-6), 7.8 / max(abs(z), 1e-6)), k = 7.4 * x, h = k * k - 7.4 ** 2 + 8 ** 2;
        const atStone = abs(sin((i * PI / 90 - START) / 2)) < 0.06 ? 14.7 : 0; // round those waiting at Hajr-e-Aswad
        return max(wall, atStone, k + Math.sqrt(max(h, 0)));
    });
    const around = (list, f) => list.map((_, i) => f(Array.from({ length: 25 }, (_, k) => list[(i + k - 12 + 180) % 180])));
    const edge = around(around(raw, (q) => max(...q)), (q) => q.reduce((x, y) => x + y) / q.length);
    root.updateMatrixWorld(true);
    const maqam = kaaba.localToWorld(V(1.6, 0, 13));
    const ahead = V(0, 0, 0);
    const clear = (P, q, d) => { const dx = P.x - q.x, dz = P.z - q.z, l = Math.hypot(dx, dz) || 1; if (l < d) { P.x += (dx / l) * (d - l); P.z += (dz / l) * (d - l); } };
    // two men who take turns at the bosa: walk up, bow, step out on the other side and go round again
    const guests = [["#8a5a3a", "#17110e"], ["#c98f67", "#2a1a12"]].map(([skin, hair]) => {
        const g = makePilgrim(put, std({ color: skin, roughness: 0.6, ...glow("#5a3420", 0.4) }), std({ color: hair, roughness: 0.8 }), std({ color: "#f5f3ec", roughness: 0.95, side: THREE.DoubleSide, ...glow("#6a675e", 0.55) }), null, 0.6);
        g.body.scale.setScalar(1.5);
        root.add(g.body);
        return { ...g, turn: 0 };
    });
    const UP = V(0, 1, 0), beside = (angle, dist) => out.clone().applyAxisAngle(UP, angle).multiplyScalar(dist).add(stoneAt).setY(0.09);
    let yielded = 0; // 0..1, they have left the stone to you
    const moveGuests = (t, dt) => guests.forEach((g, i) => {
        const u = (t / 9 + i / 2) % 1, k1 = smooth(0, 0.14, u), k2 = smooth(0.42, 0.58, u), k3 = (u - 0.58) / 0.42;
        const angle = u < 0.42 ? 0.7 * (1 - k1) : u < 0.58 ? 1.5 * k2 : 1.5 - 0.8 * k3, dist = u < 0.42 ? 5 - 4 * k1 : u < 0.58 ? 1 + 4 * k2 : 5 + 1.2 * sin(PI * k3);
        const aside = smooth(0, 1, yielded)
        const P = beside(angle, dist).lerp(beside(i ? 1.9 : 1.45, 2.9), aside), old = g.body.position, vx = P.x - old.x, vz = P.z - old.z;
        const still = Math.hypot(vx, vz) < 0.35 * dt, bow = smooth(0.14, 0.22, u) * (1 - smooth(0.34, 0.42, u)) * (1 - aside);
        const face = still || bow > 0 || aside > 0 ? Math.atan2(stoneAt.x - P.x, stoneAt.z - P.z) : Math.atan2(vx, vz);
        g.turn += Math.atan2(sin(face - g.turn), cos(face - g.turn)) * min(1, dt * 7);
        old.copy(P);
        g.body.rotation.y = g.turn;
        g.body.visible = P.distanceTo(camera.position) > 4.6;
        g.move(still ? 0 : sin(t * 7 + i), bow);
    });
    const moveCrowd = (t, atStone) => { // atStone: 0..1, you are at Hajr-e-Aswad
        clock.value = t;
        for (const k of bodies) for (const m of k) m.count = 0;
        shade.count = 0;
        const zone = s < T1 + 2.5 ? 0 : s < laps.sai[1] + 3 ? 1 : s > laps.hotel + 6 ? 2 : -1;
        const also = zone === 0 && s > T1 - 1 ? 1 : -1;
        camera.getWorldDirection(ahead);
        for (const z of [zone, also]) for (let i = from[z], end = z < 0 ? 0 : from[z] + perZone[z] * crowdMax; i < end; i++) {
            const c = crowd[i], P = tmp.position;
            if (c.wait !== undefined) {
                // rows of a half circle in front of the stone, shifting a little on their feet
                const row = c.wait < 6 ? 0 : c.wait < 15 ? 1 : c.wait < 25 ? 2 : 3, n = [6, 9, 10, 9][row], k = c.wait - [0, 6, 15, 25][row];
                const angle = ((k + 0.5) / n - 0.5) * 3.5 + sin(c.beat * 9) * 0.07, q = beside(angle, 2.5 + row * 1.05 + 0.12 * sin(t * 0.9 + c.beat) + 0.2 * sin(c.beat * 5));
                P.set(q.x, 0.03, q.z);
                for (const g of guests) clear(P, g.body.position, 0.95);
                tmp.rotation.set(0, Math.atan2(stoneAt.x - P.x, stoneAt.z - P.z), 0);
            } else if (z === 0) {
                const a = c.a + (t * c.v) / c.r, turns = a / (2 * PI), at = (turns - floor(turns)) * 180, i0 = floor(at) % 180;
                const e = edge[i0] + (edge[(i0 + 1) % 180] - edge[i0]) * (at % 1), R = c.near === undefined ? c.r : e + 0.3 + c.near * (LANE - 1.4 - e); // same way round as the traveller: anti-clockwise, Kaaba on the left
                P.set(cos(a) * R, 0.03, KAABA_Z - sin(a) * R);
                tmp.rotation.set(0, a + PI, 0);
                if (c.near !== undefined) clear(P, maqam, 2);
            } else if (z === 1) {
                const u = (c.u + t * c.v) * PI;
                P.set(MASA_X + c.w * sin(u), 0.08, mid + (SAFA_Z - MARWAH_Z) / 2 * cos(u));
                tmp.rotation.set(0, sin(u) > 0 ? PI : 0, 0);
            } else {
                const f = c.beat + (t * c.v) / Math.hypot(c.ax, c.az, 0.01) * 1.3, dx = -c.ax * sin(f) * c.v, dz = c.az * cos(f) * c.v;
                P.set(c.x + c.ax * cos(f), 0.06, c.z + c.az * sin(f));
                tmp.rotation.set(0, c.az ? Math.atan2(dx, dz) : PI, 0);
            }
            clear(P, me.position, 1);
            if (atStone > 0.05) { // nobody between you and Hajr-e-Aswad
                const ex = camera.position.x - stoneAt.x, ez = camera.position.z - stoneAt.z, px = P.x - stoneAt.x, pz = P.z - stoneAt.z;
                const k = clamp((px * ex + pz * ez) / (ex * ex + ez * ez));
                if (Math.hypot(px - ex * k, pz - ez * k) < 2.4 || Math.hypot(P.x - me.position.x, P.z - me.position.z) < 2) continue;
            }
            const fx = P.x - camera.position.x, fy = -camera.position.y, fz = P.z - camera.position.z;
            if (fx * ahead.x + fy * ahead.y + fz * ahead.z < 1) continue; // behind the camera
            const far = Math.hypot(fx, fy, fz) > 30 || bodies[c.kind][0].count === NEAR ? 1 : 0;
            const m = bodies[c.kind][far], k = m.count++, at = m.geometry.attributes;
            tmp.scale.setScalar(c.size);
            tmp.updateMatrix();
            m.setMatrixAt(k, tmp.matrix);
            at.tint.setXYZ(k, c.tint.r, c.tint.g, c.tint.b);
            at.tone.setXYZ(k, c.tone.r, c.tone.g, c.tone.b);
            at.gait.setXY(k, c.beat, c.az === 0 || c.wait !== undefined ? 0 : 1);
            P.y = z === 1 ? 0.1 : 0.075;
            tmp.rotation.set(0, 0, 0);
            tmp.updateMatrix();
            shade.setMatrixAt(shade.count++, tmp.matrix);
        }
        for (const m of [...bodies.flat(), shade]) {
            m.instanceMatrix.needsUpdate = true;
            for (const n of ["tint", "tone", "gait"]) if (m.geometry.attributes[n]) m.geometry.attributes[n].needsUpdate = true;
        }
    };

    // ---------- the traveller ----------
    const me = new THREE.Group();
    scene.add(me);
    const terry = tex(128, 128, (g) => grain(g, 128, 128, "#f7f6f2", 26), 5, 5);
    const pilgrim = makePilgrim(put, std({ color: "#a9744f", roughness: 0.6, ...glow("#5a3420", 0.4) }), std({ color: "#17110e", roughness: 0.8 }),
        std({ map: terry, bumpMap: terry, bumpScale: 0.6, roughness: 0.95, side: THREE.DoubleSide, ...glow("#6a675e", 0.55) }),
        std({ color: "#dba98c", roughness: 0.35, ...glow("#5a3420", 0.4) }), 1,
        std({ color: "#fdfdfb", roughness: 0.8, side: THREE.DoubleSide, ...glow("#6a675e", 0.6) }));
    let changed = false;
    me.add(pilgrim.body);
    const haloMap = tex(128, 128, (g) => {
        const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
        r.addColorStop(0, "rgba(255,214,90,.95)");
        r.addColorStop(0.5, "rgba(255,196,40,.45)");
        r.addColorStop(1, "rgba(255,190,30,0)");
        g.fillStyle = r;
        g.fillRect(0, 0, 128, 128);
    });
    const fx = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o });
    const halo = put(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-PI / 2), fx({ map: haloMap }), 0, 0.001, 0, 0, me);
    const pulse = put(new THREE.RingGeometry(0.85, 1, 40).rotateX(-PI / 2), fx({ color: "#ffd34d", opacity: 0 }), 0, 0.002, 0, 0, me);
    // a big green arrow overhead, so you can find yourself in the crowd
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, map: tex(256, 320, (g) => {
        g.beginPath();
        for (const [x, y] of [[92, 34], [164, 34], [164, 158], [220, 158], [128, 280], [36, 158], [92, 158]]) g.lineTo(x, y);
        g.closePath();
        g.lineJoin = "round";
        g.shadowColor = "#3dff7c"; g.shadowBlur = 30;
        g.strokeStyle = "#ffffff"; g.lineWidth = 24; g.stroke(); g.stroke();
        g.shadowBlur = 0;
        const l = g.createLinearGradient(36, 0, 220, 0);
        l.addColorStop(0, "#3dff7c"); l.addColorStop(0.5, "#0fd457"); l.addColorStop(1, "#089a3c");
        g.fillStyle = l; g.fill();
    }) }));
    marker.center.set(0.5, 0.06);
    marker.renderOrder = 9;
    me.add(marker);
    for (const m of [halo, pulse]) m.castShadow = m.receiveShadow = false;

    const noor = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    noor.position.z = 0.35;
    noor.scale.setScalar(2.6);
    hajr.add(noor);

    // golden light rising around the Gumbad on arrival
    const sparkPos = [];
    for (let i = 0; i < 260; i++) sparkPos.push((rnd() - 0.5) * 50, rnd() * 45, MADINA_Z + 8 - rnd() * 26);
    const sparks = new THREE.Points(
        new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(sparkPos, 3)),
        new THREE.PointsMaterial({ map: haloMap, color: "#ffe08a", size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    );
    sparks.visible = false;
    scene.add(sparks);

    // ---------- camera ----------
    let wide = 1; // pull back on narrow screens
    const road = (s) => { const p = way(s); return [V(p.x * 0.6, 7, p.z + 15), V(p.x * 0.75, 2.5, p.z - 12)]; };
    const cams = [
        [0, road],
        [T0 - 2, () => [V(0, 50 * wide, KAABA_Z + 54 * wide), V(0, 3, KAABA_Z + 2)]], // stays still: only the traveller goes round
        [T1, () => [V(MASA_X, 34 * wide, SAFA_Z + 25), V(MASA_X, 0, mid + 3)]],
        [laps.sai[1], road],
        [laps.hotel + 4, (s) => { const p = way(s); return [V(p.x * 0.6, 8, p.z + 27), V(0, 2, MADINA_Z)]; }],
        [95, () => [V(0, 3.6, MADINA_Z + 40 + 30 * wide), V(0, 11, MADINA_Z - 14)]], // standing in front of the Rauza
    ];
    const view = (s) => {
        let i = cams.length - 1;
        while (i > 0 && s < cams[i][0]) i--;
        const v = cams[i][1](s);
        const k = i ? smooth(0, [0, 2, 2, 2, 8, 5][i], s - cams[i][0]) : 1;
        if (k < 1) cams[i - 1][1](s).forEach((q, j) => v[j].lerp(q, 1 - k));
        return v;
    };

    // at Hajr-e-Aswad: 1 = the traveller walks up to it, 2 = bows and gives the bosa. Seen from the side.
    // owed: the bosa has been asked for. It is always shown to the end, calmly, even when the count already goes on.
    let bosa = 0, close = 0, bow = 0, owed = false, held = 0, stone = 0;
    root.updateMatrixWorld(true);
    const stoneAt = hajr.getWorldPosition(V(0, 0, 0)), out = hajr.getWorldDirection(V(0, 0, 0));
    const aside = (a) => out.clone().applyAxisAngle(V(0, 1, 0), a);
    const closeUp = () => {
        const d = (owed ? 4.4 : 6) * wide, m = stoneAt.clone().addScaledVector(out, owed ? 0.5 : 1.35);
        return [m.clone().addScaledVector(aside(owed ? 1.05 : 0.75), d).add(V(0, 0.7, 0)), m.add(V(0, owed ? -0.35 : -0.6, 0))];
    };

    // ---------- run ----------
    let goal = 0, pulseT = 1, time = 0, last = 0, raf = 0, slow = 0, frames = 1, gait = 0, turn = PI, camT = 0.45;
    // eases in and out: starts gently, never jumps, arrives in about 2.5 × sec (critically damped spring)
    const ease = (o, k, vel, to, sec, dt) => {
        const w = 2 / sec, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3), d = o[k] - to, q = (vel[k] + w * d) * dt;
        vel[k] = (vel[k] - w * q) * e;
        o[k] = to + (d + q) * e;
    };
    const pace = { s: 0 }, paceV = { s: 0 }, eyeV = V(0, 0, 0), lookV = V(0, 0, 0), was = V(0, 0, 0);
    const eye = V(0, 0, 0), look = V(0, 0, 0);
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let snap = true;
    const resize = () => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        wide = clamp(0.62 / camera.aspect, 0.8, 1.4);
        camera.updateProjectionMatrix();
        snap = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    const frame = (now) => {
        raf = requestAnimationFrame(frame);
        const real = (now - (last || now)) / 1000, dt = min(real, 0.2);
        last = now;
        time += dt;
        // slow phone: lower the sharpness step by step, and at the end switch the shadows off
        if (real < 0.5) slow = slow * 0.97 + real * 0.03;
        if (time > 2 && slow > 0.045) {
            if (ratio > 0.8) { ratio = max(0.8, ratio * 0.75); renderer.setPixelRatio(ratio); } else if (crowdMax > 0.5) crowdMax -= 0.25; else sun.castShadow = false;
            slow = 0.016;
        }
        renderer.shadowMap.needsUpdate = ++frames % 2 === 0; // shadows at half rate

        if (owed && goal - stone > 2) owed = false; // tapped far ahead already
        const target = owed ? stone : goal;
        pace.s = s;
        if (snap || calm) { pace.s = target; paceV.s = 0; } else ease(pace, "s", paceV, target, (s < T0 ? 0.95 : 0.5) * (1 + 1.6 * close), min(real, 1));
        s = clamp(pace.s, 0, 100);
        if (abs(target - s) < 0.002 && abs(paceV.s) < 0.01) s = target;
        const near = (bosa || owed) && abs(target - s) < 0.3; // walk up to the corner first
        const step = (x, to, sec) => (calm ? to : clamp(x + clamp(to - x, -dt / sec, dt / sec)));
        yielded = step(yielded, (near && owed) || bow > 0 || (close > 0 && !near) ? 1 : 0, yielded < 1 && owed ? 0.4 : 1.2); // they come back only when you have left
        bow = step(bow, near && owed && yielded > 0.4 ? 1 : 0, bow > 0 && !owed ? 0.8 : 0.6);
        if (owed && bow === 1) { held += dt; if (held > 0.35) owed = false; } else held = 0;
        close = step(close, near || bow > 0.35 ? 1 : 0, near ? 1.1 : 3); // straighten up first, then walk back
        const p = way(s), d = way(s + 0.05).sub(way(s - 0.05)), c = smooth(0, 1, close), b = smooth(0, 1, bow);
        const walking = abs(target - s) > 0.04 || (close > 0 && close < 1) || (bow > 0 && bow < 0.6);
        me.position.copy(p).lerp(beside(-0.45 * (1 - b), 2.4 - 1.4 * b).setY(0), c);
        const mx = me.position.x - was.x, mz = me.position.z - was.z;
        was.copy(me.position);
        const face = c > 0.02 ? (near || b > 0.2 || Math.hypot(mx, mz) < 0.2 * dt ? Math.atan2(stoneAt.x - me.position.x, stoneAt.z - me.position.z) : Math.atan2(mx, mz)) : s > 97 ? PI : Math.atan2(d.x, d.z);
        turn += Math.atan2(sin(face - turn), cos(face - turn)) * (snap ? 1 : min(1, dt * 5));
        pilgrim.body.rotation.y = turn;
        me.position.y = 0.09 + (walking ? abs(sin(time * 6.5)) * 0.04 : 0);
        gait += ((walking ? 1 : 0) - gait) * min(1, dt * 5);
        pilgrim.move(sin(time * 6.5) * gait, b);
        if (changed !== s > laps.hotel - 0.02) { changed = !changed; pilgrim.dress(changed); if (changed) pulseT = 0; } // Umrah done: out of the ehram
        const big = 1.5 + 0.25 * smooth(T0 - 2, T0, s) * (1 - smooth(laps.sai[1], laps.sai[1] + 1, s));
        me.scale.setScalar(big + (1.5 - big) * c);
        marker.visible = b < 0.05 && !owed && s < laps.sai[1]; // only needed in the crowds of the tawaf and the sa'i
        const tall = clamp(camera.position.distanceTo(me.position) * 0.095, 1.5 - 0.75 * c, 7.5) / me.scale.x; // about the same size on screen everywhere
        marker.scale.set(tall * 0.8, tall, 1);
        marker.position.y = 1.95 + (0.5 + 0.5 * sin(time * 4)) * tall * 0.14;
        halo.material.opacity = 0.6 + sin(time * 4) * 0.2;
        pulseT = min(1, pulseT + dt * 1.4);
        pulse.scale.setScalar(1 + pulseT * 3);
        pulse.material.opacity = 1 - pulseT;
        trail.geometry.setDrawRange(0, floor((s / 100) * TRAIL) * 6);

        const [e, l] = near || bow > 0.35 ? closeUp() : view(s);
        camT += ((near ? 0.75 : c > 0 ? 1.05 : 0.45) - camT) * min(1, dt * 1.5); // slower to and from Hajr-e-Aswad
        noor.material.opacity += ((owed ? 0.28 : 0) - noor.material.opacity) * min(1, dt * 5);
        if (snap || calm) { eye.copy(e); look.copy(l); eyeV.set(0, 0, 0); lookV.set(0, 0, 0); }
        else for (const q of ["x", "y", "z"]) { ease(eye, q, eyeV, e[q], camT, dt); ease(look, q, lookV, l[q], camT, dt); }
        snap = false;
        camera.position.copy(eye);
        if (!calm) camera.position.x += sin(time * 0.35) * 0.8 * (1 - smooth(T0 - 2, T0, s) * (1 - smooth(T1, T1 + 2, s))); // slight drift shows the depth
        camera.lookAt(look);
        sky.position.copy(camera.position);

        const inHaram = smooth(T0 - 3, T0, s) * (1 - smooth(T1, T1 + 2, s)), inMadina = smooth(86, 94, s);
        const f = V(p.x, 0, p.z - 14).lerp(V(0, 0, KAABA_Z), inHaram).lerp(V(0, 0, MADINA_Z + 12), inMadina);
        sun.target.position.copy(f);
        sun.position.copy(f).add(SUN);
        flood.forEach((q) => q.position.set(f.x + q.userData.side * 24, 26, f.z + 22));
        if (s < T1 + 2.5) moveGuests(time, dt);
        else for (const g of guests) g.body.visible = false;
        moveCrowd(time, c);
        sparks.visible = s > 99.5;
        names[2].visible = s > T0 - 1.5; // before that it would sit behind the Durood text
        if (sparks.visible) {
            const a = sparks.geometry.attributes.position;
            for (let i = 0; i < a.count; i++) a.setY(i, (a.getY(i) + dt * (2 + (i % 5))) % 45);
            a.needsUpdate = true;
        }
        for (const n of names) { // same size on screen when near, gone once you are about to pass
            const far = n.position.distanceTo(camera.position), w = n.userData.w * clamp(far / 70, 0.12, 1.3);
            n.scale.set(w, w / 4, 1);
            n.material.opacity = smooth(14, 22, far) * (1 - smooth(170, 215, far)) * (n === lastName ? 1 - smooth(80, 86, s) : n === names[3] ? 1 - smooth(T1, T1 + 2, s) : 1); // nothing over the Gumbad, or behind the Durood text in Sa'i
        }
        renderer.render(scene, camera);
        if (frames === 3) onReady(); // the first frame is on screen by now
    };
    // shaders are built in the background, so the page does not freeze before the first frame
    let dead = false;
    const compiled = renderer.compileAsync(scene, camera).catch(() => {}).then(() => { if (!dead) raf = requestAnimationFrame(frame); });

    return {
        go(step) {
            if (step < goal) { snap = true; pulseT = 1; owed = false; close = bow = 0; } else if (step > goal) pulseT = 0;
            goal = step;
        },
        hajr(mode) {
            bosa = mode;
            if (mode === 1) stone = goal;
            if (mode === 2) owed = true;
        },
        dispose() {
            dead = true;
            cancelAnimationFrame(raf);
            ro.disconnect();
            renderer.domElement.remove();
            compiled.then(() => { // closed while still loading: free it once the shaders are done
                scene.traverse((o) => {
                    o.geometry?.dispose();
                    [o.material].flat().forEach((m) => { m?.map?.dispose(); m?.dispose(); });
                });
                env.dispose();
                renderer.dispose();
                renderer.forceContextLoss();
            });
        },
    };
}
