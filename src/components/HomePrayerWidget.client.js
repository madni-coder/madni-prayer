"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Clock } from "lucide-react";
import CardLink from "./CardLink.client";
import apiClient from "../lib/apiClient";

// Same localStorage keys the /prayer-times page writes.
const LS_DATA = "prayer_times_data";
const LS_CITY = "prayer_saved_city";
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
function Side({ icon: Icon, color, main, sub }) {
    return (
        <div className="flex flex-col items-center text-center min-w-0 gap-1">
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-white/[0.05] border border-amber-200/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_10px_rgba(0,0,0,0.5)]">
                <Icon className={`w-4 h-4 ${color}`} />
            </span>
            <span className="max-w-full truncate text-[12px] font-semibold text-slate-100">{main}</span>
            {sub && <span className="max-w-full text-[10px] leading-tight font-bold text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.35)]">{sub}</span>}
        </div>
    );
}

export default function HomePrayerWidget({ onDelayedShow, onTap }) {
    const router = useRouter();
    const [data, setData] = useState(null); // { timings, location }
    const [now, setNow] = useState(null);

    useEffect(() => {
        setNow(new Date());
        const t = setInterval(() => setNow(new Date()), 1000);

        let cached = null;
        try { cached = JSON.parse(localStorage.getItem(LS_DATA) || "null"); } catch { }
        if (cached?.timings) setData(cached);
        if (cached?.timings && cached.date === todayStr()) return () => clearInterval(t);

        // Stale or missing: refetch for the saved city (no GPS prompt on home), default Bilaspur.
        let city = null;
        try { city = JSON.parse(localStorage.getItem(LS_CITY) || "null"); } catch { }
        const { lat, lon, display_name } = city?.lat ? city : BSP;
        const date = todayStr();
        apiClient
            .get(`/api/api-prayerTimes?lat=${lat}&lon=${lon}&date=${date}`)
            .then(({ data: json }) => {
                if (!json?.timings) return;
                const fresh = { timings: json.timings, location: display_name || json?.city || "", date, lat, lon };
                setData(fresh);
                try { localStorage.setItem(LS_DATA, JSON.stringify(fresh)); } catch { }
            })
            .catch(() => { });
        return () => clearInterval(t);
    }, []);

    const list = data && now ? prayerList(data.timings, now) : [];
    const slot = now ? currentSlot(list, now) : null;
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
    const [c1, c2] = urgent ? ["#f87171", "#fca5a5"] : ["#34d399", "#fbbf24"];

    return (
        <CardLink
            href="/prayer-times"
            onDelayedShow={onDelayedShow}
            onTap={onTap}
            className="group relative z-15 w-full flex flex-col items-center active:scale-[0.97] transition-transform"
        >
            <div className="absolute top-4 w-40 h-40 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

            <div className="relative w-full grid grid-cols-[1fr_auto_1fr] items-center gap-1">
            <div
                role="button"
                className="min-w-0"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); router.push("/prayer-times?city=1"); }}
            >
                <Side icon={MapPin} color="text-amber-400" main={city} />
            </div>

            {/* Clock dial */}
            <div className="relative w-[min(60vw,240px)] aspect-square">
                <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)]" aria-hidden="true">
                    <defs>
                        <radialGradient id="hpw-bezel" cx="50%" cy="35%" r="65%">
                            <stop offset="0" stopColor="#1f2a24" />
                            <stop offset="1" stopColor="#060a08" />
                        </radialGradient>
                        <radialGradient id="hpw-face" cx="50%" cy="30%" r="75%">
                            <stop offset="0" stopColor="#1c2b22" />
                            <stop offset="0.6" stopColor="#0f1813" />
                            <stop offset="1" stopColor="#0a0f0c" />
                        </radialGradient>
                        <linearGradient id="hpw-arc" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0" stopColor={c1} />
                            <stop offset="1" stopColor={c2} />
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
                    <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="7" />
                    <circle
                        cx="100" cy="100" r={R} fill="none" stroke="url(#hpw-arc)" strokeWidth="6" strokeLinecap="round"
                        strokeDasharray={C} strokeDashoffset={C * (1 - rem)} transform="rotate(-90 100 100)"
                        style={{ filter: `drop-shadow(0 0 4px ${c2}aa)`, transition: "stroke-dashoffset 1s linear" }}
                    />
                    {slot && <circle cx={knob[0]} cy={knob[1]} r="5" fill="#fff7e0" stroke={c2} strokeWidth="2.5" style={{ filter: `drop-shadow(0 0 5px ${c2})` }} />}

                    {/* inner glass face */}
                    <circle cx="100" cy="100" r="72" fill="url(#hpw-face)" stroke="url(#hpw-rim)" strokeWidth="1" />
                    <ellipse cx="100" cy="50" rx="44" ry="12" fill="#fff" opacity="0.04" />
                </svg>

                {/* centre text */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-100">
                        {slot ? `${slot.name} ends in` : "Prayer Times"}
                        <span className="relative flex w-1.5 h-1.5">
                            <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
                            <span className="relative w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        </span>
                    </p>
                    <div className="flex items-start mt-1">
                        {units.map(([v, label], i) => (
                            <div key={label} className="flex items-start">
                                {i > 0 && <span className={`text-lg leading-[1.75rem] px-px ${urgent ? "text-red-400" : "text-amber-400/80"}`}>:</span>}
                                <div className="flex flex-col items-center">
                                    <span className={`text-[29px] leading-[2.1rem] font-light tabular-nums drop-shadow-[0_0_10px_rgba(253,230,138,0.25)] ${urgent ? "text-red-300" : "text-[#fdf0c8]"}`}>
                                        {typeof v === "number" ? pad(v) : v}
                                    </span>
                                    <span className="text-[7px] uppercase tracking-wider text-emerald-400/90">{label}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <Side
                icon={Clock}
                color="text-emerald-400"
                main={now ? hm(now) : "—"}
                sub="Current Time"
            />
            </div>
        </CardLink>
    );
}
