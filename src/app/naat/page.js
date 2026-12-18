"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    Search, ChevronRight, MoonStar, Heart, Sparkles, HandHeart, ScrollText, Feather,
    BookOpen, Users, Star, Clock3, PenLine, Music2, X, Plus, ExternalLink,
} from "lucide-react";
import PageHeader from "../../components/PageHeader.client";
import NaatLoader from "./NaatLoader";
import apiClient from "../../lib/apiClient";

const SITE = "https://adfreenaat.netlify.app/?add=1"; // ?add=1 opens the form on the website

const openInBrowser = async () => {
    try {
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl(SITE);
    } catch {
        window.open(SITE, "_blank");
    }
};

// adfreenaat website inside the app; posting happens there via its "Add Kalaam" button
function PostKalaam({ onClose }) {
    const [loaded, setLoaded] = useState(false);
    return (
        <div
            className="fixed inset-0 z-[120] flex flex-col bg-base-100"
            style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
        >
            <div className="flex items-center gap-2 px-3 py-2">
                <button onClick={onClose} aria-label="Close" className="w-10 h-10 grid place-items-center rounded-full">
                    <X className="w-5 h-5" />
                </button>
                <p className="flex-1 min-w-0 text-sm font-semibold truncate">Add Kalaam</p>
                <button onClick={openInBrowser} className="flex items-center gap-1 h-10 px-3 text-xs font-semibold text-primary">
                    Browser <ExternalLink className="w-4 h-4" />
                </button>
            </div>
            <div className="relative flex-1">
                <iframe src={SITE} title="Add Kalaam" onLoad={() => setLoaded(true)} className="absolute inset-0 w-full h-full border-0" />
                {!loaded && (
                    <div className="absolute inset-0 grid place-items-center content-center bg-base-100">
                        <NaatLoader />
                    </div>
                )}
            </div>
        </div>
    );
}

// in-memory: revisiting a list/home is instant instead of re-showing the loader
const memo = new Map();
const get = (params) => {
    const key = JSON.stringify(params || {});
    if (memo.has(key)) return Promise.resolve(memo.get(key));
    return apiClient.get("/api/naat", { params }).then((r) => (memo.set(key, r.data), r.data));
};

const ICONS = {
    naat: MoonStar, manqabat: Heart, hamd: Sparkles, salaam: HandHeart,
    qasida: ScrollText, tazmeen: Feather,
};
const iconFor = (name) => ICONS[(name || "").toLowerCase()] || Music2;

// wraps every searched word found in `text` in a warning-coloured <mark>
function Hl({ text, q }) {
    const words = (q || "").split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!words.length || !text) return text;
    return text.split(new RegExp(`(${words.join("|")})`, "gi")).map((p, i) =>
        i % 2 ? <mark key={i} className="bg-transparent text-warning font-bold">{p}</mark> : p
    );
}

function Row({ k, q }) {
    const Icon = iconFor(k.category);
    return (
        <Link
            href={`/naat/view?slug=${encodeURIComponent(k.slug)}`}
            className="flex items-center gap-3 py-3.5 border-b border-base-content/5 last:border-0 active:opacity-70"
        >
            <span className="w-10 h-10 shrink-0 rounded-xl bg-primary/15 text-primary grid place-items-center">
                <Icon className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="font-semibold text-[15px] leading-snug line-clamp-2"><Hl text={k.title} q={q} /></p>
                <p className="flex items-center gap-1 text-xs text-base-content/55 mt-1 truncate">
                    {k.poet && <PenLine className="w-3 h-3 shrink-0" />}
                    <span className="truncate"><Hl text={[k.poet, k.category].filter(Boolean).join(" · ")} q={q} /></span>
                </p>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0 text-base-content/30" />
        </Link>
    );
}

function Section({ title, icon: Icon, onMore, children }) {
    return (
        <section className="mt-8">
            <div className="flex items-center justify-between mb-2">
                <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-base-content/70">
                    <Icon className="w-4 h-4 text-primary" />
                    {title}
                </h2>
                {onMore && (
                    <button onClick={onMore} className="flex items-center text-xs font-semibold text-primary">
                        View all <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>
            {children}
        </section>
    );
}

function Tile({ icon: Icon, label, count, onClick }) {
    return (
        <button
            onClick={onClick}
            className="flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-2xl bg-primary/10 border border-primary/20 active:scale-95 transition"
        >
            <span className="w-10 h-10 rounded-full bg-primary/20 text-primary grid place-items-center">
                <Icon className="w-5 h-5" />
            </span>
            <span className="text-sm font-semibold leading-none">{label}</span>
            <span className="text-[11px] text-base-content/50 leading-none">{count ?? "\u00a0"}</span>
        </button>
    );
}

export default function NaatPage() {
    const [home, setHome] = useState(null);
    const [poets, setPoets] = useState(null);
    // view: null = home, otherwise a list filter { title, category?, poet?, q?, all? } or { poets: true }
    const [view, setView] = useState(null);
    const [list, setList] = useState({ items: [], total: 0, page: 1 });
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [posting, setPosting] = useState(false);

    const fail = (e) => setError(e?.message || "Could not load");

    useEffect(() => {
        // coming from a scrolled home page, Next can leave this page scrolled midway
        window.scrollTo(0, 0);
        get().then(setHome).catch(fail).finally(() => setLoading(false));
        // returning from a kalaam: reopen the category/list the user was in
        try {
            const saved = JSON.parse(sessionStorage.getItem("naat_view") || "null");
            if (saved) {
                open(saved);
                if (saved.q) setQuery(saved.q);
            }
        } catch {}
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const reqId = useRef(0);

    // live search: runs 300ms after the last keystroke
    useEffect(() => {
        const t = query.trim();
        if (t === (view?.q || "")) return;
        const h = setTimeout(() => (t ? open({ title: `"${t}"`, q: t }) : close()), 300);
        return () => clearTimeout(h);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query]);

    const close = () => {
        sessionStorage.removeItem("naat_view");
        setView(null);
    };

    const open = async (v) => {
        setError("");
        setView(v);
        if (!v.q) setQuery("");
        sessionStorage.setItem("naat_view", JSON.stringify(v));
        window.scrollTo(0, 0);
        if (v.poets) {
            if (!poets) get({ poets: 1 }).then(setPoets).catch(fail);
            return;
        }
        // while typing keep the current results on screen instead of flashing the loader
        if (!view?.q) setLoading(true);
        const { title, ...filter } = v;
        const id = ++reqId.current;
        get(filter)
            .then((d) => id === reqId.current && setList({ ...d, page: 1 }))
            .catch((e) => id === reqId.current && fail(e))
            .finally(() => id === reqId.current && setLoading(false));
    };

    const more = async () => {
        const { title, ...filter } = view;
        const page = list.page + 1;
        try {
            const d = await get({ ...filter, page });
            setList((l) => ({ ...d, items: [...l.items, ...d.items], page }));
        } catch (e) {
            fail(e);
        }
    };

    const search = (e) => {
        e.preventDefault();
        if (query.trim()) open({ title: `"${query.trim()}"`, q: query.trim() });
    };

    return (
        <main className="min-h-screen px-4 pt-4 pb-24 max-w-2xl mx-auto">
            <PageHeader
                title={view?.title || (view?.poets ? "Poets" : "Naat Lyrics")}
                subtitle={view ? undefined : "Naat · Manqabat · Hamd · Salaam"}
                onBack={view ? close : undefined}
            />

            <form onSubmit={search} className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search kalaam, poet..."
                    enterKeyHint="search"
                    className="w-full h-12 pl-11 pr-11 rounded-full bg-primary/10 border border-primary/25 outline-none focus:border-primary text-[15px] placeholder:text-base-content/40"
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => setQuery("")}
                        aria-label="Clear"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 grid place-items-center rounded-full text-base-content/50"
                    >
                        <X className="w-4 h-4" />
                    </button>
                )}
            </form>

            {!view && (
                <button onClick={() => setPosting(true)} className="btn btn-primary rounded-full w-full mt-3">
                    <Plus className="w-4 h-4" /> Add Kalaam
                </button>
            )}

            {error && <p className="mt-4 text-error text-sm">{error}</p>}
            {loading && !error && <NaatLoader />}

            {posting && <PostKalaam onClose={() => setPosting(false)} />}

            {/* HOME */}
            {!view && home && (
                <>
                    <Section title="Categories" icon={BookOpen}>
                        <div className="grid grid-cols-3 gap-2.5">
                            <Tile icon={BookOpen} label="All" onClick={() => open({ title: "All Kalaam", all: 1 })} />
                            {home.categories.map((c) => (
                                <Tile
                                    key={c.slug}
                                    icon={iconFor(c.name)}
                                    label={c.name}
                                    count={c.count}
                                    onClick={() => open({ title: c.name, category: c.name })}
                                />
                            ))}
                            <Tile icon={Users} label="Poets" onClick={() => open({ poets: true })} />
                        </div>
                    </Section>

                    {home.featured.length > 0 && (
                        <Section title="Beloved Kalaams" icon={Star}>
                            {home.featured.map((k) => <Row key={k.id} k={k} />)}
                        </Section>
                    )}

                    <Section title="Recently Added" icon={Clock3} onMore={() => open({ title: "All Kalaam", all: 1 })}>
                        {home.recent.slice(0, 6).map((k) => <Row key={k.id} k={k} />)}
                    </Section>
                </>
            )}

            {/* POETS */}
            {view?.poets && (
                <div className="mt-4">
                    {(poets || []).map((p) => (
                        <button
                            key={p.poet}
                            onClick={() => open({ title: p.poet, poet: p.poet })}
                            className="w-full flex items-center gap-3 py-3.5 border-b border-base-content/5 text-left active:opacity-70"
                        >
                            <span className="w-10 h-10 shrink-0 rounded-full bg-primary/15 text-primary grid place-items-center">
                                <PenLine className="w-4 h-4" />
                            </span>
                            <span className="flex-1 min-w-0 font-semibold truncate">{p.poet}</span>
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">{p.count}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* LIST */}
            {view && !view.poets && !loading && (
                <div className="mt-2">
                    <p className="text-xs uppercase tracking-wider text-base-content/50 pt-4 pb-1">{list.total} kalaams</p>
                    {list.items.map((k) => <Row key={k.id} k={k} q={view.q} />)}
                    {list.items.length < list.total && (
                        <button onClick={more} className="btn btn-primary btn-outline rounded-full mt-6 w-full">
                            Load more
                        </button>
                    )}
                </div>
            )}
        </main>
    );
}
