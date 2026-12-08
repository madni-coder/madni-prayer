"use client";
import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { haptic } from "../../lib/haptics";
import { startListening } from "../../lib/zikrVoice";
import GameShell, { AR_FONT } from "./GameShell";

const ZIKR = [
    { ar: "سُبْحَانَ اللَّهِ", en: "SubhanAllah" },
    { ar: "الْحَمْدُ لِلَّهِ", en: "Alhamdulillah" },
    { ar: "اللَّهُ أَكْبَرُ", en: "Allahu Akbar" },
];
const ROUND_S = 60;
const HIT = 10; // say the glowing zikr: 10 × combo (x2 after 5 in a row, x3 after 10)
const WRONG = -5; // wrong zikr: medallion flashes red, points drop (never below 0), combo resets
const WRONG_MS = 450;
const POP_MS = 650; // short, so rapid zikr each get their own visible "+10"

const nextTarget = (cur) => (cur + 1 + Math.floor(Math.random() * 2)) % 3;

// Speak the highlighted zikr; the mic detects it and scores. 60-second round.
export default function VoiceGame({ onDone, onExit }) {
    const [phase, setPhase] = useState("idle"); // idle | starting | playing
    const [error, setError] = useState("");
    const [counts, setCounts] = useState([0, 0, 0]);
    const [points, setPoints] = useState(0);
    const [streak, setStreak] = useState(0);
    const [bestStreak, setBestStreak] = useState(0);
    const [target, setTarget] = useState(0);
    const [heard, setHeard] = useState("");
    const [pops, setPops] = useState([]); // floating "+10"s
    const [wrong, setWrong] = useState(false);
    const wrongT = useRef(null);
    const [timeLeft, setTimeLeft] = useState(ROUND_S);
    const g = useRef({ target: 0, streak: 0 });
    const stopRef = useRef(null);

    useEffect(() => {
        return () => {
            stopRef.current?.();
            clearTimeout(wrongT.current);
        };
    }, []);

    const onZikr = (k) => {
        const s = g.current;
        const hit = k === s.target;
        const pts = hit ? HIT * Math.min(3, 1 + Math.floor(s.streak / 5)) : WRONG;
        s.streak = hit ? s.streak + 1 : 0;
        if (hit) s.target = nextTarget(s.target);
        setPoints((p) => Math.max(0, p + pts));
        setCounts((c) => c.map((n, i) => (i === k ? n + 1 : n)));
        setStreak(s.streak);
        setBestStreak((b) => Math.max(b, s.streak));
        setTarget(s.target);
        const id = Math.random();
        setPops((p) => [...p.slice(-7), { id, text: `${pts > 0 ? "+" : ""}${pts} ${ZIKR[k].en}`, hit }]);
        setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1100);
        if (!hit) {
            setWrong(true);
            clearTimeout(wrongT.current);
            wrongT.current = setTimeout(() => setWrong(false), WRONG_MS);
        }
        haptic(hit ? "medium" : "heavy");
    };

    const start = async () => {
        setError("");
        setPhase("starting");
        try {
            stopRef.current = await startListening({ onZikr, onText: setHeard });
            const endAt = Date.now() + ROUND_S * 1000;
            setTimeLeft(ROUND_S);
            setPhase("playing");
            const t = setInterval(() => {
                const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
                setTimeLeft(left);
                if (!left) clearInterval(t);
            }, 250);
            const stop = stopRef.current;
            stopRef.current = () => {
                clearInterval(t);
                stop();
            };
        } catch (e) {
            setError(e?.message || "Mic start nahi hua");
            setPhase("idle");
        }
    };

    const total = counts.reduce((a, b) => a + b, 0);
    const stats = [...ZIKR.map((z, i) => ({ label: z.en, value: counts[i] })), { label: "Total Zikr", value: total }, { label: "Best Combo", value: bestStreak }];
    const end = () => {
        stopRef.current?.();
        stopRef.current = null;
        if (phase !== "playing") return onExit();
        onDone(points, null, stats, "Points");
    };
    useEffect(() => {
        if (phase === "playing" && timeLeft === 0) end();
    }, [timeLeft, phase]); // eslint-disable-line react-hooks/exhaustive-deps

    const mult = Math.min(3, 1 + Math.floor(streak / 5));
    const z = ZIKR[target];

    return (
        <GameShell title="Zikr Bolo" hint="Chamakta hua zikr saaf awaaz me boliye" total={total} stats={stats} onExit={onExit} onEnd={end}>
            {phase !== "playing" ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-6 text-center">
                    <p className="text-sm text-white/80 light:text-base-content/80">
                        {ROUND_S} second me jitna ho sake zikr boliye. Chamakta zikr = {HIT} points + combo, galat zikr = {WRONG} points.
                    </p>
                    <button
                        onClick={start}
                        disabled={phase === "starting"}
                        aria-label="Start listening"
                        className="w-28 h-28 rounded-full bg-primary text-primary-content flex items-center justify-center shadow-[0_0_40px_rgba(74,222,128,0.45)] active:scale-95 transition-transform disabled:opacity-60"
                    >
                        {phase === "starting" ? <span className="loading loading-spinner loading-lg" /> : <Mic className="w-12 h-12" />}
                    </button>
                    <p className="text-xs text-white/60 light:text-base-content/60">Bismillah — mic dabakar shuru karein</p>
                    {error && <p className="text-sm font-semibold text-error">{error}</p>}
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

                    {/* target medallion */}
                    <div className="flex-1 flex flex-col items-center justify-center">
                        <p className="text-xs uppercase tracking-widest text-white/60 light:text-base-content/60 mb-3">Ab boliye</p>
                        <div className="relative">
                            <div
                                key={target + "-" + total}
                                className={`relative w-48 h-48 rounded-full p-[4px] ${wrong ? "rh-voice-shake" : "rh-voice-pulse"}`}
                                style={{
                                    background: wrong
                                        ? "conic-gradient(from 200deg, #fca5a5, #991b1b, #fecaca, #7f1d1d, #f87171, #fca5a5)"
                                        : "conic-gradient(from 200deg, #f3d98a, #a37a14, #fff1c2, #8a6a12, #e8c766, #f3d98a)",
                                    boxShadow: wrong ? "0 0 44px rgba(239,68,68,0.6), 0 10px 24px rgba(0,0,0,0.6)" : "0 0 36px rgba(250,204,21,0.35), 0 10px 24px rgba(0,0,0,0.6)",
                                }}
                            >
                                <div
                                    className="w-full h-full rounded-full flex flex-col items-center justify-center"
                                    style={{
                                        background: wrong
                                            ? "radial-gradient(circle at 50% 38%, #ef4444 0%, #7f1d1d 60%, #450a0a 100%)"
                                            : "radial-gradient(circle at 50% 38%, #22c55e 0%, #14532d 60%, #052e16 100%)",
                                        boxShadow: "inset 0 -14px 22px rgba(0,0,0,0.45)" }}
                                >
                                    <span dir="rtl" lang="ar" style={{ ...AR_FONT, color: "#f5e6b8" }} className="text-3xl leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                                        {z.ar}
                                    </span>
                                    <span className="text-sm text-white/90 mt-1">{z.en}</span>
                                </div>
                            </div>
                            {pops.map((p) => (
                                <span
                                    key={p.id}
                                    className={`absolute left-1/2 top-0 whitespace-nowrap font-bold rh-voice-pop ${p.hit ? "text-secondary text-xl" : "text-error text-lg"}`}
                                >
                                    {p.text}
                                </span>
                            ))}
                        </div>
                        <div className="flex items-center gap-2 mt-6 min-h-6 max-w-full text-white/70 light:text-base-content/70">
                            <span className="relative flex w-3 h-3 shrink-0">
                                <span className="absolute inset-0 rounded-full bg-error animate-ping opacity-60" />
                                <span className="relative w-3 h-3 rounded-full bg-error" />
                            </span>
                            <span className="text-sm truncate">{heard || "Sun raha hai…"}</span>
                        </div>
                    </div>

                    {/* per-zikr counts */}
                    <div className="grid grid-cols-3 gap-2 w-full">
                        {ZIKR.map((zk, i) => (
                            <div key={zk.en} className={`rounded-xl px-2 py-2 text-center border ${i === target ? "border-secondary bg-secondary/15" : "border-white/10 light:border-base-300"}`}>
                                <div dir="rtl" lang="ar" style={AR_FONT} className="text-base text-white light:text-base-content leading-tight">
                                    {zk.ar}
                                </div>
                                <div className="text-lg font-bold tabular-nums text-white light:text-base-content">{counts[i]}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            <style jsx global>{`
                @keyframes rh-voice-pulse {
                    0% {
                        transform: scale(0.92);
                    }
                    60% {
                        transform: scale(1.04);
                    }
                    100% {
                        transform: scale(1);
                    }
                }
                @keyframes rh-voice-shake {
                    0%, 100% { transform: translateX(0); }
                    20%, 60% { transform: translateX(-10px); }
                    40%, 80% { transform: translateX(10px); }
                }
                .rh-voice-shake {
                    animation: rh-voice-shake 250ms ease-in-out;
                }
                .rh-voice-pulse {
                    animation: rh-voice-pulse 160ms ease-out;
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
