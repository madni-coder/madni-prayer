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

// Upcoming alerts for the enabled prayers: [{ id, at, key, name }].
function upcoming() {
    const on = readAnnounce();
    let city = null;
    try { city = JSON.parse(localStorage.getItem("prayer_saved_city")); } catch {}
    if (!city?.lat || !NAMES.some((k) => on[k])) return [];
    const out = [];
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
            if (at.getTime() > now) out.push({ id: IDS[d * NAMES.length + i], at: at.getTime(), key: k.toLowerCase(), name: k });
        }
    }
    return out;
}

// Reschedules everything from localStorage.
// Returns "ok" | "denied" (iOS / old Android build: notification permission off, so no sound).
export async function syncAnnouncements({ ask = false, toggled = false } = {}) {
    if (!isTauri()) return "ok";
    try {
        const n = await import("@choochmeque/tauri-plugin-notifications-api");
        const { platform } = await import("@tauri-apps/plugin-os");
        const ios = platform() === "ios";
        // iOS store builds <= 10.4.0 run `cancel` on the main thread and can deadlock at launch
        // (0x8BADF00D). On iOS, re-adding the same id replaces it, so cancel only when the user
        // changes the toggles, not on every launch.
        if (!ios || toggled) await n.cancel(IDS).catch(() => {});
        const items = upcoming();

        // Android 10.2.0+: native alarm plays the clip itself, no notification needed
        // (a quiet notification is shown only when the phone is on silent/DND).
        if (window.RhElan) {
            window.RhElan.schedule(JSON.stringify(items.map((x) => ({
                ...x, title: `${x.name} ka waqt`, body: `${x.name} ka waqt shuru ho gaya hai`,
            }))));
            if (ask && items.length && !(await n.isPermissionGranted())) await n.requestPermission().catch(() => {});
            return "ok";
        }

        // iOS (and older Android builds): a local notification carrying the voice clip.
        if (!items.length) return "ok";
        let granted = await n.isPermissionGranted();
        if (!granted && ask) granted = (await n.requestPermission()) === "granted";
        if (!granted) return "denied";

        if (!ios) {
            for (const k of new Set(items.map((x) => x.key))) {
                await n.createChannel({ id: `elan_${k}`, name: "Namaz Elan", sound: `elan_${k}`, importance: n.Importance.High, vibration: true });
            }
        }
        for (const x of items) {
            const snd = `elan_${x.key}`;
            await n.sendNotification({
                id: x.id,
                title: `${x.name} ka waqt`,
                body: `${x.name} ka waqt shuru ho gaya hai`,
                sound: ios ? `${snd}.caf` : snd,
                ...(ios ? {} : { channelId: snd }),
                schedule: n.Schedule.at(new Date(x.at), false, true),
            });
        }
        return "ok";
    } catch (e) {
        console.warn("[elan] schedule failed", e);
        return "ok";
    }
}
