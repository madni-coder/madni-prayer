"use client";
import { useEffect, useRef, useState } from "react";
import { haptic } from "../../lib/haptics";
import GameShell, { AR_FONT, rand } from "./GameShell";
import { starSound } from "./sounds";

const ZIKR = [
    { ar: "أَسْتَغْفِرُ اللَّهَ", en: "Astaghfirullah" },
    { ar: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ", en: "SubhanAllahi wa bihamdihi" },
    { ar: "سُبْحَانَ اللَّهِ الْعَظِيمِ", en: "SubhanAllahil Azeem" },
    { ar: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", en: "La hawla wa la quwwata illa billah" },
    { ar: "اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", en: "Allahumma salli ala Muhammad" },
    { ar: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", en: "Bismillahir Rahmanir Raheem" },
    { ar: "يَا حَيُّ يَا قَيُّومُ", en: "Ya Hayyu Ya Qayyum" },
    { ar: "رَبِّ اغْفِرْ لِي", en: "Rabbighfir li" },
];

// Stars fall in 2 lanes. A lane only takes a new star once its previous one has fallen
// LANE_GAP_MS (scaled with fall speed), so stars never overlap.
const LANES = 2;
const SPAWN_MS = 2200; // calm starting gap between stars
const FALL_MS = 9000; // calm fall time, top to bottom — plenty to recite the longest zikr
const LANE_GAP_MS = 2400;
// Adaptive pace (1 = calm .. MAX_PACE): quick catches speed it up a little, a missed star
// slows it down. Spawn gap divides by pace; fall time only by √pace, so even the fastest
// pace still gives ~7 s per star.
const MAX_PACE = 1.5;
const QUICK_MS = 3500; // caught in the upper part of the fall = user is comfortable
const PACE_UP = 0.08;
const PACE_DOWN = 0.2;
const CATCH_MS = 500;
const STAR_POINTS = "50.0,2.0 55.0,38.0 74.0,26.0 62.0,45.0 98.0,50.0 62.0,55.0 74.0,74.0 55.0,62.0 50.0,98.0 45.0,62.0 26.0,74.0 38.0,55.0 2.0,50.0 38.0,45.0 26.0,26.0 45.0,38.0";

// Card colours [top glow, mid, edge]: emerald, sapphire, ruby, amber, jade, slate
const CARD_COLORS = [
    ["#1f7a45", "#0f3d24", "#082417"],
    ["#2b5cb8", "#163570", "#0b1d40"],
    ["#a8324f", "#6b1830", "#3d0b1a"],
    ["#b7791f", "#7a4a0c", "#432806"],
    ["#1d8a7a", "#0f4f46", "#072b26"],
    ["#5b6b82", "#334155", "#1c2533"],
];

let nextId = 0;
const makeStar = (lane, pace) => ({
    id: nextId++,
    z: Math.floor(Math.random() * ZIKR.length),
    c: CARD_COLORS[Math.floor(Math.random() * CARD_COLORS.length)],
    x: lane * 50 + rand(2, 7), // % from left; star block is 42% wide
    born: Date.now(),
    fall: FALL_MS / Math.sqrt(pace),
    caught: false,
});

// Stars fall through the night sky; tap one before it leaves the screen to collect it.
// Consecutive catches build a streak; a star falling away uncaught resets it.
export default function StarGame({ onDone, onExit }) {
    const [stars, setStars] = useState([]);
    const [counts, setCounts] = useState(() => ZIKR.map(() => 0));
    const [streak, setStreak] = useState(0);
    const [bestStreak, setBestStreak] = useState(0);
    const total = counts.reduce((a, b) => a + b, 0);

    useEffect(() => setBestStreak((b) => Math.max(b, streak)), [streak]);

    const pace = useRef(1);
    const nudgePace = (d) => { pace.current = Math.min(MAX_PACE, Math.max(1, pace.current + d)); };

    const laneLast = useRef(Array(LANES).fill(0));

    useEffect(() => {
        let t;
        const tick = () => {
            const p = pace.current;
            const now = Date.now();
            const free = laneLast.current.map((last, i) => (now - last >= LANE_GAP_MS / Math.sqrt(p) ? i : -1)).filter((i) => i >= 0);
            if (free.length) {
                const lane = free[Math.floor(Math.random() * free.length)];
                laneLast.current[lane] = now;
                setStars((s) => [...s, makeStar(lane, p)]);
            }
            t = setTimeout(tick, SPAWN_MS / p);
        };
        t = setTimeout(tick, 400); // first star right away
        return () => clearTimeout(t);
    }, []);

    const remove = (id) => setStars((s) => s.filter((x) => x.id !== id));
    const expire = (id) => { remove(id); setStreak(0); nudgePace(-PACE_DOWN); };
    const collect = (star) => {
        if (star.caught) return;
        if (Date.now() - star.born < QUICK_MS) nudgePace(PACE_UP);
        setStars((s) => s.map((x) => (x.id === star.id ? { ...x, caught: true } : x)));
        setTimeout(() => remove(star.id), CATCH_MS);
        setCounts((c) => c.map((n, i) => (i === star.z ? n + 1 : n)));
        setStreak((n) => n + 1);
        haptic("light");
        starSound();
    };

    const stats = [...ZIKR.map((z, i) => ({ label: z.en, value: counts[i] })), { label: "Best streak", value: bestStreak }];

    return (
        <GameShell
            title="Sitaron ki Raat"
            hasSound
            hint="Girte sitare ko tap karein aur zikr padhein"
            total={total}
            stats={stats}
            onExit={onExit}
            onEnd={() => onDone(total, null, stats)}
            areaClassName="rh-night-sky"
        >
            {streak >= 3 && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-black/40 text-yellow-300 text-sm font-bold pointer-events-none">
                    Streak x{streak}
                </div>
            )}

            {stars.map((st) => {
                const z = ZIKR[st.z];
                return (
                    <div
                        key={st.id}
                        onAnimationEnd={(e) => e.animationName === "rh-star-fall" && expire(st.id)}
                        className="absolute w-[42%]"
                        style={{
                            left: `${st.x}%`,
                            animation: `rh-star-fall ${st.fall}ms linear forwards`,
                            animationPlayState: st.caught ? "paused" : "running",
                        }}
                    >
                    <button
                        type="button"
                        aria-label={z.en}
                        onPointerDown={() => collect(st)}
                        className="flex flex-col items-center w-full"
                        style={st.caught ? { animation: `rh-star-catch ${CATCH_MS}ms ease-out forwards` } : undefined}
                    >
                        <span className="relative w-16 h-16 pointer-events-none">
                            {/* soft breathing halo */}
                            <span
                                className="absolute -inset-3 rounded-full"
                                style={{ background: "radial-gradient(circle, rgba(253,230,138,0.55) 0%, rgba(250,204,21,0.18) 40%, transparent 70%)", animation: "rh-halo 2.2s ease-in-out infinite alternate" }}
                            />
                            <svg viewBox="0 0 100 100" className="relative w-full h-full" style={{ animation: "rh-star-spin 14s linear infinite" }} aria-hidden="true">
                                <defs>
                                    <linearGradient id="rh-star-gold" x1="0" y1="0" x2="1" y2="1">
                                        <stop offset="0%" stopColor="#fff8dc" />
                                        <stop offset="45%" stopColor="#f6c945" />
                                        <stop offset="100%" stopColor="#b7861a" />
                                    </linearGradient>
                                </defs>
                                <polygon points={STAR_POINTS} fill="url(#rh-star-gold)" stroke="#fff3c4" strokeWidth="1" strokeLinejoin="round" />
                                <circle cx="50" cy="50" r="7" fill="#fffbeb" />
                            </svg>
                        </span>
                        {/* gold thread from the star down to its card */}
                        <span className="w-px h-2.5 bg-gradient-to-b from-yellow-200 to-yellow-500 pointer-events-none" />
                        <span className="rh-zikr-card relative w-full px-3 pt-2 pb-1.5 rounded-2xl text-center pointer-events-none" style={{ "--c1": st.c[0], "--c2": st.c[1], "--c3": st.c[2] }}>
                            {/* sheen */}
                            <span className="absolute inset-x-3 top-0 h-1/2 rounded-b-full bg-gradient-to-b from-white/15 to-transparent" />
                            <span dir="rtl" lang="ar" style={{ ...AR_FONT, color: "#fff3c4", textShadow: "0 0 10px rgba(250,204,21,0.45), 0 1px 2px rgba(0,0,0,0.6)" }} className="relative block text-xl font-bold leading-snug">{z.ar}</span>
                            {/* divider with a small diamond */}
                            <span className="relative flex items-center justify-center gap-1.5 my-1">
                                <span className="h-px w-6 bg-gradient-to-r from-transparent to-yellow-400/80" />
                                <span className="w-1.5 h-1.5 rotate-45 bg-yellow-400" />
                                <span className="h-px w-6 bg-gradient-to-l from-transparent to-yellow-400/80" />
                            </span>
                            <span className="relative block text-[10px] font-bold uppercase tracking-wide text-yellow-300 leading-tight">{z.en}</span>
                        </span>
                    </button>
                    </div>
                );
            })}

            <style jsx global>{`
                .rh-night-sky {
                    background-image:
                        radial-gradient(1px 1px at 12% 18%, rgba(255,255,255,0.5), transparent),
                        radial-gradient(1px 1px at 72% 12%, rgba(255,255,255,0.4), transparent),
                        radial-gradient(1.5px 1.5px at 40% 55%, rgba(255,255,255,0.35), transparent),
                        radial-gradient(1px 1px at 85% 68%, rgba(255,255,255,0.45), transparent),
                        radial-gradient(1px 1px at 25% 82%, rgba(255,255,255,0.35), transparent),
                        radial-gradient(1.5px 1.5px at 58% 30%, rgba(255,255,255,0.3), transparent),
                        linear-gradient(to bottom, #06140f, #081a14, #0c0f0b);
                }
                [data-theme=rh-light] .rh-night-sky {
                    background-image:
                        radial-gradient(circle at 80% 8%, rgba(250,204,21,0.18), transparent 40%),
                        linear-gradient(to bottom, #e9f4ec, #f4f3e6, #fbf1d6);
                }
                /* jewel-colour card (per-star --c1..3) with a metallic gold border (padding-box/border-box trick) */
                .rh-zikr-card {
                    border: 1.5px solid transparent;
                    background:
                        radial-gradient(circle at 50% 0%, var(--c1) 0%, var(--c2) 55%, var(--c3) 100%) padding-box,
                        linear-gradient(135deg, #fff1c2, #c8961e 30%, #fde68a 55%, #a37a14 80%, #f3d98a) border-box;
                    box-shadow: 0 0 18px rgba(250,204,21,0.25), 0 10px 22px rgba(0,0,0,0.45);
                }
                [data-theme=rh-light] .rh-zikr-card {
                    box-shadow: 0 0 16px rgba(212,160,23,0.3), 0 10px 22px rgba(15,23,42,0.18);
                }
                @keyframes rh-star-fall { from { top: -150px; } to { top: 100%; } }
                @keyframes rh-star-catch {
                    0% { transform: scale(1); opacity: 1; filter: brightness(1); }
                    40% { transform: scale(1.2); opacity: 1; filter: brightness(1.6); }
                    100% { transform: scale(1.35); opacity: 0; filter: brightness(1.8); }
                }
                @keyframes rh-star-spin { to { transform: rotate(360deg); } }
                @keyframes rh-halo {
                    from { transform: scale(0.85); opacity: 0.6; }
                    to { transform: scale(1.1); opacity: 1; }
                }
            `}</style>
        </GameShell>
    );
}
