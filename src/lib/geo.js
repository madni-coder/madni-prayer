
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
        // Low accuracy = Wi-Fi/cell (fast) but returns "Location unavailable" with no
        // internet; then fall back to the GPS chip, which works offline.
        // maximumAge: a fix up to 10 min old comes back instantly from the OS cache.
        let pos;
        try {
            pos = await getCurrentPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
        } catch (e) {
            if (String(e).includes("PERMISSION")) throw e;
            pos = await getCurrentPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 600000 });
        }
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
