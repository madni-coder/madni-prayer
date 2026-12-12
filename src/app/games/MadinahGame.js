"use client";
import { useEffect, useRef, useState } from "react";
import { haptic } from "../../lib/haptics";
import { starSound, correctSound } from "./sounds";
import GameShell, { AR_FONT } from "./GameShell";

const DUROOD = { ar: "اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", en: "Allahumma salli ala Muhammad" };
const STEPS = 100; // duroods per journey
const MIN_GAP_MS = 700; // one Durood takes longer than this; ignore tap spam
const STOP_MS = 2600;
// winding road from the bottom of the screen up to the Gumbad
const ROAD = "M50 164 C 10 154, 90 140, 50 128 C 10 116, 90 102, 50 90 C 10 78, 90 66, 50 55";
// Padav on the way: Home → Umrah → Tawaf → Sa'i → Hotel → Madina Sharif (the end, drawn above)
const STATIONS = [
    { at: 0, name: "Home" },
    { at: 20, name: "Umrah", title: "Labbaik Allahumma Labbaik!" },
    { at: 40, name: "Tawaf", title: "Tawaf" },
    { at: 60, name: "Sa'i", title: "Safa aur Marwah" },
    { at: 80, name: "Hotel", title: "Umrah mukammal, MashaAllah!" },
];
const PALMS = [[8, 160, 1.1], [92, 146, 0.9], [7, 112, 0.8], [93, 94, 1], [9, 66, 0.75], [91, 50, 0.7]];
const SKY_STARS = [[14, 10], [28, 26], [84, 8], [70, 30], [10, 40], [92, 22], [40, 6], [62, 14]];

// Destination artwork (Masjid-e-Nabawi + "Madina Sharif" banner), 3:2 WebP in /public.
function MasjidNabawi() {
    return (
        <>
            {/* feather left/right/top edges so the artwork's background melts into the sky;
                the bottom is only trimmed at the very edge so the "Madina Sharif" banner stays whole */}
            <linearGradient id="rh-madina-fade-x">
                <stop offset="0" stopColor="#000" />
                <stop offset="0.14" stopColor="#fff" />
                <stop offset="0.86" stopColor="#fff" />
                <stop offset="1" stopColor="#000" />
            </linearGradient>
            <linearGradient id="rh-madina-fade-y" x2="0" y2="1">
                <stop offset="0" stopColor="#000" />
                <stop offset="0.12" stopColor="#fff" />
                <stop offset="0.97" stopColor="#fff" />
                <stop offset="1" stopColor="#000" />
            </linearGradient>
            <mask id="rh-madina-mask-x" maskContentUnits="objectBoundingBox">
                <rect width="1" height="1" fill="url(#rh-madina-fade-x)" />
            </mask>
            <mask id="rh-madina-mask-y" maskContentUnits="objectBoundingBox">
                <rect width="1" height="1" fill="url(#rh-madina-fade-y)" />
            </mask>
            {/* light mode: the dark artwork as a framed card instead of a fade into a light sky */}
            <clipPath id="rh-madina-card">
                <rect x="15" y="3" width="70" height="46.67" rx="5" />
            </clipPath>
            <g className="hidden light:inline">
                <rect x="15" y="4.2" width="70" height="46.67" rx="5" fill="rgba(15,23,42,0.12)" />
                <image href="/madina-sharif.webp" x="15" y="3" width="70" height="46.67" clipPath="url(#rh-madina-card)" preserveAspectRatio="xMidYMid slice" />
                <rect x="15" y="3" width="70" height="46.67" rx="5" fill="none" stroke="#d4a017" strokeWidth="0.8" />
            </g>
            <g className="light:hidden" mask="url(#rh-madina-mask-y)">
                <image href="/madina-sharif.webp" x="13" y="2" width="74" height="49.33" mask="url(#rh-madina-mask-x)" preserveAspectRatio="xMidYMid slice" />
            </g>
        </>
    );
}

function Palm({ x, y, s, i }) {
    return (
        <g transform={`translate(${x} ${y}) scale(${s})`}>
            <g
                className="fill-none stroke-[#2f5e3f] light:stroke-[#5b8f6a]"
                strokeWidth="1.3"
                strokeLinecap="round"
                style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: `rh-sway-palm ${3 + i * 0.4}s ease-in-out infinite alternate` }}
            >
                <path d="M0 0 Q1.5 -7 0 -14" strokeWidth="1.6" className="stroke-[#5c4a2a] light:stroke-[#8a7048]" />
                <path d="M0 -14 Q-5 -16 -8 -12" />
                <path d="M0 -14 Q5 -16 8 -12" />
                <path d="M0 -14 Q-4 -19 -7 -19" />
                <path d="M0 -14 Q4 -19 7 -19" />
                <path d="M0 -14 Q0.5 -18 0 -21" />
            </g>
        </g>
    );
}

// Every tap = one Durood = one step along the road, Home → Umrah → Tawaf → Sa'i → Hotel →
// Madina Sharif. 100 steps reach the Gumbad-e-Khazra; then a new journey begins.
export default function MadinahGame({ onDone, onExit }) {
    const [count, setCount] = useState(0);
    const [step, setStep] = useState(0);
    const [journeys, setJourneys] = useState(0);
    const [arrived, setArrived] = useState(false);
    const [round, setRound] = useState(0); // remounts road/traveller on a new journey so they snap back instead of animating backwards
    const [stop, setStop] = useState(null); // station just reached
    const [len, setLen] = useState(0);
    const roadRef = useRef(null);
    const lastTap = useRef(0);
    const stopTimer = useRef(0);

    useEffect(() => setLen(roadRef.current.getTotalLength()), []);
    useEffect(() => () => clearTimeout(stopTimer.current), []);

    const tap = () => {
        const now = Date.now();
        if (now - lastTap.current < MIN_GAP_MS) return;
        lastTap.current = now;
        // At Madina Sharif the whole road stays lit until the next tap starts a new journey.
        if (arrived) {
            setArrived(false);
            setStep(0);
            setRound((n) => n + 1);
            return;
        }
        setCount((c) => c + 1);
        haptic("light");
        starSound();
        const next = step + 1;
        setStep(next);
        const st = STATIONS.find((x) => x.at === next);
        if (st) {
            setStop(st);
            haptic("medium");
            correctSound();
            clearTimeout(stopTimer.current);
            stopTimer.current = setTimeout(() => setStop(null), STOP_MS);
        }
        if (next < STEPS) return;
        setArrived(true);
        setJourneys((j) => j + 1);
    };

    const progress = step / STEPS;
    const at = (p) => (len && roadRef.current ? roadRef.current.getPointAtLength(len * p) : { x: 50, y: 164 });
    const orb = at(progress);
    const nextStation = STATIONS.find((x) => x.at > step) || { at: STEPS, name: "Madina Sharif" };
    const stats = [{ label: "Durood", value: count }, { label: "Journeys done", value: journeys }];

    return (
        <GameShell
            title="Safar-e-Madinah"
            hint="Har Durood par ek qadam Madina Sharif ki ore"
            total={count}
            stats={stats}
            hasSound
            onExit={onExit}
            onEnd={() => onDone(count, null, stats)}
            onAreaPointerDown={tap}
            areaClassName="bg-gradient-to-b from-[#002d0a] via-[#011f08] to-[#020f05] light:from-[#eef6ef] light:via-[#f8f2e3] light:to-[#efe2bf]" // dark: matches the Madina artwork's green
        >
            <div className="absolute inset-0 flex flex-col pointer-events-none">
                {/* sand dunes: stretched edge to edge across the whole screen, behind the road and text */}
                <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 w-full h-[24%]" aria-hidden="true">
                    <path d="M0 30 L0 14 Q18 4 38 12 T78 8 T100 4 L100 30 Z" className="fill-[#3a2f1a]/60 light:fill-[#e8d9b0]/70" />
                    <path d="M0 30 L0 22 Q25 14 50 21 T100 18 L100 30 Z" className="fill-[#4a3c20]/60 light:fill-[#dcc890]/70" />
                </svg>
                <div className="shrink-0 pt-3 text-center">
                    <p dir="rtl" lang="ar" style={{ ...AR_FONT, color: "#f5e6b8" }} className="text-2xl font-bold light:!text-secondary">{DUROOD.ar}</p>
                    <p className="text-xs text-white/60 light:text-base-content/60 mt-0.5">{DUROOD.en}</p>
                </div>

                <svg viewBox="0 0 100 170" preserveAspectRatio="xMidYMid meet" className="relative flex-1 w-full min-h-0" aria-hidden="true">
                    <defs>
                        <mask id="rh-travelled" maskUnits="userSpaceOnUse">
                            <path key={round} d={ROAD} fill="none" stroke="#fff" strokeWidth="6" strokeDasharray={len || 1} style={{ strokeDashoffset: (len || 1) * (1 - progress), transition: "stroke-dashoffset 0.5s ease" }} />
                        </mask>
                        <radialGradient id="rh-dome-rays">
                            <stop offset="0%" stopColor="#facc15" stopOpacity="0.55" />
                            <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
                        </radialGradient>
                    </defs>

                    {/* twinkling sky (dark mode) */}
                    {SKY_STARS.map(([x, y], i) => (
                        <circle key={i} cx={x} cy={y} r="0.6" className="fill-white/80 light:fill-transparent" style={{ animation: `rh-twinkle ${1.6 + (i % 4) * 0.5}s ease-in-out infinite alternate` }} />
                    ))}


                    {PALMS.map(([x, y, s], i) => <Palm key={i} x={x} y={y} s={s} i={i} />)}

                    {/* light rays behind the Gumbad, stronger as you get closer */}
                    <g style={{ opacity: arrived ? 1 : progress * 0.8, transition: "opacity 0.5s" }}>
                        <circle cx="50" cy="20" r="26" fill="url(#rh-dome-rays)" />
                        <g style={{ transformOrigin: "50px 20px", animation: "rh-rays 18s linear infinite" }} stroke="#facc15" strokeOpacity="0.35" strokeWidth="0.8">
                            {Array.from({ length: 12 }, (_, i) => {
                                const a = (i * Math.PI) / 6;
                                return <line key={i} x1={50 + Math.cos(a) * 14} y1={20 + Math.sin(a) * 14} x2={50 + Math.cos(a) * 26} y2={20 + Math.sin(a) * 26} />;
                            })}
                        </g>
                    </g>

                    {/* Destination: Masjid-e-Nabawi with the Gumbad-e-Khazra — dim until you get close, glows on arrival */}
                    <g
                        style={{
                            filter: arrived ? "drop-shadow(0 0 8px rgba(74,222,128,0.9))" : "none",
                            transformOrigin: "50px 40px",
                            animation: arrived ? "rh-arrive 0.8s ease-in-out 3 alternate" : undefined,
                            transition: "filter 0.4s",
                        }}
                    >
                        <MasjidNabawi />
                    </g>

                    {/* road: sandy bed, flowing centre dashes, gold travelled part with moving shimmer */}
                    <path ref={roadRef} d={ROAD} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-[#6b5a35]/50 light:stroke-[#d9c48f]/80" />
                    <path d={ROAD} fill="none" strokeWidth="0.7" strokeDasharray="2 3" className="stroke-white/30 light:stroke-[#8a7048]/50" style={{ animation: "rh-road-dash 0.8s linear infinite" }} />
                    {len > 0 && (
                        <g mask="url(#rh-travelled)">
                            <path d={ROAD} fill="none" stroke="#facc15" strokeWidth="4" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 3px rgba(250,204,21,0.8))" }} />
                            <path d={ROAD} fill="none" stroke="#fffbe6" strokeWidth="2" strokeDasharray="3 14" strokeLinecap="round" style={{ animation: "rh-road-flow 0.9s linear infinite" }} />
                        </g>
                    )}

                    {/* padav: dot + name */}
                    {len > 0 && STATIONS.map((st) => {
                        const p = at(st.at / STEPS);
                        const passed = step >= st.at;
                        const right = p.x < 50;
                        return (
                            <g key={st.name}>
                                <circle cx={p.x} cy={p.y} r="2.8" fill={passed ? "#facc15" : "#ffffff00"} stroke="#facc15" strokeWidth="0.9" className={passed ? "light:fill-[#d4a017] light:stroke-[#a37a14]" : "light:fill-white light:stroke-[#b8901f]"} />
                                <text
                                    x={right ? p.x + 5.5 : p.x - 5.5}
                                    y={p.y + 1.5}
                                    textAnchor={right ? "start" : "end"}
                                    fontSize="5"
                                    fontWeight="800"
                                    fill="#ffffff"
                                    fillOpacity={passed ? 1 : 0.8}
                                    stroke="#0b1a12"
                                    strokeWidth="1.4"
                                    strokeLinejoin="round"
                                    paintOrder="stroke"
                                    className="light:fill-[#14532d] light:stroke-white"
                                >
                                    {st.name}
                                </text>
                            </g>
                        );
                    })}

                    {/* traveller */}
                    <g key={round} style={{ transform: `translate(${orb.x}px, ${orb.y}px)`, transition: "transform 0.5s ease" }}>
                        <circle r="7" fill="rgba(253,224,71,0.25)" style={{ transformBox: "fill-box", transformOrigin: "center", animation: "rh-orb-glow 1.4s ease-in-out infinite alternate" }} />
                        {step > 0 && (
                            <g key={step}>
                                <circle r="4" fill="none" stroke="#facc15" strokeWidth="0.8" style={{ transformBox: "fill-box", transformOrigin: "center", animation: "rh-step-ring 0.7s ease-out forwards" }} />
                                <text y="-7" textAnchor="middle" fontSize="4.5" fontWeight="800" className="fill-yellow-300 light:fill-[#a37a14]" style={{ animation: "rh-plus-one 0.9s ease-out forwards" }}>+1</text>
                            </g>
                        )}
                        <circle r="3.2" fill="#fff7d1" stroke="#facc15" strokeWidth="1" />
                    </g>
                </svg>

                <div className="relative shrink-0 pb-10 px-5 text-center">
                    {arrived ? (
                        <>
                            <p className="text-yellow-300 light:text-secondary font-bold text-base leading-snug break-words">MashaAllah! Madina Sharif pahunch gaye</p>
                            <p className="text-white/60 light:text-base-content/60 text-xs mt-0.5">Naya safar shuru karne ke liye tap karein</p>
                        </>
                    ) : (
                        <>
                            <p className="text-white/80 light:text-base-content/80 text-sm font-bold tabular-nums">{step} / {STEPS} qadam</p>
                            <p className="text-white/50 light:text-base-content/50 text-xs mt-0.5">Agla padav: {nextStation.name} ({nextStation.at - step} qadam)</p>
                        </>
                    )}
                </div>

                {stop && !arrived && (
                    <div key={stop.name} className="absolute inset-x-6 top-1/3 px-4 py-3 rounded-2xl bg-[#0b2a1c]/90 border border-yellow-400/40 text-center shadow-[0_10px_30px_rgba(0,0,0,0.45)]" style={{ animation: "rh-stop-in 0.4s ease-out" }}>
                        <p className="text-yellow-300 font-bold">{stop.title}</p>
                        <p className="text-white/80 text-xs mt-1">Durood Sharif padhte rahiye</p>
                    </div>
                )}
            </div>

            <style jsx global>{`
                @keyframes rh-road-flow { to { stroke-dashoffset: -17; } }
                @keyframes rh-road-dash { to { stroke-dashoffset: -5; } }
                @keyframes rh-arrive { from { transform: scale(1); } to { transform: scale(1.06); } }
                @keyframes rh-rays { to { transform: rotate(360deg); } }
                @keyframes rh-twinkle { from { opacity: 0.2; } to { opacity: 1; } }
                @keyframes rh-sway-palm { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }
                @keyframes rh-orb-glow { from { transform: scale(0.8); opacity: 0.6; } to { transform: scale(1.25); opacity: 1; } }
                @keyframes rh-step-ring { from { transform: scale(1); opacity: 1; } to { transform: scale(3); opacity: 0; } }
                @keyframes rh-plus-one { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-8px); opacity: 0; } }
                @keyframes rh-stop-in { from { transform: translateY(10px) scale(0.95); opacity: 0; } to { transform: none; opacity: 1; } }
            `}</style>
        </GameShell>
    );
}
