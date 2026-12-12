"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "../../../components/PageHeader.client";
import RhLoader from "../../../components/RhLoader.client";
import apiClient from "../../../lib/apiClient";

export default function NaatViewClient() {
    const slug = useSearchParams()?.get("slug");
    const [k, setK] = useState(null);
    const [error, setError] = useState("");
    const [size, setSize] = useState(18);

    useEffect(() => {
        if (!slug) return setError("Missing kalaam");
        apiClient
            .get("/api/naat", { params: { slug } })
            .then((r) => setK(r.data))
            .catch((e) => setError(e?.response?.data?.error || e?.message || "Could not load"));
    }, [slug]);

    return (
        <main className="min-h-screen px-4 pt-20 pb-24 max-w-2xl mx-auto">
            <PageHeader
                title={k?.title || "Kalaam"}
                subtitle={k && [k.poet, k.category].filter(Boolean).join(" · ")}
                right={
                    <div className="flex gap-1">
                        <button className="btn btn-xs btn-outline" onClick={() => setSize((s) => Math.max(14, s - 2))}>A-</button>
                        <button className="btn btn-xs btn-outline" onClick={() => setSize((s) => Math.min(34, s + 2))}>A+</button>
                    </div>
                }
            />
            {error && <p className="text-error text-sm">{error}</p>}
            {!k && !error && <RhLoader message="Loading..." />}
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
