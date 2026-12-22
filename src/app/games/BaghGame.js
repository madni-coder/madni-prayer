"use client";
import { useEffect, useRef, useState } from "react";
import { haptic } from "../../lib/haptics";
import { isIOS, looseZikr, startListening } from "../../lib/zikrVoice";
import GameShell, { AR_FONT } from "./GameShell";
import { correctSound, starSound, unlockSound } from "./sounds";

// Silent on iOS: playing any sound there stops the mic (see VoiceGame).
const SOUND = !isIOS();

const GOAL = 33; // one tasbih: things that fill one garden
const PARTY_MS = 8000;
const STOP_MS = 2600;
const FLASH_MS = 1300;
const TRY_MS = 1200; // unclear speech is judged once the child has paused this long
const REST_MS = 60_000; // nobody spoke: switch the mic off

// Picture for each zikr. The first four are shown (with their names, for the parent) under the garden.
const PICS = {
    tree: { ar: "سُبْحَانَ اللَّهِ", en: "SubhanAllah" },
    diamond: { ar: "اللَّهُ أَكْبَرُ", en: "Allahu Akbar" },
    "red-rose": { ar: "صَلَّى اللَّهُ عَلَىٰ مُحَمَّدٍ", en: "Sallallahu Alaa Muhammad" },
    flower: { ar: "الْحَمْدُ لِلَّهِ", en: "Alhamdulillah" },
    lantern: { en: "Other zikr" },
};
const MAIN = ["tree", "diamond", "red-rose", "flower"];
// index = kind in lib/zikrVoice.js ZIKR_KINDS; everything else is a lantern
const PIC_OF = { 0: "tree", 1: "flower", 2: "diamond", 8: "red-rose", 9: "red-rose", 10: "red-rose", 11: "red-rose", 12: "red-rose" };

// Padav on the way (at = zikr count)
const STATIONS = [
    { at: 0, name: "Shuru" },
    { at: 8, name: "Gulab Bagh", title: "Gulab Bagh aa gaya!" },
    { at: 16, name: "Nehar", title: "Nehar ka pul aa gaya!" },
    { at: 24, name: "Phalon ka Bagh", title: "Phalon ka bagh aa gaya!" },
    { at: GOAL, name: "Bada Darakht", title: "MashaAllah! Poora bagh khil gaya" },
];

// For 3-4 year olds who can't read: no order, no timer, no wrong answer. Any zikr spoken into the
// mic takes the child one step along the garden path and grows something beside it; the end of the path
// shows the whole garden, then a new walk begins.
export default function BaghGame({ onDone, onExit }) {
    const [phase, setPhase] = useState("idle"); // idle | starting | playing
    const [error, setError] = useState("");
    const [garden, setGarden] = useState([]); // [{ id, pic }], one per step
    const [counts, setCounts] = useState({ tree: 0, diamond: 0, "red-rose": 0, flower: 0, lantern: 0 });
    const [gardens, setGardens] = useState(0);
    const [flash, setFlash] = useState(null); // { id, pic }: big picture for a moment
    const [no3d, setNo3d] = useState(false); // WebGL missing: still picture instead, the game itself works the same
    const [ready, setReady] = useState(false); // 3D on screen; until then a still picture of its first view
    const [stop, setStop] = useState(null); // station just reached
    const posterRef = useRef(null);
    const stopT = useRef(0);
    const stageRef = useRef(null);
    const sceneRef = useRef(null);
    const plants = useRef([]);
    const nextId = useRef(0);
    const stopRef = useRef(null);
    const alive = useRef(true);
    const tryT = useRef(0);
    const flashT = useRef(0);
    const partyT = useRef(0);
    const lastTry = useRef({ text: "", at: 0 });

    const full = garden.length === GOAL;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);

    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
            stopRef.current?.();
            [tryT, flashT, partyT, stopT].forEach((t) => clearTimeout(t.current));
        };
    }, []);

    useEffect(() => {
        let gone = false;
        // building the scene keeps the phone busy for a moment, so the picture must be painted first
        const painted = [...posterRef.current.children].find((x) => x.offsetWidth)?.decode().catch(() => {})
            .then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r))));
        Promise.all([import("./baghScene"), painted]).then(([{ createBaghScene }]) => {
            if (gone) return;
            sceneRef.current = createBaghScene(stageRef.current, {
                dark: document.documentElement.dataset.theme !== "rh-light",
                steps: GOAL,
                stations: STATIONS,
                onReady: () => !gone && setReady(true),
            });
            sceneRef.current.sync(plants.current, plants.current.length === GOAL);
        }).catch((e) => { console.warn("Nanha Bagh: 3D not available", e); if (!gone) setNo3d(true); });
        return () => {
            gone = true;
            sceneRef.current?.dispose();
            sceneRef.current = null;
        };
    }, []);
    useEffect(() => { sceneRef.current?.sync(garden, full); }, [garden, full]);

    const setPlants = (list) => {
        plants.current = list;
        setGarden(list);
    };

    const grow = (pic) => {
        clearTimeout(partyT.current);
        const old = plants.current.length >= GOAL ? [] : plants.current;
        const id = nextId.current++;
        const list = [...old, { id, pic }];
        setPlants(list);
        setCounts((c) => ({ ...c, [pic]: c[pic] + 1 }));
        setFlash({ id, pic });
        clearTimeout(flashT.current);
        flashT.current = setTimeout(() => setFlash(null), FLASH_MS);
        const done = list.length === GOAL;
        haptic(done ? "heavy" : "medium");
        if (SOUND) (done ? correctSound : starSound)();
        const st = STATIONS.find((x) => x.at === list.length);
        if (st) {
            setStop(st);
            clearTimeout(stopT.current);
            stopT.current = setTimeout(() => setStop(null), done ? PARTY_MS : STOP_MS);
        }
        if (!done) return;
        setGardens((n) => n + 1);
        partyT.current = setTimeout(() => setPlants([]), PARTY_MS);
    };

    // Small children say it half or unclearly ("Allah", "subhana"). Reward a close try too.
    const onText = (text) => {
        clearTimeout(tryT.current);
        const kind = text ? looseZikr(text) : -1;
        if (kind < 0) return;
        tryT.current = setTimeout(() => {
            const now = Date.now();
            // the recognizer often re-sends the same words as its final result
            if (lastTry.current.text === text && now - lastTry.current.at < 3000) return;
            lastTry.current = { text, at: now };
            grow(PIC_OF[kind] || "lantern");
        }, TRY_MS);
    };

    // Mic off; the garden stays, and the mic button carries on from here.
    const rest = () => {
        stopRef.current?.();
        stopRef.current = null;
        clearTimeout(tryT.current);
        setPhase("idle");
    };

    const start = async () => {
        if (SOUND) unlockSound();
        setError("");
        setPhase("starting");
        try {
            const stop = await startListening({ onZikr: (k) => grow(PIC_OF[k] || "lantern"), onText });
            if (!alive.current) return stop();
            stopRef.current = stop;
            setPhase("playing");
            if (document.hidden) rest(); // app was left while the mic was still starting
        } catch (e) {
            if (!alive.current) return;
            setError(e?.message || "Mic start nahi hua");
            setPhase("idle");
        }
    };

    // Same background handling as VoiceGame: WebViews don't always fire visibilitychange.
    useEffect(() => {
        if (phase !== "playing") return;
        const onVis = () => document.hidden && rest();
        document.addEventListener("visibilitychange", onVis);
        window.addEventListener("blur", rest);
        window.addEventListener("pagehide", rest);
        let unFocus;
        let gone = false;
        (async () => {
            try {
                const { getCurrentWindow } = await import("@tauri-apps/api/window");
                const un = await getCurrentWindow().onFocusChanged(({ payload }) => !payload && rest());
                gone ? un() : (unFocus = un);
            } catch {}
        })();
        return () => {
            gone = true;
            unFocus?.();
            document.removeEventListener("visibilitychange", onVis);
            window.removeEventListener("blur", rest);
            window.removeEventListener("pagehide", rest);
        };
    }, [phase]);

    useEffect(() => {
        if (phase !== "playing") return;
        const t = setTimeout(rest, REST_MS);
        return () => clearTimeout(t);
    }, [phase, total]);

    const next = STATIONS.find((x) => x.at > garden.length);
    const stats = [...Object.entries(PICS).map(([k, p]) => ({ label: p.en, value: counts[k] })), { label: "Gardens", value: gardens }];

    return (
        <GameShell
            title="Nanha Bagh"
            hasSound={SOUND}
            hint="Bachche se zikr bulwaiye, bagh khilega"
            total={total}
            stats={stats}
            onExit={onExit}
            onEnd={() => {
                rest(); // mic off right away
                total ? onDone(total, null, stats) : onExit();
            }}
        >
            <div className="absolute inset-0 overflow-hidden bg-[#1c4440] light:bg-[#d5e6e6]">
                <div ref={stageRef} className="absolute inset-0" aria-hidden="true" />
                {/* pictures of the first view, taken from the scene itself: retake them when the start of the path changes */}
                <div ref={posterRef} aria-hidden="true" className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${ready ? "opacity-0" : ""}`}>
                    <img src="/bagh/start-night.webp" alt="" className="w-full h-full object-cover light:hidden" />
                    <img src="/bagh/start-day.webp" alt="" className="w-full h-full object-cover hidden light:block" />
                </div>
                {full &&
                    Array.from({ length: 12 }, (_, i) => (
                        <div key={i} className="absolute w-[8%] max-w-10 rh-bagh-rain" style={{ left: `${(i * 37) % 92}%`, animationDelay: `${i * 0.2}s` }}>
                            <Pic name={i % 2 ? "red-rose" : "flower"} />
                        </div>
                    ))}
                {flash && no3d && (
                    <div key={flash.id} className="absolute left-1/2 top-[24%] w-40 -ml-20 pointer-events-none rh-bagh-flash">
                        <Pic name={flash.pic} className="w-full h-44 object-contain" />
                    </div>
                )}

                {/* whole walk at a glance */}
                <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#02140a]/70 to-transparent light:from-white/70 pointer-events-none" />
                <div className="absolute inset-x-8 top-4 h-1.5 rounded-full bg-white/25 light:bg-black/15" aria-hidden="true">
                    <div className="h-full rounded-full bg-yellow-400 light:bg-secondary transition-[width] duration-500" style={{ width: `${(garden.length / GOAL) * 100}%` }} />
                    {STATIONS.map((st) => (
                        <span key={st.name} className={`absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-yellow-400 light:border-secondary ${garden.length >= st.at ? "bg-yellow-400 light:bg-secondary" : "bg-[#02140a] light:bg-white"}`} style={{ left: `${(st.at / GOAL) * 100}%` }} />
                    ))}
                </div>
                <p className="absolute inset-x-0 top-8 text-center text-white light:text-base-content text-xs font-semibold tabular-nums [text-shadow:0_1px_3px_rgba(0,0,0,0.7)] light:[text-shadow:0_0_4px_#fff]">
                    {garden.length} / {GOAL} qadam{next && ` · Agla padav: ${next.name} (${next.at - garden.length})`}
                </p>
                {stop && (
                    <div key={stop.name} role="status" className="absolute inset-x-10 top-14 px-4 py-2.5 rounded-2xl bg-[#0b2a1c]/90 border border-yellow-400/40 text-center shadow-[0_10px_30px_rgba(0,0,0,0.45)] rh-bagh-stop">
                        <p className="text-yellow-300 font-bold">{stop.title}</p>
                    </div>
                )}

                {/* controls stand on the same lawn */}
                <div className="absolute z-[4] inset-x-0 bottom-0 px-3 pt-10 bg-gradient-to-t from-[#04140a]/90 via-[#04140a]/60 via-60% to-transparent" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 8px)" }}>
                    {error && <p role="alert" className="text-sm font-semibold text-center text-warning mb-1">{error}. Tab tak tasveer dabakar khelein.</p>}
                    {/* hidden while listening; comes back when the mic stops (silence, app left, error) */}
                    {phase !== "playing" && (
                        <div className="flex justify-center pb-3">
                            <button
                                type="button"
                                onClick={start}
                                disabled={phase === "starting"}
                                aria-label="Mic chalu karein"
                                className="relative w-[72px] h-[72px] rounded-full active:scale-95 transition-transform"
                            >
                                <span
                                    className={`relative flex w-full h-full items-center justify-center rounded-full text-white ${phase === "idle" ? "rh-bagh-call" : ""}`}
                                    style={{
                                        background: "radial-gradient(circle at 36% 22%, #a7f3c0 0%, #34c46a 26%, #17994a 58%, #0b5d2b 100%)",
                                        boxShadow: "inset 0 3px 5px rgba(255,255,255,0.55), inset 0 -8px 12px rgba(0,40,15,0.55), 0 5px 0 #0a4a23, 0 11px 16px rgba(0,0,0,0.45)",
                                    }}
                                >
                                    {phase === "starting" ? <span className="loading loading-spinner loading-lg" /> : <Pic name="mic" className="h-[78%] w-auto drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]" />}
                                </span>
                            </button>
                        </div>
                    )}
                    <div className="grid grid-cols-4 gap-1 max-w-sm mx-auto text-white">
                        {MAIN.map((k) => {
                            const { ar, en } = PICS[k];
                            return (
                                <button key={k} type="button" disabled={!error} onClick={() => grow(k)} aria-label={en} className="flex flex-col items-center rounded-2xl px-0.5 py-1 enabled:active:scale-95 enabled:bg-white/15 transition-transform">
                                    <Pic name={k} className="w-8 h-8 object-contain" />
                                    <span dir="rtl" lang="ar" style={AR_FONT} className="text-xs leading-snug text-center">{ar}</span>
                                    <span className="text-[11px] leading-tight text-center opacity-90">{en}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
            {/* plain <style>, not styled-jsx: Next 16.0.10's styled-jsx transform hangs forever on this file */}
            <style>{`
                @keyframes rh-bagh-flash {
                    0% { transform: scale(0); opacity: 0; }
                    30% { transform: scale(1.15); opacity: 1; }
                    65% { transform: scale(1); opacity: 1; }
                    100% { transform: scale(0.4); opacity: 0; }
                }
                .rh-bagh-flash { animation: rh-bagh-flash ${FLASH_MS}ms ease-out forwards; }
                @keyframes rh-bagh-stop { from { transform: translateY(10px) scale(0.95); opacity: 0; } }
                .rh-bagh-stop { animation: rh-bagh-stop 0.4s ease-out; }
                @keyframes rh-bagh-rain { from { top: -12%; transform: rotate(0); } to { top: 105%; transform: rotate(200deg); } }
                .rh-bagh-rain { top: -12%; animation: rh-bagh-rain 2.4s linear infinite; }
                @keyframes rh-bagh-call { from { transform: scale(0.94); } to { transform: scale(1.08); } }
                .rh-bagh-call { animation: rh-bagh-call 700ms ease-in-out infinite alternate; }
            `}</style>
        </GameShell>
    );
}

// 3D pictures in public/bagh, rendered by scripts/render-bagh.mjs
function Pic({ name, className = "w-full" }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/bagh/${name}.webp`} alt="" draggable={false} className={`block pointer-events-none ${className}`} />;
}
