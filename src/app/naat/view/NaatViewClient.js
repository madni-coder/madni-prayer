"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PenLine, Tag, ZoomIn, ZoomOut } from "lucide-react";
import { BackButton } from "../../../components/PageHeader.client";
import NaatLoader from "../NaatLoader";
import apiClient from "../../../lib/apiClient";

const memo = new Map();

export default function NaatViewClient() {
    const slug = useSearchParams()?.get("slug");
    const [k, setK] = useState(null);
    const [error, setError] = useState("");
    const [size, setSize] = useState(18);

    useEffect(() => {
        if (!slug) return setError("Missing kalaam");
        if (memo.has(slug)) return setK(memo.get(slug));
        apiClient
            .get("/api/naat", { params: { slug } })
            .then((r) => (memo.set(slug, r.data), setK(r.data)))
            .catch((e) => setError(e?.response?.data?.error || e?.message || "Could not load"));
    }, [slug]);

    return (
        <main className="min-h-screen px-4 pt-4 pb-24 max-w-2xl mx-auto">
            <div className="flex items-center justify-between">
                <BackButton />
                <div className="flex items-center gap-1 rounded-full bg-primary/10 border border-primary/25 p-1">
                    <button
                        aria-label="Smaller text"
                        className="w-8 h-8 grid place-items-center rounded-full text-primary active:bg-primary/20"
                        onClick={() => setSize((s) => Math.max(14, s - 2))}
                    >
                        <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="w-px h-5 bg-primary/25" />
                    <button
                        aria-label="Larger text"
                        className="w-8 h-8 grid place-items-center rounded-full text-primary active:bg-primary/20"
                        onClick={() => setSize((s) => Math.min(34, s + 2))}
                    >
                        <ZoomIn className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {k && (
                <header className="mt-6 mb-6 text-center">
                    <h1 className="rh-heading text-2xl sm:text-3xl leading-snug break-words">{k.title}</h1>
                    <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
                        {k.poet && (
                            <span className="flex items-center gap-1 px-3 py-1 rounded-full bg-primary/10 text-base-content/70">
                                <PenLine className="w-3 h-3 text-primary" /> {k.poet}
                            </span>
                        )}
                        {k.category && (
                            <span className="flex items-center gap-1 px-3 py-1 rounded-full bg-primary/10 text-base-content/70">
                                <Tag className="w-3 h-3 text-primary" /> {k.category}
                            </span>
                        )}
                    </div>
                    <div className="mx-auto mt-5 h-px w-24 bg-primary/40" />
                </header>
            )}

            {error && <p className="mt-6 text-error text-sm">{error}</p>}
            {!k && !error && <NaatLoader />}
            {k && (
                <>
                    <p className="whitespace-pre-line leading-loose" style={{ fontSize: size }}>{k.lyrics}</p>
                    {k.lyrics_urdu && (
                        <p dir="rtl" className="whitespace-pre-line leading-loose mt-8" style={{ fontSize: size + 2 }}>
                            {k.lyrics_urdu}
                        </p>
                    )}
                </>
            )}
        </main>
    );
}
