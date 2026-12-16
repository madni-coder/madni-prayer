"use client";
import React, { useEffect, useState, useRef } from "react";
import PageHeader from "../../components/PageHeader.client";
import { Calendar, X, Hourglass, Sunrise, Sun, CloudSun, Sunset, Moon, MoonStar, Bell, BellOff } from "lucide-react";
import { FaPeriscope, FaMapMarkerAlt, FaClock } from "react-icons/fa";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { getTimings } from "../../lib/prayerTimes";
import { getLocation, locationHelp, openAppSettings } from "../../lib/geo";
import { placeName, searchCities } from "../../lib/indiaCities";
import { ANNOUNCE_PRAYERS, readAnnounce, saveAnnounce, syncAnnouncements, playAnnounce, isTauri } from "../../lib/prayerAnnounce";

const initialPrayerTimes = [
    {
        name: "Fajr",
        displayName: "",
        time: "—",
        alert: true,
        color: "text-primary text-base md:text-md",
    },
    {
        name: "Sun Rise",
        displayName: "",
        time: "—",
        alert: false,
        color: "text-error text-base md:text-md",
    },
    {
        name: "Zuhr",
        displayName: "",
        time: "—",
        alert: true,
        color: "text-accent text-base md:text-md",
    },
    {
        name: "Asr",
        displayName: "",
        time: "—",
        alert: true,
        color: "text-warning text-base md:text-md",
    },
    {
        name: "Maghrib",
        displayName: "",
        time: "—",
        alert: true,
        color: "text-white text-base md:text-md",
    },
    {
        name: "Isha",
        displayName: "",
        time: "—",
        alert: true,
        color: "text-info text-base md:text-md",
    },
];

// Per-prayer visual identity for the list cards
const PRAYER_STYLE = {
    "Fajr": { Icon: MoonStar, cssVar: "--color-fajr", arabic: "الفجر" },
    "Sun Rise": { Icon: Sunrise, cssVar: "--color-sunrise", arabic: "الشروق" },
    "Zuhr": { Icon: Sun, cssVar: "--color-zuhr", arabic: "الظهر" },
    "Asr": { Icon: CloudSun, cssVar: "--color-asr", arabic: "العصر" },
    "Maghrib": { Icon: Sunset, cssVar: "--color-maghrib", arabic: "المغرب" },
    "Isha": { Icon: Moon, cssVar: "--color-isha", arabic: "العشاء" },
};

// Helper to format time string to 12-hour format with AM/PM
function formatTo12Hour(timeStr) {
    if (!timeStr || timeStr === "—") return "—";
    // remove parenthesis and trailing text
    const cleaned = timeStr.replace(/\(.*?\)/, "").trim();
    const m = cleaned.match(/(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?/);
    if (!m) return timeStr;
    let hh = parseInt(m[1], 10);
    const mm = m[2];
    let ampm = m[3];
    if (!ampm) {
        ampm = hh >= 12 ? "PM" : "AM";
        if (hh === 0) hh = 12;
        else if (hh > 12) hh -= 12;
    } else {
        ampm = ampm.toUpperCase();
        if (hh === 0) hh = 12;
    }
    return `${hh}:${mm} ${ampm}`;
}

// Map an API `timings` object onto the displayed prayer rows.
function applyTimings(rows, timings) {
    const tokensMap = { Fajr: ["fajr"], "Sun Rise": ["sunrise", "sun rise", "sun"], Zuhr: ["dhuhr", "zuhr", "zuhur"], Asr: ["asr"], Maghrib: ["maghrib"], Isha: ["isha", "isya"] };
    const keys = Object.keys(timings || {});
    return rows.map((p) => {
        const tokens = tokensMap[p.name] || [p.name.toLowerCase()];
        const key = keys.find((k) => tokens.some((t) => k.toLowerCase().includes(t)));
        const val = key && typeof timings[key] === "string" ? timings[key].replace(/\s*\(.*?\)/, "").trim() : null;
        return { ...p, time: val ? formatTo12Hour(val) : p.time, displayName: val ? p.name : "" };
    });
}

export default function PrayerTimesPage() {
    const router = useRouter();
    // Real-time clock state
    const [now, setNow] = useState(null);
    const [prayerTimes, setPrayerTimes] = React.useState(initialPrayerTimes);
    const [loading, setLoading] = useState(false);
    const [locationName, setLocationName] = useState("");
    // Date objects for each prayer time (for countdown calculations)
    const [prayerDateTimes, setPrayerDateTimes] = useState([]);
    const [currentIdx, setCurrentIdx] = useState(null);
    const [timeLeftSeconds, setTimeLeftSeconds] = useState(null);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [citySearch, setCitySearch] = useState("");
    const [cityResults, setCityResults] = useState([]); // [{display_name, lat, lon}]
    const [citySearching, setCitySearching] = useState(false);
    const [selectedCityResult, setSelectedCityResult] = useState(null);
    const [suppressSearchAfterSelect, setSuppressSearchAfterSelect] =
        useState(false);
    const citySearchTimeoutRef = useRef(null);
    const LS_KEY = "prayer_saved_city";
    const LS_PRAYER_DATA_KEY = "prayer_times_data"; // For caching prayer times
    // prevent duplicate initial fetch (e.g., React 18 StrictMode)
    const initialFetchDoneRef = useRef(false);
    const locationSuccessRef = useRef(false); // true once a real location (GPS or cache) is loaded
    const [locationStatus, setLocationStatus] = useState("Detecting your location...");
    const [showGpsPrompt, setShowGpsPrompt] = useState(false);
    const [gpsError, setGpsError] = useState(null); // 1=permission denied, 2=GPS/location off
    const [locHelp, setLocHelp] = useState(null); // Retry failed → popup telling the user how to turn location on
    const [modalLoading, setModalLoading] = useState(false); // loading inside location modal
    const [modalGpsError, setModalGpsError] = useState(null); // error inside location modal

    useEffect(() => {
        if (new URLSearchParams(window.location.search).get("city") === "1") setShowLocationModal(true);
    }, []);

    // Per-prayer voice alert ("… ka waqt shuru ho gaya hai"), off by default.
    // App: native scheduled notifications (work with the app closed). Browser: played by this page while open.
    const [announce, setAnnounce] = useState({});
    const [announceStatus, setAnnounceStatus] = useState("ok"); // ok | denied | muted
    const [showAnnounceTip, setShowAnnounceTip] = useState(false); // shown each time a bell is turned on
    const playedRef = useRef({});
    useEffect(() => setAnnounce(readAnnounce()), []);
    // Times changed, or back from Settings → reschedule and re-check permission/channels.
    useEffect(() => {
        const sync = () => syncAnnouncements().then(setAnnounceStatus);
        sync();
        const onVis = () => document.visibilityState === "visible" && sync();
        document.addEventListener("visibilitychange", onVis);
        return () => document.removeEventListener("visibilitychange", onVis);
    }, [prayerTimes]);

    // Browser only: play the clip during the first minute of an enabled prayer.
    useEffect(() => {
        if (!now || isTauri()) return;
        for (const p of prayerTimes) {
            if (!announce[p.name]) continue;
            const at = parseTimeToDate(p.time, now);
            const key = `${now.toDateString()}-${p.name}`;
            if (at && now >= at && now - at < 60000 && !playedRef.current[key]) {
                playedRef.current[key] = true;
                playAnnounce(p.name);
            }
        }
    }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

    const toggleAnnounce = async (name) => {
        const next = { ...announce, [name]: !announce[name] };
        saveAnnounce(next);
        setAnnounce(next);
        setShowAnnounceTip(!!next[name]);
        setAnnounceStatus(await syncAnnouncements({ ask: next[name] }));
    };

    useEffect(() => {
        setNow(new Date());
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Parse a prayer time string like "04:39" or "4:39 PM" or "04:39 (IST)" into a Date object for referenceDate
    const parseTimeToDate = (timeStr, referenceDate) => {
        if (!timeStr || timeStr === "—") return null;
        // remove parenthesis and trailing text
        const cleaned = timeStr.replace(/\(.*?\)/, "").trim();
        const m = cleaned.match(/(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?/);
        if (!m) return null;
        let hh = parseInt(m[1], 10);
        const mm = parseInt(m[2], 10);
        const ampm = m[3];

        const d = new Date(referenceDate);
        d.setSeconds(0, 0);
        if (ampm) {
            const isPm = /p/i.test(ampm);
            if (hh === 12) hh = isPm ? 12 : 0;
            else if (isPm) hh += 12;
        }
        d.setHours(hh, mm, 0, 0);
        return d;
    };

    // Build Date objects for each prayer time based on today
    useEffect(() => {
        if (!prayerTimes || prayerTimes.length === 0) return;
        const today = new Date();
        const dates = prayerTimes.map((p) => parseTimeToDate(p.time, today));

        // If any next prayer occurs earlier than previous, assume it is for the next day (handles Isha->Fajr)
        for (let i = 1; i < dates.length; i++) {
            if (dates[i] && dates[i - 1] && dates[i] < dates[i - 1]) {
                // add a day to this and subsequent dates until order is increasing
                for (let j = i; j < dates.length; j++) {
                    if (dates[j])
                        dates[j] = new Date(
                            dates[j].getTime() + 24 * 60 * 60 * 1000
                        );
                }
                break;
            }
        }

        setPrayerDateTimes(dates);
    }, [prayerTimes]);

    // Compute current prayer and seconds left until next prayer whenever 'now' or prayerDateTimes changes
    useEffect(() => {
        if (!prayerDateTimes || prayerDateTimes.length === 0) return;

        const nowMs = now.getTime();
        // Find index i such that prayerDateTimes[i] <= now < prayerDateTimes[i+1]
        let idx = -1;
        for (let i = 0; i < prayerDateTimes.length; i++) {
            const start = prayerDateTimes[i];
            if (!start) continue;
            const next = prayerDateTimes[(i + 1) % prayerDateTimes.length];
            let nextDate = next;
            if (
                i === prayerDateTimes.length - 1 &&
                nextDate &&
                nextDate <= start
            ) {
                // next is on next day
                nextDate = new Date(nextDate.getTime() + 24 * 60 * 60 * 1000);
            }
            if (
                start &&
                nowMs >= start.getTime() &&
                nextDate &&
                nowMs < nextDate.getTime()
            ) {
                idx = i;
                const left = Math.max(
                    0,
                    Math.floor((nextDate.getTime() - nowMs) / 1000)
                );
                setCurrentIdx(i);
                setTimeLeftSeconds(left);
                return;
            }
        }

        // if not found, determine next upcoming prayer
        let upcomingIdx = -1;
        for (let i = 0; i < prayerDateTimes.length; i++) {
            const dt = prayerDateTimes[i];
            if (!dt) continue;
            if (dt.getTime() > nowMs) {
                upcomingIdx = i;
                break;
            }
        }
        if (upcomingIdx === -1) {
            // next is first prayer on next day
            const first = prayerDateTimes[0];
            if (first) {
                const left = Math.max(
                    0,
                    Math.floor(
                        (first.getTime() + 24 * 60 * 60 * 1000 - nowMs) / 1000
                    )
                );
                setCurrentIdx(prayerDateTimes.length - 1);
                setTimeLeftSeconds(left);
            }
        } else {
            const left = Math.max(
                0,
                Math.floor(
                    (prayerDateTimes[upcomingIdx].getTime() - nowMs) / 1000
                )
            );
            setCurrentIdx(
                (upcomingIdx - 1 + prayerDateTimes.length) %
                prayerDateTimes.length
            );
            setTimeLeftSeconds(left);
        }
    }, [now, prayerDateTimes]);

    const formatDuration = (secs) => {
        if (secs == null) return "";
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = Math.floor(secs % 60);
        // Always show hours, even if 0
        return `${String(h).padStart(2, "0")}:${String(m).padStart(
            2,
            "0"
        )}:${String(s).padStart(2, "0")}`;
    };

    useEffect(() => {
        if (initialFetchDoneRef.current) return; // guard against second invocation
        initialFetchDoneRef.current = true;

        const fetchPrayerTimesAndSetState = async (lat = null, lon = null, displayName = "") => {
            try {
                if (lat == null || lon == null) {
                    setLoading(false);
                    return;
                }

                const today = new Date();
                const y = today.getFullYear();
                const m = String(today.getMonth() + 1).padStart(2, "0");
                const d = String(today.getDate()).padStart(2, "0");
                const dateStr = `${y}-${m}-${d}`;

                const finalLat = lat;
                const finalLon = lon;
                const json = { timings: getTimings(finalLat, finalLon) };

                // try to extract a sensible location name from the API response
                const loc = displayName ||
                    json?.location?.name ||
                    json?.meta?.timezone ||
                    (json?.data &&
                        json.data.location &&
                        json.data.location.name) ||
                    json?.city ||
                    json?.address ||
                    "";
                setLocationName(loc);
                locationSuccessRef.current = true;

                const timings = json.timings || {};

                // Save prayer data to localStorage for offline access
                try {
                    const prayerDataToCache = {
                        timings,
                        location: loc,
                        date: dateStr,
                        lat: finalLat,
                        lon: finalLon
                    };
                    localStorage.setItem(LS_PRAYER_DATA_KEY, JSON.stringify(prayerDataToCache));
                } catch (e) {
                    console.warn("Could not cache prayer data", e);
                }

                // helper to find the best matching timing key for each displayed prayer
                const findTimingKey = (displayName) => {
                    const tokensMap = {
                        Fajr: ["fajr"],
                        "Sun Rise": ["sunrise", "sun rise", "sun"],
                        Zuhr: ["dhuhr", "zuhr", "zuhur"],
                        Asr: ["asr"],
                        Maghrib: ["maghrib"],
                        Isha: ["isha", "isya"],
                    };

                    const candidates = Object.keys(timings || {});
                    const tokens = tokensMap[displayName] || [
                        displayName.toLowerCase(),
                    ];

                    for (const token of tokens) {
                        const found = candidates.find((k) =>
                            k.toLowerCase().includes(token)
                        );
                        if (found) return found;
                    }

                    // fallback: try an exact key match ignoring case
                    const exact = candidates.find(
                        (k) => k.toLowerCase() === displayName.toLowerCase()
                    );
                    return exact || null;
                };

                const cleaned = (val) =>
                    typeof val === "string"
                        ? val.replace(/\s*\(.*?\)/, "").trim()
                        : val;

                setPrayerTimes((prev) =>
                    prev.map((p) => {
                        const key = findTimingKey(p.name);
                        const apiVal = key ? cleaned(timings[key]) : null;
                        return {
                            ...p,
                            time: apiVal ? formatTo12Hour(apiVal) : p.time,
                            // only show a displayName once we have an API value
                            displayName: apiVal ? p.name : "",
                        };
                    })
                );

                // Save the selected city to localStorage
                if (loc) {
                    try {
                        const saved = {
                            lat: String(finalLat),
                            lon: String(finalLon),
                            display_name: loc,
                        };
                        localStorage.setItem(LS_KEY, JSON.stringify(saved));
                    } catch (e) {
                        console.warn("Could not persist saved city", e);
                    }
                }

                setLoading(false);
            } catch (err) {
                console.error("Error fetching prayer times:", err);

                // On network error, try to load cached data from localStorage
                try {
                    const cachedData = localStorage.getItem(LS_PRAYER_DATA_KEY);
                    if (cachedData) {
                        const cached = JSON.parse(cachedData);
                        setLocationName(cached.location || "Cached Location");
                        const timings = cached.timings || {};

                        const findTimingKey = (displayName) => {
                            const tokensMap = {
                                Fajr: ["fajr"],
                                "Sun Rise": ["sunrise", "sun rise", "sun"],
                                Zuhr: ["dhuhr", "zuhr", "zuhur"],
                                Asr: ["asr"],
                                Maghrib: ["maghrib"],
                                Isha: ["isha", "isya"],
                            };
                            const candidates = Object.keys(timings || {});
                            const tokens = tokensMap[displayName] || [displayName.toLowerCase()];
                            for (const token of tokens) {
                                const found = candidates.find((k) => k.toLowerCase().includes(token));
                                if (found) return found;
                            }
                            const exact = candidates.find((k) => k.toLowerCase() === displayName.toLowerCase());
                            return exact || null;
                        };

                        const cleaned = (val) =>
                            typeof val === "string" ? val.replace(/\s*\(.*?\)/, "").trim() : val;

                        setPrayerTimes((prev) =>
                            prev.map((p) => {
                                const key = findTimingKey(p.name);
                                const apiVal = key ? cleaned(timings[key]) : null;
                                return {
                                    ...p,
                                    time: apiVal ? formatTo12Hour(apiVal) : p.time,
                                    displayName: apiVal ? p.name : "",
                                };
                            })
                        );
                    }
                } catch (cacheErr) {
                    console.warn("Could not load cached prayer data", cacheErr);
                }
            } finally {
                setLoading(false);
            }
        };

        // --- Stale-While-Revalidate pattern ---
        // Step 1: Show cached location INSTANTLY for a fast first render
        let hasCachedLocation = false;
        let cachedLat = null;
        let cachedLon = null;
        try {
            const saved = localStorage.getItem(LS_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed?.lat && parsed?.lon) {
                    hasCachedLocation = true;
                    cachedLat = parseFloat(parsed.lat);
                    cachedLon = parseFloat(parsed.lon);
                    // Paint last saved timings instantly (no loading flash); hit the
                    // network only when that data is from another day or another place.
                    let fresh = false;
                    try {
                        const cached = JSON.parse(localStorage.getItem(LS_PRAYER_DATA_KEY) || "null");
                        if (cached?.timings) {
                            setLocationName(cached.location || parsed.display_name || "");
                            setPrayerTimes((prev) => applyTimings(prev, cached.timings));
                            locationSuccessRef.current = true;
                            const t = new Date();
                            const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
                            fresh = cached.date === today &&
                                Math.abs(parseFloat(cached.lat) - cachedLat) < 0.001 &&
                                Math.abs(parseFloat(cached.lon) - cachedLon) < 0.001;
                        }
                    } catch (e) { /* fall through to fetch */ }
                    if (!fresh) fetchPrayerTimesAndSetState(cachedLat, cachedLon, parsed.display_name || "");
                }
            }
        } catch (e) {
            console.warn("Could not load saved city", e);
        }
        // Step 2: Always run GPS in background to detect if user moved to a new city
        // If cache was loaded, GPS runs silently; if no cache, GPS is the primary source

        // Auto-detect location using native Tauri plugin (Android: FusedLocationProvider ≈ 1-2s)
        // Falls back to browser navigator.geolocation on web
        if (!hasCachedLocation) setLocationStatus("Detecting your location...");
        getLocation()
            .then(async ({ lat, lon }) => {
                // ~0.05 degrees ≈ 5 km threshold — skip re-fetch if user hasn't moved
                const THRESHOLD = 0.05;
                const isSameLocation =
                    hasCachedLocation &&
                    cachedLat !== null &&
                    cachedLon !== null &&
                    Math.abs(lat - cachedLat) < THRESHOLD &&
                    Math.abs(lon - cachedLon) < THRESHOLD;

                if (isSameLocation) return; // cached data still accurate

                // User moved — fetch new prayer times silently
                if (!hasCachedLocation) setLocationStatus("Fetching Your Current City...");
                let displayName = "";
                displayName = await placeName(lat, lon);
                fetchPrayerTimesAndSetState(lat, lon, displayName);
            })
            .catch((err) => {
                if (!locationSuccessRef.current) {
                    setGpsError(err.code || 1);
                    setShowGpsPrompt(true);
                }
                setLoading(false);
            });
    }, []);

    // Add handler for geolocation-based prayer times
    const handleGetLocation = async () => {
        setModalLoading(true);
        try {
            const { lat, lon } = await getLocation();
            let city = "";
            let formattedDisplay = "";
            formattedDisplay = await placeName(lat, lon);
            city = formattedDisplay.split(",")[0];

            const today = new Date();
            const y = today.getFullYear();
            const m = String(today.getMonth() + 1).padStart(2, "0");
            const d = String(today.getDate()).padStart(2, "0");
            const dateStr = `${y}-${m}-${d}`;
            const json = { timings: getTimings(lat, lon) };
            const fallbackLoc = formattedDisplay || city || json?.location?.name || json?.meta?.timezone || json?.city || json?.address || "";
            setLocationName(fallbackLoc);
            const timings = json.timings || {};
            const findTimingKey = (displayName) => {
                const tokensMap = { Fajr: ["fajr"], "Sun Rise": ["sunrise", "sun rise", "sun"], Zuhr: ["dhuhr", "zuhr", "zuhur"], Asr: ["asr"], Maghrib: ["maghrib"], Isha: ["isha", "isya"] };
                const candidates = Object.keys(timings || {});
                const tokens = tokensMap[displayName] || [displayName.toLowerCase()];
                for (const token of tokens) { const found = candidates.find((k) => k.toLowerCase().includes(token)); if (found) return found; }
                return candidates.find((k) => k.toLowerCase() === displayName.toLowerCase()) || null;
            };
            const cleaned = (val) => typeof val === "string" ? val.replace(/\s*\(.*?\)/, "").trim() : val;
            setPrayerTimes((prev) => prev.map((p) => { const key = findTimingKey(p.name); const apiVal = key ? cleaned(timings[key]) : null; return { ...p, time: apiVal ? formatTo12Hour(apiVal) : p.time, displayName: apiVal ? p.name : "" }; }));
            try { localStorage.setItem(LS_KEY, JSON.stringify({ lat: String(lat), lon: String(lon), display_name: fallbackLoc })); } catch (e) { console.warn("Could not persist saved city", e); }
            try { localStorage.setItem(LS_PRAYER_DATA_KEY, JSON.stringify({ timings, location: fallbackLoc, date: dateStr, lat: String(lat), lon: String(lon) })); } catch (e) { console.warn("Could not cache prayer data", e); }
            setShowLocationModal(false);
            setModalLoading(false);
        } catch (err) {
            console.warn("Unable to retrieve your location.", err);
            setModalLoading(false);
            setModalGpsError(err.code || 2);
        }
    };

    // NEW: Fetch prayer times by coordinates (used for selected city from search)
    const fetchPrayerTimesByCoords = async (lat, lon, fullDisplayName) => {
        try {
            setLoading(true);
            const today = new Date();
            const y = today.getFullYear();
            const m = String(today.getMonth() + 1).padStart(2, "0");
            const d = String(today.getDate()).padStart(2, "0");
            const dateStr = `${y}-${m}-${d}`;
            const json = { timings: getTimings(lat, lon) };
            setLocationName(
                fullDisplayName || json?.location?.name || json?.city || ""
            );
            const timings = json.timings || {};
            const findTimingKey = (displayName) => {
                const tokensMap = {
                    Fajr: ["fajr"],
                    "Sun Rise": ["sunrise", "sun rise", "sun"],
                    Zuhr: ["dhuhr", "zuhr", "zuhur"],
                    Asr: ["asr"],
                    Maghrib: ["maghrib"],
                    Isha: ["isha", "isya"],
                };
                const candidates = Object.keys(timings || {});
                const tokens = tokensMap[displayName] || [
                    displayName.toLowerCase(),
                ];
                for (const token of tokens) {
                    const found = candidates.find((k) =>
                        k.toLowerCase().includes(token)
                    );
                    if (found) return found;
                }
                const exact = candidates.find(
                    (k) => k.toLowerCase() === displayName.toLowerCase()
                );
                return exact || null;
            };
            const cleaned = (val) =>
                typeof val === "string"
                    ? val.replace(/\s*\(.*?\)/, "").trim()
                    : val;
            setPrayerTimes((prev) =>
                prev.map((p) => {
                    const key = findTimingKey(p.name);
                    const apiVal = key ? cleaned(timings[key]) : null;
                    return {
                        ...p,
                        time: apiVal ? formatTo12Hour(apiVal) : p.time,
                        displayName: apiVal ? p.name : "",
                    };
                })
            );
            // persist saved city (overwrite any previous)
            const finalDisplayName = fullDisplayName || json?.location?.name || json?.city || "";
            try {
                const saved = {
                    lat: String(lat),
                    lon: String(lon),
                    display_name: finalDisplayName,
                };
                localStorage.setItem(LS_KEY, JSON.stringify(saved));
            } catch (e) {
                // localStorage may be unavailable or quota exceeded; ignore
                console.warn("Could not persist saved city", e);
            }

            // Also cache the prayer data for offline access
            try {
                const today = new Date();
                const y = today.getFullYear();
                const m = String(today.getMonth() + 1).padStart(2, "0");
                const d = String(today.getDate()).padStart(2, "0");
                const dateStr = `${y}-${m}-${d}`;

                const prayerDataToCache = {
                    timings,
                    location: finalDisplayName,
                    date: dateStr,
                    lat: String(lat),
                    lon: String(lon)
                };
                localStorage.setItem(LS_PRAYER_DATA_KEY, JSON.stringify(prayerDataToCache));
            } catch (e) {
                console.warn("Could not cache prayer data", e);
            }
            setShowLocationModal(false);
            setLoading(false);
        } catch (e) {
            console.error("City fetch error", e);
            setLoading(false);
            console.warn("Error fetching prayer times for selected city.");
        }
    };
    // Removed: This logic is now handled in the initial fetch useEffect above
    // Prefill search box with current location when opening modal if empty
    // REPLACED: keep the search input empty by default and clear previous results/selection
    useEffect(() => {
        if (showLocationModal) {
            // keep input empty by default
            setCitySearch("");
            // clear any previous results / selection so dropdown won't show
            setSelectedCityResult(null);
            setCityResults([]);
            setCitySearching(false);
        } else {
            // reset transient modal state when it's closed
            setSelectedCityResult(null);
            setCityResults([]);
            setCitySearching(false);
        }
    }, [showLocationModal]);

    // NEW: Debounced search for Indian cities using Nominatim
    useEffect(() => {
        if (!showLocationModal) return; // only search while modal open
        if (citySearchTimeoutRef.current) {
            clearTimeout(citySearchTimeoutRef.current);
        }
        if (!citySearch || citySearch.trim().length < 2) {
            setCityResults([]);
            setSelectedCityResult(null);
            return;
        }

        // If user has selected a suggestion and we populated the input
        // with that exact short name, suppress re-running the search so
        // the dropdown doesn't re-render again until user types.
        if (
            suppressSearchAfterSelect &&
            selectedCityResult &&
            citySearch.trim() === selectedCityResult.display_name.split(",")[0]
        ) {
            // ensure results are hidden and not searching
            setCityResults([]);
            setCitySearching(false);
            return;
        }

        citySearchTimeoutRef.current = setTimeout(async () => {
            try {
                setCitySearching(true);
                setCityResults(await searchCities(citySearch));
            } catch (e) {
                console.error(e);
                setCityResults([]);
            } finally {
                setCitySearching(false);
            }
        }, 150); // debounce
        return () => clearTimeout(citySearchTimeoutRef.current);
    }, [
        citySearch,
        showLocationModal,
        suppressSearchAfterSelect,
        selectedCityResult,
    ]);

    // NEW: handler when selecting a city suggestion
    const handleSelectCity = (result) => {
        // mark selection, populate the short name into input,
        // hide dropdown and suppress further automatic search for that text
        setSelectedCityResult(result);
        setCitySearch(result.display_name.split(",")[0]);
        setCityResults([]); // hide the list immediately
        setSuppressSearchAfterSelect(true);
    };

    // Format time as HH:MM:SS AM/PM
    const formatTime = (date) =>
        date
            .toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true,
            })
            .replace(/^0/, "");

    // Banner Retry: ask for location again; if it still fails, explain how to turn it on.
    const retryLocation = () => {
        setLocHelp(null);
        setShowGpsPrompt(false);
        setGpsError(null);
        setLoading(true);
        setLocationStatus("Detecting your location...");
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                setLocationStatus("Fetching prayer times...");
                let displayName = "";
                displayName = await placeName(lat, lon);
                const today = new Date();
                const y = today.getFullYear();
                const m = String(today.getMonth() + 1).padStart(2, "0");
                const d = String(today.getDate()).padStart(2, "0");
                const dateStr = `${y}-${m}-${d}`;
                try {
                    const json = { timings: getTimings(lat, lon) };
                    const loc = displayName || json?.location?.name || json?.meta?.timezone || json?.city || "";
                    setLocationName(loc);
                    const timings = json.timings || {};
                    const tkMap = { Fajr: ["fajr"], "Sun Rise": ["sunrise", "sun rise", "sun"], Zuhr: ["dhuhr", "zuhr", "zuhur"], Asr: ["asr"], Maghrib: ["maghrib"], Isha: ["isha", "isya"] };
                    const findKey = (n) => { const cands = Object.keys(timings); for (const t of (tkMap[n] || [n.toLowerCase()])) { const f = cands.find(k => k.toLowerCase().includes(t)); if (f) return f; } return cands.find(k => k.toLowerCase() === n.toLowerCase()) || null; };
                    const cleaned = (v) => typeof v === "string" ? v.replace(/\s*\(.*?\)/, "").trim() : v;
                    setPrayerTimes(prev => prev.map(p => { const key = findKey(p.name); const av = key ? cleaned(timings[key]) : null; return { ...p, time: av ? formatTo12Hour(av) : p.time, displayName: av ? p.name : "" }; }));
                    try { localStorage.setItem(LS_KEY, JSON.stringify({ lat: String(lat), lon: String(lon), display_name: loc })); } catch (e) { }
                    try { localStorage.setItem(LS_PRAYER_DATA_KEY, JSON.stringify({ timings, location: loc, date: dateStr, lat: String(lat), lon: String(lon) })); } catch (e) { }
                } catch (e) { console.error(e); }
                setLoading(false);
            },
            (err) => {
                setGpsError(err.code || 1);
                setLoading(false);
                setShowGpsPrompt(true);
                setLocHelp(locationHelp(err));
            },
            { timeout: 10000, maximumAge: 0 }
        );
    };

    return (
        <div className="w-full min-h-screen bg-base-200 light:bg-[#f3f4f1]">



            {/* Header Section */}
            <div className="w-full">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 md:py-4">

                    {/* GPS warning banner — shown above back button */}
                    {showGpsPrompt && (
                        <div className="flex items-center justify-between gap-2 mb-3 px-3 py-2 rounded-lg bg-warning/10 border border-warning">
                            <div className="flex items-center gap-2 min-w-0">
                                <FaMapMarkerAlt className="text-warning shrink-0 w-4 h-4" />
                                <p className="text-warning text-l font-medium leading-tight">
                                    {gpsError === 1
                                        ? "Please Turn On Location"
                                        : "GPS is off — enable it for accurate prayer times"}
                                </p>
                            </div>
                            <button
                                className="shrink-0 bg-warning text-warning-content text-xs font-bold px-2.5 py-1 rounded-lg hover:bg-warning/80 transition-colors"
                                onClick={retryLocation}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    {locHelp && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setLocHelp(null)}>
                            <div className="bg-base-100 rounded-2xl shadow-2xl w-full max-w-sm border border-base-300 p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-start justify-between gap-3">
                                    <h3 className="text-lg font-bold text-base-content flex items-center gap-2">
                                        <FaMapMarkerAlt className="text-warning shrink-0" />{locHelp.title}
                                    </h3>
                                    <button className="p-1 -m-1" onClick={() => setLocHelp(null)} aria-label="Close"><X className="w-5 h-5" /></button>
                                </div>
                                <p className="text-sm text-base-content/80">{locHelp.steps}</p>
                                <div className="flex gap-2">
                                    {locHelp.settings && (
                                        <button className="btn btn-primary flex-1" onClick={async () => { if (await openAppSettings()) setLocHelp(null); else toast.info("Please open the Settings app manually."); }}>
                                            Open Settings
                                        </button>
                                    )}
                                    <button className="btn btn-secondary flex-1" onClick={retryLocation}>Try Again</button>
                                </div>
                            </div>
                        </div>
                    )}

                    <PageHeader title="Prayer Times" onBack={() => router.push("/")} />
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 md:py-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-6">

                    {/* Countdown Section */}
                    <div className="lg:col-span-1">
                        <div className="p-3 md:p-6 lg:sticky lg:top-6">

                            <div className="flex flex-col items-center justify-center">
                                {(() => {
                                    // Ring arc = time remaining in the current salah, clockwise from 12 o'clock.
                                    const idx = currentIdx;
                                    const start = prayerDateTimes[idx];
                                    let next = prayerDateTimes[(idx + 1) % prayerDateTimes.length];
                                    if (next && start && next <= start) next = new Date(next.getTime() + 864e5);
                                    const duration = start && next ? Math.max(1, (next - start) / 1000) : null;
                                    const rem = duration && timeLeftSeconds != null ? Math.max(0, Math.min(1, timeLeftSeconds / duration)) : 0;
                                    const R = 90, C = 2 * Math.PI * R;
                                    const ka = (-90 + 360 * rem) * (Math.PI / 180);
                                    const urgent = timeLeftSeconds != null && timeLeftSeconds < 15 * 60;
                                    const [c1, c2] = urgent ? ["#f87171", "#fca5a5"] : ["#1eb854", "#fbbf24"];
                                    const t = timeLeftSeconds ?? null;
                                    const units = [["Hours", t != null ? Math.floor(t / 3600) : null], ["Minutes", t != null ? Math.floor((t % 3600) / 60) : null], ["Seconds", t != null ? t % 60 : null]];
                                    const name = prayerTimes[currentIdx]?.displayName;

                                    return (
                                        <div className="relative w-[min(86vw,340px)] aspect-square mb-2">
                                            <div className="absolute inset-[10%] bg-emerald-500/20 light:bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
                                            <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full drop-shadow-[0_16px_28px_rgba(0,0,0,0.7)] light:drop-shadow-[0_16px_30px_rgba(6,95,70,0.22)]" aria-hidden="true">
                                                <defs>
                                                    <radialGradient id="pt-bezel" cx="50%" cy="35%" r="65%">
                                                        <stop offset="0" stopColor="#163024" className="light:[stop-color:#ffffff]" />
                                                        <stop offset="1" stopColor="#050a07" className="light:[stop-color:#ecebe4]" />
                                                    </radialGradient>
                                                    <radialGradient id="pt-face" cx="50%" cy="30%" r="75%">
                                                        <stop offset="0" stopColor="#1a3a2a" className="light:[stop-color:#13855c]" />
                                                        <stop offset="0.65" stopColor="#0e1f17" className="light:[stop-color:#0a5c40]" />
                                                        <stop offset="1" stopColor="#08110c" className="light:[stop-color:#053826]" />
                                                    </radialGradient>
                                                    <linearGradient id="pt-arc" x1="0" y1="0" x2="1" y2="0">
                                                        <stop offset="0" stopColor={c1} />
                                                        <stop offset="1" stopColor={c2} />
                                                    </linearGradient>
                                                    <linearGradient id="pt-rim" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
                                                        <stop offset="0.5" stopColor="#fff" stopOpacity="0.03" />
                                                        <stop offset="1" stopColor="#fbbf24" stopOpacity="0.25" />
                                                    </linearGradient>
                                                    <linearGradient id="pt-gold" x1="0" y1="0" x2="1" y2="1">
                                                        <stop offset="0" stopColor="#f3d98a" />
                                                        <stop offset="0.5" stopColor="#d4af37" />
                                                        <stop offset="1" stopColor="#8f6a1c" />
                                                    </linearGradient>
                                                    <clipPath id="pt-faceclip"><circle cx="100" cy="100" r="80" /></clipPath>
                                                </defs>

                                                <circle cx="100" cy="100" r="99" fill="url(#pt-bezel)" stroke="url(#pt-rim)" strokeWidth="0.8" />
                                                <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="6" className="light:stroke-[#e7e5dc]" />
                                                {duration && t != null && (
                                                <circle
                                                    cx="100" cy="100" r={R} fill="none" stroke="url(#pt-arc)" strokeWidth="5" strokeLinecap="round"
                                                    strokeDasharray={C} strokeDashoffset={C * (1 - rem)} transform="rotate(-90 100 100)"
                                                    style={{ filter: `drop-shadow(0 0 4px ${c2}aa)`, transition: "stroke-dashoffset 1s linear" }}
                                                />
                                                )}
                                                {t != null && (
                                                    <circle cx={100 + R * Math.cos(ka)} cy={100 + R * Math.sin(ka)} r="5" fill="#fff7e0" stroke={c2} strokeWidth="2" style={{ filter: `drop-shadow(0 0 5px ${c2})` }} />
                                                )}

                                                {/* inner face */}
                                                <circle cx="100" cy="100" r="80" fill="url(#pt-face)" stroke="url(#pt-rim)" strokeWidth="0.8" className="light:[stroke:url(#pt-gold)] light:[stroke-width:2.5]" />
                                                <g clipPath="url(#pt-faceclip)">
                                                    {/* mihrab arch behind the title */}
                                                    <path d="M62 66 V52 Q62 40 76 36 Q86 33 92 26 Q100 18 108 26 Q114 33 124 36 Q138 40 138 52 V66" fill="none" stroke="#1eb854" strokeOpacity="0.12" strokeWidth="1" />
                                                    {/* skyline */}
                                                    <path
                                                        d="M20 134 V126 H30 V118 Q36 110 42 118 V126 H50 V112 H52 V104 L53 100 L54 104 V112 H56 V126 H66 V120 Q74 108 82 120 V126 H90 V114 Q100 98 110 114 V126 H118 V120 Q126 108 134 120 V126 H144 V112 H146 V104 L147 100 L148 104 V112 H150 V126 H158 V118 Q164 110 170 118 V126 H180 V134 Z"
                                                        fill="#1eb854" fillOpacity="0.1" transform="translate(0 40) scale(1 0.7)"
                                                    />
                                                    <rect x="0" y="134" width="200" height="66" fill="#000" fillOpacity="0.25" />
                                                </g>
                                                {/* gold divider with small arch ornament */}
                                                <path d="M40 134 H92 Q96 134 97 130 Q100 124 103 130 Q104 134 108 134 H160" fill="none" stroke="#fbbf24" strokeOpacity="0.7" strokeWidth="0.8" />
                                                {/* bottom ornament on the ring */}
                                                <path d="M92 196 Q94 190 100 186 Q106 190 108 196" fill="#0e1f17" stroke="#fbbf24" strokeOpacity="0.8" strokeWidth="0.9" className="light:fill-[#0a5c40]" />
                                            </svg>

                                            {/* hourglass + title */}
                                            <div className="absolute top-[17%] inset-x-0 flex flex-col items-center gap-1">
                                                <Hourglass className={`w-5 h-5 ${urgent ? "text-red-400" : "text-amber-400"} drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]`} />
                                                <p className="text-sm font-bold tracking-[0.12em] uppercase">
                                                    <span className="text-white">{name || "Loading"}</span>{" "}
                                                    <span className="text-slate-400 light:text-rh-gold-light">ends in</span>
                                                </p>
                                            </div>

                                            {/* digit tiles */}
                                            <div className="absolute top-[36%] inset-x-0 flex items-center justify-center gap-1">
                                                {units.map(([label, v], i) => (
                                                    <div key={label} className="flex items-center gap-1">
                                                        {i > 0 && <span className={`text-xl font-bold ${urgent ? "text-red-400" : "text-amber-400"}`}>:</span>}
                                                        <div className="flex flex-col items-center justify-center w-[19%] min-w-[58px] py-1.5 rounded-xl bg-gradient-to-b from-emerald-300/[0.10] to-emerald-900/[0.15] border border-emerald-300/15 shadow-[0_6px_14px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.15)]">
                                                            <span className={`text-[28px] leading-8 font-extrabold tabular-nums ${urgent ? "text-red-300" : "text-white"} drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]`}>
                                                                {v != null ? String(v).padStart(2, "0") : "--"}
                                                            </span>
                                                            <span className="text-[8px] font-semibold tracking-widest uppercase text-slate-300 light:text-white/75">{label}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* city (tap → change location) + date */}
                                            <div className="absolute top-[69%] inset-x-0 flex flex-col items-center gap-1">
                                                <button
                                                    className="flex items-center gap-1.5 px-2 py-0.5 rounded-full active:bg-white/10"
                                                    onClick={() => setShowLocationModal(true)}
                                                >
                                                    <FaMapMarkerAlt className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                                    {loading && !locationName ? (
                                                        <span className="text-xs text-slate-300 animate-pulse">{locationStatus}</span>
                                                    ) : locationName ? (
                                                        <span className="text-sm font-semibold text-white underline decoration-white/30 underline-offset-2 max-w-[140px] truncate">
                                                            {locationName.split(",")[0]}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-400 light:text-white/75">Tap to select location</span>
                                                    )}
                                                </button>
                                                <span className="flex items-center gap-1.5 text-xs text-slate-200">
                                                    <Calendar className="w-3.5 h-3.5 text-emerald-400 light:text-rh-gold-light" />
                                                    {now ? now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "—"}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    </div>

                    {/* Prayer Times List */}
                    <div className="lg:col-span-2">
                        {announceStatus !== "ok" && Object.values(announce).some(Boolean) && (
                            <div role="alert" className="mb-3 flex items-center gap-3 text-sm text-warning">
                                <BellOff className="w-5 h-5 shrink-0" />
                                <span className="flex-1">
                                    {announceStatus === "denied"
                                        ? "Notifications band hain, namaz ki awaaz nahi aayegi."
                                        : "Namaz awaaz ka notification Settings me mute hai."}
                                </span>
                                <button type="button" className="btn btn-sm btn-primary" onClick={openAppSettings}>
                                    Settings
                                </button>
                            </div>
                        )}
                        {showAnnounceTip && (
                            <div role="status" className="mb-3 flex items-start gap-2 rounded-xl border border-secondary/40 bg-secondary/10 pl-3 pr-1 py-2 text-xs text-base-content/80">
                                <Bell className="w-4 h-4 mt-0.5 shrink-0 text-secondary" />
                                <p className="flex-1">
                                    {isTauri()
                                        ? "Phone silent / DND par awaaz nahi aayegi. Xiaomi, Oppo, Vivo, Realme: Settings → App → Raahe Hidayat → Autostart ON aur Battery \"No restrictions\" rakhein."
                                        : "Browser me awaaz tabhi aayegi jab ye page khula ho."}
                                </p>
                                <button type="button" aria-label="Close" className="shrink-0 p-1.5 -my-1 rounded-full" onClick={() => setShowAnnounceTip(false)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                        <div className="space-y-3 md:space-y-3.5">
                            {prayerTimes.map((prayer, index) => {
                                const st = PRAYER_STYLE[prayer.name] || PRAYER_STYLE["Fajr"];
                                const Icon = st.Icon;
                                const c = `var(${st.cssVar})`;
                                const isCurrent = currentIdx === index;
                                return (
                                    <div
                                        key={prayer.name}
                                        className="relative flex items-center gap-3 md:gap-4 pl-5 md:pl-6 pr-4 md:pr-5 py-3.5 md:py-4 rounded-2xl bg-base-100 overflow-hidden transition-all duration-300"
                                        style={{
                                            border: `1px solid ${isCurrent ? c : "transparent"}`,
                                            boxShadow: isCurrent
                                                ? `0 0 18px -2px color-mix(in oklab, ${c} 55%, transparent), inset 0 0 40px -22px ${c}`
                                                : "0 2px 10px -6px rgba(0,0,0,0.6)",
                                            background: isCurrent
                                                ? `linear-gradient(90deg, color-mix(in oklab, ${c} 16%, transparent) 0%, transparent 60%)`
                                                : undefined,
                                        }}
                                    >
                                        {/* Glowing colour bar */}
                                        <span
                                            className="absolute left-0 top-0 bottom-0 w-2 rounded-r-full"
                                            style={{ background: c, boxShadow: `0 0 14px -1px ${c}` }}
                                        />

                                        {/* Time-of-day icon */}
                                        <Icon
                                            className="shrink-0 w-7 h-7 md:w-8 md:h-8"
                                            style={{ color: c, opacity: isCurrent ? 1 : 0.5 }}
                                        />

                                        {/* Name */}
                                        <div className="flex-1 min-w-0">
                                            <h3
                                                className="font-semibold text-base md:text-lg leading-tight truncate"
                                                style={{ color: isCurrent ? c : undefined }}
                                            >
                                                {prayer.displayName || prayer.name}
                                            </h3>
                                            <p className="text-xs text-base-content/45 text-left" dir="rtl">
                                                {st.arabic}
                                            </p>
                                        </div>

                                        {/* Divider + time */}
                                        <span className="w-px self-stretch my-1 bg-base-content/15" />
                                        <span
                                            className="font-semibold text-base md:text-xl tabular-nums whitespace-nowrap"
                                            style={{ color: isCurrent ? c : undefined }}
                                        >
                                            {formatTo12Hour(prayer.time)}
                                        </span>
                                        {ANNOUNCE_PRAYERS[prayer.name] ? (
                                            <button
                                                type="button"
                                                onClick={() => toggleAnnounce(prayer.name)}
                                                aria-label={`${prayer.name} awaaz ${announce[prayer.name] ? "off" : "on"} karein`}
                                                aria-pressed={!!announce[prayer.name]}
                                                className="shrink-0 -mr-1 p-2 rounded-full"
                                            >
                                                {announce[prayer.name] ? (
                                                    <Bell className="w-5 h-5" style={{ color: c }} />
                                                ) : (
                                                    <BellOff className="w-5 h-5 text-base-content/35" />
                                                )}
                                            </button>
                                        ) : (
                                            <span className="shrink-0 w-8" />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Location Modal */}
            {showLocationModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <div className="bg-base-100 rounded-2xl shadow-2xl w-full max-w-md border border-base-300">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-6 border-b border-base-300">
                            <h3 className="text-xl font-bold text-base-content">
                                Select Location
                            </h3>
                            <button
                                className="p-2 hover:bg-base-200 rounded-lg transition-colors"
                                onClick={() => setShowLocationModal(false)}
                                aria-label="Close"
                            >
                                <X className="w-5 h-5 text-base-content" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 space-y-4">
                            {/* Get Location Button / Loader */}
                            {modalLoading ? (
                                <div className="w-full bg-green-500/10 border border-green-500/30 rounded-lg py-3 px-4 flex flex-col items-center gap-2">
                                    <div className="flex gap-1.5">
                                        {[0, 120, 240].map((delay) => (
                                            <span
                                                key={delay}
                                                className="w-2 h-2 bg-green-500 rounded-full animate-bounce"
                                                style={{ animationDelay: `${delay}ms` }}
                                            />
                                        ))}
                                    </div>
                                    <p className="text-green-500 text-xs font-medium animate-pulse">Detecting your location...</p>
                                </div>
                            ) : (
                                <button
                                    className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                                    onClick={() => { setModalGpsError(null); handleGetLocation(); }}
                                >
                                    <FaMapMarkerAlt className="w-4 h-4" />
                                    Use My Current Location
                                </button>
                            )}

                            {/* Inline GPS error */}
                            {modalGpsError && !modalLoading && (
                                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-warning/10 border border-warning">
                                    <FaMapMarkerAlt className="text-warning w-3.5 h-3.5 shrink-0" />
                                    <p className="text-warning text-xs font-medium">
                                        {modalGpsError === 1
                                            ? "Please enable GPS and try again"
                                            : "Please enable GPS and try again"}
                                    </p>
                                </div>
                            )}

                            {/* Divider */}
                            <div className="flex items-center gap-3">
                                <div className="flex-1 h-px bg-base-300" />
                                <span className="text-sm text-base-content/50 font-medium">OR</span>
                                <div className="flex-1 h-px bg-base-300" />
                            </div>

                            {/* Search Input */}
                            <div className="relative">
                                <input
                                    type="text"
                                    className="w-full bg-base-200 border border-base-300 rounded-lg px-4 py-3 text-base-content placeholder-base-content/40 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                                    placeholder="Search for a city..."
                                    value={citySearch}
                                    onChange={(e) => {
                                        setCitySearch(e.target.value);
                                        if (selectedCityResult) setSelectedCityResult(null);
                                        if (suppressSearchAfterSelect) setSuppressSearchAfterSelect(false);
                                    }}
                                />
                                {citySearch && (
                                    <button
                                        type="button"
                                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-base-300 rounded-lg transition-colors"
                                        aria-label="Clear search"
                                        onClick={() => {
                                            setCitySearch("");
                                            setSelectedCityResult(null);
                                            setSuppressSearchAfterSelect(false);
                                        }}
                                    >
                                        <X className="w-4 h-4 text-base-content/50" />
                                    </button>
                                )}
                            </div>

                            {/* Search Results */}
                            {citySearching && (
                                <div className="text-sm text-base-content/50 py-2 text-center">
                                    Searching cities...
                                </div>
                            )}

                            {!citySearching && cityResults.length > 0 && (
                                <div className="max-h-64 overflow-y-auto rounded-lg border border-base-300 bg-base-200">
                                    {cityResults.map((r) => (
                                        <button
                                            key={r.place_id}
                                            className={`w-full text-left px-4 py-3 hover:bg-base-300 transition-colors border-b border-base-300 last:border-b-0 ${selectedCityResult?.place_id === r.place_id
                                                ? "bg-primary/10 border-l-4 border-l-primary"
                                                : ""
                                                }`}
                                            onClick={() => handleSelectCity(r)}
                                        >
                                            <div className="font-medium text-base-content">
                                                {r.display_name.split(",")[0]}
                                            </div>
                                            <div className="text-sm text-base-content/60 mt-0.5">
                                                {r.display_name.split(",").slice(1, 3).join(",").trim()}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {citySearch && !citySearching && cityResults.length === 0 && !selectedCityResult && (
                                <div className="text-sm text-base-content/50 py-4 text-center">
                                    No cities found. Try a different search.
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="flex items-center justify-end gap-3 p-6 border-t border-base-300">
                            <button
                                className="px-6 py-2.5 rounded-lg font-medium text-base-content hover:bg-base-200 transition-colors"
                                onClick={() => setShowLocationModal(false)}
                            >
                                Cancel
                            </button>
                            <button
                                className={`px-6 py-2.5 rounded-lg font-semibold transition-colors ${selectedCityResult
                                    ? "bg-primary text-white hover:bg-primary/90"
                                    : "bg-base-300 text-base-content/40 cursor-not-allowed"
                                    }`}
                                disabled={!selectedCityResult}
                                onClick={() => {
                                    if (!selectedCityResult) return;
                                    fetchPrayerTimesByCoords(
                                        selectedCityResult.lat,
                                        selectedCityResult.lon,
                                        selectedCityResult.display_name
                                    );
                                }}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
