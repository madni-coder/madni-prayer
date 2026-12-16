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

// Short "tick" click, synthesised with WebAudio (no asset file, works offline and in the WebView).
let tickCtx;
export function tickSound() {
    if (typeof window === "undefined") return;
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        tickCtx ||= new AC();
        if (tickCtx.state !== "running") tickCtx.resume(); // iOS keeps it suspended until a tap
        const t = tickCtx.currentTime;
        const osc = tickCtx.createOscillator();
        const gain = tickCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(1800, t);
        osc.frequency.exponentialRampToValueAtTime(900, t + 0.03);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.18, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        osc.connect(gain).connect(tickCtx.destination);
        osc.start(t);
        osc.stop(t + 0.06);
    } catch (_) { /* sound is optional */ }
}
