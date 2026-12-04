#!/usr/bin/env node
// Media move: Supabase Storage → Cloudflare R2.  NOTHING LIVE CHANGES HERE.
//
//   node scripts/migrate-media-to-r2.js           inventory only (files + size per bucket)
//   node scripts/migrate-media-to-r2.js --apply   also copy every file to R2
//
// Files keep their path, prefixed by the bucket name, so on switch day a URL
// changes by a plain prefix swap:
//   <SUPABASE_URL>/storage/v1/object/public/<bucket>/<path>
//   → <R2_MEDIA_PUBLIC_URL>/<bucket>/<path>
// Switch day (NOT done yet): rewrite those URLs in the DB, point the upload
// routes (api-notice, committee-events, masjid-committee-event) at R2, then
// keep the Supabase copies a few weeks for older app versions.
//
// Env (.env): NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY;
//   for --apply: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, R2_MEDIA_BUCKET.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createClient } = require("@supabase/supabase-js");

const root = path.join(__dirname, "..");
try { process.loadEnvFile(path.join(root, ".env")); } catch { /* optional */ }

const apply = process.argv.includes("--apply");
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, R2_MEDIA_BUCKET } = process.env;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
if (apply && !(R2_MEDIA_BUCKET && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN)) {
    throw new Error("--apply needs CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and R2_MEDIA_BUCKET");
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

// Recursively list every file in a bucket (folders come back with id === null).
async function listAll(bucket, prefix = "") {
    const files = [];
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 1000, offset });
        if (error) throw new Error(`${bucket}/${prefix}: ${error.message}`);
        for (const item of data) {
            const full = prefix ? `${prefix}/${item.name}` : item.name;
            if (item.id === null) files.push(...(await listAll(bucket, full)));
            else files.push({ path: full, size: item.metadata?.size || 0, type: item.metadata?.mimetype || "application/octet-stream" });
        }
        if (data.length < 1000) return files;
    }
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

async function main() {
    const { data: buckets, error } = await supabase.storage.listBuckets();
    if (error) throw error;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "r2-media-"));
    let total = 0;

    for (const { name: bucket } of buckets) {
        const files = (await listAll(bucket)).filter((f) => !f.path.endsWith(".emptyFolderPlaceholder"));
        const size = files.reduce((s, f) => s + f.size, 0);
        total += size;
        console.log(`${bucket.padEnd(20)} ${String(files.length).padStart(5)} files  ${mb(size)}`);
        if (!apply) continue;

        // ponytail: one wrangler call per file, re-copies everything on re-run; fine for a one-off move of a few hundred files.
        for (const [i, f] of files.entries()) {
            const { data: blob, error: dlErr } = await supabase.storage.from(bucket).download(f.path);
            if (dlErr) throw new Error(`download ${bucket}/${f.path}: ${dlErr.message}`);
            const local = path.join(tmp, "file");
            fs.writeFileSync(local, Buffer.from(await blob.arrayBuffer()));
            const r = spawnSync("npx", ["--yes", "wrangler@4", "r2", "object", "put", `${R2_MEDIA_BUCKET}/${bucket}/${f.path}`,
                "--file", local, "--remote", "--content-type", f.type, "--cache-control", "public, max-age=31536000"], { stdio: "pipe" });
            if (r.status !== 0) throw new Error(`upload ${bucket}/${f.path}: ${r.stderr}`);
            console.log(`  [${i + 1}/${files.length}] ${f.path}`);
        }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(`${"TOTAL".padEnd(20)} ${mb(total)}${apply ? "  — copied to R2" : "  (dry run; add --apply to copy)"}`);
}

main().catch((e) => {
    console.error(e.message || e);
    process.exit(1);
});
