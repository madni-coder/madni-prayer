"use client";
import { useRef, useState } from "react";
import { haptic } from "../../lib/haptics";
import GameShell, { AR_FONT } from "./GameShell";

// Tasbih-e-Fatima: 33 SubhanAllah, 33 Alhamdulillah, 34 Allahu Akbar.
const SETS = [
    { ar: "سُبْحَانَ اللَّهِ", en: "SubhanAllah", n: 33 },
    { ar: "الْحَمْدُ لِلَّهِ", en: "Alhamdulillah", n: 33 },
    { ar: "اللَّهُ أَكْبَرُ", en: "Allahu Akbar", n: 34 },
];
const TOTAL = 100;
const BEAT_MS = 1800; // one zikr per beat — a calm reciting pace
const MIN_GAP_MS = 400; // nobody recites faster than this; ignore tap spam
const PERFECT_MS = 150;
const GOOD_MS = 320;

const statsFor = (n, score) => [
    ...SETS.map((st, i) => ({ label: st.en, value: `${Math.max(0, Math.min(st.n, n - [0, 33, 66][i]))}/${st.n}` })),
    { label: "Score", value: score },
];
const setOf = (n) => (n < 33 ? 0 : n < 66 ? 1 : 2);
const inSet = (n) => (n < 33 ? n : n < 66 ? n - 33 : n - 66);

// A gold ring closes in on the medallion every beat; tap anywhere as it touches the rim.
// Every tap counts as one zikr; timing only adds score (Perfect +3, Good +1).
export default function RhythmGame({ onDone, onExit }) {
    const [n, setN] = useState(0);
    const [score, setScore] = useState(0);
    const [feedback, setFeedback] = useState(null); // { text, id }
    const beatStart = useRef(0);
    const lastTap = useRef(0);
    const cur = SETS[setOf(Math.min(n, TOTAL - 1))];

    const tap = () => {
        const now = performance.now();
        if (n >= TOTAL || now - lastTap.current < MIN_GAP_MS) return;
        lastTap.current = now;

        const phase = ((now - beatStart.current) % BEAT_MS) / BEAT_MS;
        const off = Math.min(phase, 1 - phase) * BEAT_MS;
        const [pts, text] = off <= PERFECT_MS ? [3, "MashaAllah! Perfect"] : off <= GOOD_MS ? [1, "Good"] : [0, "Ring ka intezaar karein"];
        const nextScore = score + pts;
        setScore(nextScore);
        setN(n + 1);
        setFeedback({ text, id: now });
        haptic(pts === 3 ? "medium" : "light");
        if (n + 1 === TOTAL) setTimeout(() => onDone(nextScore, TOTAL * 3, statsFor(TOTAL, nextScore)), 600);
    };


    return (
        <GameShell
            title="Tasbih-e-Fatima"
            hint="Ring sone ke kinare ko chhuye tab tap karein"
            total={n}
            stats={statsFor(n, score)}
            onExit={onExit}
            onEnd={() => onDone(score, TOTAL * 3, statsFor(n, score))}
            onAreaPointerDown={tap}
        >
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <div className="relative w-40 h-40">
                    {/* medallion */}
                    <div
                        className="absolute inset-0 rounded-full p-[4px]"
                        style={{
                            background: "conic-gradient(from 200deg, #f3d98a, #a37a14, #fff1c2, #8a6a12, #e8c766, #f3d98a)",
                            boxShadow: "0 0 28px rgba(74,222,128,0.3), 0 10px 24px rgba(0,0,0,0.6)",
                        }}
                    >
                        <div
                            className="w-full h-full rounded-full flex flex-col items-center justify-center"
                            style={{ background: "radial-gradient(circle at 50% 38%, #22c55e 0%, #14532d 60%, #052e16 100%)", boxShadow: "inset 0 -14px 22px rgba(0,0,0,0.45)" }}
                        >
                            <span dir="rtl" lang="ar" style={{ ...AR_FONT, color: "#f5e6b8" }} className="text-2xl leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">{cur.ar}</span>
                            <span className="text-[11px] text-white/85 mt-0.5">{cur.en}</span>
                            <span className="text-lg font-bold text-white tabular-nums mt-1">{Math.min(inSet(n), cur.n)}/{cur.n}</span>
                        </div>
                    </div>
                    {/* closing ring (drawn over the rim so the hit moment is visible) */}
                    <span
                        className="absolute inset-0 rounded-full border-2 border-yellow-300 light:border-secondary"
                        onAnimationStart={() => { beatStart.current = performance.now(); }}
                        onAnimationIteration={() => { beatStart.current = performance.now(); }}
                        style={{ animation: `rh-beat ${BEAT_MS}ms linear infinite` }}
                    />
                </div>

                <div className="h-10 mt-10">
                    {feedback && (
                        <p key={feedback.id} className="text-yellow-300 light:text-secondary font-bold text-lg" style={{ animation: "rh-feedback 0.9s ease-out forwards" }}>
                            {feedback.text}
                        </p>
                    )}
                </div>
                <p className="text-white/60 light:text-base-content/60 text-sm font-bold tabular-nums">Score: {score}</p>
            </div>

            <style jsx global>{`
                @keyframes rh-beat {
                    from { transform: scale(2.1); opacity: 0.15; }
                    to { transform: scale(1); opacity: 0.95; }
                }
                @keyframes rh-feedback {
                    from { transform: translateY(6px); opacity: 0; }
                    25% { transform: translateY(0); opacity: 1; }
                    to { transform: translateY(-10px); opacity: 0; }
                }
            `}</style>
        </GameShell>
    );
}
