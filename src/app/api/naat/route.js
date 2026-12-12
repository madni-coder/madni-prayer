import { NextResponse } from "next/server";
import { Pool } from "pg";

export const dynamic = "force-dynamic";

// Read-only Neon role (adfreenaat). Pool survives warm serverless invocations.
const pool = (globalThis.__naatPool ??= new Pool({
    connectionString: process.env.NAAT_DATABASE_URL,
    max: 2,
}));

const LIST = "id, slug, title, poet, category";
const PAGE = 30;

// GET /api/naat                      -> { categories, featured, recent }
// GET /api/naat?slug=x               -> single kalaam with lyrics
// GET /api/naat?poets=1              -> [{ poet, count }]
// GET /api/naat?category=&poet=&q=&page=&all=1  -> { items, total }
export async function GET(request) {
    try {
        if (!process.env.NAAT_DATABASE_URL) throw new Error("NAAT_DATABASE_URL missing");
        const sp = new URL(request.url).searchParams;
        const q = (k) => (sp.get(k) || "").trim();

        if (q("slug")) {
            const { rows } = await pool.query(
                `SELECT ${LIST}, lyrics, lyrics_urdu, title_urdu, personality, created_at FROM kalaams WHERE slug = $1`,
                [q("slug")]
            );
            if (!rows[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
            return NextResponse.json(rows[0]);
        }

        if (sp.get("poets")) {
            const { rows } = await pool.query(
                `SELECT min(trim(poet)) AS poet, count(*)::int AS count FROM kalaams
                 WHERE coalesce(trim(poet), '') <> '' GROUP BY lower(trim(poet)) ORDER BY count DESC, poet`
            );
            return NextResponse.json(rows);
        }

        if (q("category") || q("poet") || q("q") || sp.get("all")) {
            const where = [];
            const args = [];
            if (q("category")) where.push(`lower(category) = lower($${args.push(q("category"))})`);
            if (q("poet")) where.push(`lower(trim(poet)) = lower($${args.push(q("poet"))})`);
            if (q("q")) {
                // word by word: every word must appear in title/poet/category/lyrics
                for (const word of q("q").split(/\s+/).slice(0, 8)) {
                    const p = `$${args.push(`%${word}%`)}`;
                    where.push(`(title ILIKE ${p} OR poet ILIKE ${p} OR category ILIKE ${p} OR lyrics ILIKE ${p})`);
                }
            }
            const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
            const offset = (Math.max(parseInt(sp.get("page")) || 1, 1) - 1) * PAGE;
            const [items, total] = await Promise.all([
                pool.query(`SELECT ${LIST} FROM kalaams ${w} ORDER BY created_at DESC, id LIMIT ${PAGE} OFFSET ${offset}`, args),
                pool.query(`SELECT count(*)::int AS n FROM kalaams ${w}`, args),
            ]);
            return NextResponse.json({ items: items.rows, total: total.rows[0].n });
        }

        const [categories, featured, recent] = await Promise.all([
            pool.query(`SELECT c.name, c.slug, c.icon, count(k.id)::int AS count FROM categories c
                        LEFT JOIN kalaams k ON lower(k.category) = lower(c.name) GROUP BY c.id ORDER BY count DESC`),
            pool.query(`SELECT ${LIST} FROM kalaams WHERE is_featured ORDER BY created_at DESC LIMIT 6`),
            pool.query(`SELECT ${LIST} FROM kalaams ORDER BY created_at DESC, id LIMIT 12`),
        ]);
        return NextResponse.json({ categories: categories.rows, featured: featured.rows, recent: recent.rows });
    } catch (e) {
        console.error("naat api:", e);
        return NextResponse.json({ error: "Failed to load naat data" }, { status: 500 });
    }
}
