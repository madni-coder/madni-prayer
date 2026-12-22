"use client";
import { useEffect, useRef, useState } from "react";
import { haptic } from "../../lib/haptics";
import { starSound, correctSound } from "./sounds";
import GameShell, { AR_FONT } from "./GameShell";
import RhLoader from "../../components/RhLoader.client";

const DUROOD = { ar: "اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", en: "Allahumma salli ala Muhammad" };
const STEPS = 100; // duroods per journey
const MIN_GAP_MS = 700; // one Durood takes longer than this; ignore tap spam
const STOP_MS = 2600;
const SALAM_MS = 1800;
const BOSA_MS = 1000; // bowing, the bosa and straightening up; a tap ends it sooner
const SALAM = "As Salato Wassalamu Aalaika Ya Rasool Allah";
// Padav on the way: Home → Umrah → Tawaf → Sa'i → Hotel → Madina Sharif (the end, drawn above)
const STATIONS = [
    { at: 0, name: "Home" },
    { at: 1, name: "Umrah", title: "Labbaik Allahumma Labbaik!" },
    { at: 5, name: "Tawaf", title: "Tawaf" },
    { at: 36, name: "Sa'i", title: "Safa aur Marwah" },
    { at: 70, name: "Hotel", title: "Umrah mukammal, MashaAllah!" },
];
// The 100 steps: 5 to Makkah + tawaf 7 × 4 = 28 + 3 to Safa + sa'i 7 × 3 = 21 + 13 to the hotel + 30 to Madina Sharif.
// rounds: the steps on which you are at Hajr-e-Aswad — the start of the tawaf, then the end of each of the
// 7 rounds. sai: the steps in which the 7 lengths Safa ⇄ Marwah are walked.
const LAPS = { gate: 1, rounds: [5, 9, 13, 17, 21, 25, 29, 33], sai: [36, 57], hotel: 70 };
const lapText = (step) => {
    const done = LAPS.rounds.filter((x) => x <= step).length; // 1 = in the first round
    if (done && step < LAPS.rounds[7]) return `Tawaf: chakkar ${done} / 7`;
    const [from, to] = LAPS.sai;
    if (step >= from && step < to) {
        const n = Math.floor(((step - from) * 7) / (to - from)) + 1;
        return `Sa'i ${n} / 7: ${n % 2 ? "Safa se Marwah" : "Marwah se Safa"}`;
    }
    return null;
};

// Every tap = one Durood = one step along the road, Home → Umrah → Tawaf → Sa'i → Hotel →
// Madina Sharif. 100 steps reach the Gumbad-e-Khazra; then a new journey begins.
export default function MadinahGame({ onDone, onExit }) {
    const [count, setCount] = useState(0);
    const [step, setStep] = useState(0);
    const [journeys, setJourneys] = useState(0);
    const [arrived, setArrived] = useState(false);
    const [stop, setStop] = useState(null); // station just reached
    const [no3d, setNo3d] = useState(false); // WebGL missing: still picture instead, the game itself works the same
    const [ready, setReady] = useState(false); // 3D on screen; until then the loader
    const hostRef = useRef(null);
    const loaderRef = useRef(null);
    const sceneRef = useRef(null);
    const stepRef = useRef(0);
    const [bosa, setBosa] = useState(0); // at Hajr-e-Aswad: 1 = waiting for the bosa, 2 = bosa given
    const lastTap = useRef(0);
    const bosaTimer = useRef(0);
    const stopTimer = useRef(0);

    useEffect(() => {
        let gone = false;
        // building the scene keeps the phone busy for a moment, so the loader must be painted first
        const painted = loaderRef.current.querySelector("img").decode().catch(() => {})
            .then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r))));
        Promise.all([import("./madinahScene"), painted]).then(([{ createMadinahScene }]) => {
            if (gone) return;
            sceneRef.current = createMadinahScene(hostRef.current, {
                dark: document.documentElement.dataset.theme !== "rh-light",
                laps: LAPS,
                stations: STATIONS.map((x) => x.name),
                onReady: () => !gone && setReady(true),
            });
            sceneRef.current.go(stepRef.current);
        }).catch(() => !gone && setNo3d(true));
        return () => {
            gone = true;
            sceneRef.current?.dispose();
            sceneRef.current = null;
        };
    }, []);
    useEffect(() => {
        stepRef.current = step;
        sceneRef.current?.go(step);
    }, [step]);
    useEffect(() => { sceneRef.current?.hajr(bosa); }, [bosa]);
    useEffect(() => () => { clearTimeout(stopTimer.current); clearTimeout(bosaTimer.current); }, []);

    const tap = () => {
        if (!ready && !no3d) return; // still loading
        const now = Date.now();
        if (now - lastTap.current < (bosa === 2 ? 300 : MIN_GAP_MS)) return;
        lastTap.current = now;
        // At Madina Sharif the whole road stays lit until the next tap starts a new journey.
        if (arrived) {
            setArrived(false);
            setStep(0);
            return;
        }
        // Hajr-e-Aswad: this tap is the bosa (not a Durood); the next round starts after it.
        // A tap while it is being given is already the next Durood: count it and walk on.
        if (bosa === 2) {
            clearTimeout(bosaTimer.current);
            setBosa(0);
        } else if (bosa) {
            setBosa(2);
            haptic("medium");
            correctSound();
            bosaTimer.current = setTimeout(() => setBosa(0), BOSA_MS);
            return;
        }
        setCount((c) => c + 1);
        haptic("light");
        starSound();
        const next = step + 1;
        setStep(next);
        if (LAPS.rounds.includes(next)) {
            setStop(null);
            setBosa(1);
            haptic("medium");
            return;
        }
        const st = STATIONS.find((x) => x.at === next);
        if (st) {
            setStop(st);
            haptic("medium");
            correctSound();
            clearTimeout(stopTimer.current);
            stopTimer.current = setTimeout(() => setStop(null), STOP_MS);
        }
        if (next < STEPS) return;
        lastTap.current = now + SALAM_MS; // time to stand there and say salaam before a tap starts a new journey
        setArrived(true);
        setJourneys((j) => j + 1);
    };

    const nextStation = STATIONS.find((x) => x.at > step) || { at: STEPS, name: "Madina Sharif" };
    const lap = lapText(step);
    const round = LAPS.rounds.indexOf(step); // rounds finished when standing at Hajr-e-Aswad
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
            tapAnywhere
            areaClassName="bg-gradient-to-b from-[#002d0a] via-[#011f08] to-[#020f05] light:from-[#eef6ef] light:via-[#f8f2e3] light:to-[#efe2bf]" // dark: matches the Madina artwork's green
        >
            <div className="absolute inset-0 flex flex-col pointer-events-none">
                <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />
                {no3d && <img src="/madina-sharif.webp" alt="Madina Sharif" className="absolute inset-x-0 top-1/4 w-full" />}
                {/* soft shade behind the text, top and bottom */}
                <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#02140a]/85 to-transparent light:from-white/85" />
                <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#02140a]/90 to-transparent light:from-white/90" />
                <div className="relative shrink-0 pt-3 text-center">
                    <p dir="rtl" lang="ar" style={{ ...AR_FONT, color: "#f5e6b8" }} className="text-2xl font-bold light:!text-secondary">{DUROOD.ar}</p>
                    <p className="text-xs text-white/80 light:text-base-content/80 mt-0.5">{DUROOD.en}</p>
                </div>

                {/* whole journey at a glance */}
                <div className="relative mx-8 mt-3 h-1.5 rounded-full bg-white/25 light:bg-black/15" aria-hidden="true">
                    <div className="h-full rounded-full bg-yellow-400 light:bg-secondary transition-[width] duration-500" style={{ width: `${(step / STEPS) * 100}%` }} />
                    {[...STATIONS.filter((x) => x.at !== LAPS.gate), { at: STEPS, name: "Madina" }].map((st) => (
                        <span key={st.name} className={`absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-yellow-400 light:border-secondary ${step >= st.at ? "bg-yellow-400 light:bg-secondary" : "bg-[#02140a] light:bg-white"}`} style={{ left: `${(st.at / STEPS) * 100}%` }} />
                    ))}
                </div>
                <div className="flex-1" />

                <div className="relative shrink-0 pb-10 px-5 text-center">
                    {arrived ? (
                        <>
                            <div role="status" className="mb-3 px-4 py-3 rounded-2xl bg-[#0b2a1c]/95 border-2 border-yellow-400/70 shadow-[0_10px_30px_rgba(0,0,0,0.45)]" style={{ animation: "rh-stop-in 0.6s ease-out 1.2s both" }}>
                                <p className="text-white/85 text-sm font-semibold">Say</p>
                                <p className="text-yellow-300 font-bold text-xl leading-snug mt-0.5">&ldquo;{SALAM}&rdquo;</p>
                            </div>
                            <p className="text-white/80 light:text-base-content/80 text-xs mt-0.5">Naya safar shuru karne ke liye tap karein</p>
                        </>
                    ) : bosa ? (
                        <div key={bosa} role="status" className="px-4 py-3 rounded-2xl bg-[#0b2a1c]/95 border-2 border-yellow-400/70 shadow-[0_10px_30px_rgba(0,0,0,0.45)]" style={{ animation: `rh-stop-in 0.4s ease-out ${bosa === 1 ? 0.9 : 0}s both` }}>
                            <p className="text-white/85 text-sm font-semibold">{bosa === 2 ? "MashaAllah! Bosa le liya" : `Hajr-e-Aswad${round ? ` — chakkar ${round} poora` : ""}`}</p>
                            <p className={`text-yellow-300 font-bold text-xl leading-snug mt-0.5 ${bosa === 1 ? "animate-pulse" : ""}`}>
                                {bosa === 1 ? "Tap karke Hajr-e-Aswad ko chumiye, bosa lijiye" : round < 7 ? `Ab chakkar ${round + 1} shuru karein` : "Tawaf mukammal! Ab Safa-Marwah"}
                            </p>
                        </div>
                    ) : (
                        <>
                            <p className="text-white/80 light:text-base-content/80 text-sm font-bold tabular-nums">{lap || `${step} / ${STEPS} qadam`}</p>
                            <p className="text-white/75 light:text-base-content/75 text-xs mt-0.5">Agla padav: {nextStation.name} ({nextStation.at - step} qadam)</p>
                        </>
                    )}
                </div>

                {stop && !arrived && (
                    <div key={stop.name} className="absolute inset-x-6 top-1/3 px-4 py-3 rounded-2xl bg-[#0b2a1c]/90 border border-yellow-400/40 text-center shadow-[0_10px_30px_rgba(0,0,0,0.45)]" style={{ animation: "rh-stop-in 0.4s ease-out" }}>
                        <p className="text-yellow-300 font-bold">{stop.title}</p>
                        <p className="text-white/80 text-xs mt-1">Durood Sharif padhte rahiye</p>
                    </div>
                )}
                {!no3d && (
                    <div ref={loaderRef} className={`absolute inset-0 z-10 flex items-center justify-center bg-[#0b120e] light:bg-base-200 transition-opacity duration-500 ${ready ? "opacity-0" : ""}`} aria-hidden={ready}>
                        <RhLoader overlay={false} message="Safar shuru ho raha hai..." />
                    </div>
                )}
            </div>

            <style jsx global>{`
                @keyframes rh-stop-in { from { transform: translateY(10px) scale(0.95); opacity: 0; } to { transform: none; opacity: 1; } }
            `}</style>
        </GameShell>
    );
}
