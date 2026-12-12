"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Mic, X } from "lucide-react";
import { haptic } from "../../lib/haptics";
import { CHAIN_BONUS, HIT, WRONG, isIOS, newChain, startListening, stepChain } from "../../lib/zikrVoice";
import GameShell, { AR_FONT } from "./GameShell";
import { correctSound as _correct, unlockSound as _unlock, wrongSound as _wrong } from "./sounds";

// iOS: by default WebKit switches the app's audio session to playback whenever WebAudio plays,
// which kills the speech recognizer's mic (and could crash the app). iOS 17+ WebViews have
// navigator.audioSession: "play-and-record" makes WebKit share the recognizer's session instead.
// Older iOS has no such switch, so Zikr Bolo stays silent there. Haptics play everywhere.
const IOS = isIOS();
const SOUND = !IOS || (typeof navigator !== "undefined" && "audioSession" in navigator);
const setSession = (type) => {
    try {
        if (IOS && SOUND) navigator.audioSession.type = type;
    } catch {
        // optional
    }
};
const correctSound = () => SOUND && _correct();
const wrongSound = () => SOUND && _wrong();
const unlockSound = () => {
    if (!SOUND) return;
    setSession("play-and-record");
    _unlock();
};

const ZIKR = [
    { ar: "سُبْحَانَ اللَّهِ", en: "SubhanAllah" },
    { ar: "الْحَمْدُ لِلَّهِ", en: "Alhamdulillah" },
    { ar: "اللَّهُ أَكْبَرُ", en: "Allahu Akbar" },
    { ar: "لَا إِلَٰهَ إِلَّا اللَّهُ", en: "La ilaha illallah" },
    { ar: "أَسْتَغْفِرُ اللَّهَ", en: "Astaghfirullah" },
    { ar: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", en: "La hawla wa la quwwata illa billah" },
    { ar: "بِسْمِ اللَّهِ", en: "Bismillah" },
    { ar: "مَا شَاءَ اللَّهُ", en: "MashaAllah" },
    { ar: "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ", en: "Sallallahu alaihi wasallam" },
    { ar: "صَلَّى اللَّهُ عَلَىٰ مُحَمَّدٍ", en: "Sallallahu Alaa Mohammad" },
    { ar: "يَا رَسُولَ اللَّهِ", en: "Ya Rasool Allah" },
    { ar: "يَا حَبِيبَ اللَّهِ", en: "Ya Habeeb Allah" },
    { ar: "يَا نَبِيَّ اللَّهِ", en: "Ya Nabi Allah" },
]; // same order as ZIKR_KINDS in lib/zikrVoice.js
const ROUND_S = 60;
const WRONG_MS = 450;
const HOLD_MS = 900;
const POP_MS = 650; // short, so rapid zikr each get their own visible "+10"

const STEPS = [
    ["Mic dabayein", `${ROUND_S} second ka round shuru hoga.`],
    ["Ek sath boliye", "Teeno zikr upar se neeche, ek saans me."],
    ["Boliye / Ruk jaiye dekhein", "Mic band hone tak teeno na bole to nayi ladi aa jaayegi."],
];

// Speak the ladi of zikr in order; the mic detects each one and scores. 60-second round.
export default function VoiceGame({ onDone, onExit }) {
    const [phase, setPhase] = useState("idle"); // idle | starting | playing | paused
    const [error, setError] = useState("");
    const [counts, setCounts] = useState(() => ZIKR.map(() => 0));
    const [points, setPoints] = useState(0);
    const [bestStreak, setBestStreak] = useState(0);
    const [ladi, setLadi] = useState({ chain: [0, 1, 2], pos: 0, streak: 0 });
    const [micOn, setMicOn] = useState(false);
    const [round, setRound] = useState(1); // one round = one ladi
    const [heard, setHeard] = useState("");
    const [pops, setPops] = useState([]); // floating "+10"s
    const [wrong, setWrong] = useState(false);
    const wrongT = useRef(null);
    const [timeLeft, setTimeLeft] = useState(ROUND_S);
    const g = useRef(ladi);
    const stopRef = useRef(null);
    const leftMs = useRef(ROUND_S * 1000); // survives a pause
    const [resuming, setResuming] = useState(false);
    const cutRef = useRef(null); // mic off → on between ladis
    const spoke = useRef(false); // anything heard for the current ladi?
    const [held, setHeld] = useState(null); // the ladi just ended (all green, or missed), kept on screen for a moment
    const holdT = useRef(null);
    const micRef = useRef(false); // the round clock only runs while this is true

    useEffect(() => {
        return () => {
            stopRef.current?.();
            clearTimeout(wrongT.current);
            clearTimeout(holdT.current);
            setSession("auto"); // other games play as normal media again
        };
    }, []);

    const showNextLadi = () => {
        if (!holdT.current) return;
        clearTimeout(holdT.current);
        holdT.current = null;
        setHeld(null);
        setRound((r) => r + 1);
    };

    const onZikr = (k) => {
        showNextLadi(); // already speaking: don't keep the missed one on screen
        const before = g.current;
        const step = stepChain(before, k);
        if (!step) return;
        const { hit, done, pts, ...next } = step;
        g.current = next;
        spoke.current = !done;
        setLadi(next);
        if (done) {
            // let the third tick be seen before the next ladi slides in
            setHeld({ chain: before.chain, pos: before.chain.length });
            holdT.current = setTimeout(showNextLadi, HOLD_MS);
            cutRef.current?.();
        }
        setPoints((p) => Math.max(0, p + pts));
        setCounts((c) => c.map((n, i) => (i === k ? n + 1 : n)));
        setBestStreak((b) => Math.max(b, next.streak));
        const id = Math.random();
        setPops((p) => [...p.slice(-7), { id, text: `${pts > 0 ? "+" : ""}${pts} ${done ? "MashaAllah!" : ZIKR[k].en}`, hit }]);
        setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1100);
        if (!hit) {
            setWrong(true);
            clearTimeout(wrongT.current);
            wrongT.current = setTimeout(() => setWrong(false), WRONG_MS);
        }
        haptic(hit ? "medium" : "heavy");
        (hit ? correctSound : wrongSound)();
    };

    // Mic closed with the ladi unfinished → move on to a fresh one. Pure silence keeps the same ladi.
    const onMic = (on) => {
        micRef.current = on;
        setMicOn(on);
        if (on || !spoke.current) return;
        spoke.current = false;
        const s = g.current;
        g.current = { chain: newChain(s.chain[s.chain.length - 1]), pos: 0, streak: s.streak };
        setLadi(g.current);
        setHeld({ ...s, missed: true });
        holdT.current = setTimeout(showNextLadi, HOLD_MS);
        haptic("heavy");
        wrongSound();
    };
    const onText = (text) => {
        if (text) spoke.current = true;
        setHeard(text);
    };

    const start = async () => {
        unlockSound();
        setError("");
        setPhase("starting");
        g.current = { chain: newChain(), pos: 0, streak: 0 };
        setLadi(g.current);
        setRound(1);
        spoke.current = false;
        clearTimeout(holdT.current);
        holdT.current = null;
        setHeld(null);
        leftMs.current = ROUND_S * 1000;
        setTimeLeft(ROUND_S);
        try {
            await listen();
        } catch (e) {
            setError(e?.message || "Mic start nahi hua");
            setPhase("idle");
        }
    };

    const listen = async () => {
        const stop = await startListening({ onZikr, onText, onMic });
        stopRef.current = stop;
        cutRef.current = stop.cut;
        setPhase("playing");
        if (document.hidden) pause(); // app was left while the mic was still starting
    };

    // App sent to the background: switch the mic fully off, keep score, ladi and time left.
    const pause = () => {
        stopRef.current?.();
        stopRef.current = null;
        micRef.current = false;
        spoke.current = false;
        setMicOn(false);
        setHeard("");
        showNextLadi();
        setPhase("paused");
    };

    const resume = async () => {
        unlockSound();
        setError("");
        setResuming(true);
        try {
            await listen();
        } catch (e) {
            setError(e?.message || "Mic start nahi hua");
        }
        setResuming(false);
    };

    useEffect(() => {
        if (phase !== "playing") return;
        // Android/iOS WebViews don't always fire visibilitychange on minimize / recents,
        // so also listen to blur, pagehide and the native window focus event.
        const onHide = () => pause();
        const onVis = () => document.hidden && pause();
        document.addEventListener("visibilitychange", onVis);
        window.addEventListener("blur", onHide);
        window.addEventListener("pagehide", onHide);
        let unFocus;
        let gone = false;
        (async () => {
            try {
                const { getCurrentWindow } = await import("@tauri-apps/api/window");
                const un = await getCurrentWindow().onFocusChanged(({ payload }) => !payload && pause());
                gone ? un() : (unFocus = un);
            } catch {}
        })();
        // Time spent waiting for the mic to come back isn't the user's, so it doesn't count.
        let last = Date.now();
        const t = setInterval(() => {
            const now = Date.now();
            if (micRef.current) leftMs.current -= now - last;
            last = now;
            setTimeLeft(Math.max(0, Math.ceil(leftMs.current / 1000)));
        }, 100);
        return () => {
            clearInterval(t);
            gone = true;
            unFocus?.();
            document.removeEventListener("visibilitychange", onVis);
            window.removeEventListener("blur", onHide);
            window.removeEventListener("pagehide", onHide);
        };
    }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

    const total = counts.reduce((a, b) => a + b, 0);
    const stats = [...ZIKR.map((z, i) => ({ label: z.en, value: counts[i] })), { label: "Total Zikr", value: total }, { label: "Best Combo", value: bestStreak }];
    const end = () => {
        stopRef.current?.();
        stopRef.current = null;
        if (phase === "idle" || phase === "starting") return onExit();
        onDone(points, null, stats, "Points");
    };
    useEffect(() => {
        if (phase === "playing" && timeLeft === 0) end();
    }, [timeLeft, phase]); // eslint-disable-line react-hooks/exhaustive-deps

    const view = held || ladi;
    const missed = !!held?.missed;
    const mult = Math.min(3, 1 + Math.floor(ladi.streak / 5));

    return (
        <GameShell title="Zikr Bolo" hasSound={SOUND} hint="Zikr ki ladi ek saans me boliye" total={total} stats={stats} onExit={onExit} onEnd={end}>
            {phase === "idle" || phase === "starting" ? (
                <div className="absolute inset-0 overflow-y-auto">
                    <div className="flex flex-col items-center gap-4 px-4 py-3 text-white light:text-base-content">
                        <div className="w-full">
                            <h2 className="text-center text-lg font-bold mb-3">Kaise Zikr Bolein</h2>
                            <ol className="flex flex-col gap-3">
                                {STEPS.map(([title, text], i) => (
                                    <li key={title} className="flex items-start gap-3">
                                        <span className="w-7 h-7 shrink-0 rounded-full bg-secondary/20 text-secondary text-sm font-bold flex items-center justify-center">{i + 1}</span>
                                        <p className="text-sm leading-snug">
                                            <span className="block font-bold">{title}</span>
                                            <span className="opacity-70">{text}</span>
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        </div>

                        <div className="w-full grid grid-cols-3 divide-x divide-white/15 light:divide-base-300 text-center">
                            {[
                                [`+${HIT}`, "har sahi zikr", "text-primary"],
                                [`+${CHAIN_BONUS}`, "MashaAllah inaam", "text-secondary"],
                                [WRONG, "galat zikr", "text-error"],
                            ].map(([pts, label, color]) => (
                                <div key={label} className="px-1">
                                    <span className={`block text-2xl font-bold tabular-nums ${color}`}>{pts}</span>
                                    <span className="block text-[11px] opacity-70">{label}</span>
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-center opacity-70">
                            Lagataar 5 sahi par points <b>2 guna</b>, 10 par <b>3 guna</b>. Galat bolne par combo toot jaata hai.
                        </p>

                        <div className="flex flex-col items-center gap-2">
                            <button
                                onClick={start}
                                disabled={phase === "starting"}
                                aria-label="Start listening"
                                className="w-24 h-24 shrink-0 rounded-full bg-primary text-primary-content flex items-center justify-center shadow-[0_0_40px_rgba(74,222,128,0.45)] active:scale-95 transition-transform disabled:opacity-60"
                            >
                                {phase === "starting" ? <span className="loading loading-spinner loading-lg" /> : <Mic className="w-10 h-10" />}
                            </button>
                            <p className="text-xs opacity-60">Bismillah — mic dabakar shuru karein</p>
                            {error && <p className="text-sm font-semibold text-error text-center">{error}</p>}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="absolute inset-0 flex flex-col items-center px-4 pt-4 pb-6">
                    {/* time bar + points */}
                    <div className="w-full h-2 rounded-full bg-white/10 light:bg-base-300 overflow-hidden">
                        <div className="h-full bg-secondary transition-[width] duration-300 ease-linear" style={{ width: `${(timeLeft / ROUND_S) * 100}%` }} />
                    </div>
                    <div className="w-full flex items-center justify-between mt-2 text-white light:text-base-content">
                        <span className="text-sm tabular-nums">{timeLeft}s</span>
                        <span className="text-2xl font-bold tabular-nums">
                            {points} <span className="text-xs font-normal opacity-70">points</span>
                        </span>
                        <span className={`text-sm font-bold ${mult > 1 ? "text-secondary" : "opacity-50"}`}>x{mult}</span>
                    </div>

                    {/* the ladi: say all three in order, in one breath */}
                    <div className="flex-1 w-full flex flex-col items-center justify-center">
                        <p aria-live="polite" className={`font-bold mb-3 ${missed ? "text-error text-xl" : held ? "text-primary text-xl" : micOn ? "text-secondary text-sm" : "text-white/60 light:text-base-content/60 text-sm"}`}>
                            {missed ? "Missed!" : held ? "MashaAllah!" : micOn ? "Boliye — teeno ek saans me" : "Ruk jaiye…"}
                        </p>
                        <div className="relative w-full max-w-xs">
                            <div className={`flex flex-col gap-2 ${wrong || missed ? "rh-voice-shake" : ""}`}>
                                {view.chain.map((k, i) => {
                                    const done = i < view.pos;
                                    const current = !held && i === view.pos;
                                    return (
                                        <div
                                            key={`${round}-${k}`}
                                            style={{ animationDelay: `${i * 120}ms` }}
                                            className={`rh-voice-in flex items-center gap-3 rounded-full border-2 px-4 py-2 ${
                                                done
                                                    ? "border-primary bg-primary text-primary-content"
                                                    : missed
                                                      ? "border-error bg-error/20 text-white light:text-base-content"
                                                      : current
                                                      ? `${wrong ? "border-error bg-error/20" : "border-secondary bg-secondary/15"} text-white light:text-base-content`
                                                      : "border-white/15 light:border-base-300 text-white/60 light:text-base-content/60"
                                            }`}
                                        >
                                            <span className="w-6 shrink-0 text-center text-sm font-bold">{done ? <Check className="w-5 h-5 mx-auto" /> : missed ? <X className="w-5 h-5 mx-auto text-error" /> : i + 1}</span>
                                            <span className="flex-1 min-w-0 text-center">
                                                <span dir="rtl" lang="ar" style={AR_FONT} className="block text-xl leading-snug">{ZIKR[k].ar}</span>
                                                <span className="block text-xs font-semibold">{ZIKR[k].en}</span>
                                            </span>
                                            <span className="w-6 shrink-0" />
                                        </div>
                                    );
                                })}
                            </div>
                            {pops.map((p) => (
                                <span
                                    key={p.id}
                                    className={`absolute left-1/2 top-0 whitespace-nowrap font-bold rh-voice-pop ${p.hit ? "text-secondary text-base" : "text-error text-base"}`}
                                >
                                    {p.text}
                                </span>
                            ))}
                        </div>
                        <div className="flex items-center gap-2 mt-4 min-h-6 max-w-full text-white/70 light:text-base-content/70">
                            <span className="relative flex w-3 h-3 shrink-0">
                                {micOn && <span className="absolute inset-0 rounded-full bg-error animate-ping opacity-60" />}
                                <span className={`relative w-3 h-3 rounded-full ${micOn ? "bg-error" : "bg-base-content/30"}`} />
                            </span>
                            <span className="text-sm truncate">{heard || (micOn ? "Sun raha hai…" : "Mic chalu ho raha hai…")}</span>
                        </div>
                    </div>

                    {/* per-zikr counts */}
                    <div className="grid grid-cols-3 gap-2 w-full">
                        {ladi.chain.map((i) => (
                            <div key={i} className={`rounded-xl px-2 py-2 text-center border ${i === ladi.chain[ladi.pos] ? "border-secondary bg-secondary/15" : "border-white/10 light:border-base-300"}`}>
                                <div dir="rtl" lang="ar" style={AR_FONT} className="text-sm text-white light:text-base-content leading-snug">
                                    {ZIKR[i].ar}
                                </div>
                                <div className="text-lg font-bold tabular-nums text-white light:text-base-content">{counts[i]}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            {phase === "paused" && (
                <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 px-6">
                    <div className="w-full max-w-xs rounded-2xl bg-base-100 border border-base-300 p-5 text-center">
                        <h2 className="text-xl font-bold">Game pause</h2>
                        <p className="text-sm opacity-70 mt-1">{points} points · {timeLeft}s baaki</p>
                        {error && <p className="text-sm font-semibold text-error mt-2">{error}</p>}
                        <button onClick={resume} disabled={resuming} className="btn btn-primary rounded-full w-full mt-4">
                            {resuming ? <span className="loading loading-spinner" /> : "Continue"}
                        </button>
                    </div>
                </div>
            )}
            <style jsx global>{`
                @keyframes rh-voice-in {
                    from { transform: translateX(110%) scale(0.85); opacity: 0; }
                }
                .rh-voice-in {
                    animation: rh-voice-in 450ms cubic-bezier(0.2, 1.3, 0.4, 1) backwards;
                }
                @keyframes rh-voice-shake {
                    0%, 100% { transform: translateX(0); }
                    20%, 60% { transform: translateX(-10px); }
                    40%, 80% { transform: translateX(10px); }
                }
                .rh-voice-shake {
                    animation: rh-voice-shake 250ms ease-in-out;
                }
                @keyframes rh-voice-pop {
                    from {
                        transform: translate(-50%, 0);
                        opacity: 1;
                    }
                    to {
                        transform: translate(-50%, -70px);
                        opacity: 0;
                    }
                }
                .rh-voice-pop {
                    animation: rh-voice-pop 650ms ease-out forwards;
                }
            `}</style>
        </GameShell>
    );
}
