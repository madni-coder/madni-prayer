"use client";
import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "react-toastify";
import { Check, ChevronDown, ChevronRight, Lock, HandHeart, HeartHandshake, Gamepad2, Plus, RefreshCw, Search, Trophy, X } from "lucide-react";
import { GiPrayerBeads } from "react-icons/gi";
import RhLoader from "../../components/RhLoader.client";
import { addDeeds, buildNeki, DEED_OPTIONS, fetchNeki, localDeeds, localGames, NEKI_CACHE_KEY } from "../../lib/neki";

// Tasbih counter: body, little display, big press button.
const TasbihIcon = (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <rect x="5" y="2.5" width="14" height="19" rx="5" />
        <rect x="8.5" y="6" width="7" height="3.5" rx="1" />
        <circle cx="12" cy="15.5" r="2.5" />
    </svg>
);

// Server data is fetched once and kept on the device; Refresh reloads all three sections together.
// Durood/zikr submits update the kept copy themselves (addToNekiCache), so they show up without Refresh.
const SECTIONS = [
    { id: "durood", label: "Durood", title: "Durood Sharif", unit: "Durood", Icon: TasbihIcon },
    { id: "zikr", label: "Zikr", title: "Zikr", unit: "Zikr", Icon: GiPrayerBeads },
    { id: "games", label: "Games", title: "Games", unit: "Games", Icon: Gamepad2 },
    { id: "deeds", label: "Neki", title: "Add Neki", unit: "Neki", Icon: HandHeart },
];
const fmt = (n) => Number(n || 0).toLocaleString("en-IN");
const LABEL = "text-[11px] uppercase tracking-[0.15em] font-semibold text-yellow-400 light:text-yellow-700";

function whenText(d) {
    if (!d) return "";
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((today - day) / 86400000);
    const time = d.getHours() || d.getMinutes() ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }) : "";
    const label = diff === 0 ? "Today" : diff === 1 ? "Yesterday" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return time ? `${label}, ${time}` : label;
}

// adminView: admin/users/[id] showing someone else's dashboard — always fresh from the API, nothing
// read from or written to this browser's storage, and no "Add Neki" form (it would save as the viewer).
// guest: logged out — every section shows empty; any tap other than the section tiles calls onLogin.
export default function NekiDashboard({ user, adminView = false, guest = false, onLogin }) {
    const [cache, setCache] = useState(guest ? { data: null, at: Date.now() } : null);
    const [local, setLocal] = useState({ games: [], deeds: [] });
    const readLocal = () => setLocal({ games: localGames(), deeds: localDeeds() });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [tab, setTab] = useState("durood");

    async function refresh() {
        setLoading(true);
        setError("");
        try {
            const data = await fetchNeki(user, { sync: !adminView });
            const next = { userId: user.id, data, at: Date.now() };
            if (!adminView) try { localStorage.setItem(NEKI_CACHE_KEY, JSON.stringify(next)); } catch { }
            setCache(next);
        } catch (e) {
            setError(e?.message || "Could not load. Please try again.");
        }
        if (!adminView) readLocal();
        setLoading(false);
    }

    useEffect(() => {
        if (guest) return;
        if (adminView) return void refresh();
        readLocal();
        try {
            const saved = JSON.parse(localStorage.getItem(NEKI_CACHE_KEY));
            if (saved?.userId === user.id) return setCache(saved);
        } catch { }
        refresh();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const neki = useMemo(() => (cache ? buildNeki(cache.data, local, user) : null), [cache, local, user]);

    if (!neki) {
        return loading || !error ? (
            <div className="flex justify-center py-12"><RhLoader overlay={false} message="Loading your good deeds..." /></div>
        ) : (
            <div className="text-center py-10">
                <p className="text-sm text-base-content/70">{error}</p>
                <button type="button" onClick={refresh} className="btn btn-primary rounded-full mt-4"><RefreshCw className="w-4 h-4" /> Try again</button>
            </div>
        );
    }

    const sec = SECTIONS.find((x) => x.id === tab);
    // Neki tab: totals + graph sit above the "Add Neki" form.
    const addForm = tab === "deeds" && !adminView;
    const stats = (
        <>
            {/* Today | Last 7 days | All time */}
            <div className="grid grid-cols-3 mt-3 divide-x divide-primary/20 text-center">
                {[["Today", neki[tab].today], ["Last 7 days", neki[tab].week.reduce((a, b) => a + b, 0)], [tab === "games" ? "Total games" : "All time", neki[tab].total]].map(([label, n]) => (
                    <div key={label}>
                        <div className="text-xl font-bold tabular-nums text-primary">{fmt(n)}</div>
                        <div className="text-[11px] text-base-content/60 mt-0.5">{label}</div>
                    </div>
                ))}
            </div>

            <p className={`${LABEL} mt-6`}>Last 7 days</p>
            <WaveChart values={neki[tab].week} days={neki.days} unit={sec.unit} />
        </>
    );
    const data = neki[tab];

    return (
        <div
            className="pt-4"
            onClickCapture={guest ? (e) => {
                if (e.target.closest("[data-guest-ok]")) return;
                e.preventDefault();
                e.stopPropagation();
                onLogin?.();
            } : undefined}
        >
            {guest && (
                <button type="button" className="w-full flex items-center gap-3 mb-4 px-4 py-3 rounded-full border border-yellow-400/40 bg-yellow-400/10 text-left">
                    <Lock className="w-4 h-4 shrink-0 text-yellow-400 light:text-yellow-700" />
                    <span className="flex-1 text-sm font-semibold text-base-content">Please Login To Access This Feature</span>
                    <span className="text-sm font-semibold text-yellow-400 light:text-yellow-700">Login</span>
                </button>
            )}
            <div className="flex items-center gap-3">
                <p className="flex-1 min-w-0 text-xs text-base-content/60">{guest ? "Login karke apni nekiyaan dekhein" : `Updated ${whenText(new Date(cache.at))}`}</p>
                <button
                    type="button"
                    onClick={refresh}
                    disabled={loading}
                    className="btn btn-ghost h-9 min-h-9 px-4 rounded-full border border-yellow-400/40 bg-yellow-400/10 text-yellow-400 light:text-yellow-700"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
                </button>
            </div>
            {error && SECTIONS.some((s) => neki[s.id].total) && <p className="text-xs text-error mt-2">{error} Showing saved data.</p>}

            {!guest && !adminView && SECTIONS.some((s) => !neki[s.id].total) && <StartNeki neki={neki} onAddNeki={() => setTab("deeds")} />}

            {/* Section picker = today's three numbers */}
            <div role="tablist" className="grid grid-cols-4 gap-2 mt-4">
                {SECTIONS.map(({ id, label, Icon }) => {
                    const on = tab === id;
                    return (
                        <button
                            key={id}
                            data-guest-ok
                            role="tab"
                            aria-selected={on}
                            type="button"
                            onClick={() => setTab(id)}
                            className={`flex flex-col items-center rounded-2xl px-1 pt-3 pb-2.5 border transition-all active:scale-95 ${on ? "bg-primary/20 border-primary shadow-md shadow-primary/20 -translate-y-0.5" : "bg-base-content/5 border-base-content/10"}`}
                        >
                            <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${on ? "bg-primary text-primary-content" : "bg-primary/15 text-primary"}`}>
                                <Icon className="w-5 h-5" />
                            </span>
                            <span className="text-xl font-bold tabular-nums text-base-content mt-1.5 leading-none">{fmt(neki[id].today)}</span>
                            <span className={`text-[10px] leading-tight text-center mt-1 ${on ? "text-base-content font-semibold" : "text-base-content/60"}`}>{label} today</span>
                        </button>
                    );
                })}
            </div>

            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                {addForm ? (
                    <div className="mt-6">{stats}</div>
                ) : (
                    <>
                        <h2 className="rh-heading font-serif text-xl mt-6">{adminView && tab === "deeds" ? "Neki" : sec.title}</h2>
                        {stats}
                    </>
                )}
                {addForm && <AddDeedForm title={sec.title} onAdded={readLocal} />}

                {tab === "durood" && <DuroodLists d={data} />}
                {tab === "zikr" && <ZikrLists z={data} />}
                {tab === "games" && <GameLists g={data} />}
                {tab === "deeds" && <DeedLists n={data} />}
            </motion.div>
        </div>
    );
}

// Brand-new account, everything at zero: nudge them to start.
function StartNeki({ neki, onAddNeki }) {
    // DaisyUI forest's original success/info/error/warning colours (our theme overrides some globally).
    const steps = [
        { id: "durood", label: "Read Durood", href: "/tasbih", Icon: TasbihIcon, color: "oklch(64.8% 0.15 160)" },
        { id: "zikr", label: "Do Zikr", href: "/zikr", Icon: GiPrayerBeads, color: "oklch(72.06% 0.191 231.6)" },
        { id: "games", label: "Play Zikr Games", href: "/games", Icon: Gamepad2, color: "oklch(71.76% 0.221 22.18)" },
        { id: "deeds", label: "Add a Neki", Icon: HeartHandshake, color: "oklch(84.71% 0.199 83.87)" },
    ];
    const done = steps.filter((x) => neki[x.id].total).length;
    const row = "flex items-center gap-3 py-3 w-full text-left active:opacity-70";
    return (
        <div className="mt-5">
            <div className="flex items-baseline justify-between">
                <h2 className="rh-heading font-serif text-xl leading-snug">Complete these steps</h2>
                <span className="text-xs font-semibold text-secondary tabular-nums">{done}/{steps.length} done</span>
            </div>
            <div className="h-1.5 rounded-full bg-base-content/10 mt-2 overflow-hidden">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
            </div>
            <p className="font-serif text-[13px] italic leading-snug text-base-content/80 mt-3">
                <span className="text-secondary not-italic font-semibold">Hadees: </span>
                Jab bhi kuch log Allah ka zikr karne ke liye baithte hain, Farishte unhein gher lete hain, Rahmat unhein dhaanp leti hai aur un par sukoon nazil hota hai.
                <span className="block text-[11px] not-italic text-secondary/80 mt-1">— Sahih Muslim 2700</span>
            </p>
            <div className="mt-2 divide-y divide-primary/10">
                {steps.map(({ id, label, href, Icon, color }, i) => {
                    if (neki[id].total) return null; // step done -> hide it
                    const inner = (
                        <>
                            <span className="w-6 text-sm font-bold text-base-content/40 tabular-nums">{i + 1}</span>
                            <span className="w-9 h-9 rounded-xl flex items-center justify-center text-black shrink-0" style={{ background: color }}><Icon className="w-5 h-5" /></span>
                            <span className="flex-1 font-semibold text-base-content">{label}</span>
                            <ChevronRight className="w-5 h-5 text-base-content/40" />
                        </>
                    );
                    return href
                        ? <Link key={id} href={href} className={row}>{inner}</Link>
                        : <button key={id} type="button" onClick={onAddNeki} className={row}>{inner}</button>;
                })}
            </div>
        </div>
    );
}

function Block({ title, empty, emptyText, children }) {
    return (
        <div className="mt-6">
            <p className={LABEL}>{title}</p>
            {empty ? <p className="text-sm text-base-content/50 py-3">{emptyText}</p> : <div className="mt-1 divide-y divide-primary/10">{children}</div>}
        </div>
    );
}

function Row({ title, sub, value, valueSub }) {
    return (
        <div className="flex items-center gap-3 py-3">
            <div className="flex-1 min-w-0">
                <div className="font-semibold text-base-content truncate">{title}</div>
                {sub && <div className="text-xs text-base-content/55 mt-0.5">{sub}</div>}
            </div>
            <div className="text-right shrink-0 max-w-[55%]">
                <div className="font-bold tabular-nums text-base-content break-words">{value}</div>
                {valueSub && <div className="text-[11px] text-base-content/50">{valueSub}</div>}
            </div>
        </div>
    );
}

function DuroodLists({ d }) {
    const todayStr = new Date().toDateString();
    const today = d.entries.filter((e) => e.at?.toDateString() === todayStr);
    const earlier = d.entries.filter((e) => !today.includes(e)).slice(0, 10);
    return (
        <>
            <Block title="Today's Durood" empty={!today.length} emptyText="No Durood submitted today yet.">
                {today.map((e, i) => <Row key={i} title="Durood Sharif" sub={whenText(e.at)} value={fmt(e.count)} />)}
            </Block>
            <Block title="Earlier Durood" empty={!earlier.length} emptyText="No earlier Durood yet.">
                {earlier.map((e, i) => <Row key={i} title="Durood Sharif" sub={whenText(e.at) || "—"} value={fmt(e.count)} />)}
            </Block>
        </>
    );
}

function ZikrLists({ z }) {
    const top = z.allTypes[0]?.count || 1;
    return (
        <>
            <Block title="Read today" empty={!z.todayTypes.length} emptyText="No zikr read today yet.">
                {z.todayTypes.map((t) => <Row key={t.type} title={t.type} value={fmt(t.count)} />)}
            </Block>
            <Block title="All-time zikr" empty={!z.allTypes.length} emptyText="No zikr submitted yet.">
                {z.allTypes.map((t) => (
                    <div key={t.type} className="py-3">
                        <div className="flex items-center justify-between gap-3">
                            <span className="font-semibold text-base-content truncate">{t.type}</span>
                            <span className="font-bold tabular-nums text-base-content">{fmt(t.count)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-primary/10 mt-2 overflow-hidden">
                            <motion.div className="h-full rounded-full bg-yellow-400" initial={{ width: 0 }} animate={{ width: `${Math.max(2, (t.count / top) * 100)}%` }} transition={{ duration: 0.6 }} />
                        </div>
                    </div>
                ))}
            </Block>
        </>
    );
}

const FIRST_SHOWN = 20;

// Gold stars that twinkle out around a chip when it gets selected.
const STARS = [[-10, -14], [50, -18], [105, -10], [-6, 26], [100, 28], [45, 34]];
function Twinkle() {
    return (
        <span className="pointer-events-none absolute inset-0" aria-hidden>
            {STARS.map(([x, y], i) => (
                <motion.span
                    key={i}
                    className="absolute text-yellow-300 text-xs"
                    style={{ left: `${x}%`, top: y }}
                    initial={{ scale: 0, opacity: 0, rotate: 0 }}
                    animate={{ scale: [0, 1.3, 0.7, 1.1, 0], opacity: [0, 1, 0.6, 1, 0], rotate: 90 }}
                    transition={{ duration: 1.1, delay: i * 0.06, ease: "easeOut" }}
                >
                    ✦
                </motion.span>
            ))}
        </span>
    );
}

// Short rising two-note chime via WebAudio (no asset, works offline in the WebView).
function chime() {
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = (window.__nekiAudioCtx ||= new AC());
        if (ctx.state === "suspended") ctx.resume();
        [880, 1320].forEach((f, i) => {
            const t = ctx.currentTime + i * 0.09;
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = "sine";
            o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
            o.connect(g).connect(ctx.destination);
            o.start(t);
            o.stop(t + 0.4);
        });
    } catch { /* sound is optional */ }
}

// Pick any number of deeds (search, "More", "Others" or your own text) and add them all at once.
function AddDeedForm({ title, onAdded }) {
    const [query, setQuery] = useState("");
    const [showAll, setShowAll] = useState(false);
    const [picked, setPicked] = useState([]); // [{ key, name, value, custom }]

    const q = query.trim().toLowerCase();
    const matches = DEED_OPTIONS.filter((o) => o.toLowerCase().includes(q));
    const shown = q || showAll ? matches : matches.slice(0, FIRST_SHOWN);
    const isOn = (key) => picked.some((p) => p.key === key);
    const toggle = (key, name = key, custom = false) =>
        setPicked((list) => (list.some((p) => p.key === key) ? list.filter((p) => p.key !== key) : [...list, { key, name, custom }]));
    const update = (key, field, v) => setPicked((list) => list.map((p) => (p.key === key ? { ...p, [field]: v } : p)));
    const ready = picked.filter((p) => p.name.trim());
    const typed = query.trim();

    function submit(e) {
        e.preventDefault();
        if (!ready.length) return;
        addDeeds(ready.map((p) => ({ activity: p.name })));
        toast.success(`${ready.length === 1 ? ready[0].name.trim() : `${ready.length} neki`} added — Masha Allah!`);
        setPicked([]); setQuery(""); setShowAll(false);
        onAdded();
    }

    const [sparks, setSparks] = useState({}); // key → timestamp of last select, restarts the twinkle
    const [praise, setPraise] = useState(0); // timestamp of last select → "Masha Allah" pill beside the heading
    const pick = (key, name, custom) => {
        if (!isOn(key)) {
            setSparks((s) => ({ ...s, [key]: Date.now() }));
            chime();
            const at = Date.now();
            setPraise(at);
            setTimeout(() => setPraise((p) => (p === at ? 0 : p)), 1400); // quick taps keep it up; last one hides it
        }
        toggle(key, name, custom);
    };
    const chip = (on) => `relative inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full text-sm border transition-colors ${on ? "bg-error text-error-content border-error font-semibold" : "bg-warning/10 border-warning/40 text-base-content/85"}`;

    return (
        <>
        <div className="flex items-center gap-3 mt-6 min-h-9">
            <h2 className="rh-heading font-serif text-xl">{title}</h2>
            <AnimatePresence>
                {praise > 0 && (
                    <motion.span
                        key="praise"
                        role="status"
                        initial={{ opacity: 0, scale: 0.6, x: -8 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ type: "spring", stiffness: 400, damping: 22 }}
                        className="inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-base-200 border border-primary/45 text-[13px] font-semibold text-base-content shadow-lg"
                    >
                        <span className="grid place-items-center w-6 h-6 rounded-full bg-primary/20 text-primary"><Check className="w-3.5 h-3.5" strokeWidth={2.5} /></span>
                        Masha Allah
                    </motion.span>
                )}
            </AnimatePresence>
        </div>
        <form onSubmit={submit} className="mt-3 mb-7">
            <div className="relative">
                <Search className="w-4 h-4 absolute z-10 left-4 top-1/2 -translate-y-1/2 text-base-content/50 pointer-events-none" />
                <input
                    type="search"
                    aria-label="Search good deeds"
                    className="input input-bordered border-primary/40 rounded-full w-full h-11 pl-10"
                    placeholder="Search a good deed…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
            </div>

            <p className={`${LABEL} mt-4`}>Select Aaj Ki Nekiyaan <span className="normal-case tracking-normal text-base-content/50 font-normal">(select one or more)</span></p>
            <div className="flex flex-wrap gap-2 mt-2">
                {shown.map((o) => (
                    <button key={o} type="button" aria-pressed={isOn(o)} onClick={() => pick(o)} className={chip(isOn(o))}>
                        {isOn(o) && <Check className="w-3.5 h-3.5" />}{o}
                        {isOn(o) && sparks[o] && <Twinkle key={sparks[o]} />}
                    </button>
                ))}
                {q && !matches.length && (
                    <button type="button" onClick={() => { pick(`own:${typed}`, typed, true); setQuery(""); }} className={chip(false)}>
                        <Plus className="w-3.5 h-3.5" /> Add “{typed}”
                    </button>
                )}
                {!q && (
                    <button type="button" aria-pressed={isOn("Others")} onClick={() => pick("Others", "", true)} className={chip(isOn("Others"))}>
                        {isOn("Others") && <Check className="w-3.5 h-3.5" />}Others
                        {isOn("Others") && sparks.Others && <Twinkle key={sparks.Others} />}
                    </button>
                )}
            </div>
            {!q && matches.length > FIRST_SHOWN && (
                <button type="button" onClick={() => setShowAll((v) => !v)} className="btn btn-ghost btn-sm rounded-full w-full mt-3 text-yellow-400 light:text-yellow-700">
                    <ChevronDown className={`w-4 h-4 transition-transform ${showAll ? "rotate-180" : ""}`} />
                    {showAll ? "Show less" : `More (${matches.length - FIRST_SHOWN})`}
                </button>
            )}

            {picked.length > 0 && (
                <>
                    <p className={`${LABEL} mt-5`}>Selected ({picked.length})</p>
                    <div className="mt-1 divide-y divide-primary/10">
                        {picked.map((p) => (
                            <div key={p.key} className="py-3">
                                <div className="flex items-center gap-2">
                                    {p.key === "Others" ? (
                                        <input
                                            aria-label="Your good deed"
                                            className="input input-bordered border-primary/40 rounded-full flex-1 h-10"
                                            placeholder="Write your good deed"
                                            maxLength={80}
                                            value={p.name}
                                            onChange={(e) => update(p.key, "name", e.target.value)}
                                        />
                                    ) : (
                                        <span className="flex-1 min-w-0 font-semibold text-base-content truncate">{p.name}</span>
                                    )}
                                    <button type="button" aria-label={`Remove ${p.name || "Others"}`} onClick={() => toggle(p.key)} className="w-9 h-9 rounded-full flex items-center justify-center text-base-content/60 bg-primary/10 shrink-0">
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <button type="submit" disabled={!ready.length} className="btn btn-primary rounded-full w-full h-11 mt-3">
                        <Plus className="w-4 h-4" /> Add {ready.length > 1 ? `${ready.length} Neki` : "Neki"}
                    </button>
                </>
            )}
        </form>
        </>
    );
}

function DeedLists({ n }) {
    return (
        <>
            <Block title="Today's Neki" empty={!n.todayEntries.length} emptyText="No neki added today yet.">
                {n.todayEntries.map((d, i) => <Row key={i} title={d.activity} sub={whenText(d.at)} />)}
            </Block>
            <Block title="Earlier Neki" empty={!n.earlierEntries.length} emptyText="No earlier neki yet.">
                {n.earlierEntries.map((d, i) => <Row key={i} title={d.activity} sub={whenText(d.at)} />)}
            </Block>
            <Block title="Most done" empty={!n.perActivity.length} emptyText="Add your first neki above.">
                {n.perActivity.map((a) => <Row key={a.type} title={a.type} value={`${a.count} ${a.count === 1 ? "time" : "times"}`} />)}
            </Block>
        </>
    );
}

function GameLists({ g }) {
    const best = Object.fromEntries(g.perGame.map((p) => [p.game, p.best]));
    return (
        <>
            <Block title="Played today" empty={!g.todayRounds.length} emptyText="No games played today yet.">
                {g.todayRounds.map((r, i) => <Scoreboard key={i} r={r} best={best[r.game]} />)}
            </Block>
            <Block title="Earlier games" empty={!g.earlierRounds.length} emptyText="No earlier games yet.">
                {g.earlierRounds.map((r, i) => <Scoreboard key={i} r={r} best={best[r.game]} />)}
            </Block>
            <Block title="Best score per game" empty={!g.perGame.length} emptyText="No games played yet.">
                {g.perGame.map((p) => (
                    <Row
                        key={p.game}
                        title={p.title}
                        sub={`Played ${p.plays} ${p.plays === 1 ? "time" : "times"} · ${whenText(p.last)}`}
                        value={<span className="inline-flex items-center gap-1 text-yellow-400 light:text-yellow-700"><Trophy className="w-3.5 h-3.5" />{fmt(p.best)}{p.max ? `/${fmt(p.max)}` : ""}</span>}
                        valueSub="Best"
                    />
                ))}
            </Block>
        </>
    );
}

// One finished round, same numbers as the result screen after a game: score, best, per-zikr counts.
function Scoreboard({ r, best }) {
    return (
        <div className="py-4">
            <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0"><Gamepad2 className="w-5 h-5" /></span>
                <div className="flex-1 min-w-0">
                    <div className="font-semibold text-base-content truncate">{r.title}</div>
                    <div className="text-xs text-base-content/55 mt-0.5">{whenText(r.at)} · Best: {fmt(best)}</div>
                </div>
                <div className="text-right shrink-0">
                    <div className="text-[10px] uppercase tracking-[0.12em] font-semibold text-yellow-400 light:text-yellow-700">{r.label}</div>
                    <div className="text-2xl font-bold tabular-nums text-primary leading-tight">
                        {fmt(r.score)}{r.max != null && <span className="text-sm text-base-content/50">/{fmt(r.max)}</span>}
                    </div>
                </div>
            </div>
            {r.stats.length > 0 && (
                <div className="grid grid-cols-2 gap-2 mt-3">
                    {r.stats.map((st) => (
                        <div key={st.label} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-xs">
                            <span className="text-base-content/70 truncate">{st.label}</span>
                            <span className="font-bold tabular-nums text-base-content">{st.value}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// One smooth wave over the last 7 days, calendar dates under the weekdays. Tap a day to read it.
function WaveChart({ values, days, unit }) {
    const gid = useId().replace(/:/g, "");
    const [sel, setSel] = useState(6);
    const W = 340, H = 196, L = 20, R = 20, T = 40, B = 46;
    const max = Math.max(...values);
    const top = max ? max * 1.15 : 1;
    const x = (i) => L + (i * (W - L - R)) / 6;
    const y = (v) => H - B - (v / top) * (H - T - B);
    const pts = values.map((v, i) => [x(i), y(v)]);
    // Midpoint control points: smooth like a wave, never dips below 0 or above a peak.
    const line = pts.reduce((d, [px, py], i) => {
        if (!i) return `M ${px} ${py}`;
        const mx = (pts[i - 1][0] + px) / 2;
        return `${d} C ${mx} ${pts[i - 1][1]}, ${mx} ${py}, ${px} ${py}`;
    }, "");
    const area = `${line} L ${x(6)} ${H - B} L ${x(0)} ${H - B} Z`;
    const maxI = max ? values.indexOf(max) : -1;
    const bubbleW = 104;
    const bx = Math.min(Math.max(x(sel) - bubbleW / 2, 2), W - bubbleW - 2);
    const by = Math.max(y(values[sel]) - 40, 0);
    const colW = (W - L - R) / 6;

    return (
        <div className="mt-2">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto text-primary overflow-visible select-none" role="img" aria-label={`${unit}, last 7 days`}>
                <defs>
                    <linearGradient id={`wave-${gid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="currentColor" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
                    </linearGradient>
                </defs>
                <rect x={x(sel) - colW / 2 + 3} y={H - B + 6} width={colW - 6} height="36" rx="10" className="fill-primary/15" />
                <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="stroke-base-content/15" strokeWidth="1" />
                <motion.path key={`a${values.join()}`} d={area} fill={`url(#wave-${gid})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
                <motion.path key={`l${values.join()}`} d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, ease: "easeOut" }} />
                <line x1={x(sel)} x2={x(sel)} y1={y(values[sel])} y2={H - B} className="stroke-yellow-400/60" strokeWidth="1" strokeDasharray="3 3" />
                {pts.map(([px, py], i) => (
                    <circle key={i} cx={px} cy={py} r={i === sel ? 6 : 4} className={i === sel ? "fill-yellow-400 stroke-base-100" : "fill-primary stroke-base-100"} strokeWidth="2" />
                ))}
                {maxI >= 0 && maxI !== sel && (
                    <text x={x(maxI)} y={y(max) - 10} textAnchor="middle" className="fill-white light:fill-base-content text-[10px] font-semibold">{fmt(max)}</text>
                )}
                <rect x={bx} y={by} width={bubbleW} height="26" rx="13" className="fill-yellow-400" />
                <text x={bx + bubbleW / 2} y={by + 17} textAnchor="middle" className="fill-[#1a1405] text-[12px] font-bold">{fmt(values[sel])} {values[sel] === 1 ? unit.replace(/s$/, "") : unit}</text>
                {days.map((d, i) => (
                    <g key={d.key} className={i === sel ? "fill-white light:fill-base-content" : "fill-white/80 light:fill-base-content/70"}>
                        <text x={x(i)} y={H - 26} textAnchor="middle" className={`text-[11px] ${i === sel ? "font-bold" : "font-semibold"}`}>{d.day}</text>
                        <text x={x(i)} y={H - 11} textAnchor="middle" className="text-[10px]">{d.date}</text>
                    </g>
                ))}
                {days.map((d, i) => (
                    <rect key={`hit-${d.key}`} x={x(i) - colW / 2} y="0" width={colW} height={H} fill="transparent" onClick={() => setSel(i)} className="cursor-pointer" />
                ))}
            </svg>
            <table className="sr-only">
                <caption>{unit}, last 7 days</caption>
                <tbody>{days.map((d, i) => <tr key={d.key}><th>{d.day} {d.date}</th><td>{values[i]}</td></tr>)}</tbody>
            </table>
        </div>
    );
}
