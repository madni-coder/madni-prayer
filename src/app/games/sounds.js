// Tap sounds synthesised with WebAudio: no asset files, so they work offline and ship via OTA.
let ctx;
const MUTE_KEY = "gamesMuted";
let muted;

export const isMuted = () => (muted ??= localStorage.getItem(MUTE_KEY) === "1");
export const setMuted = (m) => {
    muted = m;
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
};

// Call from a tap: sounds fired later by the mic aren't a user gesture, so iOS would keep them silent.
export const unlockSound = () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx ||= new AC();
    ctx.resume().catch(() => {});
};

// One sine note gliding from `from` Hz to `to` Hz, fading out over `dur` seconds.
function note(from, to, dur, vol, delay = 0) {
    if (isMuted()) return;
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx ||= new AC();
        if (ctx.state !== "running") ctx.resume(); // iOS suspends it until a tap / after backgrounding
        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.setValueAtTime(from, t);
        osc.frequency.exponentialRampToValueAtTime(to, t + dur);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur);
    } catch {
        // sound is optional
    }
}

// Soft two-note chime, same on every bubble (a lower sibling of the star sound)
export const bubbleSound = () => {
    note(880, 880, 0.25, 0.18);
    note(1319, 1319, 0.4, 0.14, 0.07);
};

// Sparkly two-note chime
export const starSound = () => {
    note(1319, 1319, 0.25, 0.15);
    note(1976, 1976, 0.4, 0.12, 0.07);
};

// Zikr Bolo: a warm rising three-note chime when right...
export const correctSound = () => {
    note(659, 659, 0.18, 0.14);
    note(831, 831, 0.2, 0.14, 0.07);
    note(988, 988, 0.45, 0.14, 0.14);
};

// ...and a soft, low "uh-oh" when wrong. Deliberately gentle, not an alarm.
export const wrongSound = () => {
    note(330, 300, 0.12, 0.12);
    note(262, 235, 0.18, 0.12, 0.11);
};
