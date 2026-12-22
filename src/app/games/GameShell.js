"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { isIOS } from "../../lib/zikrVoice";
import { Volume2, VolumeX } from "lucide-react";
import PageHeader from "../../components/PageHeader.client";
import { isMuted, setMuted } from "./sounds";

export const AR_FONT = { fontFamily: "'Noto Naskh Arabic','Geeza Pro','Amiri','Traditional Arabic',serif" };
export const rand = (min, max) => min + Math.random() * (max - min);

// Full-screen overlay above TopNav. First screen = header on the app background + the dark
// play area filling the rest (End button up top); scroll down for the per-zikr counts.
export default function GameShell({ title, hint, total, stats, onExit, onEnd, areaClassName, onAreaPointerDown, tapAnywhere, hasSound, children }) {
    const [muted, setMutedState] = useState(false);
    useEffect(() => setMutedState(isMuted()), []);
    const toggleMute = () => {
        setMuted(!muted);
        setMutedState(!muted);
    };

    // tapAnywhere: the whole screen is the play area, except its buttons
    const onAnyPointerDown = (e) => { if (!e.target.closest("button, a")) onAreaPointerDown(e); };

    // iOS only: an ancestor with a transform (page transition) makes "fixed" relative to it, so the
    // game showed as a box under the page header. Portal to <body> there; Android is unchanged.
    const shell = (
        <div onPointerDown={tapAnywhere ? onAnyPointerDown : undefined} className={`fixed inset-0 z-[100] overflow-y-auto bg-base-100 light:bg-base-200 ${tapAnywhere ? "select-none" : ""}`}>
            <div className="h-[100dvh] flex flex-col">
                <div className="shrink-0 px-4 pb-3" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}>
                    <PageHeader
                        title={<span className="block whitespace-nowrap text-lg sm:text-xl">{title}</span>}
                        onBack={onExit}
                        className="mb-2"
                        right={<span className="px-4 py-1.5 rounded-full bg-primary/15 text-primary text-xl font-bold tabular-nums">{total}</span>}
                    />
                    <div className="flex items-center gap-2">
                        <p className="flex-1 min-w-0 px-4 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/40 text-yellow-300 light:text-secondary light:border-secondary/40 light:bg-secondary/10 text-sm font-semibold text-center">
                            {hint}
                        </p>
                        {hasSound && (
                            <button type="button" onClick={toggleMute} aria-label={muted ? "Sound on karein" : "Sound band karein"} aria-pressed={muted} className="btn btn-primary btn-sm btn-circle shrink-0">
                                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                            </button>
                        )}
                        <button onClick={onEnd} className="btn btn-primary btn-sm rounded-full px-5 shrink-0">End</button>
                    </div>
                </div>
                <div
                    data-no-touch-fx
                    onPointerDown={tapAnywhere ? undefined : onAreaPointerDown}
                    className={`relative flex-1 overflow-hidden select-none ${areaClassName || "bg-gradient-to-b from-[#0f2a1c] via-[#0a1a12] to-[#060d09] light:from-[#e6f2e8] light:via-[#eef5ec] light:to-[#f3f4f1]"}`}
                    style={{ touchAction: "manipulation" }}
                >
                    {children}
                </div>
            </div>

            <div className="p-4" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 2rem)" }}>
                <div className="p-4 rounded-2xl bg-base-100 border border-base-300">
                    <div className="flex items-center justify-between">
                        <span className="font-bold text-base-content">Zikr Count</span>
                        <span className="text-4xl font-bold text-primary tabular-nums">{total}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                        {stats.map((st) => (
                            <div key={st.label} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-base-200 text-xs">
                                <span className="text-base-content/70">{st.label}</span>
                                <span className="font-bold text-base-content tabular-nums">{st.value}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
    return isIOS() ? createPortal(shell, document.body) : shell;
}
