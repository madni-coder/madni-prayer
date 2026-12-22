// Voice zikr detection. Self-check: node scripts/check-zikr-voice.mjs
//
// Engine: in the Tauri app → tauri-plugin-stt (Android SpeechRecognizer = Google's recognizer,
// iOS SFSpeechRecognizer), because Android WebView has no SpeechRecognition. In the browser →
// Web Speech API (Chrome uses Google's recognizer too).

export const ZIKR_KINDS = [
    "subhanallah", "alhamdulillah", "allahuakbar", "lailahaillallah", "astaghfirullah",
    "lahawla", "bismillah", "mashaallah", "salawat", "salaalamuhammad", "yarasoolallah", "yahabeeballah",
    "yanabiallah",
];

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
        .replace(/[^\p{L}\p{M}ﷺ]/gu, ""); // ﷺ: some recognizers write the salawat as this one symbol
}

// One pattern per zikr (long ones must reach their last words, so half a zikr never counts), in Latin / Arabic+Urdu / Devanagari (whatever the
// recognizer's language writes). Same order as ZIKR_KINDS.
const STEMS = [
    "s[ou]b?h?aa?n|سبحان|सु(?:भ|ब्?ह)ा?न",
    "h[au]md|الحمد|हम्?द",
    "[ae][ck]+h?b[ae]?r|اكبر|अक्?बर",
    "(?:l[ae]{1,2}il+aa?ha|لااله|लाइला).{0,8}?(?:il+a+l+a+h|الاالله|इल्?ल(?:ल्?|ाअल्?)ला)",
    "[ae]sta[gk]h?[fp]|استغفر|अस्तग\u093C?\u094D?फ",
    "(?:laa?h(?:aw|au|ow|o)laa?|لاحول|लाहौल).{0,30}?(?:bil+a+h|بالله|बिल्?ला)",
    "b[iy]sm[iy]?l+a|بسم|बिस्मिल",
    "maa?sh+aa?[ae]?l+a|ماشاء?الله|माशा",
    // The two salawat open the same way, so each is told apart by how it ends.
    "wasal+a?m|وسلم|वसल्?लम|ﷺ",
    "(?:ala+|علي|علا|अला)(?:m[ou]h[au]m+[ae]d|محمد|म[ोु]हम्?मद)",
    "(?:ya+ras[ou]+l|يارسول|यारस[ूु]ल).{0,4}?(?:l+a+h|لله|ल्?ला)",
    "(?:ya+hab[ie]+b|ياحبيب|याहब[ीि]ब).{0,4}?(?:l+a+h|لله|ल्?ला)",
    "(?:ya+nab[iey]+|يانبي|यानब[ीि]).{0,4}?(?:l+a+h|لله|ल्?ला)",
];
const ZIKR_RE = new RegExp(STEMS.map((s) => `(${s})`).join("|"), "gu");

/** Zikr kinds (indexes into ZIKR_KINDS) in the order they were spoken. */
export function matchZikr(text) {
    return [...normalize(text).matchAll(ZIKR_RE)].map((m) => m.findIndex((g, i) => i && g) - 1);
}

// Small children (Nanha Bagh) say zikr half or unclearly. Closest kind for text matchZikr() found
// nothing in, or -1 if it isn't zikr at all. A lone "Allah" counts as "lailahaillallah".
const LOOSE = [
    [9, /محمد|صل[يىا]|صلعم|m[ou]h[au]m|s[ao]l+al|मोहम|मुहम|सल्?लल/u],
    [0, /سبح|s[ou]b[bh]*[ao]|सुब|सुभ/u],
    [1, /حمد|h[au]md|हम्द/u],
    [2, /كبر|اكب|[ae]k+h?b|अकब/u],
    [3, /الله|لله|al+ah|अल्?ला/u],
];
export function looseZikr(text) {
    const t = normalize(text);
    return LOOSE.find(([, re]) => re.test(t))?.[0] ?? -1;
}

// Recognizers re-send the growing transcript of the current utterance ("subhanallah",
// "subhanallah subhanallah", ...). Count only what's new per utterance key, tracked per kind:
// a revision that inserts or drops an earlier word must not re-send the ones after it.
export function createCounter(onZikr) {
    const seen = new Map();
    return {
        feed(key, text) {
            const kinds = matchZikr(text);
            const done = seen.get(key) || ZIKR_KINDS.map(() => 0);
            const now = ZIKR_KINDS.map(() => 0);
            kinds.forEach((k) => {
                if (++now[k] > done[k]) {
                    done[k] = now[k];
                    onZikr(k);
                }
            });
            seen.set(key, done);
            return kinds.length;
        },
        reset: () => seen.clear(),
    };
}

// "Zikr ki ladi": three random zikr, said in one breath, so the recognizer restarts once per
// ladi instead of once per zikr.
// The previous ladi's last zikr never opens the next one: a late echo of it would tick the new top.
export const newChain = (last) => {
    const c = ZIKR_KINDS.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 3);
    if (c[0] === last) c.push(c.shift());
    return c;
};

export const HIT = 10; // next zikr of the ladi: 10 × combo (x2 after 5 in a row, x3 after 10)
export const WRONG = -5;
export const CHAIN_BONUS = 20; // × combo, for finishing a ladi

/**
 * Apply one spoken zikr to { chain, pos, streak } → { chain, pos, streak, hit, done, pts }.
 * null = it's already green in this ladi (the recognizer or the user repeated it): no penalty.
 */
export function stepChain({ chain, pos, streak }, kind) {
    if (chain.slice(0, pos).includes(kind)) return null;
    if (kind !== chain[pos]) return { chain, pos, streak: 0, hit: false, done: false, pts: WRONG };
    const mult = Math.min(3, 1 + Math.floor(streak / 5));
    const done = pos === chain.length - 1;
    return {
        chain: done ? newChain(kind) : chain,
        pos: done ? 0 : pos + 1,
        streak: streak + 1,
        hit: true,
        done,
        pts: (HIT + (done ? CHAIN_BONUS : 0)) * mult,
    };
}

export const isIOS = () =>
    typeof navigator !== "undefined" &&
    (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const voiceSupported = () =>
    typeof window !== "undefined" && !!(window.__TAURI_INTERNALS__ || window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * Start continuous listening. onZikr(kind) per detected zikr; onText(text) shows speech that
 * wasn't recognised as zikr yet ("" once it was, so an old zikr never lingers on screen).
 * onMic(bool) says whether the recognizer is hearing right now or restarting.
 * Resolves to stop(). stop.cut() switches the mic off and back on, dropping everything from the
 * old utterance, so a late echo can't count towards the next ladi. Throws { message } if the mic/permission/engine isn't available.
 */
// One recognizer language for everyone: Arabic transcribes these Arabic phrases most reliably,
// and the matcher also accepts Latin/Urdu/Hindi spellings. Change here if a device hears badly.
const LANG = "ar-SA";

export async function startListening({ lang = LANG, onZikr, onText, onMic }) {
    const gate = { deaf: false }; // true from cut() until the fresh recognizer session
    const counter = createCounter((k) => !gate.deaf && onZikr(k));
    return window.__TAURI_INTERNALS__ ? startNative(lang, counter, onText, onMic, gate) : startWeb(lang, counter, onText, onMic, gate);
}

async function startNative(lang, counter, onText, onMic, gate) {
    let stt;
    try {
        stt = await import("tauri-plugin-stt-api");
        const avail = await stt.isAvailable();
        if (!avail.available) throw new Error(avail.reason || "Speech recognition not available");
    } catch (e) {
        // Older app binaries don't have the plugin (an OTA bundle can still reach them).
        throw new Error(/not found|unknown|plugin/i.test(String(e?.message || e)) ? "Voice game ke liye app update karein" : e?.message || "Voice not available");
    }
    const mic = /Android/i.test(navigator.userAgent) ? await androidMicPermission(stt) : (await stt.requestPermission()).microphone;
    if (mic !== "granted") throw new Error("Microphone permission dijiye (Settings → Apps → Raahe Hidayat → Permissions)");

    let seg = 0;
    let running = true;
    let restartT;
    let silenceT;
    // iOS follows Android's rules and timing. Android's recognizer ends an utterance after 3 s of
    // silence (SILENCE_LENGTH in the plugin) → mic off, an unfinished ladi is missed, restart in
    // 600 ms. SFSpeechRecognizer has no such setting: it may keep listening through a long pause, or
    // end the session after a short one. So on iOS only this 3 s timer ends an utterance; a session
    // iOS ends by itself is just restarted, the ladi stays. Stop/start right away is safe on iOS with the patched
    // plugin (vendor/: fresh engine per session, stale callbacks ignored).
    const ios = isIOS();
    const SILENCE_MS = 3000;
    const config = { language: lang, interimResults: true, continuous: true };
    const restart = () => {
        clearTimeout(restartT);
        restartT = setTimeout(() => {
            if (!running) return;
            // iOS: retry a failed start, or the mic stays dead with the game still running.
            stt.startListening(config).then(() => (running ? (gate.deaf = false) : stt.stopListening())).catch(() => ios && running && restart());
        }, 600);
    };
    const endUtterance = () => {
        clearTimeout(silenceT);
        if (!running) return;
        seg++;
        onMic?.(false);
        stt.stopListening().catch(() => {}).then(restart);
    };
    // One plugin call at a time: store binaries ≤10.0.x (tauri 2.10.3) deadlock the main thread when
    // a plugin response and a new invoke overlap, so no Promise.all over plugin calls here.
    const unlisten = [];
    unlisten.push(
        await stt.onResult((r) => {
            const n = counter.feed(seg, r.transcript);
            onText?.(n ? "" : r.transcript);
            if (r.isFinal) {
                seg++;
                if (ios) return; // iOS: only the silence timer ends the utterance
                clearTimeout(silenceT);
                onMic?.(false); // the recognizer restarts after a final result
            } else if (ios) {
                clearTimeout(silenceT);
                silenceT = setTimeout(endUtterance, SILENCE_MS);
            }
        }),
    );
    unlisten.push(
        // The plugin restarts itself in continuous mode, but gives up after repeated
        // errors (silence) and goes idle — restart it ourselves while the game is on.
        // New utterance starts on "listening" ("processing" arrives before the final result).
        await stt.onStateChange((s) => {
            if (s.state === "listening") {
                seg++;
                gate.deaf = false;
            }
            if (s.state !== "processing" && !(ios && s.state === "idle")) onMic?.(s.state === "listening");
            clearTimeout(restartT);
            if (s.state === "idle" && !ios) clearTimeout(silenceT);
            if (running && s.state === "idle") restart();
        }),
    );
    await stt.startListening(config);
    const stop = () => {
        running = false;
        clearTimeout(restartT);
        clearTimeout(silenceT);
        stt.stopListening().catch(() => {});
        unlisten.forEach((u) => (typeof u === "function" ? u() : u?.unregister?.()));
    };
    stop.cut = () => {
        clearTimeout(silenceT);
        gate.deaf = true;
        onText?.("");
        onMic?.(false);
        stt.stopListening().catch(() => {}).then(restart);
    };
    return stop;
}

// Android: the plugin's requestPermission never resolves after the system dialog (its result
// callback isn't wired up), which hung the game on first install. So fire it without awaiting and
// poll checkPermission until the answer changes. Statuses: granted | denied (can ask again) |
// unknown (never asked, or "don't ask again").
async function androidMicPermission(stt) {
    const before = (await stt.checkPermission()).microphone;
    if (before === "granted") return before;
    const KEY = "zikr_mic_asked";
    const asked = localStorage.getItem(KEY);
    localStorage.setItem(KEY, "1");
    stt.requestPermission().catch(() => {});
    // "unknown" after an earlier ask = permanently denied: no dialog shows, so don't wait long.
    const tries = asked && before === "unknown" ? 4 : 120; // ×500 ms
    for (let i = 0; i < tries; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const now = (await stt.checkPermission()).microphone;
        if (now !== before) return now;
    }
    return before;
}

function startWeb(lang, counter, onText, onMic, gate) {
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
        onMic?.(false);
        session++;
        setTimeout(() => {
            if (!running) return;
            try { rec.start(); } catch { /* already started */ }
        }, gate.deaf ? 600 : 0);
    };

    return new Promise((resolve, reject) => {
        const stop = () => { running = false; rec.abort(); };
        stop.cut = () => {
            gate.deaf = true;
            onMic?.(false);
            onText?.("");
            rec.abort(); // onend restarts it
        };
        rec.onstart = () => {
            gate.deaf = false;
            onMic?.(true);
            resolve(stop);
        };
        rec.onerror = (e) => {
            if (e.error === "not-allowed" || e.error === "service-not-allowed") {
                running = false;
                reject(new Error("Microphone permission dijiye"));
            }
        };
        rec.start();
    });
}
