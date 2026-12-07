
const withTimeout = (p, ms) =>
    Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("TIMEOUT")), ms))]);

// Helper: use Tauri native geolocation (fast, FusedLocationProvider) when available,
// otherwise fall back to browser navigator.geolocation
async function getNativeLocation() {
    try {
        const { getCurrentPosition, requestPermissions, checkPermissions } = await import("@tauri-apps/plugin-geolocation");
        // Request permissions first
        const perm = await checkPermissions();
        if (perm.location === "denied") {
            throw new Error("PERMISSION_DENIED");
        }
        if (perm.location !== "granted") {
            const req = await requestPermissions(["location"]);
            if (req.location !== "granted") throw new Error("PERMISSION_DENIED");
        }
        // Android ignores `timeout` for getCurrentPosition (plugin docs), so an
        // offline request can hang forever; every attempt gets its own JS timeout.
        //  1. Wi-Fi/cell, or an OS fix ≤10 min old: fast, but fails with no internet.
        //  2. GPS chip: works offline, slow indoors.
        //  3. Last fix the phone has from any app ≤24 h old: right city in practice.
        let pos;
        for (const [high, age, ms] of [[false, 6e5, 8000], [true, 6e5, 20000], [false, 864e5, 5000]]) {
            try {
                pos = await withTimeout(getCurrentPosition({ enableHighAccuracy: high, timeout: ms, maximumAge: age }), ms);
                break;
            } catch (e) {
                if (String(e).includes("PERMISSION")) throw e;
                console.warn("[geo] attempt failed", high, age, e);
            }
        }
        if (!pos) throw new Error("LOCATION_UNAVAILABLE");
        return { lat: pos.coords.latitude, lon: pos.coords.longitude };
    } catch (e) {
        console.warn("[geo] native failed", e);
        // Not in Tauri or plugin unavailable — fall back to browser API
        return null;
    }
}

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

export async function getLocation() {
    // Try native Tauri plugin first (fast on Android), fallback to browser
    const native = await getNativeLocation();
    if (native) return native;
    return getBrowserLocation({ timeout: 10000, maximumAge: 60000, enableHighAccuracy: false });
}
