
const withTimeout = (p, ms) =>
    Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("TIMEOUT")), ms))]);

// Android reports `location` as "prompt" when only Approximate (coarse) was granted,
// which re-opened the permission dialog on every launch. Coarse is enough for us.
const granted = (p) => p.location === "granted" || p.coarseLocation === "granted";
const ASKED = "geo_permission_asked";
const inTauri = () => typeof window !== "undefined" && !!window.__TAURI_INTERNALS__;

// Why a location lookup failed (`reason` on the thrown error); see locationHelp().
export const GEO_DENIED = "PERMISSION_DENIED", GEO_OFF = "LOCATION_OFF", GEO_UNAVAILABLE = "LOCATION_UNAVAILABLE";
const servicesOff = (e) => /services/i.test(String(e)); // plugin: "Location services are (not enabled|disabled)."

// Native Tauri geolocation (Android FusedLocationProvider / iOS CoreLocation).
// Returns null outside the app; in the app it throws Error(GEO_*).
// ask=false: never show the OS dialog, just use the permission if we already have it.
async function getNativeLocation(ask = true) {
    if (!inTauri()) return null;
    const { getCurrentPosition, requestPermissions, checkPermissions } = await import("@tauri-apps/plugin-geolocation");
    // `geolocation:default` grants nothing, and store builds before the capability fix don't
    // allow check_permissions at all (it rejects): then perm = null = unknown.
    const perm = await checkPermissions().catch((e) => {
        if (servicesOff(e)) throw new Error(GEO_OFF);
        return null;
    });
    if (!perm || !granted(perm)) {
        if (perm?.location === "denied") throw new Error(GEO_DENIED);
        if (ask) {
            try { localStorage.setItem(ASKED, "1"); } catch { }
            // Only shows a dialog if the user was never asked; otherwise just returns the state.
            const req = await requestPermissions(["location"]).catch((e) => {
                throw new Error(servicesOff(e) ? GEO_OFF : GEO_DENIED);
            });
            if (!granted(req)) throw new Error(GEO_DENIED);
        } else if (perm) {
            throw new Error(GEO_DENIED);
        } // unknown + quiet: just try below; without permission it fails, the user was asked before
    }
    // Android ignores `timeout` for getCurrentPosition (plugin docs), so an
    // offline request can hang forever; every attempt gets its own JS timeout.
    //  1. High accuracy (an OS fix ≤30 min old comes back instantly): Wi-Fi/cell
    //     when online, GPS chip when offline. Low accuracy is skipped: offline it
    //     only fails, after wasting seconds.
    //  2. Last fix the phone has from any app ≤24 h old: right city in practice.
    for (const [high, age, ms] of [[true, 18e5, 15000], [false, 864e5, 3000]]) {
        try {
            const pos = await withTimeout(getCurrentPosition({ enableHighAccuracy: high, timeout: ms, maximumAge: age }), ms);
            return { lat: pos.coords.latitude, lon: pos.coords.longitude };
        } catch (e) {
            console.warn("[geo] attempt failed", high, age, e);
            if (servicesOff(e)) throw new Error(GEO_OFF);
        }
    }
    throw new Error(GEO_UNAVAILABLE);
}

// Error shape the pages expect: { code: 1 = permission, 2 = off/unavailable, reason }.
const geoError = (e) => {
    const reason = [GEO_DENIED, GEO_OFF, GEO_UNAVAILABLE].includes(e?.message) ? e.message : GEO_UNAVAILABLE;
    console.warn("[geo] native failed", e);
    return { code: reason === GEO_DENIED ? 1 : 2, reason, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: reason };
};

function getBrowserLocation(options) {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject({ code: 2 });
        navigator.geolocation.getCurrentPosition(
            pos => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
            err => reject(err),
            options
        );
    });
}

// Use for automatic (non-tapped) lookups such as app launch: asks only the very first
// time, afterwards silently uses an existing permission and never re-prompts.
export const getLocationQuietly = () => {
    let asked = false;
    try { asked = !!localStorage.getItem(ASKED); } catch { }
    return getLocation({ ask: !asked });
};

export async function getLocation({ ask = true } = {}) {
    // Try native Tauri plugin first (fast on Android), fallback to browser
    // In the app never fall back to the browser API: it only shows WebKit's "localhost" popup.
    const native = await getNativeLocation(ask).catch((e) => { throw geoError(e); });
    if (native) return native;
    return getBrowserLocation({ timeout: 10000, maximumAge: 60000, enableHighAccuracy: false });
}

// In the Tauri app, route navigator.geolocation.getCurrentPosition through the native plugin so no
// page ever triggers WebKit's own "localhost" permission popup. Call once on app start.
export function installTauriGeolocationShim() {
    if (!inTauri() || !navigator.geolocation || navigator.geolocation.__rhShim) return;
    navigator.geolocation.getCurrentPosition = (ok, fail) => {
        getNativeLocation().then(
            (l) => ok({ coords: { latitude: l.lat, longitude: l.lon, accuracy: 50 }, timestamp: Date.now() }),
            (e) => fail && fail(geoError(e))
        );
    };
    navigator.geolocation.__rhShim = true;
}

// What the user has to do when a lookup failed; err = what getLocation / navigator.geolocation threw.
// Browser errors carry only `code` (1 denied, 2 unavailable, 3 timeout).
export function locationHelp(err) {
    const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
    const reason = err?.reason || (err?.code === 1 ? GEO_DENIED : GEO_UNAVAILABLE);
    if (reason === GEO_DENIED) return {
        title: "Location permission is off",
        steps: ios
            ? "Open Settings → Raahe Hidayat → Location → choose \"While Using the App\"."
            : "Open Settings → Apps → Raahe Hidayat → Permissions → Location → \"Allow only while using the app\".",
        settings: true,
    };
    if (reason === GEO_OFF) return {
        title: "Location (GPS) is turned off",
        steps: ios
            ? "Open Settings → Privacy & Security → Location Services and turn it on."
            : "Swipe down from the top of the screen and turn on Location.",
        settings: ios,
    };
    return { title: "Couldn't find your location", steps: "Make sure Location is on and try again, preferably near a window or outdoors." };
}

// Open this app's page in the phone's Settings (iOS). Returns false if it couldn't.
export async function openAppSettings() {
    try {
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl("app-settings:");
        return true;
    } catch (e) {
        console.warn("[geo] open settings failed", e);
        return false;
    }
}
