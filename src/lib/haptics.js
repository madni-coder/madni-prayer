// Tap haptic. Android: plugin vibrate(ms) at full default amplitude (the plugin's
// impactFeedback waveforms use amplitude 30-70/255, too faint to feel on most phones).
// iOS: UIImpactFeedbackGenerator via impactFeedback. Browser: Vibration API.
// The plugin returns { status: "error" } instead of throwing (e.g. missing capability),
// so check it and fall back to navigator.vibrate.
const MS = { light: 15, medium: 25, heavy: 40 };

export async function haptic(style = "light") {
    if (typeof window === "undefined") return;
    const ms = MS[style] ?? 25;
    const android = /Android/i.test(navigator.userAgent);
    try {
        if (window.__TAURI_INTERNALS__) {
            const h = await import("@tauri-apps/plugin-haptics");
            const res = android ? await h.vibrate(ms) : await h.impactFeedback(style);
            if (res?.status !== "error") return;
        }
    } catch (_) { /* fall through to web vibration */ }
    try {
        navigator.vibrate?.(ms);
    } catch (_) { /* non-essential */ }
}

