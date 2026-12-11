// Self-check for src/lib/neki.js (legacy date parsing + dashboard numbers):
//   node scripts/check-neki.mjs
import assert from "node:assert";

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
const { entryDate, buildNeki, dayKey } = await import("../src/lib/neki.js");

const now = new Date(2026, 11, 11, 18, 0); // 11 Dec 2026
const ymd = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
assert.equal(ymd(entryDate({ date: "22/06/2026" }, now)), "2026-6-22");
assert.equal(ymd(entryDate({ date: "6/24/2026" }, now)), "2026-6-24");
assert.equal(ymd(entryDate({ date: "2026/6/24" }, now)), "2026-6-24");
assert.equal(ymd(entryDate({ date: "5/6/2026" }, now)), "2026-6-5"); // day/month by default
assert.equal(ymd(entryDate({ date: "11/12/2026" }, now)), "2026-12-11"); // today, not 12 Nov
assert.equal(ymd(entryDate({ date: "12/11/2026" }, now)), "2026-11-12"); // 12 Dec is in the future → month/day
assert.equal(ymd(entryDate({ at: "2026-12-10T10:00:00", date: "garbage" }, now)), "2026-12-10");
assert.equal(entryDate({ date: "" }, now), null);

const server = {
    durood: { total: 5000, history: [{ count: 100, date: "11/12/2026" }, { count: 40, at: "2026-12-11T08:00:00" }, { count: 7, date: "10/12/2026" }, { count: 9, date: "1/1/2025" }] },
    zikr: [{ type: "SubhanAllah", count: 33, at: "2026-12-11T09:00:00" }, { type: "Astaghfirullah", count: 100, at: "2026-12-05T09:00:00" }, { type: "SubhanAllah", count: 10, at: "2026-12-09T09:00:00" }],
    games: [{ id: "a", game: "bubbles", score: 12, at: "2026-12-11T07:00:00" }],
};
const local = [
    { id: "a", game: "bubbles", score: 12, at: "2026-12-11T07:00:00", userId: 20, synced: true }, // already on server
    { id: "b", game: "rhythm", score: 80, max: 300, at: "2026-12-11T08:00:00", userId: 20, synced: false },
    { id: "c", game: "stars", score: 5, at: "2026-12-11T08:00:00", userId: null }, // guest, not shown
];
server.deeds = [{ id: "d1", activity: "Namaz", value: "5 times", at: "2026-12-11T05:00:00" }, { id: "d2", activity: "Roza", value: "1", at: "2026-12-08T05:00:00" }];
const deeds = [
    { id: "d1", activity: "Namaz", value: "5 times", at: "2026-12-11T05:00:00", userId: 20, synced: true },
    { id: "d3", activity: "Namaz", value: "Fajr", at: "2026-12-11T06:00:00", userId: 20, synced: false },
    { id: "d4", activity: "Sadqa", value: "₹50", at: "2026-12-11T06:00:00", userId: null },
];
const n = buildNeki(server, { games: local, deeds }, { id: 20 }, now);
assert.deepEqual([n.deeds.today, n.deeds.total], [2, 3]);
assert.deepEqual(n.deeds.week, [0, 0, 0, 1, 0, 0, 2]);
assert.deepEqual(n.deeds.perActivity.map((a) => [a.type, a.count]), [["Namaz", 2], ["Roza", 1]]);
assert.equal(n.deeds.todayEntries[0].value, "Fajr"); // newest first
assert.deepEqual([n.durood.today, n.zikr.today, n.games.today], [140, 33, 2]);
assert.deepEqual(n.durood.week, [0, 0, 0, 0, 0, 7, 140]);
assert.deepEqual(n.zikr.week, [100, 0, 0, 0, 10, 0, 33]);
assert.deepEqual([n.durood.total, n.zikr.total, n.games.total], [5000, 143, 2]);
assert.deepEqual(n.zikr.allTypes.map((z) => [z.type, z.count]), [["Astaghfirullah", 100], ["SubhanAllah", 43]]);
assert.deepEqual(n.zikr.todayTypes.map((z) => [z.type, z.count]), [["SubhanAllah", 33]]);
assert.equal(n.durood.entries[0].count, 40); // newest first
assert.deepEqual(n.days[6], { key: dayKey(now), day: "Fri", date: "11 Dec", isToday: true });
assert.equal(n.days[0].date, "5 Dec");
assert.equal(n.games.perGame.find((g) => g.game === "rhythm").best, 80);
assert.equal(n.games.todayRounds.length, 2);
assert.equal(n.games.todayRounds.find((r) => r.game === "rhythm").label, "Your Score");
assert.equal(n.games.todayRounds.find((r) => r.game === "bubbles").label, "Zikr Count");

// API didn't answer for games → this user's device rounds only
assert.equal(buildNeki({ ...server, games: null }, { games: local, deeds: [] }, { id: 20 }, now).games.total, 2);

// a submit updates the cached copy without a refresh
const { addToNekiCache, NEKI_CACHE_KEY } = await import("../src/lib/neki.js");
localStorage.setItem("userData", JSON.stringify({ id: 20 }));
localStorage.setItem(NEKI_CACHE_KEY, JSON.stringify({ userId: 20, data: { durood: { total: 10, history: [] }, zikr: [] } }));
addToNekiCache("durood", { count: 33, at: now.toISOString() });
addToNekiCache("zikr", { type: "Surah Mulk", count: 1, at: now.toISOString() });
const c = JSON.parse(localStorage.getItem(NEKI_CACHE_KEY));
assert.equal(c.data.durood.total, 43);
assert.equal(c.data.zikr[0].type, "Surah Mulk");
const { DEED_OPTIONS, DEED_HINTS } = await import("../src/lib/neki.js");
assert.ok(DEED_OPTIONS.length > 20 && DEED_OPTIONS.every((o) => DEED_HINTS[o])); // every deed has its own example
// several deeds → one POST; overlapping syncs share it; synced items are marked
const { default: apiClient } = await import("../src/lib/apiClient.js");
const { addDeeds, syncPending, localDeeds } = await import("../src/lib/neki.js");
let posts = 0;
apiClient.post = async (url, body) => { posts++; await new Promise((r) => setTimeout(r, 20)); return { data: { ids: [...body.games, ...body.deeds].map((x) => x.id) } }; };
addDeeds([{ activity: "Namaz", value: "5 times" }, { activity: "Roza", value: "1 day" }, { activity: "Sadqa", value: "₹100" }]);
await Promise.all([syncPending(), syncPending()]);
assert.equal(posts, 1);
assert.ok(localDeeds().filter((d) => d.userId === 20).every((d) => d.synced));
await syncPending();
assert.equal(posts, 1); // nothing left to send
console.log("neki ok");
