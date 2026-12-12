"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, ChevronRight } from "lucide-react";
import PageHeader from "../../components/PageHeader.client";
import RhLoader from "../../components/RhLoader.client";
import apiClient from "../../lib/apiClient";

const get = (params) => apiClient.get("/api/naat", { params }).then((r) => r.data);

function Row({ k }) {
    return (
        <Link
            href={`/naat/view?slug=${encodeURIComponent(k.slug)}`}
            className="flex items-center gap-3 py-3 border-b border-base-content/10"
        >
            <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug break-words">{k.title}</p>
                <p className="text-xs text-base-content/60 mt-0.5">
                    {[k.poet, k.category].filter(Boolean).join(" · ")}
                </p>
            </div>
            <ChevronRight className="w-4 h-4 shrink-0 text-base-content/40" />
        </Link>
    );
}

function Section({ title, onMore, children }) {
    return (
        <section className="mt-6">
            <div className="flex items-center justify-between">
                <h2 className="rh-heading text-lg">{title}</h2>
                {onMore && (
                    <button onClick={onMore} className="text-sm text-primary">
                        View all →
                    </button>
                )}
            </div>
            {children}
        </section>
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

    const fail = (e) => setError(e?.message || "Could not load");

    useEffect(() => {
        get().then(setHome).catch(fail).finally(() => setLoading(false));
    }, []);

    const open = async (v) => {
        setError("");
        setView(v);
        window.scrollTo(0, 0);
        if (v.poets) {
            if (!poets) get({ poets: 1 }).then(setPoets).catch(fail);
            return;
        }
        setLoading(true);
        const { title, ...filter } = v;
        get(filter)
            .then((d) => setList({ ...d, page: 1 }))
            .catch(fail)
            .finally(() => setLoading(false));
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
        <main className="min-h-screen px-4 pt-20 pb-24 max-w-2xl mx-auto">
            <PageHeader
                title={view?.title || (view?.poets ? "Poets" : "Naat Lyrics")}
                subtitle={view ? undefined : "Naat, Manqabat, Hamd, Salaam & Qasida — no ads"}
                onBack={view ? () => setView(null) : undefined}
            />

            <form onSubmit={search} className="flex items-center gap-2 border-b border-base-content/20 pb-2">
                <Search className="w-4 h-4 text-base-content/50" />
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search any kalaam..."
                    className="flex-1 bg-transparent outline-none py-1"
                />
                <button className="btn btn-primary btn-sm">Search</button>
            </form>

            {error && <p className="mt-4 text-error text-sm">{error}</p>}
            {loading && !error && <RhLoader message="Loading..." />}

            {/* HOME */}
            {!view && home && (
                <>
                    <Section title="Explore by Category">
                        <div className="flex flex-wrap gap-2 mt-3">
                            <button className="btn btn-sm btn-outline" onClick={() => open({ title: "All Kalaam", all: 1 })}>
                                All Kalaam
                            </button>
                            {home.categories.map((c) => (
                                <button
                                    key={c.slug}
                                    className="btn btn-sm btn-outline"
                                    onClick={() => open({ title: c.name, category: c.name })}
                                >
                                    {c.icon} {c.name} <span className="opacity-60">{c.count}</span>
                                </button>
                            ))}
                            <button className="btn btn-sm btn-outline" onClick={() => open({ poets: true })}>
                                By Poet
                            </button>
                        </div>
                    </Section>

                    {home.featured.length > 0 && (
                        <Section title="⭐ Beloved Kalaams">
                            {home.featured.map((k) => <Row key={k.id} k={k} />)}
                        </Section>
                    )}

                    <Section title="Recently Added" onMore={() => open({ title: "All Kalaam", all: 1 })}>
                        {home.recent.map((k) => <Row key={k.id} k={k} />)}
                    </Section>
                </>
            )}

            {/* POETS */}
            {view?.poets && (
                <div className="mt-2">
                    {(poets || []).map((p) => (
                        <button
                            key={p.poet}
                            onClick={() => open({ title: p.poet, poet: p.poet })}
                            className="w-full flex items-center justify-between py-3 border-b border-base-content/10 text-left"
                        >
                            <span className="font-semibold">{p.poet}</span>
                            <span className="text-xs text-base-content/60">{p.count}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* LIST */}
            {view && !view.poets && !loading && (
                <div className="mt-2">
                    <p className="text-xs text-base-content/60 py-2">{list.total} kalaams</p>
                    {list.items.map((k) => <Row key={k.id} k={k} />)}
                    {list.items.length < list.total && (
                        <button onClick={more} className="btn btn-outline btn-sm mt-4 w-full">
                            Load more
                        </button>
                    )}
                </div>
            )}
        </main>
    );
}
