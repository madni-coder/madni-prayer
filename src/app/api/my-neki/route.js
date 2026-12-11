import { NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";

export const dynamic = "force-dynamic";

// game_scores / neki_entries come from migrations that may not be on this DB yet (P2021 = table
// missing): answer null for them so durood/zikr still load and the app shows its on-device copy.
const unlessMissing = (query) => query.catch((e) => { if (e?.code === "P2021") return null; throw e; });

// GET ?userId=<User.id>&key=<mobile || email>: one user's durood, zikr, games and logged deeds for /myProfile.
// `key` is the identifier the tasbih/zikr pages submit with (user.mobile || user.email).
export async function GET(request) {
    try {
        const sp = new URL(request.url).searchParams;
        const userId = parseInt(sp.get("userId"), 10) || null;
        const key = sp.get("key")?.trim() || null;
        if (!userId && !key) return NextResponse.json({ error: "userId or key is required" }, { status: 400 });

        const [tasbih, zikr, games, deeds] = await Promise.all([
            key ? prisma.tasbihUser.findFirst({ where: { mobileNumber: key }, select: { count: true, weeklyCounts: true, history: true } }) : null,
            key ? prisma.zikr.findMany({
                where: { mobile: { equals: key, mode: "insensitive" } },
                select: { zikrTypes: true, zikrCounts: true, createdAt: true },
                orderBy: { createdAt: "desc" },
                take: 2000,
            }) : [],
            userId ? unlessMissing(prisma.gameScore.findMany({ where: { userId }, orderBy: { playedAt: "desc" }, take: 1000 })) : [],
            userId ? unlessMissing(prisma.nekiEntry.findMany({ where: { userId }, orderBy: { doneAt: "desc" }, take: 1000 })) : [],
        ]);

        return NextResponse.json({
            durood: {
                total: Number(tasbih?.count || 0),
                weekly: Number(tasbih?.weeklyCounts || 0),
                history: Array.isArray(tasbih?.history) ? tasbih.history : [],
            },
            zikr: zikr.map((z) => ({ type: z.zikrTypes?.[0] || "Zikr", count: z.zikrCounts, at: z.createdAt })),
            games: games && games.map((g) => ({ id: g.clientId, game: g.game, score: g.score, max: g.max, stats: g.stats, at: g.playedAt })),
            deeds: deeds && deeds.map((d) => ({ id: d.clientId, activity: d.activity, value: d.value, at: d.doneAt })),
        });
    } catch (error) {
        console.error("my-neki GET error:", error);
        return NextResponse.json({ error: "Failed to load your neki" }, { status: 500 });
    }
}

// POST { userId, games?: [{ id, game, score, max, stats, at }], deeds?: [{ id, activity, value, at }] }
// saves finished game rounds and logged deeds. Items already saved (same id) are skipped, so the
// device can safely re-send after a failure.
export async function POST(request) {
    try {
        const body = await request.json();
        const userId = parseInt(body?.userId, 10);
        const gameList = Array.isArray(body?.games) ? body.games.slice(0, 100) : [];
        const deedList = Array.isArray(body?.deeds) ? body.deeds.slice(0, 100) : [];
        if (!userId || (!gameList.length && !deedList.length)) return NextResponse.json({ error: "userId and games or deeds are required" }, { status: 400 });

        const toInt = (v) => Math.max(0, Math.min(1_000_000, Math.round(Number(v) || 0)));
        const when = (v) => { const at = new Date(v); return isNaN(at) || at > new Date() ? new Date() : at; };
        const okId = (id) => typeof id === "string" && id && id.length <= 64;

        const games = [];
        for (const g of gameList) {
            if (!okId(g?.id) || typeof g.game !== "string" || g.game.length > 40) continue;
            const stats = Array.isArray(g.stats) ? g.stats.slice(0, 20).map((s) => ({ label: String(s?.label ?? "").slice(0, 40), value: typeof s?.value === "string" ? s.value.slice(0, 20) : toInt(s?.value) })) : [];
            games.push({ clientId: g.id, userId, game: g.game, score: toInt(g.score), max: g.max == null ? null : toInt(g.max), stats, playedAt: when(g.at) });
        }
        const deeds = [];
        for (const d of deedList) {
            const activity = typeof d?.activity === "string" ? d.activity.trim().slice(0, 80) : "";
            if (!okId(d?.id) || !activity) continue;
            deeds.push({ clientId: d.id, userId, activity, value: typeof d.value === "string" ? d.value.trim().slice(0, 80) : "", doneAt: when(d.at) });
        }
        if (!games.length && !deeds.length) return NextResponse.json({ error: "Nothing valid to save" }, { status: 400 });

        await prisma.$transaction([
            ...(games.length ? [prisma.gameScore.createMany({ data: games, skipDuplicates: true })] : []),
            ...(deeds.length ? [prisma.nekiEntry.createMany({ data: deeds, skipDuplicates: true })] : []),
        ]);
        return NextResponse.json({ ok: true, ids: [...games, ...deeds].map((x) => x.clientId) });
    } catch (error) {
        console.error("my-neki POST error:", error);
        // unknown userId (P2003) / tables not migrated yet (P2021): the client keeps the items and retries later
        const status = error?.code === "P2003" ? 400 : error?.code === "P2021" ? 503 : 500;
        return NextResponse.json({ error: "Failed to save" }, { status });
    }
}
