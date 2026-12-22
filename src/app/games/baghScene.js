// The 3D world of "Nanha Bagh" (three.js, loaded only when the game opens), in the style of
// madinahScene.js: a child walks a winding garden path along -z, one step per zikr, and each zikr grows
// something beside the path (or in the sky). Everything is built in code. Units are metres.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { flower, lantern, M as MAT, rose, star, tree } from "./baghModels";

const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pop = (t) => (t >= 1 ? 1 : t <= 0 ? 0 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); // small overshoot

const GROW = 1.6; // seconds from a bud to full size
const SIZE = { tree: 1.75, "red-rose": 0.78, flower: 0.7, diamond: 1.05, lantern: 0.85 }; // model → metres
const isSky = (pic) => pic === "diamond" || pic === "lantern";

// Mesh from baghModels → BufferGeometry with only the wanted materials
function geometry(mesh, want = () => true) {
    const g = new THREE.BufferGeometry(), index = [];
    mesh.T.forEach((t, i) => want(t) && index.push(mesh.I[i * 3], mesh.I[i * 3 + 1], mesh.I[i * 3 + 2]));
    g.setAttribute("position", new THREE.Float32BufferAttribute(mesh.P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(mesh.N, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(mesh.C, 3));
    g.setIndex(index);
    return g;
}

// Diamond: each flat facet reflects, and bends red, green and blue differently into the back facets,
// against the light tent of gemEnv() in the offline renderer. It flashes as the star turns.
const gemMaterial = () =>
    new THREE.ShaderMaterial({
        uniforms: { glow: { value: 1 } },
        vertexShader: `varying vec3 vP, vW, vN; varying mat3 vR;
            void main() { mat4 w = modelMatrix * instanceMatrix; vR = mat3(normalize(w[0].xyz), normalize(w[1].xyz), normalize(w[2].xyz));
                vP = position; vN = normal; vec4 q = w * vec4(position, 1.0); vW = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
        fragmentShader: `varying vec3 vP, vW, vN; varying mat3 vR; uniform float glow;
            float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float tent(vec3 d) { d = vR * d; vec2 u = vec2(atan(d.x, d.z) * 2.6, d.y * 4.5), c = floor(u); float h = h2(c), q = length(u - c - 0.5);
                return mix(0.3, 1.25, smoothstep(0.2, 0.8, h)) + (h > 0.6 ? 5.0 * smoothstep(0.36, 0.16, q) : 0.0); }
            vec3 back(vec2 p) { float a = floor(atan(p.y, p.x) * 3.1831), r = floor(length(p) * 5.0); float k = (a + 0.5) / 3.1831;
                return normalize(vec3(cos(k) * (0.35 + 0.12 * r), sin(k) * (0.35 + 0.12 * r), -1.0 + 0.3 * h2(vec2(a, r)))); }
            float inner(vec3 v, vec3 n, float ior) { vec3 d = refract(v, n, 1.0 / ior), p = vP;
                for (int i = 0; i < 2; i++) { p += d * 0.45; vec3 b = back(p.xy); d = reflect(d, i == 0 ? b : vec3(-b.xy, -b.z)); } return tent(d); }
            void main() { vec3 v = normalize(transpose(vR) * (vW - cameraPosition)), n = normalize(vN); if (dot(v, n) > 0.0) n = -n;
                float f = 0.17 + 0.83 * pow(1.0 - max(0.0, -dot(v, n)), 5.0);
                vec3 c = vec3(inner(v, n, 2.30), inner(v, n, 2.42), inner(v, n, 2.54));
                c = mix(c, vec3(tent(reflect(v, n))), f) * vec3(0.95, 0.99, 1.06) * glow;
                gl_FragColor = vec4(pow(c / (0.9 + c), vec3(1.5)) * 1.5, 1.0);
                #include <colorspace_fragment>
            }`,
    });

function flareTexture() {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d");
    const blob = (sx, sy, a) => { x.save(); x.translate(64, 64); x.scale(sx, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.35, `rgba(225,238,255,${a * 0.3})`); g.addColorStop(1, "rgba(200,225,255,0)"); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 62, 0, 7); x.fill(); x.restore(); };
    blob(0.75, 0.75, 0.4); blob(1, 0.035, 1); blob(0.035, 1, 1); blob(0.16, 0.16, 1);
    return new THREE.CanvasTexture(c);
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
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
const leaf = (g, x, y, a, l, w) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -w, l, 0); g.quadraticCurveTo(l * 0.45, w, 0, 0); g.fill(); g.restore(); };
// a spray of leaves on a see-through card; with a colour, flowers sit on top
const sprayTex = (seed, bloom) => tex(256, 256, (g) => {
    const r = random(seed);
    for (let i = 0; i < 150; i++) {
        const a = r() * 7, q = sqrt(r()) * 96;
        g.fillStyle = hsl(92 + r() * 34, 42 + r() * 22, 24 + (i / 150) * 24 + r() * 8);
        leaf(g, 128 + cos(a) * q, 128 + sin(a) * q, a + (r() - 0.5) * 2, 24 + r() * 12, 9 + r() * 4);
    }
    if (bloom) for (let i = 0; i < 13; i++) {
        const a = i * 2.4, q = sqrt((i + 0.5) / 13) * 98, x = 128 + cos(a) * q, y = 128 + sin(a) * q, R = 13 + r() * 6;
        for (const [k, dl] of [[1, -9], [0.8, 3]]) for (let j = 0; j < 6; j++) {
            g.fillStyle = hsl(bloom[0], bloom[1], bloom[2] + dl);
            g.beginPath(); g.ellipse(x + cos(j * 1.047) * R * 0.55 * k, y + sin(j * 1.047) * R * 0.55 * k, R * 0.55 * k, R * 0.42 * k, j * 1.047, 0, 7); g.fill();
        }
        g.fillStyle = "#f4c431"; g.beginPath(); g.arc(x, y, R * 0.22, 0, 7); g.fill();
    }
});
const glowTex = (rgb) => tex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    r.addColorStop(0, `rgba(${rgb},.95)`); r.addColorStop(0.5, `rgba(${rgb},.4)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});

// ball of leaf cards; normals point out of the ball, so it is lit like one soft round crown
function crown(r, balls, perBall, card) {
    const P = [], N = [], U = [], C = [], I = [], a = V(0, 0, 0), b = V(0, 0, 0), n = V(0, 0, 0);
    const low = min(...balls.map((q) => q[1] - q[3])), top = max(...balls.map((q) => q[1] + q[3]));
    for (const [cx, cy, cz, R] of balls) for (let i = 0; i < perBall; i++) {
        const y = 1 - (2 * (i + 0.5)) / perBall, q = sqrt(1 - y * y), t = i * 2.4 + r();
        n.set(cos(t) * q, y, sin(t) * q);
        const x0 = cx + n.x * R, y0 = cy + n.y * R * 0.85, z0 = cz + n.z * R, s = card * (0.8 + r() * 0.5);
        a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); b.crossVectors(n, a).addScaledVector(n, r() - 0.5).normalize();
        const shade = 0.7 + 0.5 * clamp((y0 - low) / (top - low)), k = P.length / 3;
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            P.push(x0 + (a.x * (u - 0.5) + b.x * (v - 0.5)) * s, y0 + (a.y * (u - 0.5) + b.y * (v - 0.5)) * s, z0 + (a.z * (u - 0.5) + b.z * (v - 0.5)) * s);
            N.push(n.x, n.y + 0.25, n.z); U.push(u, v); C.push(shade, shade, shade);
        }
        I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    [["position", P, 3], ["normal", N, 3], ["uv", U, 2], ["color", C, 3]].forEach(([name, list, k]) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, k)));
    g.setIndex(I);
    return g;
}

// grass: tapering blades, dark at the root
function bladesGeo(r, n, h, spread) {
    const P = [], N = [], C = [];
    for (let i = 0; i < n; i++) {
        const a = r() * 7, q = sqrt(r()) * spread, x = cos(a) * q, z = sin(a) * q, t = r() * 7, w = 0.022, H = h * (0.6 + r() * 0.6), l = H * 0.5, d = r() * 7, k = 0.8 + r() * 0.4;
        P.push(x - cos(t) * w, 0, z - sin(t) * w, x + cos(t) * w, 0, z + sin(t) * w, x + cos(d) * l, H, z + sin(d) * l);
        for (let j = 0; j < 3; j++) N.push(0, 1, 0);
        C.push(0.09 * k, 0.2 * k, 0.03, 0.09 * k, 0.2 * k, 0.03, 0.33 * k, 0.52 * k, 0.1);
    }
    const g = new THREE.BufferGeometry();
    [["position", P], ["normal", N], ["color", C]].forEach(([name, list]) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3)));
    return g;
}

// a small child seen from behind: white kurta, green topi
function makeChild(put) {
    const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
    const skin = std("#b07a52", { roughness: 0.6 }), white = std("#f6f4ec", { side: THREE.DoubleSide }), hair = std("#1b1310"), green = std("#12803f"), gold = std("#e0a92e", { metalness: 0.7, roughness: 0.35 });
    const body = new THREE.Group(), limb = (x, y, parts) => { const g = new THREE.Group(); g.position.set(x, y, 0); parts.forEach(([geo, mat, py, pz = 0]) => put(geo, mat, 0, py, pz, 0, g)); body.add(g); return g; };
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
    const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
    const legs = [-0.09, 0.09].map((x) => limb(x, 0.46, [[cap(0.075, 0.26), white, -0.2], [new THREE.SphereGeometry(0.085, 14, 10).scale(0.85, 0.6, 1.5), hair, -0.41, 0.04]]));
    put(lathe([[0.235, 0.3], [0.232, 0.32], [0.2, 0.5], [0.175, 0.7], [0.185, 0.84], [0.15, 0.93], [0.07, 0.975], [0.05, 0.98]]).scale(1, 1, 0.8), white, 0, 0, 0, 0, body);
    put(new THREE.TorusGeometry(0.07, 0.02, 8, 20).rotateX(PI / 2), gold, 0, 0.98, 0, 0, body);
    const arms = [-1, 1].map((d) => { const g = limb(d * 0.2, 0.87, [[cap(0.052, 0.27), white, -0.17], [new THREE.SphereGeometry(0.047, 12, 10), skin, -0.37]]); g.rotation.z = d * 0.2; return g; });
    const headG = limb(0, 1.17, [[new THREE.SphereGeometry(0.19, 24, 18).scale(0.95, 1.05, 1), skin, 0], [new THREE.SphereGeometry(0.2, 24, 14, 0, 2 * PI, 0, PI * 0.62).scale(0.97, 1.03, 1), hair, 0.012, -0.02], [new THREE.CylinderGeometry(0.17, 0.198, 0.12, 28), green, 0.13], [new THREE.SphereGeometry(0.17, 24, 8, 0, 2 * PI, 0, PI / 2).scale(1, 0.3, 1), green, 0.19], [new THREE.TorusGeometry(0.196, 0.012, 8, 32).rotateX(PI / 2), gold, 0.078]]);
    for (const d of [-1, 1]) put(new THREE.SphereGeometry(0.045, 10, 8).scale(0.6, 1, 1), skin, d * 0.19, -0.02, 0, 0, headG);
    return { body, move(k, joy) { legs[0].rotation.x = k * 0.6; legs[1].rotation.x = -k * 0.6; arms[0].rotation.x = -k * 0.6 - joy * 2.7; arms[1].rotation.x = k * 0.6 - joy * 2.7; headG.rotation.y = k * 0.05; } };
}

/** Returns { sync(garden, full), dispose() }. Throws when WebGL isn't available. */
export function createBaghScene(host, { dark, steps, stations, onReady }) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    let ratio = min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = dark ? 1 : 0.92;
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.5, 600);
    scene.add(camera);
    const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = dark ? 0.16 : 0.35;
    pmrem.dispose();
    scene.fog = new THREE.Fog(dark ? "#1c4440" : "#d5e6e6", 45, 210);

    // ---------- light + sky ----------
    scene.add(new THREE.HemisphereLight(dark ? "#9cc4e0" : "#d6ebff", dark ? "#24401f" : "#7d9a4a", dark ? 0.85 : 1.15));
    const sun = new THREE.DirectionalLight(dark ? "#d5e4ff" : "#fff0cf", dark ? 1.5 : 3);
    const SUN = V(-26, 38, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -30, near: 5, far: 110 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.05;
    scene.add(sun, sun.target);
    const rnd = random(4321);
    // direction from its place in the view: degrees right of the path, degrees above the horizon
    const skyDir = (az, el) => { az *= PI / 180; el *= PI / 180; return V(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); };
    const MOON = [8.5, 9];
    const sky = new THREE.Group();
    scene.add(sky);
    sky.add(new THREE.Mesh(new THREE.SphereGeometry(500, 24, 32), new THREE.MeshBasicMaterial({
        side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false,
        map: tex(4, 512, (g) => {
            const l = g.createLinearGradient(0, 0, 0, 512);
            (dark ? [[0, "#030d1c"], [0.36, "#0a2740"], [0.46, "#17474f"], [0.5, "#2f6a5f"], [1, "#1c4440"]] : [[0, "#2f7fcb"], [0.36, "#5fa8e0"], [0.46, "#a9d4ee"], [0.5, "#e9f2ea"], [1, "#d5e6e6"]]).forEach(([k, c]) => l.addColorStop(k, c));
            g.fillStyle = l;
            g.fillRect(0, 0, 4, 512);
        }),
    })));
    const flat = (o) => new THREE.SpriteMaterial({ fog: false, depthWrite: false, toneMapped: false, transparent: true, ...o });
    const inSky = (map, az, el, w, h, o) => { const q = new THREE.Sprite(flat({ map, ...o })); q.position.copy(skyDir(az, el)).multiplyScalar(420); q.scale.set(w, h, 1); q.renderOrder = -1; sky.add(q); return q; };
    if (dark) {
        const p = [];
        for (let i = 0; i < 800; i++) { const v = skyDir(rnd() * 360, Math.asin(0.02 + rnd() * 0.98) * 57.3).multiplyScalar(480); p.push(v.x, v.y, v.z); }
        sky.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: "#f4f8ff", size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
        inSky(glowTex("225,235,215"), ...MOON, 120, 120, { opacity: 0.4 });
        inSky(tex(256, 256, (g) => { // crescent
            g.fillStyle = "#fffbe9"; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
            g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(168, 106, 92, 0, 7); g.fill();
        }), ...MOON, 34, 34);
    }
    const cloud = tex(512, 256, (g) => {
        const r = random(77);
        for (let i = 0; i < 60; i++) {
            const x = 90 + r() * 332, R = 24 + r() * 44 * (1 - abs(x - 256) / 230), y = 160 - r() * 60 * (1 - abs(x - 256) / 200), c = g.createRadialGradient(x, y, 0, x, y, R);
            c.addColorStop(0, "rgba(255,255,255,.5)"); c.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = c; g.fillRect(0, 0, 512, 256);
        }
    });
    const clouds = [[-13, 5, 1], [9, 8, 1.2], [-3, 12, 0.8], [24, 5, 1.3], [-30, 9, 1.3]].map(([az, el, k]) => inSky(cloud, az, el, 150 * k, 62 * k, { opacity: dark ? 0.1 : 0.9 }));

    // ---------- the way: step → place ----------
    const curve = new THREE.CatmullRomCurve3([[-3, 26], [-2, 12], [0, 0], [4.4, -13], [-4.2, -28], [1, -41], [0.6, -50], [-3.6, -63], [4, -77], [0, -91], [0, -96]].map(([x, z]) => V(x, 0, z)));
    curve.arcLengthDivisions = 600;
    let u0 = 0;
    while (curve.getPointAt(u0).z > 0) u0 += 0.001;
    const way = (s) => curve.getPointAt(clamp(u0 + (s / steps) * (0.965 - u0)));
    const END = way(steps), BR = way(stations[2].at + 1), HALF = 3.9; // bridge over the stream
    const trail = Array.from({ length: 240 }, (_, i) => curve.getPointAt(i / 239));
    const offWay = (x, z) => { let d = 1e9; for (const p of trail) d = min(d, hypot(p.x - x, p.z - z)); return d; };
    const stream = (x) => BR.z + 2.2 * sin(x * 0.11);
    const offStream = (x, z) => abs(z - stream(x));
    const ground = (x, z) => {
        const n = sin(x * 0.07 + z * 0.03) + sin(z * 0.06 - x * 0.04) * 0.8;
        const roll = smooth(9, 60, abs(x)) * (3.4 + 1.7 * n) + smooth(-118, -190, z) * 6 + smooth(6, 14, abs(x)) * 0.18 * sin(x * 0.6) * sin(z * 0.5);
        return roll * smooth(3, 16, offStream(x, z)) - 1.25 * (1 - smooth(1.7, 3.5, offStream(x, z)));
    };
    const deck = (z) => 0.62 * cos((PI / 2) * clamp((z - BR.z) / HALF, -1, 1)); // height of the bridge

    // ---------- helpers ----------
    const time = { value: 0 }, front = { value: 0 };
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
    // soft light on cards (no dark back faces), wind, and optionally: grows once the child comes near
    const plantMat = (o, wind, grows) => {
        const m = std({ side: THREE.DoubleSide, vertexColors: true, ...o });
        m.onBeforeCompile = (sh) => {
            sh.uniforms.uT = time; sh.uniforms.uF = front;
            sh.vertexShader = "uniform float uT; uniform float uF;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
                vec3 root = instanceMatrix[3].xyz;
                ${grows ? "transformed *= smoothstep(uF - 9.0, uF - 5.0, root.z + 1.5 * sin(root.x * 5.0));" : ""}
                transformed.x += sin(uT * 1.7 + root.x * 0.8 + root.z * 0.6 + position.y) * ${wind.toFixed(3)} * position.y;`);
            sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""));
        };
        m.customProgramCacheKey = () => `bagh${wind}${!!grows}`;
        return m;
    };
    const put = (g, mat, x = 0, y = 0, z = 0, ry = 0, parent = scene) => {
        const m = new THREE.Mesh(g, mat);
        m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true;
        parent.add(m);
        return m;
    };
    const tmp = new THREE.Object3D(), tint = new THREE.Color();
    const many = (g, mat, list, shadow = true) => { // [x, z, scale, tint, lift]
        const m = new THREE.InstancedMesh(g, mat, list.length);
        list.forEach(([x, z, s = 1, c, y = 0], i) => {
            tmp.position.set(x, ground(x, z) + y, z); tmp.rotation.set(0, i * 2.4, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
            m.setMatrixAt(i, tmp.matrix);
            if (c) m.setColorAt(i, tint.set(c));
        });
        m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
        scene.add(m);
        return m;
    };
    // n random places in a box, away from the path and the water
    const scatter = (n, [x0, x1], [z0, z1], gap, make, apart = 0) => {
        const out = [];
        for (let t = 0; out.length < n && t < n * 30; t++) {
            const x = (rnd() < 0.5 ? -1 : 1) * (x0 + rnd() * (x1 - x0)), z = z0 + rnd() * (z1 - z0);
            if (offWay(x, z) < gap || offStream(x, z) < 3.4 || hypot(x - RND.x, z - RND.z) < 6.8 || (apart && out.some((q) => hypot(q[0] - x, q[1] - z) < apart))) continue;
            out.push([x, z, ...make()]);
        }
        return out;
    };

    // ---------- lawn ----------
    const land = new THREE.PlaneGeometry(240, 270, 150, 190).rotateX(-PI / 2).translate(0, 0, -75);
    const lp = land.attributes.position, lc = [];
    for (let i = 0; i < lp.count; i++) {
        const x = lp.getX(i), z = lp.getZ(i), k = 0.86 + 0.14 * sin(x * 0.31 + z * 0.17) * sin(z * 0.23 - x * 0.12), wet = 1 - smooth(1.8, 3.3, offStream(x, z));
        lp.setY(i, ground(x, z));
        lc.push(k * (1 - wet * 0.1), k * (1 - wet * 0.35), k * (1 - wet * 0.1));
    }
    land.computeVertexNormals();
    land.setAttribute("color", new THREE.Float32BufferAttribute(lc, 3));
    const lawnTex = tex(512, 512, (g) => {
        const r = random(9);
        g.fillStyle = "#4a7d2a"; g.fillRect(0, 0, 512, 512);
        g.lineWidth = 1.6;
        for (let i = 0; i < 15000; i++) {
            const x = r() * 512, y = r() * 512, a = r() * 7;
            g.strokeStyle = hsl(84 + r() * 26, 45 + r() * 15, 20 + r() * 22);
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * 11, y + sin(a) * 11); g.stroke();
        }
    }, 80, 90);
    put(land, std({ map: lawnTex, vertexColors: true, roughness: 1 })).castShadow = false;

    // ---------- path: pale stone between green and gold borders, as in Safar-e-Madinah ----------
    const ribbon = (a, b, y) => {
        const P = [], U = [], I = [], N = 420;
        for (let i = 0; i <= N; i++) {
            const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
            for (const w of [a, b]) { P.push(p.x - t.z * w, y, p.z + t.x * w); U.push(w / 1.9, (i / N) * 62); }
            if (i < N && abs(p.z - BR.z) > HALF - 0.35) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
        g.setIndex(I); g.computeVertexNormals();
        if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
        return g;
    };
    const stone = tex(256, 256, (g) => {
        const r = random(5);
        g.fillStyle = "#e9e2d2"; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "120,100,70" : "255,255,255"},${r() * 0.16})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 5, 2 + r() * 3); }
        g.strokeStyle = "rgba(110,95,70,.5)"; g.lineWidth = 3;
        for (const y of [0, 128]) { g.strokeRect(-4, y, 264, 128); g.beginPath(); g.moveTo(y ? 64 : 192, y); g.lineTo(y ? 64 : 192, y + 128); g.stroke(); }
    });
    const green = std({ color: "#0f6b3c", roughness: 0.45, side: THREE.DoubleSide }), gold = std({ color: "#e0a92e", metalness: 0.75, roughness: 0.32, side: THREE.DoubleSide });
    const paving = std({ map: stone, roughness: 0.6, side: THREE.DoubleSide });
    for (const [a, b, y, mat] of [[-1.5, 1.5, 0.05, paving], [1.5, 1.6, 0.065, gold], [-1.6, -1.5, 0.065, gold], [1.6, 1.85, 0.055, green], [-1.85, -1.6, 0.055, green]]) put(ribbon(a, b, y), mat).castShadow = false;
    // round place under the big tree at the end
    const RND = V(END.x, 0, END.z - 9);
    for (const [r, y, mat] of [[6.6, 0.04, green], [6.35, 0.07, gold], [6.2, 0.09, paving]]) put(new THREE.CylinderGeometry(r, r, 0.04, 64), mat, RND.x, y, RND.z).castShadow = false;

    // ---------- stream and bridge ----------
    const water = new THREE.PlaneGeometry(200, 7.4, 90, 1).rotateX(-PI / 2);
    for (let i = 0, p = water.attributes.position; i < p.count; i++) p.setZ(i, p.getZ(i) + stream(p.getX(i)));
    const ripple = tex(256, 256, (g) => {
        const r = random(3);
        g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 260; i++) { g.strokeStyle = r() < 0.5 ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.28)"; g.lineWidth = 2 + r() * 3; const x = r() * 256, y = r() * 256; g.beginPath(); g.ellipse(x, y, 12 + r() * 26, 3 + r() * 5, r() - 0.5, 0, 4); g.stroke(); }
    }, 34, 1.4);
    ripple.colorSpace = THREE.NoColorSpace;
    put(water, std({ color: dark ? "#2c8a96" : "#3fa9c4", roughness: 0.1, metalness: 0.35, bumpMap: ripple, bumpScale: 2.2, envMapIntensity: dark ? 3 : 2, emissive: dark ? "#0b4a55" : "#0a3c4a", emissiveIntensity: 0.5 }), 0, -0.5, 0).castShadow = false;
    const wood = std({ color: "#a9713c", roughness: 0.7 }), woodDark = std({ color: "#7a4a22", roughness: 0.7 });
    const planks = [], rails = [];
    for (let i = 0; i < 25; i++) { const z = BR.z - HALF + (i + 0.5) * (2 * HALF / 25); planks.push(new THREE.BoxGeometry(3.7, 0.09, 0.285).rotateX(-0.25 * sin((PI / 2) * (z - BR.z) / HALF) * -1).translate(BR.x, deck(z) + 0.02, z)); }
    for (const d of [-1, 1]) {
        for (let i = 0; i < 6; i++) { const z = BR.z - HALF + 0.15 + i * ((2 * HALF - 0.3) / 5); rails.push(new THREE.BoxGeometry(0.15, 1.05, 0.15).translate(BR.x + d * 1.78, deck(z) + 0.5, z), new THREE.SphereGeometry(0.12, 12, 8).translate(BR.x + d * 1.78, deck(z) + 1.1, z)); }
        for (const y of [0.5, 0.88]) rails.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map((k) => V(BR.x + d * 1.78, deck(BR.z + k * HALF) + y, BR.z + k * (HALF - 0.1)))), 24, 0.05, 8));
    }
    put(mergeGeometries(planks), wood); put(mergeGeometries(rails.map((g) => g.index ? g.toNonIndexed() : g)), woodDark);
    const pebble = new THREE.IcosahedronGeometry(1, 2), pp = pebble.attributes.position;
    for (let i = 0; i < pp.count; i++) { const k = 1 + 0.13 * sin(pp.getX(i) * 4 + pp.getZ(i) * 3) + 0.08 * sin(pp.getY(i) * 7); pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k * 0.62, pp.getZ(i) * k * 0.85); }
    pebble.computeVertexNormals();
    many(pebble, std({ roughness: 0.95 }), Array.from({ length: 80 }, () => { const x = (rnd() < 0.5 ? -1 : 1) * (2.6 + rnd() * 26); return [x, stream(x) + (rnd() < 0.5 ? -1 : 1) * (2.5 + rnd() * 0.9), 0.16 + rnd() * 0.42, ["#9a958a", "#b5aea0", "#7f7c74"][i3()]]; }));
    function i3() { return Math.floor(rnd() * 3); }

    // ---------- trees, bushes, grass, wildflowers ----------
    const trunkGeo = (h, r) => new THREE.CylinderGeometry(r * 0.6, r * 1.25, h, 10, 4).translate(0, h / 2, 0);
    const bark = std({ color: "#6b4a30", roughness: 1 });
    const leaves = plantMat({ map: sprayTex(21), alphaTest: 0.35 }, 0.012);
    const crownGeo = crown(rnd, [[0, 2.9, 0, 1.15], [0.85, 2.4, 0.25, 0.85], [-0.8, 2.5, -0.2, 0.9], [0.1, 2.4, 0.85, 0.8], [-0.1, 2.35, -0.85, 0.8]], 44, 0.85);
    const GREENS = ["#ffffff", "#e6f2c4", "#c9e3b0", "#f3f0b8"];
    const grove = (list) => { many(crownGeo, leaves, list); many(trunkGeo(2.2, 0.17), bark, list.map(([x, z, s]) => [x, z, s])); };
    grove([
        ...scatter(34, [9, 26], [-108, 12], 6.4, () => [1 + rnd() * 0.4, GREENS[Math.floor(rnd() * 4)]], 4.2),
        ...scatter(60, [27, 80], [-150, 10], 9, () => [1.2 + rnd() * 0.6, GREENS[Math.floor(rnd() * 4)]], 5),
        ...scatter(26, [0, 30], [-150, -112], 9, () => [1.3 + rnd() * 0.4, GREENS[Math.floor(rnd() * 4)]], 5),
    ]);
    // the big old tree: wide rather than tall, so the sky with the stars stays free
    many(crown(rnd, [[0, 5, 0, 2.2], [2.6, 4.5, 0.4, 1.7], [-2.6, 4.6, -0.3, 1.7], [0.4, 4.4, 2.2, 1.6], [-0.3, 4.4, -2.2, 1.6], [1.7, 5.1, -1.2, 1.5], [-1.6, 5.1, 1.2, 1.5]], 120, 1.15), leaves, [[RND.x, RND.z, 1, "#eef6c8"]]);
    many(new THREE.CylinderGeometry(0.5, 0.95, 4.2, 18, 1).translate(0, 2.1, 0), bark, [[RND.x, RND.z]]);
    // fruit trees of the orchard
    const orchard = scatter(12, [5, 11], [way(stations[3].at + 7).z, way(stations[3].at - 1).z], 4.4, () => [1.05 + rnd() * 0.2, "#e9f5bd"], 3);
    grove(orchard);
    const fruit = [];
    for (let i = 0; i < 26; i++) { const t = i * 2.4, y = 1 - (2 * (i + 0.5)) / 26, q = sqrt(1 - y * y); fruit.push(new THREE.SphereGeometry(0.13, 10, 8).translate(cos(t) * q * 1.75, 2.55 + y * 1.05, sin(t) * q * 1.75)); }
    many(mergeGeometries(fruit), std({ color: "#ff8f1f", roughness: 0.4 }), orchard.map(([x, z, s]) => [x, z, s]));
    // flower bushes: a hedge of colour along the path, all roses at "Gulab Bagh"
    const bushGeo = crown(rnd, [[0, 0.42, 0, 0.55], [0.45, 0.32, 0.1, 0.4], [-0.42, 0.34, -0.1, 0.42], [0, 0.3, 0.42, 0.38]], 26, 0.62);
    const BLOOMS = [[352, 78, 42], [335, 75, 72], [48, 92, 60], [0, 0, 95], [275, 48, 64]], beds = BLOOMS.map(() => []);
    const roseZ = way(stations[1].at + 1).z;
    for (let i = 4; i < 232; i += 2) for (const d of [-1, 1]) {
        const p = trail[i], q = trail[i + 1], l = hypot(q.x - p.x, q.z - p.z), w = d * (5.4 + rnd() * 2.6), x = p.x - ((q.z - p.z) / l) * w, z = p.z + ((q.x - p.x) / l) * w;
        if (rnd() < 0.42 || offWay(x, z) < 4.6 || offStream(x, z) < 3.8 || hypot(x - RND.x, z - RND.z) < 7.4) continue;
        beds[abs(z - roseZ) < 9 ? 0 : Math.floor((i / 14 + (d + 1) * 1.7) % 5)].push([x, z, 0.85 + rnd() * 0.6]);
    }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 2 * PI; if (abs(atan2(cos(a), sin(a))) > 0.42) beds[i % 5].push([RND.x + cos(a) * 7.6, RND.z + sin(a) * 7.6, 1]); }
    beds.forEach((list, i) => many(bushGeo, plantMat({ map: sprayTex(40 + i, BLOOMS[i]), alphaTest: 0.35 }, 0.02), list));
    many(bladesGeo(rnd, 13, 0.34, 0.3), plantMat({}, 0.35), scatter(11000, [0, 17], [-104, 14], 2.05, () => [0.7 + rnd() * 0.7]), false);
    // little flowers that open as the child walks by
    const petal = [];
    for (let j = 0; j < 5; j++) petal.push(new THREE.CircleGeometry(0.075, 7).scale(1, 0.7, 1).translate(0.085, 0, 0).rotateX(-PI / 2 + 0.25).rotateY(j * 1.2566).translate(0, 0.34, 0));
    const bloom = mergeGeometries(petal), eyeGeo = new THREE.SphereGeometry(0.045, 8, 6).translate(0, 0.355, 0), stemGeo = new THREE.CylinderGeometry(0.009, 0.012, 0.34, 4).translate(0, 0.17, 0);
    for (const [g, c] of [[bloom, [1, 1, 1]], [eyeGeo, [0.95, 0.6, 0.05]], [stemGeo, [0.12, 0.3, 0.06]]]) { const n = g.attributes.position.count; g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); }
    const wild = scatter(1500, [0, 11], [-104, 8], 2.25, () => [0.8 + rnd() * 0.8, ["#ffffff", "#ff9fc4", "#ffd84d", "#c9a2ff", "#ff7a6b"][Math.floor(rnd() * 5)]]);
    many(mergeGeometries([bloom, eyeGeo]), plantMat({}, 0.2, true), wild, false);
    many(stemGeo, plantMat({}, 0.2, true), wild.map(([x, z, s]) => [x, z, s]), false);

    // ---------- names of the places ----------
    const names = stations.slice(1).map(({ name, at }) => {
        const n = new THREE.Sprite(flat({ map: tex(512, 128, (g) => {
            g.fillStyle = "rgba(6,36,22,.92)"; g.strokeStyle = "#e6b93f"; g.lineWidth = 7;
            g.beginPath(); g.roundRect ? g.roundRect(8, 12, 496, 104, 52) : g.rect(8, 12, 496, 104); g.fill(); g.stroke();
            g.fillStyle = "#ffe9a8"; g.font = "bold 60px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText(name, 256, 67, 440);
        }) }));
        const p = way(at);
        n.position.set(p.x, 3.7, p.z - 2);
        scene.add(n);
        return n;
    });

    // ---------- the child ----------
    const me = new THREE.Group();
    scene.add(me);
    const child = makeChild(put);
    me.add(child.body);
    child.body.scale.setScalar(1.55);
    const haloMap = glowTex("255,214,90"), fx = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o });
    const halo = put(new THREE.PlaneGeometry(3.6, 3.6).rotateX(-PI / 2), fx({ map: haloMap }), 0, 0.08, 0, 0, me);
    const marker = put(new THREE.OctahedronGeometry(0.24).scale(1, 1.5, 1), new THREE.MeshBasicMaterial({ color: "#ffc21f", toneMapped: false }), 0, 2.9, 0, 0, me);
    halo.castShadow = halo.receiveShadow = marker.castShadow = false;

    // butterflies by day and night, fireflies at night
    const wing = tex(64, 64, (g) => { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(34, 20, 28, 17, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(24, 45, 19, 13, 0.5, 0, 7); g.fill(); g.fillStyle = "rgba(60,20,0,.55)"; g.beginPath(); g.arc(46, 16, 5, 0, 7); g.arc(28, 46, 4, 0, 7); g.fill(); });
    const wingGeo = new THREE.PlaneGeometry(0.42, 0.5).rotateX(-PI / 2).translate(0.21, 0, 0);
    const flies = ["#ffb02e", "#7fd4ff", "#ff8fc0", "#fff27a", "#c59bff", "#ff8a5c"].map((c, i) => {
        const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: wing, color: c, alphaTest: 0.4, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.25 });
        const w = [put(wingGeo, mat, 0, 0, 0, 0, g), put(wingGeo, mat, 0, 0, 0, 0, g)];
        w[1].scale.x = -1;
        g.userData = { w, i };
        scene.add(g);
        return g;
    });
    const spots = [];
    for (let i = 0; i < 150; i++) spots.push((rnd() - 0.5) * 26, 0.5 + rnd() * 3, 6 - rnd() * 108);
    const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)), new THREE.PointsMaterial({ map: glowTex("255,232,130"), size: 0.42, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.visible = dark;
    scene.add(sparks);

    // ---------- what the zikr grows: one instanced mesh per model part ----------
    const plant = std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 });
    const lampGold = std({ vertexColors: true, metalness: 1, roughness: 0.25 }), lit = std({ color: "#ffa02a", emissive: "#ff8a12", emissiveIntensity: 1.1, roughness: 0.3 });
    const gem = gemMaterial();
    if (!dark) gem.uniforms.glow.value = 1.15;
    const parts = {}, MAX = steps * 3;
    const part = (pic, g, mat, shadow = true) => {
        const m = new THREE.InstancedMesh(g, mat, MAX);
        m.count = 0; m.frustumCulled = false; m.castShadow = shadow;
        scene.add(m);
        (parts[pic] ||= []).push(m);
    };
    part("tree", geometry(tree(0.3).mesh), plant);
    part("red-rose", geometry(rose(0.4).mesh), plant);
    part("flower", geometry(flower(0.4).mesh), plant);
    part("diamond", geometry(star().mesh), gem, false);
    const lamp = lantern().mesh;
    part("lantern", geometry(lamp, (t) => t === MAT.gold), lampGold, false);
    part("lantern", geometry(lamp, (t) => t !== MAT.gold), lit, false);
    const flareMap = flareTexture(), flares = [];
    // places in the sky: each new one is the emptiest spot left, above the trees and beside the moon
    const seats = [];
    while (seats.length < steps) {
        let best, far = -1;
        for (let i = 0; i < 50; i++) {
            const az = (rnd() - 0.5) * 27, el = 3.8 + rnd() * 5.6;
            if (dark && hypot(az - MOON[0], el - MOON[1]) < 5) continue;
            const d = min(99, ...seats.map((q) => hypot(q[0] - az, (q[1] - el) * 1.3)));
            if (d > far) [best, far] = [[az, el], d];
        }
        seats.push(best);
    }
    // beside the path ahead of the child, where a narrow phone shows it while it grows; sides take turns
    const follow = (p) => [V(p.x * 0.6, 5.6, p.z + 12), V(p.x * 0.75, -0.6, p.z - 9.6)]; // camera place and target
    // how clear the child is of a tree standing between it and the camera: 0 = hidden, 1 = free
    const clearOf = (tr, cam, p) => { const dz = cam.z - tr.z, far = cam.z - p.z; return dz > far ? 1 : dz < 1 ? 1 : smooth(1.5, 2.4, abs((tr.x - cam.x) / dz - (p.x - cam.x) / far) * dz); };
    const probe = new THREE.PerspectiveCamera(60, 0.56, 0.5, 600);
    const besidePath = (n, pic, taken) => {
        const [e, l] = follow(way(n + 1)), big = pic === "tree", half = big ? 1.5 : 0.9;
        probe.position.copy(e); probe.lookAt(l); probe.updateMatrixWorld();
        let best, cost = 1e9;
        for (let ahead = big ? 2.6 : 1.6; ahead < (big ? 5 : 3.6); ahead += 0.2) for (const d of [-1, 1]) for (const w of big ? [3.7, 4.3, 5, 5.8] : [2.6, 3.1]) {
            const k = n + 1 + ahead, p = way(k), t = way(k + 0.05).sub(way(k - 0.05)).normalize(), q = V(p.x - t.z * d * w, 0, p.z + t.x * d * w);
            const edge = [-half, half].map((x) => abs(V(q.x + x, 1, q.z).project(probe).x)), close = min(9, ...taken.map((o) => hypot(o.x - q.x, o.z - q.z)));
            const c = max(0, max(...edge) - 0.92) * 40 + max(0, (big ? 3.4 : 2.3) - close) * 4 + max(0, (big ? 3.4 : 2.4) - offWay(q.x, q.z)) * 20 + (offStream(q.x, q.z) < 3.7 ? 50 : 0)
                + (hypot(q.x - RND.x, q.z - RND.z) < 3.5 ? 50 : 0) + (d === (n % 2 ? 1 : -1) ? 0 : 0.8) + ahead * 0.3
                + (big ? [1, 2, 3, 4, 5, 6, 7].reduce((sum, j) => { const v = way(n + 1 + j); return sum + 3 * (1 - clearOf(q, follow(v)[0], v)); }, 0) : 0);
            if (c < cost) [best, cost] = [q, c];
        }
        best.y = ground(best.x, best.z) + (hypot(best.x - RND.x, best.z - RND.z) < 6.4 ? 0.1 : 0);
        return best;
    };

    // ---------- run ----------
    let items = [], party = false, goal = 0, s = 0, last = 0, raf = 0, slow = 0, frames = 1, gait = 0, joy = 0, high = 0, turn = PI, snap = true, dead = false;
    const eye = V(0, 0, 0), look = V(0, 0, 0), pos = V(0, 0, 0), scale = V(1, 1, 1), quat = new THREE.Quaternion(), euler = new THREE.Euler(), mat = new THREE.Matrix4();
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const resize = () => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.setViewOffset(w, h, 0, clamp(200 - 0.32 * h, 0, 40), w, h); // short screens: keep the child above the mic button
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    const frame = (now) => {
        raf = requestAnimationFrame(frame);
        const real = (now - (last || now)) / 1000, dt = min(real, 0.2);
        last = now;
        const T = (time.value += dt);
        // slow phone: lower the sharpness step by step, and at the end switch the shadows off
        if (real < 0.5) slow = slow * 0.97 + real * 0.03;
        if (T > 2 && slow > 0.036) {
            if (ratio > 0.8) { ratio = max(0.8, ratio * 0.75); renderer.setPixelRatio(ratio); resize(); } else sun.castShadow = false;
            slow = 0.016;
        }
        renderer.shadowMap.needsUpdate = ++frames % 2 === 0; // shadows at half rate

        // child
        s = snap || calm ? goal : s + clamp((goal - s) * (1 - Math.exp(-2.4 * dt)), -40 * dt, 3 * dt);
        if (abs(goal - s) < 0.003) s = goal;
        const p = way(s), d = way(s + 0.05).sub(way(s - 0.05)), walking = abs(goal - s) > 0.05;
        me.position.set(p.x, 0.06 + (abs(p.z - BR.z) < HALF ? deck(p.z) : 0), p.z);
        turn += Math.atan2(sin(atan2(d.x, d.z) - turn), cos(atan2(d.x, d.z) - turn)) * min(1, dt * 8);
        child.body.rotation.y = turn;
        gait += ((walking ? 1 : 0) - gait) * min(1, dt * 8);
        joy += ((party ? 1 : 0) - joy) * min(1, dt * 4);
        child.body.position.y = abs(sin(T * 8)) * 0.05 * gait + abs(sin(T * 6)) * 0.35 * joy;
        child.move(sin(T * 8) * gait, joy);
        marker.position.y = 2.95 + sin(T * 3) * 0.12 + joy * 0.6;
        marker.rotation.y = T * 2;
        halo.material.opacity = 0.55 + sin(T * 4) * 0.2;
        front.value = p.z;

        // camera: behind the child; when the garden is full it rises to show all of it
        high = calm ? +party : clamp(high + (party ? dt / 2.4 : -dt / 1.2));
        const h = smooth(0, 1, high), [e, l] = follow(p);
        e.lerp(V(0, 17, END.z + 47), h); l.lerp(V(0, 0, END.z + 8), h);
        const k = snap || calm ? 1 : 1 - Math.exp(-4 * dt);
        eye.lerp(e, k); look.lerp(l, k);
        snap = false;
        camera.position.copy(eye);
        if (!calm) camera.position.x += sin(T * 0.35) * 0.45; // slight drift shows the depth
        camera.lookAt(look);
        camera.updateMatrixWorld();
        sky.position.copy(camera.position);
        clouds.forEach((c, i) => { c.position.x += dt * (0.5 + i * 0.1); if (c.position.x > 260) c.position.x = -260; });
        ripple.offset.x = T * 0.05;
        const f = V(p.x, 0, p.z - 9);
        sun.target.position.copy(f);
        sun.position.copy(f).add(SUN);
        for (const g of flies) {
            const { w, i } = g.userData, a = T * (0.35 + i * 0.05) + i * 2.1, flap = 0.25 + abs(sin(T * 11 + i)) * 1.1;
            g.position.set(p.x + cos(a) * (2.6 + (i % 3)), 1.5 + sin(a * 2.3) * 0.5 + (i % 3) * 0.35, p.z - 4.5 + sin(a) * 4);
            g.rotation.y = -a;
            w[0].rotation.z = flap; w[1].rotation.z = -flap;
        }
        if (dark) { sparks.material.opacity = 0.7 + 0.3 * sin(T * 2); sparks.position.y = 0.3 * sin(T * 0.6); }
        for (const q of names) { // same size on screen, gone once you are about to pass
            const far = q.position.distanceTo(camera.position), w = 5.2 * clamp(far / 34, 0.4, 1.7);
            q.scale.set(w, w / 4, 1);
            q.material.opacity = smooth(11, 16, far) * (1 - smooth(48, 62, far)) * (1 - h);
        }

        // garden
        const n = { tree: 0, "red-rose": 0, flower: 0, diamond: 0, lantern: 0 };
        let stars = 0;
        const add = (pic, q, size, turnY, tiltX = 0, tiltZ = 0, wide = 1) => {
            mat.compose(q, quat.setFromEuler(euler.set(tiltX, turnY, tiltZ)), scale.set(size * wide, size, size * wide));
            for (const m of parts[pic]) m.setMatrixAt(n[pic], mat);
            n[pic]++;
        };
        for (const it of items) {
            it.born ??= T;
            // everything grows on its own spot: a thin shoot first, then it fills out
            const age = T - it.born, g = pop(smooth(0, 1, age / GROW)), size = SIZE[it.pic] * g, wide = 0.45 + 0.55 * smooth(0.2, 1, age / GROW);
            const sway = sin(T * 1.3 + it.id * 1.7), dance = party && age > GROW ? sin(T * 7 + it.id) : 0;
            if (it.dir) pos.copy(it.dir).multiplyScalar(30).add(camera.position); else pos.copy(it.home);
            pos.y += abs(dance) * 0.18;
            if (it.pic === "diamond") {
                add(it.pic, pos, size, 0.6 * sin(T * 0.9 + it.id), 0.12 * sway, dance * 0.2);
                const q = (flares[stars] ||= new THREE.Sprite(flat({ map: flareMap, blending: THREE.AdditiveBlending }))), tw = max(0, sin(T * 1.9 + it.id * 2.4)) ** 6;
                if (!q.parent) scene.add(q);
                stars++;
                q.visible = true; q.position.copy(pos).lerp(camera.position, 0.05); q.scale.setScalar(size * (4.2 + 3.5 * tw)); q.material.opacity = 0.45 + 0.5 * tw; q.material.rotation = tw * 0.5;
            } else if (it.pic === "lantern") add(it.pic, pos, size, T * 0.35 + it.id, 0, 0.07 * sway + dance * 0.12);
            else {
                // a tree that would hide the child, or is about to pass the camera, folds away
                const open = it.pic === "tree" ? min(smooth(4.5, 7, camera.position.z - it.home.z), max(h, clearOf(it.home, camera.position, me.position))) : 1;
                add(it.pic, pos, size * open, it.turn, 0, 0.025 * sway + dance * 0.1, wide);
                // roses and flowers come up as a small clump
                if (it.pic !== "tree") for (const j of [0, 1]) {
                    const k = pop(smooth(0, 1, (age - 0.4 - j * 0.35) / GROW));
                    if (k > 0) add(it.pic, pos.copy(it.home).add(it.beside[j]), SIZE[it.pic] * (0.78 - j * 0.12) * k, it.turn + 1 + j, 0, 0.04 * sway + dance * 0.1);
                }
            }
        }
        flares.forEach((q, i) => { if (i >= stars) q.visible = false; });
        for (const q in parts) for (const m of parts[q]) { m.count = n[q]; m.visible = n[q] > 0; m.instanceMatrix.needsUpdate = true; }
        renderer.render(scene, camera);
        if (frames === 3) onReady();
    };
    // shaders are built in the background, so the page does not freeze before the first frame
    renderer.compileAsync(scene, camera).catch(() => {}).then(() => { if (!dead) raf = requestAnimationFrame(frame); });

    return {
        sync(garden, full) {
            party = full;
            goal = garden.length;
            let up = 0;
            const taken = [];
            items = garden.map((g, i) => {
                const seat = isSky(g.pic) ? seats[up++] : null, old = items.find((it) => it.id === g.id);
                if (old) { if (old.home) taken.push(old.home); return old; }
                const side = i % 2 ? 1 : -1;
                const home = seat ? null : besidePath(i, g.pic, taken);
                if (home) taken.push(home);
                return { ...g, turn: sin(g.id * 12.9) * 0.45, dir: seat && skyDir(...seat), home, beside: [V(side * 0.75, 0, 0.5), V(side * 0.55, 0, -0.65)] };
            });
        },
        dispose() {
            if (dead) return;
            dead = true;
            cancelAnimationFrame(raf);
            ro.disconnect();
            scene.traverse((o) => {
                o.geometry?.dispose();
                [o.material].flat().forEach((m) => { m?.map?.dispose(); m?.bumpMap?.dispose(); m?.dispose(); });
                if (o.isInstancedMesh) o.dispose();
            });
            env.dispose();
            sun.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            renderer.domElement.remove();
        },
    };
}
