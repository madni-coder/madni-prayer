// Light tap haptic: Tauri haptics plugin on device, Vibration API in browsers.
export async function haptic(style = "light") {
    if (typeof window === "undefined") return;
    try {
        if (window.__TAURI_INTERNALS__) {
            const { impactFeedback } = await import("@tauri-apps/plugin-haptics");
            await impactFeedback(style);
            return;
        }
    } catch (_) { /* fall through to web vibration */ }
    try {
        navigator.vibrate?.(style === "light" ? 10 : style === "heavy" ? 30 : 20);
    } catch (_) { /* non-essential */ }
}
