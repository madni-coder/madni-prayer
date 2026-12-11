"use client";
import { useEffect, useState } from "react";
import { haptic } from "../../lib/haptics";
import GameShell, { AR_FONT, rand } from "./GameShell";
import { bubbleSound } from "./sounds";

const ZIKR = [
    { ar: "سُبْحَانَ اللَّهِ", en: "SubhanAllah" },
    { ar: "الْحَمْدُ لِلَّهِ", en: "Alhamdulillah" },
    { ar: "اللَّهُ أَكْبَرُ", en: "Allahu Akbar" },
    { ar: "لَا إِلَٰهَ إِلَّا اللَّهُ", en: "La ilaha illallah", font: "text-[21px]" },
];

// [glow, deep] — glass bubble colours (emerald, gold, sapphire, jade, silver, ruby)
const COLORS = [
    ["#4ade80", "#14532d"],
    ["#facc15", "#854d0e"],
    ["#60a5fa", "#1e3a8a"],
    ["#5eead4", "#115e59"],
    ["#e2e8f0", "#475569"],
    ["#fda4af", "#881337"],
];

const MAX_BUBBLES = 9;
const SPAWN_MS = 750;
const POP_MS = 250; // balloon-pop: bubble swells and vanishes

let nextId = 0;
const makeBubble = () => ({
    id: nextId++,
    z: Math.floor(Math.random() * ZIKR.length),
    c: COLORS[Math.floor(Math.random() * COLORS.length)],
    size: Math.round(rand(128, 144)),
    x: Math.random(), // 0..1 across the free width
    dur: rand(7.5, 10),
    popped: false,
});

// Bubbles fall from the top; tap one to pop it and count that zikr. Missed ones just fall away.
export default function BubbleGame({ onDone, onExit }) {
    const [bubbles, setBubbles] = useState([]);
    const [counts, setCounts] = useState(() => ZIKR.map(() => 0));
    const total = counts.reduce((a, b) => a + b, 0);

    useEffect(() => {
        const t = setInterval(() => setBubbles((b) => (b.length >= MAX_BUBBLES ? b : [...b, makeBubble()])), SPAWN_MS);
        return () => clearInterval(t);
    }, []);

    const remove = (id) => setBubbles((b) => b.filter((x) => x.id !== id));
    const pop = (bub) => {
        if (bub.popped) return;
        setBubbles((b) => b.map((x) => (x.id === bub.id ? { ...x, popped: true } : x)));
        setTimeout(() => remove(bub.id), POP_MS);
        setCounts((c) => c.map((n, i) => (i === bub.z ? n + 1 : n)));
        haptic("light");
        bubbleSound();
    };

    const stats = ZIKR.map((z, i) => ({ label: z.en, value: counts[i] }));

    return (
        <GameShell
            title="Tasbeeh Bubbles"
            hasSound
            hint="Bubble par tap karein aur zikr padhte rahiye"
            total={total}
            stats={stats}
            onExit={onExit}
            onEnd={() => onDone(total, null, stats)}
        >
                {bubbles.map((b) => {
                    const [glow, deep] = b.c;
                    const z = ZIKR[b.z];
                    return (
                        <div
                            key={b.id}
                            onAnimationEnd={(e) => e.animationName === "rh-fall" && remove(b.id)}
                            className="absolute"
                            style={{
                                width: b.size,
                                height: b.size,
                                left: `calc((100% - ${b.size}px) * ${b.x})`,
                                animation: `rh-fall ${b.dur}s linear forwards`,
                                animationPlayState: b.popped ? "paused" : "running",
                            }}
                        >
                            {/* Gold-rimmed jewel medallion */}
                            <button
                                type="button"
                                aria-label={z.en}
                                onPointerDown={() => pop(b)}
                                className="relative w-full h-full rounded-full p-[3px]"
                                style={{
                                    background: "conic-gradient(from 200deg, #f3d98a, #a37a14, #fff1c2, #8a6a12, #e8c766, #f3d98a)",
                                    boxShadow: `0 0 22px ${glow}55, 0 10px 20px rgba(0,0,0,0.55)`,
                                    animation: b.popped ? `rh-pop ${POP_MS}ms ease-out forwards` : `rh-sway ${b.dur / 3}s ease-in-out infinite alternate`,
                                }}
                            >
                                <span
                                    className="relative flex w-full h-full rounded-full flex-col items-center justify-center overflow-hidden"
                                    style={{
                                        background: `radial-gradient(circle at 50% 38%, ${glow}d9 0%, ${deep} 75%)`,
                                        boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.35), inset 0 -14px 22px rgba(0,0,0,0.45)",
                                    }}
                                >
                                    {/* curved rim light along the top-left edge */}
                                    <span className="absolute inset-[6%] rounded-full pointer-events-none" style={{ boxShadow: "inset 5px 6px 0 -2px rgba(255,255,255,0.35)" }} />
                                    <span dir="rtl" lang="ar" style={{ ...AR_FONT, color: "#fff7dc", textShadow: "0 0 2px rgba(0,0,0,0.9), 0 2px 6px rgba(0,0,0,0.85), 0 0 14px rgba(255,241,194,0.35)" }} className={`relative ${z.font || "text-[25px]"} font-bold leading-normal whitespace-nowrap pointer-events-none`}>{z.ar}</span>
                                    <span style={{ textShadow: "0 0 2px rgba(0,0,0,0.9), 0 1px 4px rgba(0,0,0,0.85)" }} className="relative text-[11px] font-bold text-white whitespace-nowrap pointer-events-none">{z.en}</span>
                                </span>
                            </button>
                        </div>
                    );
                })}
            <style jsx global>{`
                @keyframes rh-fall { from { top: -130px; } to { top: 100%; } }
                @keyframes rh-sway { from { transform: translateX(-6px); } to { transform: translateX(6px); } }
                @keyframes rh-pop { to { transform: scale(1.45); opacity: 0; } }
            `}</style>
        </GameShell>
    );
}
