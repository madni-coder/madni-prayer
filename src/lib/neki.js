// "Meri Nekiyaan" (/myProfile dashboard): game-round + deed storage and the numbers behind the dashboard.
// Finished game rounds (`games_history`) and deeds the user adds (`neki_deeds`) are kept on the device;
// a logged-in user's are also sent to /api/my-neki. A guest's never leave the device.
// Self-check: node scripts/check-neki.mjs
import apiClient from "./apiClient.js";

const GAMES_KEY = "games_history";
const DEEDS_KEY = "neki_deeds";
const MAX_LOCAL = 300;

// Choices in the "Neki" section's add form, most common first (the first 20 show before "More"),
// each with the example shown in its "How much?" box. "Others" / own text gets DEFAULT_DEED_HINT.
export const DEED_HINTS = {
    "Namaz": "5 times",
    "Namaz with Jamaat": "Fajr, Isha",
    "Fajr on time": "Yes, at 5:15 am",
    "Tahajjud": "4 rakat",
    "Nafl Namaz": "2 rakat",
    "Roza": "1 day",
    "Quran Tilawat": "2 pages",
    "Sadqa": "₹100",
    "Zakat": "₹2,500",
    "Dua": "For parents",
    "Istighfar": "100 times",
    "Helping someone": "Carried groceries",
    "Feeding the poor": "3 people",
    "Serving parents": "Pressed their feet",
    "Visiting the sick": "Visited uncle",
    "Silah Rehmi (family ties)": "Called my aunt",
    "Masjid service": "Cleaned the wuzu area",
    "Learning Deen": "30 minutes",
    "Teaching Deen": "Taught 2 kids",
    "Smiling at someone": "5 people",
    "Ishraq": "2 rakat",
    "Chasht": "4 rakat",
    "Taraweeh": "20 rakat",
    "Nafl Roza": "Monday",
    "Surah Yaseen": "1 time",
    "Surah Mulk": "Before sleeping",
    "Surah Kahf (Friday)": "Full surah",
    "Memorising Quran": "5 ayat",
    "Helping a neighbour": "Fixed their fan",
    "Caring for an orphan": "Bought school books",
    "Giving water": "10 people",
    "Giving a gift": "Sweets to a friend",
    "Saying Salaam first": "10 people",
    "Kind words": "Thanked the shopkeeper",
    "Forgiving someone": "Forgave my brother",
    "Removing harm from the path": "Moved a stone",
    "Attending a Janazah": "1 janazah",
    "Visiting graves (Ziyarat)": "Dargah visit",
    "Wudu before sleeping": "Yes",
    "Following a Sunnah": "Ate with right hand",
    "Patience (Sabr)": "Stayed calm in anger",
    "Gratitude (Shukr)": "Said Alhamdulillah",
    "Lowering the gaze": "All day",
    "Keeping a promise": "Returned a loan",
};
export const DEED_OPTIONS = Object.keys(DEED_HINTS);
export const DEFAULT_DEED_HINT = "1 time";

export const GAME_TITLES = {
    voice: "Zikr Bolo",
    bubbles: "Tasbeeh Bubbles",
    stars: "Sitaron ki Raat",
    rhythm: "Tasbih-e-Fatima",
    madinah: "Safar-e-Madinah",
};

// Same heading the result screen shows after a round (games/page.js Result).
export const scoreLabel = (game, max) => (game === "voice" ? "Points" : max != null ? "Your Score" : "Zikr Count");

export function currentUser() {
    try { return JSON.parse(localStorage.getItem("userData")) || null; } catch { return null; }
}

// Same identifier the tasbih/zikr pages submit with.
export const userKey = (u) => u?.mobile || u?.email || null;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const readList = (key) => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
const saveList = (key, list) => { try { localStorage.setItem(key, JSON.stringify(list.slice(0, MAX_LOCAL))); } catch { } };
export const localGames = () => readList(GAMES_KEY);
export const localDeeds = () => readList(DEEDS_KEY);

function queue(key, items) {
    const u = currentUser();
    const at = new Date().toISOString();
    const added = items.map((item) => ({ ...item, id: newId(), at, userId: u?.id ?? null, synced: false }));
    saveList(key, [...added.reverse(), ...readList(key)]);
    if (u?.id) syncPending().catch(() => { });
}

export function recordGame(game, score, max, stats) {
    queue(GAMES_KEY, [{ game, score: Number(score) || 0, max: max ?? null, stats: stats || [] }]);
}

// deeds = [{ activity, value }]: saved together, sent in one request.
export function addDeeds(deeds) {
    queue(DEEDS_KEY, deeds.map((d) => ({ activity: String(d.activity).trim().slice(0, 80), value: String(d.value || "").trim().slice(0, 80) })));
}

// Sends this user's unsent rounds and deeds in one request. Failure just leaves them for the next try.
// Calls while one is in flight share it instead of re-sending the same items.
let syncing = null;
export function syncPending() {
    return (syncing ||= sendPending().finally(() => { syncing = null; }));
}

async function sendPending() {
    const u = currentUser();
    if (!u?.id) return;
    const pending = (key) => readList(key).filter((x) => x.userId === u.id && !x.synced);
    const games = pending(GAMES_KEY), deeds = pending(DEEDS_KEY);
    if (!games.length && !deeds.length) return;
    const { data } = await apiClient.post("/api/my-neki", {
        userId: u.id,
        games: games.map(({ id, game, score, max, stats, at }) => ({ id, game, score, max, stats, at })),
        deeds: deeds.map(({ id, activity, value, at }) => ({ id, activity, value, at })),
    });
    const done = new Set(data?.ids || []);
    for (const key of [GAMES_KEY, DEEDS_KEY]) saveList(key, readList(key).map((x) => (done.has(x.id) ? { ...x, synced: true } : x)));
}

// sync: first send this device's unsent items (off for the admin viewing someone else).
export async function fetchNeki(u, { sync = true } = {}) {
    if (sync) await syncPending().catch(() => { });
    const key = userKey(u);
    try {
        const { data } = await apiClient.get("/api/my-neki", { params: { userId: u.id, key } });
        return data;
    } catch (e) {
        if (e?.response?.status !== 404) throw e;
        // ponytail: the API this app talks to has no /api/my-neki yet (not deployed) → read the old
        // all-users endpoints and filter here. Delete once /api/my-neki is live.
        const [t, z] = await Promise.all([apiClient.get("/api/api-tasbihUsers"), apiClient.get("/api/api-zikr")]);
        const me = (t.data?.data || []).find((r) => key && r["mobile number"] === key);
        const k = String(key || "").toLowerCase();
        return {
            durood: { total: Number(me?.["Tasbih Counts"] || 0), weekly: Number(me?.["weekly counts"] || 0), history: me?.history || [] },
            zikr: (Array.isArray(z.data) ? z.data : [])
                .filter((r) => k && String(r.mobile || "").toLowerCase() === k)
                .map((r) => ({ type: r.zikrTypes?.[0] || "Zikr", count: r.zikrCounts, at: r.createdAt })),
            games: null, // unknown → the dashboard shows the device's rounds/deeds
            deeds: null,
        };
    }
}

// Durood history entries: new ones carry `at` (ISO); older ones only a device-locale date string
// ("22/06/2026", "6/24/2026", "2026/6/24").
export function entryDate(h, now = new Date()) {
    if (h?.at) {
        const d = new Date(h.at);
        if (!isNaN(d)) return d;
    }
    const m = String(h?.date || "").match(/(\d+)\D+(\d+)\D+(\d+)/);
    if (!m) return null;
    if (m[1].length === 4) return new Date(+m[1], +m[2] - 1, +m[3]);
    const [a, b] = [+m[1], +m[2]];
    let y = +m[3];
    if (y < 100) y += 2000;
    // ponytail: "5/6/2026" is ambiguous; read it as day/month (India) unless that lands in the future.
    const dm = new Date(y, b - 1, a), md = new Date(y, a - 1, b);
    if (a > 12) return dm;
    if (b > 12) return md;
    return dm > now ? md : dm;
}

export const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The dashboard's copy of the server data. Fetched once, then only replaced by Refresh;
// a durood/zikr submit adds its entry here right away (addToNekiCache) so no refresh is needed.
export const NEKI_CACHE_KEY = "neki_cache"; // { userId, data, at }

export function addToNekiCache(kind, item) {
    try {
        const c = JSON.parse(localStorage.getItem(NEKI_CACHE_KEY));
        if (!c?.data || c.userId !== currentUser()?.id) return; // not loaded yet → first open fetches it anyway
        if (kind === "durood") {
            const d = (c.data.durood ||= { total: 0, history: [] });
            d.history = [item, ...(d.history || [])];
            d.total = (Number(d.total) || 0) + (Number(item.count) || 0);
        } else if (kind === "zikr") {
            c.data.zikr = [item, ...(c.data.zikr || [])];
        }
        localStorage.setItem(NEKI_CACHE_KEY, JSON.stringify(c));
    } catch { }
}

const groupSum = (list) => {
    const m = {};
    for (const x of list) m[x.type] = (m[x.type] || 0) + x.count;
    return Object.entries(m).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
};

// server = /api/my-neki response; local = { games: localGames(), deeds: localDeeds() }; user = userData.
// → { days, durood, zikr, games, deeds }, each section with today / week[7] / total and its own lists.
export function buildNeki(server, local, user, now = new Date()) {
    const days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
        return { key: dayKey(d), day: DAY_NAMES[d.getDay()], date: `${d.getDate()} ${MONTHS[d.getMonth()]}`, isToday: i === 6 };
    });
    const idx = Object.fromEntries(days.map((d, i) => [d.key, i]));
    const todayKey = days[6].key;
    const isToday = (at) => at && dayKey(at) === todayKey;
    const weekOf = (list, value) => {
        const w = Array(7).fill(0);
        for (const x of list) {
            const i = x.at ? idx[dayKey(x.at)] : undefined;
            if (i !== undefined) w[i] += value(x);
        }
        return w;
    };
    const byNewest = (a, b) => (b.at || 0) - (a.at || 0);

    const dEntries = (server?.durood?.history || []).map((h) => ({ count: Number(h.count) || 0, at: entryDate(h, now) })).sort(byNewest);
    const dWeek = weekOf(dEntries, (x) => x.count);

    const zEntries = (server?.zikr || []).map((z) => ({ type: z.type, count: Number(z.count) || 0, at: z.at ? new Date(z.at) : null })).sort(byNewest);
    const zWeek = weekOf(zEntries, (x) => x.count);

    // Server items + this user's items the server doesn't have yet (or all of them if it didn't answer).
    const merge = (fromServer, fromDevice) => {
        const ids = new Set((fromServer || []).map((x) => x.id));
        return [...(fromServer || []), ...(fromDevice || []).filter((x) => user?.id != null && x.userId === user.id && !ids.has(x.id))];
    };
    const rounds = merge(server?.games, local.games)
        .map((g) => ({
            game: g.game, title: GAME_TITLES[g.game] || g.game, label: scoreLabel(g.game, g.max ?? null),
            score: Number(g.score) || 0, max: g.max ?? null, stats: Array.isArray(g.stats) ? g.stats : [], at: g.at ? new Date(g.at) : null,
        }))
        .sort(byNewest);
    const perGame = {};
    for (const r of rounds) {
        const p = (perGame[r.game] ||= { game: r.game, title: r.title, plays: 0, best: 0, max: r.max, last: r.at });
        p.plays++;
        p.best = Math.max(p.best, r.score);
    }
    const gWeek = weekOf(rounds, () => 1);

    const deeds = merge(server?.deeds, local.deeds)
        .map((d) => ({ activity: d.activity, value: d.value || "", at: d.at ? new Date(d.at) : null }))
        .sort(byNewest);
    const nWeek = weekOf(deeds, () => 1);

    return {
        days,
        durood: { today: dWeek[6], week: dWeek, total: Number(server?.durood?.total) || 0, entries: dEntries },
        zikr: {
            today: zWeek[6], week: zWeek, total: zEntries.reduce((a, x) => a + x.count, 0),
            todayTypes: groupSum(zEntries.filter((x) => isToday(x.at))),
            allTypes: groupSum(zEntries),
        },
        games: {
            today: gWeek[6], week: gWeek, total: rounds.length,
            todayRounds: rounds.filter((r) => isToday(r.at)),
            earlierRounds: rounds.filter((r) => !isToday(r.at)).slice(0, 10),
            perGame: Object.values(perGame).sort((a, b) => b.plays - a.plays),
        },
        deeds: {
            today: nWeek[6], week: nWeek, total: deeds.length,
            todayEntries: deeds.filter((d) => isToday(d.at)),
            earlierEntries: deeds.filter((d) => !isToday(d.at)).slice(0, 15),
            perActivity: groupSum(deeds.map((d) => ({ type: d.activity, count: 1 }))),
        },
    };
}
