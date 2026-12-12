"use client";
// Searchable "Area masjid" dropdown with a Bilaspur / Raipur switch.
// The value stays a plain string ("Masjid name, Colony"), same as User.areaMasjid.
import { useEffect, useState } from "react";
import { ChevronDown, Landmark } from "lucide-react";
import apiClient from "../lib/apiClient";

const label = (m) => [m.masjidName, m.colony].map((s) => s?.trim()).filter(Boolean).join(", ");

export default function AreaMasjidSelect({ value, onChange, onCityChange, label: title }) {
    const [raipur, setRaipur] = useState(false);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let stale = false; // a slow Bilaspur reply must not overwrite the Raipur list
        setLoading(true);
        setFailed(false);
        setList([]);
        apiClient.get("/api/all-masjids")
            .then((res) => {
                if (stale) return;
                // Same city rule as /masjidLists: no city means Bilaspur.
                const city = raipur ? "raipur" : "bilaspur";
                setList((res.data?.data || [])
                    .filter((m) => (m.city?.trim().toLowerCase() || "bilaspur") === city)
                    .sort((a, b) => label(a).localeCompare(label(b))));
            })
            .catch(() => !stale && setFailed(true))
            .finally(() => !stale && setLoading(false));
        return () => { stale = true; };
    }, [raipur, retry]);

    const q = query.trim().toLowerCase();
    const matches = list.filter((m) => `${label(m)} ${m.locality || ""}`.toLowerCase().includes(q));
    const pick = (v) => { onChange(v); onCityChange?.(raipur); setOpen(false); setQuery(""); };

    return (
        <div className="w-full min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-base-content px-1">
                    {title && <>{title} <span className="text-primary">*</span></>}
                </p>
                <div className="flex rounded-full bg-primary/10 p-1 text-xs font-semibold">
                    {[false, true].map((r) => (
                        <button key={String(r)} type="button" aria-pressed={raipur === r}
                            onClick={() => { if (raipur !== r) { setRaipur(r); setQuery(""); setOpen(true); } }}
                            className={`px-3 py-1.5 rounded-full ${raipur === r ? "bg-primary text-primary-content" : "text-base-content/70"}`}>
                            {r ? "Raipur" : "Bilaspur"}
                        </button>
                    ))}
                </div>
            </div>

            <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
                className="flex items-center gap-3 w-full min-h-12 px-4 py-2 rounded-xl border border-primary/40 text-left text-sm">
                <Landmark className="w-4 h-4 shrink-0 text-base-content/50" />
                <span className={`flex-1 min-w-0 truncate ${value ? "text-base-content" : "text-base-content/50"}`}>{value || "Select your masjid"}</span>
                {loading ? <span className="loading loading-spinner loading-xs text-primary" /> : <ChevronDown className={`w-4 h-4 shrink-0 text-base-content/50 ${open ? "rotate-180" : ""}`} />}
            </button>

            {open && (
                <div className="rounded-xl border border-primary/40 bg-base-100 overflow-hidden">
                    <input type="search" placeholder="Search masjid or colony..." value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} // don't submit the profile form
                        className="w-full h-11 px-4 bg-transparent text-sm text-base-content border-b border-primary/20 focus:outline-none" />
                    <ul className="max-h-60 overflow-y-auto overscroll-contain">
                        {loading ? (
                            <li className="flex justify-center py-4"><span className="loading loading-spinner loading-sm text-primary" /></li>
                        ) : failed ? (
                            <li className="px-4 py-3 text-sm text-error">
                                Could not load masjids.{" "}
                                <button type="button" className="underline font-semibold" onClick={() => setRetry((n) => n + 1)}>Retry</button>
                            </li>
                        ) : matches.length === 0 ? (
                            <li className="px-4 py-3 text-sm text-base-content/60">No masjid found</li>
                        ) : (
                            matches.map((m) => (
                                <li key={m.id}>
                                    <button type="button" onClick={() => pick(label(m))}
                                        className={`w-full text-left px-4 py-3 text-sm ${value === label(m) ? "bg-primary/15 font-semibold text-primary" : "text-base-content"}`}>
                                        {label(m)}
                                    </button>
                                </li>
                            ))
                        )}
                    </ul>
                    {value && (
                        <button type="button" onClick={() => pick("")} className="w-full py-2.5 text-sm text-base-content/60 border-t border-primary/20">
                            Clear selection
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
