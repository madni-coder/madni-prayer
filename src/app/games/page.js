"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleDot, Star, Route, Trophy, ChevronRight, Mic, Sprout } from "lucide-react";
import PageHeader from "../../components/PageHeader.client";
import { haptic } from "../../lib/haptics";
import { recordGame } from "../../lib/neki";
import BubbleGame from "./BubbleGame";
import StarGame from "./StarGame";
import MadinahGame from "./MadinahGame";
import VoiceGame from "./VoiceGame";
import BaghGame from "./BaghGame";

// Each game is a full-screen overlay: Comp({ onDone(score, max | null, stats, label?), onExit }).
const GAMES = [
    { id: "voice", title: "Zikr Bolo", desc: "Zikr boliye — mic sunkar points dega", Icon: Mic, Comp: VoiceGame },
    { id: "bagh", title: "Nanha Bagh", desc: "3-4 saal ke bachchon ke liye — zikr bolo, bagh khilao", Icon: Sprout, Comp: BaghGame },
    { id: "bubbles", title: "Tasbeeh Bubbles", desc: "Girte bubbles ko tap karke zikr giniye", Icon: CircleDot, Comp: BubbleGame },
    { id: "stars", title: "Sitaron ki Raat", desc: "Girte sitare pakdiye, har sitara ek zikr", Icon: Star, Comp: StarGame },
    { id: "madinah", title: "Safar-e-Madinah", desc: "Har Durood ek qadam — Ghar se Umrah, phir Madina Sharif tak", Icon: Route, Comp: MadinahGame },
];

const bestKey = (id) => `games_best_${id}`;
const readBest = (id) => Number(localStorage.getItem(bestKey(id)) || 0);

export default function GamesPage() {
    const router = useRouter();
    const [game, setGame] = useState(null);
    const [result, setResult] = useState(null); // { score, max, best, isNew }
    const [runId, setRunId] = useState(0); // remounts the game on "Play again"

    const start = (g) => { setGame(g); setResult(null); setRunId((n) => n + 1); };

    // An open game gets its own history entry so Android/iOS back closes it instead of leaving /games.
    const open = game != null;
    useEffect(() => {
        // iOS scrolls the page under the full-screen game; put the menu back at the top on close
        if (!open) { window.scrollTo(0, 0); return; }
        if (!window.history.state?.rhGame) window.history.pushState({ ...window.history.state, rhGame: 1 }, "");
        const onPop = () => setGame(null);
        window.addEventListener("popstate", onPop);
        return () => window.removeEventListener("popstate", onPop);
    }, [open]);
    const close = () => window.history.back(); // pops the game entry → onPop closes it
    const finish = (score, max, stats, label) => {
        const prev = readBest(game.id);
        if (score > prev) localStorage.setItem(bestKey(game.id), String(score));
        recordGame(game.id, score, max, stats); // device always; server too when logged in
        setResult({ score, max, stats, label, best: Math.max(prev, score), isNew: score > prev });
        haptic("medium");
    };

    return (
        <div className="min-h-screen py-6" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 6rem)" }}>
            <div className="max-w-2xl mx-auto px-4">
                <PageHeader
                    title={game ? game.title : "Islamic Games"}
                    subtitle={game ? game.desc : "Khel khel me Quran aur Deen seekhiye"}
                    onBack={() => (game ? close() : router.push("/"))}
                />

                {!game && <Menu onPick={start} />}
                {game && result && <Result {...result} onAgain={() => start(game)} onExit={close} />}
                {game && !result && <game.Comp key={runId} onDone={finish} onExit={close} />}
            </div>
        </div>
    );
}

function Menu({ onPick }) {
    return (
        <div className="grid gap-3">
            {GAMES.map((g) => (
                <button
                    key={g.id}
                    onClick={() => onPick(g)}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-base-100 border border-base-300 text-left active:scale-[0.98] transition-transform"
                >
                    <span className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary/15 text-primary shrink-0">
                        <g.Icon className="w-6 h-6" />
                    </span>
                    <span className="flex-1 min-w-0">
                        <span className="block font-bold text-base-content">{g.title}</span>
                        <span className="block text-xs text-base-content/60 mt-0.5">{g.desc}</span>
                        <BestLine id={g.id} />
                    </span>
                    <ChevronRight className="w-5 h-5 text-base-content/40 shrink-0" />
                </button>
            ))}
        </div>
    );
}

function BestLine({ id }) {
    const [best, setBest] = useState(0);
    useEffect(() => setBest(readBest(id)), [id]);
    if (!best) return null;
    return (
        <span className="flex items-center gap-1 text-xs text-secondary mt-1">
            <Trophy className="w-3.5 h-3.5" /> Best: {best}
        </span>
    );
}

function Result({ score, max, stats, label, best, isNew, onAgain, onExit }) {
    return (
        <div className="p-6 rounded-2xl bg-base-100 border border-base-300 text-center">
            <Trophy className="w-12 h-12 mx-auto text-secondary" />
            <p className="rh-label light:!text-secondary mt-3">{label || (max != null ? "Your Score" : "Zikr Count")}</p>
            <p className="text-5xl font-bold text-primary tabular-nums mt-1">{score}{max != null && <span className="text-xl text-base-content/50"> / {max}</span>}</p>
            <p className="text-sm text-base-content/70 mt-3">{isNew ? "New best score — MashaAllah!" : `Best: ${best}`}</p>
            {stats?.length > 0 && (
                <div className="grid grid-cols-2 gap-2 mt-5 text-left">
                    {stats.map((st) => (
                        <div key={st.label} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-base-200 text-xs">
                            <span className="text-base-content/70">{st.label}</span>
                            <span className="font-bold text-base-content tabular-nums">{st.value}</span>
                        </div>
                    ))}
                </div>
            )}
            <div className="grid grid-cols-2 gap-3 mt-6">
                <button onClick={onExit} className="btn btn-secondary rounded-xl">All Games</button>
                <button onClick={onAgain} className="btn btn-primary rounded-xl">Play Again</button>
            </div>
        </div>
    );
}
