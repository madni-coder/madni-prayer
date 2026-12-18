#!/usr/bin/env node
// Static export for the Tauri app (tauri beforeBuildCommand).
// Route handlers can't be statically exported, and the admin panel + its
// /login page must never ship inside the mobile app (it bloated out/ by
// ~119 MB and exposed the admin login). So these folders are parked in
// src/utils/ for the duration of `next build` and ALWAYS moved back after,
// even if the build fails or is interrupted with Ctrl+C.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { semverCmp } = require("./ota-lib");

const root = path.join(__dirname, "..");
const PARKED = ["api", "admin", "login"]; // src/app/<name> <-> src/utils/<name>
const appDir = (n) => path.join(root, "src/app", n);
const parkDir = (n) => path.join(root, "src/utils", n);

function run(cmd, args, env) {
    const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
    if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed (${r.status ?? r.signal})`);
}

// Put every parked folder back into src/app. Refuses to guess if both copies exist.
function restore() {
    for (const n of PARKED) {
        if (!fs.existsSync(parkDir(n))) continue;
        if (fs.existsSync(appDir(n))) {
            throw new Error(`Both src/app/${n} and src/utils/${n} exist — merge by hand, then delete src/utils/${n}.`);
        }
        fs.renameSync(parkDir(n), appDir(n));
    }
}

function park() {
    fs.mkdirSync(path.join(root, "src/utils"), { recursive: true });
    for (const n of PARKED) if (fs.existsSync(appDir(n))) fs.renameSync(appDir(n), parkDir(n));
}

// A store build whose version is not above the last published OTA bundle
// would keep serving that (older) OTA frontend instead of its own. Block it.
async function guardStoreVersion() {
    if (process.env.OTA_BUILD === "1") return; // building an OTA bundle itself
    let base = process.env.OTA_BASE_URL;
    try { base ??= require("node:util").parseEnv(fs.readFileSync(path.join(root, ".env"), "utf8")).OTA_BASE_URL; } catch { /* no .env */ }
    if (!base) return; // OTA not set up yet
    const res = await fetch(`${base.trim().replace(/\/+$/, "")}/manifest.json`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return console.warn("[build-tauri] could not read the OTA manifest — skipping version check");
    const ota = (await res.json()).version;
    const store = JSON.parse(fs.readFileSync(path.join(root, "src-tauri/tauri.conf.json"), "utf8")).version;
    if (semverCmp(store, ota) <= 0) {
        throw new Error(`tauri.conf.json version ${store} must be above the live OTA bundle ${ota} — bump the minor version.`);
    }
}

// A link without a trailing slash (href="/naat") makes Next fetch /naat.txt when the page wasn't
// prefetched, but the export only has naat/index.txt. In the app the miss is answered with the
// home page, so the tap "redirects to home". Ship both names.
function addRscAliases(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === "_next") continue;
        const sub = path.join(dir, entry.name);
        const rsc = path.join(sub, "index.txt");
        if (fs.existsSync(rsc)) fs.copyFileSync(rsc, `${sub}.txt`);
        addRscAliases(sub);
    }
}

// Keep this process alive on Ctrl+C so `finally` can restore the folders.
let interrupted = false;
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { interrupted = true; });

(async () => {
let failed = false;
try {
    restore(); // recover from an older interrupted build first
    await guardStoreVersion();
    run("node", ["scripts/sync-version.js"]);
    run("node", ["scripts/download-quran-pdfs.js"]);
    fs.rmSync(path.join(root, ".next"), { recursive: true, force: true });
    fs.rmSync(path.join(root, "out"), { recursive: true, force: true });
    park();
    run("npx", ["prisma", "generate"]);
    run("npx", ["next", "build"], {
        NEXT_PUBLIC_TAURI_BUILD: "1",
        NEXT_PUBLIC_TAURI_STATIC_EXPORT: "1",
        NEXT_PUBLIC_API_BASE_URL: "https://raahehidayat.vercel.app",
        NODE_ENV: "production",
    });
    if (fs.existsSync(path.join(root, "out/admin")) || fs.existsSync(path.join(root, "out/login"))) {
        throw new Error("out/ still contains admin or login pages");
    }
    addRscAliases(path.join(root, "out"));
} catch (e) {
    console.error(`\n[build-tauri] ${e.message}`);
    failed = true;
} finally {
    restore();
}
process.exit(failed || interrupted ? 1 : 0);
})();
