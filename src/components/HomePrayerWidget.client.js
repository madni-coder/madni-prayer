"use client";

import { useEffect, useState } from "react";
import { MapPin, Clock, X } from "lucide-react";
import CardLink from "./CardLink.client";
import { getTimings } from "../lib/prayerTimes";
import { getLocation, getLocationQuietly } from "../lib/geo";
import { placeName, searchCities } from "../lib/indiaCities";

// Same localStorage keys the /prayer-times page writes.
const LS_DATA = "prayer_times_data";
const LS_CITY = "prayer_saved_city";
const LS_GPS = "prayer_last_gps"; // last GPS fix {lat, lon}: is the saved city where the user really is?
const near = (a, b) => Math.abs(a.lat - b.lat) < 0.05 && Math.abs(a.lon - b.lon) < 0.05; // ~5 km
const BSP = { lat: 22.0797, lon: 82.1409, display_name: "Bilaspur" };

const PRAYERS = [
    ["Fajr", ["fajr"]],
    ["Sunrise", ["sunrise", "sun"]],
    ["Zuhr", ["dhuhr", "zuhr", "zuhur"]],
    ["Asr", ["asr"]],
    ["Maghrib", ["maghrib"]],
    ["Isha", ["isha", "isya"]],
];

const todayStr = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function toDate(str, base) {
    const m = String(str || "").replace(/\(.*?\)/, "").match(/(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/);
    if (!m) return null;
    let h = +m[1];
    if (m[3]) h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0);
    const d = new Date(base);
    d.setHours(h, +m[2], 0, 0);
    return d;
}

function prayerList(timings, now) {
    const keys = Object.keys(timings || {});
    return PRAYERS.map(([name, tokens]) => {
        const k = keys.find((k) => tokens.some((t) => k.toLowerCase().includes(t)));
        return { name, at: k ? toDate(timings[k], now) : null };
    }).filter((p) => p.at);
}

// Current prayer = last one whose start <= now; it ends when the next one starts.
function currentSlot(list, now) {
    if (list.length < 2) return null;
    let i = -1; // no findLastIndex: older Android WebViews lack it
    list.forEach((p, j) => { if (p.at <= now) i = j; });
    let start, end, next;
    if (i === -1) {
        // before Fajr → still Isha of last night
        i = list.length - 1;
        start = new Date(list[i].at.getTime() - 864e5);
        end = list[0].at;
        next = list[0].name;
    } else {
        start = list[i].at;
        end = list[i + 1]?.at || new Date(list[0].at.getTime() + 864e5);
        next = (list[i + 1] || list[0]).name;
    }
    return { name: list[i].name, start, end, next };
}

const pad = (n) => String(n).padStart(2, "0");
const hm = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

// Small info stack beside the clock (city on the left, time/date on the right).
function Side({ icon: Icon, color, main, sub, noTruncate }) {
    return (
        <div className="flex flex-col items-center text-center min-w-0 gap-1 [container-type:inline-size]">
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-white/[0.05] border border-amber-200/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_10px_rgba(0,0,0,0.5)] light:bg-white light:border-slate-200 light:shadow-[0_4px_12px_rgba(15,23,42,0.10)]">
                <Icon className={`w-4 h-4 ${color}`} />
            </span>
            <span
                className={`max-w-full text-[12px] font-bold text-white light:text-slate-800 ${noTruncate ? "whitespace-nowrap" : "leading-tight break-normal"}`}
                // Wrap only between words; shrink the font so the longest word fits the column instead of splitting it.
                // noTruncate (the time) never wraps, so the whole string has to fit the column.
                style={{ fontSize: `min(12px, 100cqw / ${(noTruncate ? String(main).length : Math.max(...String(main).split(/\s+/).map((w) => w.length))) * 0.62})` }}
            >{main}</span>
            {sub && <span className="max-w-full text-[10px] leading-tight font-bold text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.35)] light:text-slate-600 light:drop-shadow-none">{sub}</span>}
        </div>
    );
}

export default function HomePrayerWidget({ onDelayedShow, onTap }) {
    const [data, setData] = useState(null); // { timings, location }
    const [now, setNow] = useState(null);
    const [modal, setModal] = useState(false);
    const [q, setQ] = useState("");
    const [results, setResults] = useState([]);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    // Loader (city spinner + clock "--") only when the saved city is NOT where GPS
    // last saw the user (e.g. picked Indore while in Raipur), so a switch is likely.
    // Saved city = current place → shown instantly; GPS just re-checks silently.
    const [locating, setLocating] = useState(false);

    // Compute today's times for a place and persist it (same keys /prayer-times reads).
    const save = (lat, lon, location, persistCity) => {
        const fresh = { timings: getTimings(lat, lon), location, date: todayStr(), lat: String(lat), lon: String(lon) };
        setData(fresh);
        try {
            localStorage.setItem(LS_DATA, JSON.stringify(fresh));
            if (persistCity) localStorage.setItem(LS_CITY, JSON.stringify({ lat: String(lat), lon: String(lon), display_name: location }));
        } catch { }
    };

    useEffect(() => {
        setNow(new Date());
        const t = setInterval(() => setNow(new Date()), 1000);

        // Times are computed on-device, so show the saved city instantly (works offline).
        let city = null, cached = null;
        try { city = JSON.parse(localStorage.getItem(LS_CITY) || "null"); } catch { }
        try { cached = JSON.parse(localStorage.getItem(LS_DATA) || "null"); } catch { }
        const saved = city?.lat ? city : BSP;
        save(saved.lat, saved.lon, saved.display_name || cached?.location || "");

        // Then check GPS; if the user has moved (~5 km), switch city automatically.
        // getLocation is time-bounded (lib/geo.js), so the loader can't hang.
        let lastGps = null;
        try { lastGps = JSON.parse(localStorage.getItem(LS_GPS) || "null"); } catch { }
        if (lastGps && !near(lastGps, saved)) setLocating(true);
        getLocationQuietly()
            .then(async ({ lat, lon }) => {
                try { localStorage.setItem(LS_GPS, JSON.stringify({ lat, lon })); } catch { }
                // Same place and already named → nothing to do. A "Current Location" placeholder is re-resolved.
                const named = saved.display_name && saved.display_name !== "Current Location";
                if (named && near({ lat, lon }, saved)) return;
                save(lat, lon, (await placeName(lat, lon)) || "Current Location", true);
            })
            .catch((e) => console.warn("[widget] gps failed", e))
            .finally(() => setLocating(false));
        return () => clearInterval(t);
    }, []);

    // City search over the bundled list: prefix matches first, then contains.
    useEffect(() => {
        const t = q.trim().toLowerCase();
        if (!modal || t.length < 2) { setResults([]); return; }
        let live = true;
        searchCities(t).then((r) => live && setResults(r));
        return () => { live = false; };
    }, [q, modal]);

    const pick = (lat, lon, name) => { save(lat, lon, name, true); setModal(false); };

    const useGps = async () => {
        setBusy(true); setErr("");
        try {
            const { lat, lon } = await getLocation();
            try { localStorage.setItem(LS_GPS, JSON.stringify({ lat, lon })); } catch { }
            pick(lat, lon, (await placeName(lat, lon)) || "Current Location");
        } catch { setErr("Please enable GPS and try again"); }
        setBusy(false);
    };

    const list = data && now ? prayerList(data.timings, now) : [];
    const slot = now && !locating ? currentSlot(list, now) : null;
    const left = slot ? Math.max(0, Math.floor((slot.end - now) / 1000)) : null;
    const city = (data?.location || "Bilaspur").split(",")[0];
    const urgent = left != null && left < 15 * 60; // last 15 min → red digits

    const pct = slot ? Math.min(1, (now - slot.start) / (slot.end - slot.start)) : 0;

    const units = left != null
        ? [[Math.floor(left / 3600), "Hours"], [Math.floor((left % 3600) / 60), "Minutes"], [left % 60, "Seconds"]]
        : [["--", "Hours"], ["--", "Minutes"], ["--", "Seconds"]];

    // Ring arc = time remaining, drawn clockwise from 12 o'clock.
    const R = 84, C = 2 * Math.PI * R;
    const rem = 1 - pct;
    const knobA = (-90 + 360 * rem) * (Math.PI / 180);
    const knob = [100 + R * Math.cos(knobA), 100 + R * Math.sin(knobA)];
    const [c1, c2] = urgent ? ["#f87171", "#fca5a5"] : ["#1eb854", "#fbbf24"];

    return (
        <>
        <CardLink
            href="/prayer-times"
            onDelayedShow={onDelayedShow}
            onTap={onTap}
            className="group relative z-15 w-full max-w-3xl flex flex-col items-center active:scale-[0.97] transition-transform"
        >
            <div className="absolute top-4 w-40 h-40 bg-primary/15 light:bg-primary/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative w-full grid grid-cols-[1fr_auto_1fr] items-center gap-1">
            <div
                role="button"
                className="min-w-0"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setModal(true); }}
            >
                <Side icon={MapPin} color="text-amber-400" main={locating ? <span className="loading loading-dots loading-sm text-primary" aria-label="Finding location" /> : city} />
            </div>

            {/* Clock dial */}
            <div className="relative w-[min(60vw,240px)] aspect-square">
                <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)] light:drop-shadow-[0_16px_30px_rgba(14,116,144,0.25)]" aria-hidden="true">
                    <defs>
                        <radialGradient id="hpw-bezel" cx="50%" cy="35%" r="65%">
                            <stop offset="0" stopColor="#1f2a24" className="light:[stop-color:#ffffff]" />
                            <stop offset="1" stopColor="#060a08" className="light:[stop-color:#ecebe4]" />
                        </radialGradient>
                        <radialGradient id="hpw-face" cx="50%" cy="30%" r="75%">
                            <stop offset="0" stopColor="#1c2b22" className="light:[stop-color:#22b8cf]" />
                            <stop offset="0.6" stopColor="#0f1813" className="light:[stop-color:#0e7490]" />
                            <stop offset="1" stopColor="#0a0f0c" className="light:[stop-color:#164e63]" />
                        </radialGradient>
                        <linearGradient id="hpw-arc" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0" stopColor={c1} className={urgent ? undefined : "light:[stop-color:#22d3ee]"} />
                            <stop offset="1" stopColor={c2} className={urgent ? undefined : "light:[stop-color:#0e7490]"} />
                        </linearGradient>
                        <linearGradient id="hpw-gold" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0" stopColor="#f3d98a" />
                            <stop offset="0.5" stopColor="#d4af37" />
                            <stop offset="1" stopColor="#8f6a1c" />
                        </linearGradient>
                        <linearGradient id="hpw-rim" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#fff" stopOpacity="0.25" />
                            <stop offset="0.5" stopColor="#fff" stopOpacity="0.03" />
                            <stop offset="1" stopColor="#fbbf24" stopOpacity="0.2" />
                        </linearGradient>
                    </defs>

                    {/* bezel */}
                    <circle cx="100" cy="100" r="98" fill="url(#hpw-bezel)" stroke="url(#hpw-rim)" strokeWidth="1" />
                    {/* track + arc */}
                    <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="7" className="light:stroke-[#e7e5dc]" />
                    {/* Arc mounts only once the real value is known, so it does not animate from 0 on every visit. */}
                    {slot && <circle
                        cx="100" cy="100" r={R} fill="none" stroke="url(#hpw-arc)" strokeWidth="6" strokeLinecap="round"
                        strokeDasharray={C} strokeDashoffset={C * (1 - rem)} transform="rotate(-90 100 100)"
                        className={urgent ? undefined : "light:[filter:drop-shadow(0_0_4px_#22d3eeaa)]!"}
                        style={{ filter: `drop-shadow(0 0 4px ${c2}aa)`, transition: "stroke-dashoffset 1s linear" }}
                    />}
                    {slot && <circle cx={knob[0]} cy={knob[1]} r="5" fill="#fff7e0" stroke={c2} strokeWidth="2.5" className={urgent ? undefined : "light:[stroke:#0e7490] light:[filter:drop-shadow(0_0_5px_#22d3ee)]!"} style={{ filter: `drop-shadow(0 0 5px ${c2})` }} />}

                    {/* inner glass face */}
                    <circle cx="100" cy="100" r="72" fill="url(#hpw-face)" stroke="url(#hpw-rim)" strokeWidth="1" className="light:[stroke:url(#hpw-gold)] light:[stroke-width:2.5]" />
                    <circle cx="100" cy="100" r="68" fill="none" stroke="#f3d98a" strokeOpacity="0.35" strokeWidth="0.6" className="hidden light:block" />
                    <ellipse cx="100" cy="50" rx="44" ry="12" fill="#fff" opacity="0.04" className="light:opacity-[0.09]" />
                </svg>

                {/* centre text */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white light:text-rh-gold-light">
                        {slot ? `${slot.name} ends in` : locating ? "Finding location" : "Prayer Times"}
                        <span className="relative flex w-1.5 h-1.5">
                            <span className="absolute inset-0 rounded-full bg-primary light:bg-rh-gold-light animate-ping opacity-60" />
                            <span className="relative w-1.5 h-1.5 rounded-full bg-primary light:bg-rh-gold-light" />
                        </span>
                    </p>
                    <div className="flex items-start mt-1">
                        {units.map(([v, label], i) => (
                            <div key={label} className="flex items-start">
                                {i > 0 && <span className={`text-lg leading-[1.75rem] px-px ${urgent ? "text-red-400" : "text-white light:text-rh-gold-light"}`}>:</span>}
                                <div className="flex flex-col items-center">
                                    <span className={`text-[29px] leading-[2.1rem] font-bold tabular-nums drop-shadow-[0_0_10px_rgba(255,255,255,0.2)] light:drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)] ${urgent ? "text-red-300" : "text-white"}`}>
                                        {typeof v === "number" ? pad(v) : v}
                                    </span>
                                    <span className="text-[7px] font-bold uppercase tracking-wider text-white light:text-white/75">{label}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <Side
                icon={Clock}
                color="text-primary"
                main={now ? hm(now) : "—"}
                noTruncate
                sub="Current Time"
            />
            </div>
        </CardLink>
        {modal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setModal(false)}>
                <div className="bg-base-100 rounded-2xl shadow-2xl w-full max-w-md border border-base-300 p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold">Select Location</h3>
                        <button className="p-2 rounded-lg hover:bg-base-200" onClick={() => setModal(false)} aria-label="Close"><X className="w-5 h-5" /></button>
                    </div>
                    <button disabled={busy} className="w-full bg-green-500 text-white font-semibold py-3 rounded-lg flex items-center justify-center gap-2 disabled:opacity-60" onClick={useGps}>
                        <MapPin className="w-4 h-4" />{busy ? "Please wait..." : "Use My Current Location"}
                    </button>
                    {err && <p className="text-warning text-xs font-medium">{err}</p>}
                    <input
                        className="w-full bg-base-200 border border-base-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                        placeholder="Search for a city..." value={q} onChange={(e) => setQ(e.target.value)}
                    />
                    {results.length > 0 && (
                        <div className="max-h-64 overflow-y-auto rounded-lg border border-base-300 bg-base-200">
                            {results.map((r) => (
                                <button key={r.place_id} disabled={busy} className="w-full text-left px-4 py-3 hover:bg-base-300 border-b border-base-300 last:border-b-0" onClick={() => pick(r.lat, r.lon, r.display_name)}>
                                    <div className="font-medium">{r.display_name.split(",")[0]}</div>
                                    <div className="text-sm opacity-60">{r.display_name.split(",").slice(1, 3).join(",").trim()}</div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        )}
        </>
    );
}
