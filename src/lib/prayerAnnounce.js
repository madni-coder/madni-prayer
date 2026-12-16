// "Namaz ka waqt shuru ho gaya hai" voice alerts. Scheduled as native local
// notifications whose sound is a bundled voice clip, so they play with the app closed:
// Android res/raw/elan_<k>.mp3 (via a channel per prayer), iOS Sounds/elan_<k>.caf.
// In a plain browser the page plays public/elan/<k>.mp3 itself while it is open.
import { getTimings } from "./prayerTimes";

// UI name → getTimings key. Sun Rise is not a namaz, so it has no alert.
export const ANNOUNCE_PRAYERS = { Fajr: "Fajr", Zuhr: "Dhuhr", Asr: "Asr", Maghrib: "Maghrib", Isha: "Isha" };
const NAMES = Object.keys(ANNOUNCE_PRAYERS);
const KEY = "prayer_announce";
// iOS keeps at most 64 pending local notifications: 12 days × 5 = 60.
// Re-synced on every app launch/resume, so it only runs dry if the app isn't opened for 12 days.
const DAYS = 12;
const IDS = Array.from({ length: DAYS * NAMES.length }, (_, i) => 7100 + i);
const MUTED = new Set([0, 1, 2, "None", "Min", "Low"]); // Android channel importance with no sound

export const isTauri = () => typeof window !== "undefined" && !!window.__TAURI_INTERNALS__;

export function readAnnounce() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export function saveAnnounce(on) {
    localStorage.setItem(KEY, JSON.stringify(on));
}

export function playAnnounce(name) {
    try { new Audio(`/elan/${name.toLowerCase()}.mp3`).play().catch(() => {}); } catch {}
}

// Reschedules everything from localStorage.
// Returns "ok" | "denied" (notification permission off) | "muted" (user silenced a channel in Android settings).
export async function syncAnnouncements({ ask = false } = {}) {
    if (!isTauri()) return "ok";
    try {
        const n = await import("@choochmeque/tauri-plugin-notifications-api");
        await n.cancel(IDS).catch(() => {});

        const on = readAnnounce();
        const enabled = NAMES.filter((k) => on[k]);
        let city = null;
        try { city = JSON.parse(localStorage.getItem("prayer_saved_city")); } catch {}
        if (!enabled.length || !city?.lat) return "ok";

        let granted = await n.isPermissionGranted();
        if (!granted && ask) granted = (await n.requestPermission()) === "granted";
        if (!granted) return "denied";

        const { platform } = await import("@tauri-apps/plugin-os");
        const ios = platform() === "ios";
        let status = "ok";
        if (!ios) {
            // Android 8+ takes the sound from the channel (fixed once created).
            for (const k of enabled) {
                await n.createChannel({
                    id: `elan_${k.toLowerCase()}`,
                    name: `${k} Elan`,
                    sound: `elan_${k.toLowerCase()}`,
                    importance: n.Importance.High,
                    vibration: true,
                });
            }
            const chans = await n.channels().catch(() => []);
            if (chans.some((c) => enabled.some((k) => c.id === `elan_${k.toLowerCase()}`) && MUTED.has(c.importance))) {
                status = "muted";
            }
        }

        const now = Date.now();
        for (let d = 0; d < DAYS; d++) {
            const day = new Date();
            day.setDate(day.getDate() + d);
            const t = getTimings(city.lat, city.lon, day);
            for (const [i, k] of NAMES.entries()) {
                if (!on[k]) continue;
                const [hh, mm] = t[ANNOUNCE_PRAYERS[k]].split(":").map(Number);
                const at = new Date(day);
                at.setHours(hh, mm, 0, 0);
                if (at.getTime() <= now) continue;
                const id = `elan_${k.toLowerCase()}`;
                await n.sendNotification({
                    id: IDS[d * NAMES.length + i],
                    title: `${k} ka waqt`,
                    body: `${k} ka waqt shuru ho gaya hai`,
                    sound: ios ? `${id}.caf` : id,
                    ...(ios ? {} : { channelId: id }),
                    schedule: n.Schedule.at(at, false, true),
                });
            }
        }
        return status;
    } catch (e) {
        console.warn("[elan] schedule failed", e);
        return "ok";
    }
}
