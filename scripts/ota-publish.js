#!/usr/bin/env node
// Publish an over-the-air (OTA) frontend update — no store release.
//
//   npm run ota:publish                  build:tauri → sign → upload to R2
//   npm run ota:publish -- --skip-build  reuse the existing out/
//
// Installed apps download it in the background and run it on their next
// cold launch. Only HTML/JS/CSS/images change this way; anything native
// (plugins, permissions, Rust, icons) still needs a store release.
//
// Env (.env): OTA_BASE_URL (public R2 URL, also set on Vercel),
//   CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN + OTA_R2_BUCKET (upload),
//   optional OTA_SIGNING_KEY (default ~/.raahe-ota/hot-update.key),
//   optional OTA_MIN_SHELL (default: MIN_SHELL below).
// One-time tools: `brew install minisign`,
//   `cargo install tauri-plugin-hot-update --version 0.1.1 --features cli --locked`.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { semverCmp, bumpPatch, otaFileFilter } = require("./ota-lib");

const root = path.join(__dirname, "..");
// Oldest installed app that gets OTA updates. RAISE THIS when the frontend starts to need a new
// native plugin or permission without a fallback, or older apps will break.
const MIN_SHELL = "9.2.0";
for (const f of [".env", ".env.local"]) {
    try { process.loadEnvFile(path.join(root, f)); } catch { /* optional */ }
}

function run(cmd, args, env = {}) {
    const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
    if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 4).join(" ")}… failed (${r.status ?? r.signal})`);
}

// Build in a throwaway copy so it never touches the live project: the build
// does rm -rf .next and parks src/app/{api,admin,login}, which killed (or got
// corrupted by) a running `npm run dev`. node_modules is an APFS clone (cp -c,
// instant, copy-on-write) because Turbopack rejects symlinked node_modules.
function isolatedBuild() {
    const work = path.join(root, "..", ".raahe-ota-build"); // same volume as root, required for the clone
    fs.mkdirSync(work, { recursive: true });
    const sh = (cmd, args) => run(cmd, args);
    // Fresh clone only when deps changed (package-lock differs).
    const lock = (d) => { try { return fs.readFileSync(path.join(d, "package-lock.json"), "utf8"); } catch { return null; } };
    if (!fs.existsSync(path.join(work, "node_modules")) || lock(work) !== lock(root)) {
        fs.rmSync(path.join(work, "node_modules"), { recursive: true, force: true });
        sh("cp", ["-cR", path.join(root, "node_modules"), path.join(work, "node_modules")]);
    }
    // Source only: no deps, git, Rust target (43 GB), previous outputs, or a half-parked src/utils.
    const skip = ["/node_modules", "/.git", "/src-tauri/target", "/src-tauri/gen", "/ipa_output", "/ota-release", "/.next", "/out", "/src/utils", "/Users"];
    fs.rmSync(path.join(work, "src/utils"), { recursive: true, force: true }); // leftovers from an interrupted run
    // ponytail: --delete keeps the copy exact.
    sh("rsync", ["-a", "--delete", ...skip.map((s) => `--exclude=${s}`), `${root}/`, `${work}/`]);
    const r = spawnSync("node", ["scripts/build-tauri.js"], { cwd: work, stdio: "inherit", env: { ...process.env, OTA_BUILD: "1" } });
    if (r.status !== 0) throw new Error(`isolated build failed (${r.status ?? r.signal}) — your project folder was not touched`);
    fs.rmSync(path.join(root, "out"), { recursive: true, force: true });
    fs.cpSync(path.join(work, "out"), path.join(root, "out"), { recursive: true });
    // Keep downloaded PDFs for next time in both places.
    if (fs.existsSync(path.join(work, "public/quran-pdfs"))) sh("rsync", ["-a", `${path.join(work, "public/quran-pdfs")}/`, `${path.join(root, "public/quran-pdfs")}/`]);
}

async function publishedVersion(base) {
    const res = await fetch(`${base}/manifest.json`, { cache: "no-store" });
    if (res.status === 404 || res.status === 403) return null; // nothing published yet
    if (!res.ok) throw new Error(`Cannot read current manifest: HTTP ${res.status}`);
    return (await res.json()).version;
}

async function main() {
    const base = process.env.OTA_BASE_URL?.trim().replace(/\/+$/, "");
    if (!base) throw new Error("Set OTA_BASE_URL (public R2 URL, e.g. https://ota.example.com) in .env");
    const key = process.env.OTA_SIGNING_KEY || path.join(os.homedir(), ".raahe-ota/hot-update.key");
    if (!fs.existsSync(key)) throw new Error(`Signing key not found: ${key}`);

    // Highest store version on any platform: tauri.ios.conf.json / tauri.android.conf.json can override
    // it, and a bundle that isn't newer than the installed binary is ignored (iOS 10.1.0 vs OTA 10.0.32).
    const shell = ["tauri.conf.json", "tauri.ios.conf.json", "tauri.android.conf.json"]
        .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(root, "src-tauri", f), "utf8")).version; } catch { return null; } })
        .filter(Boolean)
        .reduce((a, b) => (semverCmp(b, a) > 0 ? b : a));
    const minShell = process.env.OTA_MIN_SHELL || MIN_SHELL;
    const current = await publishedVersion(base);
    // Must be strictly newer than both the store build and the last OTA.
    const version = bumpPatch(current && semverCmp(current, shell) > 0 ? current : shell);
    console.log(`[ota] store version ${shell}, last OTA ${current ?? "none"} → publishing ${version} (min app ${minShell})`);

    if (!process.argv.includes("--skip-build")) isolatedBuild();

    // Stage out/ minus the big never-changing assets (they stay in the store
    // binary and the plugin serves them from there, file by file).
    const out = path.join(root, "out");
    const stage = fs.mkdtempSync(path.join(os.tmpdir(), "ota-stage-"));
    const release = path.join(root, "ota-release", version);
    fs.cpSync(out, stage, { recursive: true, filter: (src) => otaFileFilter(path.relative(out, src)) });
    for (const must of ["index.html", "_next"]) {
        if (!fs.existsSync(path.join(stage, must))) throw new Error(`out/${must} missing — is out/ a complete build?`);
    }

    fs.rmSync(release, { recursive: true, force: true });
    try {
        // The signer only accepts password-protected keys. Password: env, else a file next to the key.
        const pwFile = path.join(path.dirname(key), "key-password");
        const password = process.env.HOT_UPDATE_KEY_PASSWORD ?? (fs.existsSync(pwFile) ? fs.readFileSync(pwFile, "utf8").trim() : undefined);
        run("hot-update-sign", ["--dist", stage, "--version", version, "--min-shell", minShell, "--key", key, "--base-url", base, "--out", release],
            password === undefined ? {} : { HOT_UPDATE_KEY_PASSWORD: password });
    } finally {
        fs.rmSync(stage, { recursive: true, force: true });
    }

    const archive = `bundle-${version}.tar.gz`;
    const size = (fs.statSync(path.join(release, archive)).size / 1024 / 1024).toFixed(1);
    console.log(`[ota] signed ${archive} (${size} MB) in ${path.relative(root, release)}/`);

    const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, OTA_R2_BUCKET } = process.env;
    if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN || !OTA_R2_BUCKET) {
        console.log("[ota] R2 credentials not set — upload the files above to the bucket root yourself (archive first, manifest.json last).");
        return;
    }
    // Retries: the 11 MB archive upload sometimes times out on a slow connection.
    const put = (file, type, cache) => {
        for (let attempt = 1; ; attempt++) {
            try {
                return run("npx", ["--yes", "wrangler@4", "r2", "object", "put", `${OTA_R2_BUCKET}/${file}`,
                    "--file", path.join(release, file), "--remote", "--content-type", type, "--cache-control", cache]);
            } catch (e) {
                if (attempt >= 4) throw e;
                console.log(`[ota] upload of ${file} failed, retry ${attempt}/3 in ${attempt * 10}s…`);
                spawnSync("sleep", [String(attempt * 10)]);
            }
        }
    };
    // Archive first, manifest last, so no app ever sees a manifest pointing at a missing file.
    put(archive, "application/gzip", "public, max-age=31536000, immutable");
    put("manifest.json.minisig", "text/plain", "no-cache");
    put("manifest.json", "application/json", "no-cache");
    console.log(`[ota] ✅ ${version} is live. Apps pick it up on their next launch.`);
    console.log(`[ota] Next STORE release must use a version above ${version} (bump the minor, e.g. ${version.replace(/^(\d+)\.(\d+)\..*/, (_, a, b) => `${a}.${+b + 1}.0`)}).`);
}

main().catch((e) => {
    console.error(`\n[ota] ${e.message}`);
    process.exit(1);
});
