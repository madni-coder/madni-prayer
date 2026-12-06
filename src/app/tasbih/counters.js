"use client";
// Alternate tasbih counter skins. Each one only draws the counter and calls
// onTap / onReset; all counting logic stays in page.js.

// ---- Type 1: handheld digital tally counter (emerald body, gold trim, LCD) ----
const SEG = {
    a: "10,8 14,4 46,4 50,8 46,12 14,12",
    b: "54,10 58,14 58,44 54,48 50,44 50,14",
    c: "54,52 58,56 58,86 54,90 50,86 50,56",
    d: "10,92 14,88 46,88 50,92 46,96 14,96",
    e: "6,52 10,56 10,86 6,90 2,86 2,56",
    f: "6,10 10,14 10,44 6,48 2,44 2,14",
    g: "10,50 14,46 46,46 50,50 46,54 14,54",
};
const DIGITS = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];

// One 7-segment digit; unlit segments stay faintly visible like a real LCD.
function SegDigit({ d }) {
    const on = d == null ? "" : DIGITS[d];
    return (
        <svg viewBox="0 0 60 100" className="h-full w-auto" aria-hidden="true">
            <g transform="skewX(-6) translate(6 0)">
                {Object.entries(SEG).map(([k, pts]) => (
                    <polygon key={k} points={pts} fill="#13231a" fillOpacity={on.includes(k) ? 0.92 : 0.07} />
                ))}
            </g>
        </svg>
    );
}

export function TallyCounter({ count, target, onTap, onReset }) {
    const digits = String(Math.min(count, 99999)).padStart(5, " ").split("");
    return (
        <div className="flex flex-col items-center gap-4 mt-6 mb-2">
            <style>{`
                .t1-body { width: min(270px, calc(100vw - 48px)); padding: 22px 20px 28px; position: relative;
                    border-radius: 64px 64px 110px 110px / 56px 56px 120px 120px; border: 3px solid transparent;
                    background: radial-gradient(120% 80% at 30% 15%, #2fcf6a, #15964a 45%, #0a5a2b 100%) padding-box,
                                linear-gradient(160deg, #f3dc93, #a9812c 45%, #e6c873 75%, #8f6a1c) border-box;
                    box-shadow: 0 22px 40px rgba(0,0,0,0.6), inset 0 3px 6px rgba(255,255,255,0.28), inset 0 -14px 24px rgba(0,0,0,0.35); }
                .t1-body::before { content: ""; position: absolute; top: 8px; left: 16%; right: 16%; height: 22%; border-radius: 50%;
                    background: linear-gradient(180deg, rgba(255,255,255,0.22), rgba(255,255,255,0)); pointer-events: none; }
                .t1-bezel { position: relative; z-index: 1; border-radius: 26px; padding: 10px 12px; background: linear-gradient(180deg, #1b1b1b, #050505);
                    box-shadow: 0 0 0 1.5px rgba(212,175,55,0.55), inset 0 2px 4px rgba(255,255,255,0.12), 0 4px 10px rgba(0,0,0,0.5); }
                .t1-lcd { height: 70px; border-radius: 10px; padding: 9px 10px; display: flex; justify-content: flex-end; gap: 3px;
                    background: linear-gradient(180deg, #d5e2bf, #aec393);
                    box-shadow: inset 0 3px 8px rgba(0,0,0,0.35), inset 0 -1px 0 rgba(255,255,255,0.4); }
                .t1-metal { border-radius: 9999px; background: radial-gradient(circle at 40% 30%, #fffaf0, #d8d2c4 45%, #8d8778 100%);
                    box-shadow: 0 0 0 3px #c9a43a, 0 0 0 5px rgba(0,0,0,0.35), 0 6px 10px rgba(0,0,0,0.55), inset 0 -3px 6px rgba(0,0,0,0.25);
                    transition: transform 90ms ease, box-shadow 90ms ease; }
                .t1-metal:active { transform: translateY(3px) scale(0.96); box-shadow: 0 0 0 3px #c9a43a, 0 0 0 5px rgba(0,0,0,0.35), 0 2px 4px rgba(0,0,0,0.5), inset 0 3px 8px rgba(0,0,0,0.3); }
                .t1-main { width: 112px; height: 112px; position: relative; }
                .t1-main::before { content: ""; position: absolute; inset: -34px -60px; border-radius: 50%; } /* bigger hit area */
                .t1-main::after { content: ""; position: absolute; inset: 14px; border-radius: 9999px;
                    background: radial-gradient(circle at 45% 35%, #ffffff, #e9e4d8 50%, #bdb6a5);
                    box-shadow: inset 0 2px 3px rgba(255,255,255,0.9), 0 2px 5px rgba(0,0,0,0.35); }
            `}</style>
            <div className="t1-body">
                <div className="t1-bezel">
                    <div className="t1-lcd" aria-live="polite" aria-label={`Count ${count}`}>
                        {digits.map((d, i) => <SegDigit key={i} d={d === " " ? null : Number(d)} />)}
                    </div>
                </div>
                <div className="flex justify-end mt-4 mr-3">
                    <button type="button" aria-label="Reset counter" onClick={onReset} className="t1-metal w-9 h-9" />
                </div>
                <div className="flex justify-center -mt-2">
                    <button type="button" data-no-touch-fx aria-label="Increment Tasbih" onClick={onTap} className="t1-metal t1-main" />
                </div>
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-warning">
                {target > 0 ? `${count} / ${target}` : "Tap the button to count"}
            </div>
        </div>
    );
}

// Shared: SVG <g> rotated about the centre with a smooth slide.
const spin = (deg) => ({ transform: `rotate(${deg}deg)`, transformOrigin: "0px 0px", transformBox: "view-box", transition: "transform 380ms cubic-bezier(.3,.8,.3,1)" });
const serif = "Georgia, 'Times New Roman', serif";

// Round gold-outlined reset button pinned to the bottom-left of a counter (parent must be `relative`).
const ResetButton = ({ onReset }) => (
    <button type="button" aria-label="Reset counter" onClick={onReset}
        className="absolute left-1 bottom-8 w-10 h-10 rounded-full border border-yellow-500/40 bg-black/30 text-warning flex items-center justify-center text-lg light:bg-base-200">
        ↻
    </button>
);

// ---- Type 2: glowing circle that fills with emerald water ----
export function WaterCounter({ count, target, frac, onTap, onReset }) {
    const level = count > 0 ? Math.max(frac, 0.06) : 0;
    return (
        <div className="relative w-full flex flex-col items-center gap-4 mt-8 mb-2">
            <style>{`
                @keyframes t2wave { from { transform: translateX(0); } to { transform: translateX(-50%); } }
                .t2-orb { width: min(250px, calc(100vw - 80px)); aspect-ratio: 1; border-radius: 9999px; position: relative; overflow: hidden;
                    border: 3px solid transparent;
                    background: radial-gradient(circle at 50% 30%, #1c3426, #0b1510 75%) padding-box,
                                linear-gradient(135deg, #f3dc93, #a9812c 50%, #e6c873) border-box;
                    box-shadow: 0 0 0 10px rgba(30,184,84,0.07), 0 0 50px 14px rgba(30,184,84,0.28), inset 0 8px 20px rgba(0,0,0,0.55);
                    transition: transform 120ms ease; }
                .t2-orb:active { transform: scale(0.97); }
                .t2-water { position: absolute; left: 0; right: 0; bottom: 0; transition: height 450ms cubic-bezier(.3,.8,.3,1);
                    background: linear-gradient(180deg, #2fcf6a, #15964a 45%, #0a5a2b); }
                .t2-wave { position: absolute; left: 0; bottom: 100%; width: 200%; height: 16px; animation: t2wave 3.2s linear infinite; }
                .t2-wave.back { animation-duration: 5s; animation-direction: reverse; opacity: 0.45; height: 20px; }
            `}</style>
            <button type="button" data-no-touch-fx aria-label="Increment Tasbih" onClick={onTap} className="t2-orb">
                <div className="t2-water" style={{ height: `${level * 100}%` }}>
                    {[["back", "#7ee2a2"], ["", "#2fcf6a"]].map(([cls, c]) => (
                        <svg key={cls || "front"} className={`t2-wave ${cls}`} viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true">
                            <path d="M0 8 Q25 0 50 8 T100 8 T150 8 T200 8 V16 H0 Z" fill={c} />
                        </svg>
                    ))}
                </div>
                {/* glass sheen */}
                <span className="absolute top-[5%] left-[28%] right-[28%] h-[14%] rounded-full bg-gradient-to-b from-white/[0.07] to-transparent pointer-events-none" />
                <span className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-6xl font-bold tabular-nums text-rh-cream drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]" style={{ fontFamily: serif }}>{count}</span>
                    {target > 0 && <span className="mt-1 text-xs font-bold tracking-[0.2em] text-warning drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">OF {target}</span>}
                </span>
            </button>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-base-content/70">Tap the circle to count</div>
            <ResetButton onReset={onReset} />
        </div>
    );
}

// Gold gradient + upward tassel shared by the bead tasbihs (knot sits at the top).
const GoldGrad = ({ id }) => (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f3dc93" />
        <stop offset="0.5" stopColor="#a9812c" />
        <stop offset="1" stopColor="#e6c873" />
    </linearGradient>
);
// Tassel fanning upward from y=top (narrow end) to y=top-len (wide end).
const Tassel = ({ top, len, gold, strands = 11 }) => (
    <g>
        <path d={`M-5 ${top} L5 ${top} L8 ${top - 8} L-8 ${top - 8} Z`} fill={gold} />
        {Array.from({ length: strands }, (_, i) => (
            <line key={i} x1={-5 + i} y1={top - 8} x2={-16 + i * (32 / (strands - 1))} y2={top - len} stroke="#e6c873" strokeOpacity="0.85" strokeWidth="1" />
        ))}
    </g>
);

// ---- Type 3: 33-bead misbaha. Beads stay in place; starting just right of the medallion
// and going clockwise, each tap turns the next green jade bead black (onyx). ----
const N3 = 33, R3 = 124, S3 = 10.2, E3 = 4; // beads, ring radius, degrees per bead, extra room beside the medallion
const DIVIDERS3 = [10, 21]; // ornate gold beads at 11 and 22, like a real 33-bead tasbih
const MOSQUE_PATHS = (
    <>
        <rect x="14" y="10" width="4" height="30" /><polygon points="13.5,10 16,3 18.5,10" />
        <rect x="82" y="10" width="4" height="30" /><polygon points="81.5,10 84,3 86.5,10" />
        <path d="M22 40 V32 Q22 26 27 25 Q32 26 32 32 V40 Z" /><path d="M68 40 V32 Q68 26 73 25 Q78 26 78 32 V40 Z" />
        <path d="M32 40 V26 Q32 12 50 8 Q68 12 68 26 V40 Z" /><rect x="49.4" y="1" width="1.2" height="7" />
    </>
);
export function BeadsCounter({ count, target, onTap, onReset }) {
    const k = count === 0 ? 0 : ((count - 1) % N3) + 1; // beads moved this round
    // Medallion at the top (0°); bead 0 sits just right of it, the rest follow clockwise.
    const first = E3 + S3, step = (360 - 2 * first) / (N3 - 1);
    const angle = (b) => first + step * b;
    return (
        <div className="relative w-[calc(100%+3rem)] max-w-[480px] flex flex-col items-center mt-4 mb-2">
            <button type="button" data-no-touch-fx aria-label="Increment Tasbih" onClick={onTap} className="block w-full active:scale-[0.99] transition-transform">
                <svg viewBox="-140 -222 280 366" className="w-full h-auto" aria-hidden="true">
                    <defs>
                        {[["t3green", "#d9ffe6", "#6fe39b", "#18a052", "#07602c", "#022a12"],
                          ["t3black", "#b8b8b8", "#555", "#1a1a1a", "#070707", "#000"]].map(([id, ...c]) => (
                            <radialGradient key={id} id={id} cx="38%" cy="32%" r="72%">
                                {[0, 0.14, 0.45, 0.82, 1].map((o, n) => <stop key={o} offset={o} stopColor={c[n]} />)}
                            </radialGradient>
                        ))}
                        <radialGradient id="t3centre" cx="50%" cy="40%" r="65%">
                            <stop offset="0" stopColor="#14492b" />
                            <stop offset="1" stopColor="#06150c" />
                        </radialGradient>
                        <radialGradient id="t3glow">
                            <stop offset="0.55" stopColor="#1eb854" stopOpacity="0.14" />
                            <stop offset="1" stopColor="#1eb854" stopOpacity="0" />
                        </radialGradient>
                        <GoldGrad id="t3gold" />
                    </defs>
                    <circle r="150" fill="url(#t3glow)" />
                    {/* thread */}
                    <circle r={R3} fill="none" stroke="url(#t3gold)" strokeWidth="1.4" strokeOpacity="0.7" />
                    {Array.from({ length: N3 }, (_, b) => {
                        const a = angle(b);
                        const gold = DIVIDERS3.includes(b);
                        return (
                            <g key={b} style={spin(a)}>
                                <ellipse cy={-R3} cx={-R3 * Math.sin((S3 * Math.PI) / 360)} rx="2.4" ry="5.6" fill="url(#t3gold)" stroke="#8f6a1c" strokeWidth="0.4" />
                                {/* counter-rotate so the shine stays top-left on every bead */}
                                <g style={{ ...spin(-a), transform: `translateY(${-R3}px) rotate(${-a}deg) scale(${b === k - 1 ? 1.12 : 1})` }}>
                                    {gold ? (
                                        <>
                                            <circle r="10.8" fill="url(#t3gold)" style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,0.55))" }} />
                                            <circle r="8.4" fill="none" stroke="#fff3c4" strokeOpacity="0.6" strokeWidth="0.9" strokeDasharray="1 1.6" />
                                            <circle r="5.6" fill={b < k ? "#111" : "#0f6e37"} stroke="#8f6a1c" strokeWidth="1" />
                                            <path d="M0 -3.6 L1.1 -1.1 L3.6 0 L1.1 1.1 L0 3.6 L-1.1 1.1 L-3.6 0 L-1.1 -1.1 Z" fill="#f3d98a" />
                                        </>
                                    ) : (
                                        <>
                                            <circle r="10.2" fill={b < k ? "url(#t3black)" : "url(#t3green)"} style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,0.55))" }} />
                                            <ellipse cx="-3.6" cy="-4.2" rx="3.4" ry="2.1" fill="#fff" fillOpacity={b < k ? 0.55 : 0.8} transform="rotate(-30 -3.6 -4.2)" />
                                        </>
                                    )}
                                </g>
                            </g>
                        );
                    })}
                    {/* top: tassel, small gold bead, crescent medallion */}
                    <Tassel top={-R3 - 27} len={66} gold="url(#t3gold)" />
                    <circle cy={-R3 - 21} r="6" fill="url(#t3gold)" />
                    <g transform={`translate(0 ${-R3})`} style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.6))" }}>
                        <circle r="15" fill="url(#t3gold)" />
                        <circle r="12.2" fill="#0d5a2c" />
                        <circle r="6.6" fill="#f3d98a" cx="-1.5" />
                        <circle r="5.6" fill="#0d5a2c" cx="1" cy="-1" />
                        <path d="M5 -3 L5.7 -1.2 L7.6 -1.2 L6.1 0 L6.7 1.9 L5 0.8 L3.3 1.9 L3.9 0 L2.4 -1.2 L4.3 -1.2 Z" fill="#f3d98a" />
                    </g>
                    {/* centre medallion */}
                    <circle r="84" fill="url(#t3centre)" stroke="url(#t3gold)" strokeWidth="2.2" />
                    <circle r="78" fill="none" stroke="#d4af37" strokeOpacity="0.35" strokeWidth="0.8" />
                    <g fill="#1eb854" fillOpacity="0.16" transform="translate(-42 -66) scale(0.84)">{MOSQUE_PATHS}</g>
                    <text y="22" textAnchor="middle" fontFamily={serif} fontSize="58" fontWeight="bold" fill="#f5e6b8" style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.6))" }}>{count}</text>
                    <line x1="-50" x2="-24" y1="44" y2="44" stroke="#d4af37" strokeOpacity="0.7" strokeWidth="0.8" />
                    <line x1="24" x2="50" y1="44" y2="44" stroke="#d4af37" strokeOpacity="0.7" strokeWidth="0.8" />
                    <text y="47.5" textAnchor="middle" fontFamily={serif} fontSize="10" letterSpacing="2.5" fill="#f3d98a">
                        {target > 0 ? `OF ${target}` : "COUNT"}
                    </text>
                </svg>
            </button>
            <ResetButton onReset={onReset} />
            <div className="mt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-base-content/70">Tap the tasbih to count</div>
        </div>
    );
}

// ---- Type 4: gemstone misbaha (original stone colours) ----
// [highlight, body, edge] per stone
const STONES = [
    ["#ffffff", "#efe6d6", "#a79b86"], // pearl
    ["#9ff0c4", "#16a35b", "#0b4a2a"], // malachite
    ["#e0c3ff", "#8a4fd0", "#3e1d6e"], // amethyst
    ["#6b6b6b", "#1a1a1a", "#000000"], // onyx
    ["#ffffff", "#d9e4ea", "#8796a0"], // clear quartz
    ["#ffe3ea", "#f2a7b8", "#b26478"], // rose quartz
    ["#d9f6ff", "#6fc6e6", "#2a7896"], // aquamarine
    ["#ffd58a", "#b8741a", "#5a3308"], // tiger eye
    ["#d6f5a6", "#7cbf2a", "#3e6812"], // peridot
    ["#8fa8ff", "#2b3fb0", "#121a5c"], // lapis
    ["#ff9a9a", "#c4161c", "#5c0508"], // garnet
    ["#d8d8d8", "#5a5a5a", "#1c1c1c"], // snowflake obsidian
    ["#c8f5e4", "#5fbf9a", "#2a6b52"], // fluorite
];
const N4 = 33, R4 = 120, S4 = 360 / (N4 + 1); // one empty slot at the top for the knot
export function GemstoneCounter({ count, target, onTap, onReset }) {
    const cur = count === 0 ? -1 : (count - 1) % N4;
    return (
        <div className="relative w-[calc(100%+3rem)] max-w-[480px] flex flex-col items-center mt-4 mb-2">
            <button type="button" data-no-touch-fx aria-label="Increment Tasbih" onClick={onTap} className="block w-full active:scale-[0.99] transition-transform">
                <svg viewBox="-138 -250 276 392" className="w-full h-auto" aria-hidden="true">
                    <defs>
                        {STONES.map(([hi, mid, lo], i) => (
                            <radialGradient key={i} id={`t4s${i}`} cx="35%" cy="30%" r="75%">
                                <stop offset="0" stopColor={hi} />
                                <stop offset="0.4" stopColor={mid} />
                                <stop offset="1" stopColor={lo} />
                            </radialGradient>
                        ))}
                        <GoldGrad id="t4gold" />
                    </defs>
                    {/* faint mosque skyline behind the centre */}
                    <g fill="#1eb854" fillOpacity="0.08" transform="translate(-75 -95) scale(1.5)">
                        <rect x="14" y="10" width="4" height="30" /><polygon points="13.5,10 16,3 18.5,10" />
                        <rect x="82" y="10" width="4" height="30" /><polygon points="81.5,10 84,3 86.5,10" />
                        <path d="M22 40 V32 Q22 26 27 25 Q32 26 32 32 V40 Z" /><path d="M68 40 V32 Q68 26 73 25 Q78 26 78 32 V40 Z" />
                        <path d="M32 40 V26 Q32 12 50 8 Q68 12 68 26 V40 Z" />
                    </g>
                    <circle r={R4} fill="none" stroke="#d4af37" strokeOpacity="0.5" strokeWidth="1" />
                    {Array.from({ length: N4 }, (_, i) => {
                        const on = i === cur;
                        return (
                            <g key={i} style={spin(S4 * (i + 1))}>
                                <ellipse cy={-R4} cx={-S4 * 1.05} rx="2" ry="4.5" fill="url(#t4gold)" />
                                <g style={{ transform: `translateY(${-R4}px) scale(${on ? 1.2 : 1})`, transition: "transform 250ms ease" }}>
                                    {on && <circle r="13.5" fill="none" stroke="#facc15" strokeWidth="1.6" style={{ filter: "drop-shadow(0 0 5px #facc15)" }} />}
                                    <circle r="9.6" fill={`url(#t4s${i % STONES.length})`} style={{ filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.6))" }} />
                                    <ellipse cx="-3" cy="-3.5" rx="2.6" ry="1.6" fill="#fff" fillOpacity="0.55" />
                                </g>
                            </g>
                        );
                    })}
                    {/* ornate gold knot, Allah pendant and tassel on top */}
                    <g transform={`translate(0 ${-R4})`}>
                        <line x1="0" y1="-11" x2="0" y2="-22" stroke="url(#t4gold)" strokeWidth="2" />
                        <circle r="11" fill="url(#t4gold)" />
                        <circle r="7" fill="none" stroke="#8f6a1c" strokeWidth="1" />
                        <path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill="#8f6a1c" opacity="0.7" />
                        <circle cy="-34" r="12" fill="#0d1611" stroke="url(#t4gold)" strokeWidth="2.2" />
                        <text y="-29.5" textAnchor="middle" fontSize="11" fill="#f3d98a" fontFamily="serif">الله</text>
                        <Tassel top={-46} len={80} gold="url(#t4gold)" strands={13} />
                    </g>
                    {/* centre medallion */}
                    <circle r="62" fill="#0b120e" fillOpacity="0.75" stroke="url(#t4gold)" strokeWidth="1.2" />
                    <text y="8" textAnchor="middle" fontFamily={serif} fontSize="54" fontWeight="bold" fill="#f5e6b8" style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.6))" }}>{count}</text>
                    <rect x="-44" y="22" width="88" height="20" rx="10" fill="#0b120e" stroke="url(#t4gold)" strokeWidth="1" />
                    <text y="36" textAnchor="middle" fontFamily={serif} fontSize="11" fill="#f3d98a">
                        {target > 0 ? `of ${target}` : "Tasbih Count"}
                    </text>
                </svg>
            </button>
            <div className="mt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-base-content/70">Tap the tasbih to count</div>
            <ResetButton onReset={onReset} />
        </div>
    );
}
