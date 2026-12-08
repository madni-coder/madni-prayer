// Voice zikr detection. Self-check: node scripts/check-zikr-voice.mjs
//
// Engine: in the Tauri app → tauri-plugin-stt (Android SpeechRecognizer = Google's recognizer,
// iOS SFSpeechRecognizer), because Android WebView has no SpeechRecognition. In the browser →
// Web Speech API (Chrome uses Google's recognizer too).

export const ZIKR_KINDS = ["subhanallah", "alhamdulillah", "allahuakbar"];

// Strip tashkeel/spaces/punctuation and fold Arabic/Urdu letter variants, so
// "سُبْحَانَ اللَّهِ", "Subhan Allah" and "सुब्हान अल्लाह" all reduce to one comparable run.
export function normalize(s) {
    return String(s || "")
        .toLowerCase()
        .replace(/[ً-ٰٟـ]/g, "")
        .replace(/[أإآٱ]/g, "ا")
        .replace(/[ہۃة]/g, "ه")
        .replace(/ک/g, "ك")
        .replace(/[یى]/g, "ي")
        .replace(/[^\p{L}\p{M}]/gu, "");
}

// One distinctive stem per zikr, in Latin / Arabic+Urdu / Devanagari (whatever the
// recognizer's language writes). Group index = ZIKR_KINDS index.
const ZIKR_RE = /(s[ou]b?h?aa?n|سبحان|सु(?:भ|ब्?ह)ा?न)|(h[au]md|الحمد|हम्?द)|([ae][ck]+h?b[ae]?r|اكبر|अक्?बर)/gu;

/** Zikr kinds (indexes into ZIKR_KINDS) in the order they were spoken. */
export function matchZikr(text) {
    return [...normalize(text).matchAll(ZIKR_RE)].map((m) => (m[1] ? 0 : m[2] ? 1 : 2));
}

// Recognizers re-send the growing transcript of the current utterance ("subhanallah",
// "subhanallah subhanallah", ...). Count only what's new per utterance key; a later
// partial that shrinks (revision) never subtracts.
export function createCounter(onZikr) {
    const seen = new Map();
    return {
        feed(key, text) {
            const kinds = matchZikr(text);
            const prev = seen.get(key) || 0;
            if (kinds.length > prev) {
                seen.set(key, kinds.length);
                kinds.slice(prev).forEach(onZikr);
            }
            return kinds.length;
        },
        reset: () => seen.clear(),
    };
}

export const voiceSupported = () =>
    typeof window !== "undefined" && !!(window.__TAURI_INTERNALS__ || window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * Start continuous listening. onZikr(kind) per detected zikr; onText(text) shows speech that
 * wasn't recognised as zikr yet ("" once it was, so an old zikr never lingers on screen).
 * Resolves to stop(). Throws { message } if the mic/permission/engine isn't available.
 */
// One recognizer language for everyone: Arabic transcribes these Arabic phrases most reliably,
// and the matcher also accepts Latin/Urdu/Hindi spellings. Change here if a device hears badly.
const LANG = "ar-SA";

export async function startListening({ lang = LANG, onZikr, onText }) {
    const counter = createCounter(onZikr);
    return window.__TAURI_INTERNALS__ ? startNative(lang, counter, onText) : startWeb(lang, counter, onText);
}

async function startNative(lang, counter, onText) {
    let stt;
    try {
        stt = await import("tauri-plugin-stt-api");
        const avail = await stt.isAvailable();
        if (!avail.available) throw new Error(avail.reason || "Speech recognition not available");
    } catch (e) {
        // Older app binaries don't have the plugin (an OTA bundle can still reach them).
        throw new Error(/not found|unknown|plugin/i.test(String(e?.message || e)) ? "Voice game ke liye app update karein" : e?.message || "Voice not available");
    }
    const perm = await stt.requestPermission();
    if (perm.microphone !== "granted") throw new Error("Microphone permission dijiye");

    let seg = 0;
    let running = true;
    let restartT;
    const config = { language: lang, interimResults: true, continuous: true };
    const unlisten = await Promise.all([
        stt.onResult((r) => {
            const n = counter.feed(seg, r.transcript);
            onText?.(n ? "" : r.transcript);
            if (r.isFinal) seg++;
        }),
        // The plugin restarts itself in continuous mode, but gives up after repeated
        // errors (silence) and goes idle — restart it ourselves while the game is on.
        // New utterance starts on "listening" ("processing" arrives before the final result).
        stt.onStateChange((s) => {
            if (s.state === "listening") seg++;
            clearTimeout(restartT);
            if (running && s.state === "idle") restartT = setTimeout(() => running && stt.startListening(config).catch(() => {}), 600);
        }),
    ]);
    await stt.startListening(config);
    return () => {
        running = false;
        clearTimeout(restartT);
        stt.stopListening().catch(() => {});
        unlisten.forEach((u) => (typeof u === "function" ? u() : u?.unregister?.()));
    };
}

function startWeb(lang, counter, onText) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) throw new Error("Is browser me voice support nahi hai — Chrome ya Raahe Hidayat app use karein");
    let running = true;
    let session = 0;
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    // Android Chrome's continuous mode repeats earlier text in every result (double counts),
    // so there we run one utterance per session and restart on end.
    rec.continuous = !/Android/i.test(navigator.userAgent);
    rec.onresult = (e) => {
        let n = 0;
        let text = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
            // Take whichever alternative contains the most zikr (accents vary).
            const alts = [...e.results[i]].map((a) => a.transcript);
            text = alts.reduce((best, t) => (matchZikr(t).length > matchZikr(best).length ? t : best), alts[0]);
            n = counter.feed(`${session}:${i}`, text);
        }
        onText?.(n ? "" : text);
    };
    rec.onend = () => {
        if (!running) return;
        session++;
        try { rec.start(); } catch { /* already started */ }
    };

    return new Promise((resolve, reject) => {
        rec.onstart = () => resolve(() => { running = false; rec.abort(); });
        rec.onerror = (e) => {
            if (e.error === "not-allowed" || e.error === "service-not-allowed") {
                running = false;
                reject(new Error("Microphone permission dijiye"));
            }
        };
        rec.start();
    });
}
