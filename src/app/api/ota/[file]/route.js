import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// The OTA manifest URL is baked into the store build
// (src-tauri/tauri.conf.json → plugins.hot-update.manifestUrl), so it points
// at this stable route. The real files live wherever OTA_BASE_URL says
// (Cloudflare R2), which can change any time without a store release.
// The app fetches these natively (Rust), so no CORS is involved.
const FILES = new Set(["manifest.json", "manifest.json.minisig"]);

export async function GET(_request, { params }) {
    const { file } = await params;
    const base = process.env.OTA_BASE_URL?.trim().replace(/\/+$/, "");
    if (!base || !FILES.has(file)) {
        return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.redirect(`${base}/${file}`, { status: 302, headers: { "Cache-Control": "no-store" } });
}
