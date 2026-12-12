"use client";
import React, { useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { MapPin, Save, Check, Search } from "lucide-react";
import PageHeader from "../../components/PageHeader.client";
import { FaMosque, FaTimes, FaWhatsapp, FaCopy, FaCheck } from "react-icons/fa";
import { useRouter } from "next/navigation";
import apiClient from "../../lib/apiClient";
import { usePushNotificationContext } from "../../context/PushNotificationContext";

// Small analog dial, same palette as the digital time (warning gold + primary green).
function AnalogFace({ time }) {
    const sec = time.getSeconds(), min = time.getMinutes() + sec / 60, hr = (time.getHours() % 12) + min / 60;
    const hand = (deg, len, w, cls) => (
        <line x1="50" y1="50" x2="50" y2={50 - len} strokeWidth={w} strokeLinecap="round" className={cls} transform={`rotate(${deg} 50 50)`} />
    );
    return (
        <svg viewBox="0 0 100 100" className="w-14 h-14 shrink-0 drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]" aria-hidden="true">
            <defs>
                <linearGradient id="jt-rim" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f3dc93" />
                    <stop offset="0.5" stopColor="#a9812c" />
                    <stop offset="1" stopColor="#e6c873" />
                </linearGradient>
                <radialGradient id="jt-dial" cx="50%" cy="35%" r="70%">
                    <stop offset="0" stopColor="#263a2f" />
                    <stop offset="1" stopColor="#0f1914" />
                </radialGradient>
            </defs>
            <circle cx="50" cy="50" r="48" fill="url(#jt-rim)" />
            <circle cx="50" cy="50" r="43" fill="url(#jt-dial)" stroke="#000" strokeOpacity="0.4" strokeWidth="1" />
            {/* faint 8-point star lattice */}
            <g fill="none" stroke="#d4af37" strokeOpacity="0.18" strokeWidth="0.7">
                <rect x="30" y="30" width="40" height="40" />
                <rect x="30" y="30" width="40" height="40" transform="rotate(45 50 50)" />
                <circle cx="50" cy="50" r="30" />
            </g>
            {Array.from({ length: 12 }, (_, i) => (
                <line key={i} x1="50" y1="10" x2="50" y2={i % 3 ? 14 : 17} strokeWidth={i % 3 ? 1.6 : 2.6} strokeLinecap="round"
                    stroke="#e2c46e" strokeOpacity={i % 3 ? 0.6 : 1} transform={`rotate(${i * 30} 50 50)`} />
            ))}
            {hand(hr * 30, 20, 4, "stroke-emerald-400")}
            {hand(min * 6, 29, 3, "stroke-amber-300")}
            {hand(sec * 6, 32, 1, "stroke-[#f5e6b8]")}
            <circle cx="50" cy="50" r="3" fill="#1f6b4a" stroke="#e2c46e" strokeWidth="1.2" />
        </svg>
    );
}

function DigitalClock() {
    // Starts null: the static export bakes build-time HTML, and a time mismatch on hydration made
    // React re-render the whole document (wiping html.rh-intro-seen → the intro replayed here).
    const [now, setTime] = useState(null);
    useEffect(() => {
        setTime(new Date());
        const interval = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(interval);
    }, []);
    const time = now || new Date(0);
    const pad = (n) => n.toString().padStart(2, "0");
    let hours = time.getHours();
    const minutes = pad(time.getMinutes());
    const seconds = pad(time.getSeconds());
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    hours = pad(hours);

    return (
        <div style={{ visibility: now ? undefined : "hidden" }} className="rounded-2xl p-px bg-gradient-to-r from-emerald-400/35 via-white/[0.06] to-amber-300/30 shadow-[0_12px_26px_rgba(0,0,0,0.5)] light:shadow-[0_8px_24px_rgba(15,23,42,0.07)]">
            <div className="flex items-center justify-between gap-2 rounded-2xl px-3 py-3 bg-gradient-to-br from-[#16241c] via-[#121a15] to-[#14110d] light:bg-none light:bg-base-100">
                <div className="flex items-center gap-2.5 min-w-0">
                    <AnalogFace time={time} />
                    <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-[0.15em] text-amber-200/80 whitespace-nowrap">Current Time</p>
                        <p className="mt-1 inline-block px-2 py-0.5 rounded-full text-[10px] text-base-content/80 bg-white/[0.04] border border-white/10 whitespace-nowrap light:bg-base-200 light:border-base-300">
                            {time.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                        </p>
                    </div>
                </div>
                <div className="flex items-baseline gap-0.5 shrink-0">
                    <span className="text-[26px] font-semibold tabular-nums text-[#f5e6b8] drop-shadow-[0_0_8px_rgba(245,230,184,0.18)] light:text-base-content">
                        {hours}:{minutes}
                    </span>
                    <span className="text-sm font-medium tabular-nums text-[#f5e6b8]/75 light:text-base-content">:{seconds}</span>
                    <span className="ml-0.5 text-[10px] font-semibold text-[#f5e6b8]/75 light:text-base-content">{ampm}</span>
                </div>
            </div>
        </div>
    );
}

export default function JamatTimesPage() {
    const router = useRouter();
    const { setMasjidTopic, enablePush } = usePushNotificationContext();
    useEffect(() => { enablePush(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const [masjids, setMasjids] = useState([]);
    const [onlyRaipur, setOnlyRaipur] = useState(false);
    const [selectedMasjid, setSelectedMasjid] = useState(""); // acts as unified search query
    const [selectedMasjidData, setSelectedMasjidData] = useState(null);
    const [masjidSuggestionsVisible, setMasjidSuggestionsVisible] = useState(false);
    const [filteredMasjids, setFilteredMasjids] = useState([]);
    const [masjidHighlight, setMasjidHighlight] = useState(-1);
    const masjidInputRef = useRef(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isOffline, setIsOffline] = useState(
        typeof window !== "undefined" ? !window.navigator.onLine : false
    );
    const [autoLocating, setAutoLocating] = useState(false);
    const [userCoords, setUserCoords] = useState(null);
    const [mapEmbedUrl, setMapEmbedUrl] = useState(null);
    const [savedMasjid, setSavedMasjid] = useState(null);
    const [hasLoadedSavedMasjid, setHasLoadedSavedMasjid] = useState(false);
    const [changedPrayers, setChangedPrayers] = useState([]);
    const [reportVisible, setReportVisible] = useState(false);
    const [copied, setCopied] = useState(false);
    const reportPhone = "9691302711";
    // Ensure phone has country code for WhatsApp links (default to India +91)
    const formatPhoneForWhatsApp = (phone) => {
        if (!phone) return "";
        let num = phone.toString().trim();
        // remove non-digit characters
        num = num.replace(/\D/g, "");
        // If already has country code (length > 10), return as-is
        if (num.length > 10) return num;
        // If 10 digits, assume India +91
        if (num.length === 10) return `91${num}`;
        return num;
    };

    // visibleMasjids respects the Raipur-only toggle
    // Default: show Bilaspur and entries without a city (city === null/undefined/empty)
    const visibleMasjids = onlyRaipur
        ? masjids.filter((m) => (m.city || "").toLowerCase() === "raipur")
        : masjids.filter((m) => {
            const city = (m.city || "").toString().trim().toLowerCase();
            return city === "" || city === "bilaspur";
        });


    useEffect(() => {
        loadSavedMasjid();
        // load cached masjids immediately so UI can render when offline
        try {
            if (typeof window !== "undefined") {
                const cached = localStorage.getItem("masjidsCache");
                if (cached) {
                    setMasjids(JSON.parse(cached));
                }
            }
        } catch (e) {
            console.warn("Failed to load masjidsCache on mount", e);
        }
        fetchMasjids();

        // load persisted toggle state
        try {
            if (typeof window !== "undefined") {
                const saved = localStorage.getItem("onlyRaipur");
                if (saved === "true") setOnlyRaipur(true);
            }
        } catch (e) {
            console.warn("Failed to read onlyRaipur from localStorage", e);
        }
    }, []);

    // Keep track of online/offline state and refetch when back online
    useEffect(() => {
        if (typeof window === "undefined") return;
        const handleOnline = () => {
            setIsOffline(false);
            setError("");
            fetchMasjids();
        };
        const handleOffline = () => {
            setIsOffline(true);
            setError("No internet connection");
        };
        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);
        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
        };
    }, []);

    // persist toggle to localStorage when changed
    useEffect(() => {
        try {
            if (typeof window === "undefined") return;
            if (onlyRaipur) localStorage.setItem("onlyRaipur", "true");
            else localStorage.removeItem("onlyRaipur");
        } catch (e) {
            console.warn("Failed to persist onlyRaipur to localStorage", e);
        }
    }, [onlyRaipur]);

    // Auto-populate selected masjid when saved data is loaded (only once on initial load)
    useEffect(() => {
        if (savedMasjid && !hasLoadedSavedMasjid) {
            setSelectedMasjid(savedMasjid.masjidName || "");
            setSelectedMasjidData(savedMasjid);
            setHasLoadedSavedMasjid(true);
        }
    }, [savedMasjid, hasLoadedSavedMasjid]);

    // Use the profile's area masjid when it is new: first login, or changed in My Profile.
    // "areaMasjidApplied" remembers the last value used, so a masjid picked by hand here is not overridden.
    useEffect(() => {
        if (!masjids.length) return;
        try {
            const area = JSON.parse(localStorage.getItem("userData") || "null")?.areaMasjid;
            if (!area || localStorage.getItem("areaMasjidApplied") === area) return;
            // areaMasjid is "Masjid name, Colony" (see AreaMasjidSelect)
            const m = masjids.find(
                (x) => [x.masjidName, x.colony].map((s) => s?.trim()).filter(Boolean).join(", ") === area.trim()
            );
            if (!m) return;
            const data = {
                id: m.id, city: m.city, masjidName: m.masjidName, colony: m.colony, locality: m.locality || "",
                fazar: m.fazar, zuhar: m.zuhar, asar: m.asar, maghrib: m.maghrib, isha: m.isha, juma: m.juma,
                pasteMapUrl: m.pasteMapUrl || "", savedAt: new Date().toISOString(),
            };
            localStorage.setItem("savedMasjidData", JSON.stringify(data));
            localStorage.setItem("areaMasjidApplied", area);
            setSelectedMasjid(data.masjidName);
            setSelectedMasjidData(data);
            setOnlyRaipur((m.city || "").toLowerCase() === "raipur"); // toggle follows the masjid's city
            setSavedMasjid(data);
            setMasjidTopic(m.id);
        } catch (e) {
            console.warn("Failed to apply profile area masjid", e);
        }
    }, [masjids]); // eslint-disable-line react-hooks/exhaustive-deps

    // Sync updated API data with the locally saved masjid (runs when API data arrives)
    useEffect(() => {
        if (hasLoadedSavedMasjid && savedMasjid && masjids.length > 0) {
            const freshData = masjids.find(
                (m) =>
                    m.masjidName === savedMasjid.masjidName &&
                    m.colony === savedMasjid.colony
            );

            if (freshData) {
                const dataToSave = {
                    masjidName: freshData.masjidName,
                    colony: freshData.colony,
                    locality: freshData.locality || "",
                    fazar: freshData.fazar,
                    zuhar: freshData.zuhar,
                    asar: freshData.asar,
                    maghrib: freshData.maghrib,
                    isha: freshData.isha,
                    juma: freshData.juma,
                    pasteMapUrl: freshData.pasteMapUrl || "",
                    savedAt: savedMasjid.savedAt || new Date().toISOString(),
                };

                const isDataDifferent =
                    savedMasjid.fazar !== freshData.fazar ||
                    savedMasjid.zuhar !== freshData.zuhar ||
                    savedMasjid.asar !== freshData.asar ||
                    savedMasjid.maghrib !== freshData.maghrib ||
                    savedMasjid.isha !== freshData.isha ||
                    savedMasjid.juma !== freshData.juma ||
                    savedMasjid.locality !== freshData.locality;

                if (isDataDifferent) {
                    try {
                        localStorage.setItem("savedMasjidData", JSON.stringify(dataToSave));
                        setSavedMasjid(dataToSave);

                        const changed = [];
                        if (savedMasjid.fazar !== freshData.fazar) changed.push("Fajr");
                        if (savedMasjid.zuhar !== freshData.zuhar) changed.push("Zuhr");
                        if (savedMasjid.asar !== freshData.asar) changed.push("Asar");
                        if (savedMasjid.maghrib !== freshData.maghrib) changed.push("Maghrib");
                        if (savedMasjid.isha !== freshData.isha) changed.push("Isha");
                        if (savedMasjid.juma !== freshData.juma) changed.push("Juma");

                        if (changed.length > 0) {
                            setChangedPrayers(changed);
                            setTimeout(() => {
                                setChangedPrayers([]);
                            }, 60000); // 1 minute
                        }
                    } catch (e) {
                        console.error("Failed to update fresh masjid data to localStorage", e);
                    }
                }

                // Ensure the selectedMasjidData uses the freshest data possible
                setSelectedMasjidData((prev) => {
                    if (prev && prev.masjidName === freshData.masjidName && prev.colony === freshData.colony) {
                        // Check if the current state data is identical to the fresh data
                        const isPrevDifferent =
                            prev.fazar !== freshData.fazar ||
                            prev.zuhar !== freshData.zuhar ||
                            prev.asar !== freshData.asar ||
                            prev.maghrib !== freshData.maghrib ||
                            prev.isha !== freshData.isha ||
                            prev.juma !== freshData.juma;
                        if (isPrevDifferent) {
                            return freshData;
                        }
                    }
                    return prev;
                });
            }
        }
    }, [masjids, savedMasjid, hasLoadedSavedMasjid]);

    // Clear or adjust selections when onlyRaipur toggle changes
    useEffect(() => {
        // reset suggestion lists
        setFilteredMasjids([]);

        // if selected masjid is outside the visible set, clear it
        if (
            selectedMasjidData &&
            onlyRaipur &&
            (selectedMasjidData.city || "").toLowerCase() !== "raipur"
        ) {
            setSelectedMasjid("");
            setSelectedMasjidData(null);
        }
    }, [onlyRaipur]);

    const handleAutoLocate = () => {
        if (!navigator.geolocation) {
            alert("Geolocation is not supported by your browser.");
            return;
        }
        setAutoLocating(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                setUserCoords({ lat, lng });
                const embed = `https://www.google.com/maps?q=masjid&ll=${lat},${lng}&z=15&output=embed`;
                setMapEmbedUrl(embed);
                setAutoLocating(false);
            },
            (err) => {
                console.error("Geolocation error:", err);
                setAutoLocating(false);
                alert(
                    "Unable to retrieve your location. Please enable location services and try again."
                );
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    const fetchMasjids = async () => {
        try {
            setLoading(true);
            const { data } = await apiClient.get("/api/all-masjids");
            setMasjids(data?.data || []);
            setIsOffline(false);
            try {
                if (typeof window !== "undefined") {
                    localStorage.setItem("masjidsCache", JSON.stringify(data?.data || []));
                }
            } catch (e) {
                console.warn("Failed to persist masjids cache", e);
            }
        } catch (err) {
            const message =
                err?.response?.data?.error ||
                err?.message ||
                "Network error occurred";
            setError(message);
            setIsOffline(true);
            console.error("Error fetching masjids:", err);
            // fall back to cached masjids so UI can still render
            try {
                if (typeof window !== "undefined") {
                    const cached = localStorage.getItem("masjidsCache");
                    if (cached) setMasjids(JSON.parse(cached));
                }
            } catch (e) {
                console.warn("Failed to load cached masjids after fetch failure", e);
            }
        } finally {
            setLoading(false);
        }
    };

    const showToast = (message, type = "success") => {
        if (type === "error") toast.error(message);
        else toast.success(message);
    };

    const loadSavedMasjid = () => {
        try {
            const saved = localStorage.getItem("savedMasjidData");
            console.log("📖 Loading saved masjid from localStorage:", saved);
            if (saved) {
                const parsedData = JSON.parse(saved);
                console.log("✅ Parsed saved masjid data:", parsedData);
                setSavedMasjid(parsedData);
            } else {
                console.log("ℹ️ No saved masjid found in localStorage");
            }
        } catch (err) {
            console.error("❌ Error loading saved masjid:", err);
        }
    };

    const saveMasjidToLocalStorage = () => {
        if (!selectedMasjidData) return;

        const dataToSave = {
            id: selectedMasjidData.id,
            masjidName: selectedMasjidData.masjidName,
            colony: selectedMasjidData.colony,
            locality: selectedMasjidData.locality || "",
            fazar: selectedMasjidData.fazar,
            zuhar: selectedMasjidData.zuhar,
            asar: selectedMasjidData.asar,
            maghrib: selectedMasjidData.maghrib,
            isha: selectedMasjidData.isha,
            juma: selectedMasjidData.juma,
            pasteMapUrl: selectedMasjidData.pasteMapUrl || "",
            savedAt: new Date().toISOString(),
        };

        try {
            localStorage.setItem("savedMasjidData", JSON.stringify(dataToSave));
            console.log("💾 Masjid saved to localStorage:", dataToSave);
            setSavedMasjid(dataToSave);
            showToast("✅ Masjid saved successfully!");
            // Subscribe this device to jamat-time-change push notifications for this masjid only
            setMasjidTopic(selectedMasjidData.id);
        } catch (err) {
            console.error("❌ Error saving masjid:", err);
            showToast("❌ Failed to save masjid. Please try again.", "error");
        }
    };

    // Unified search: matches masjidName, colony or locality with ranking
    const handleMasjidChange = (e) => {
        const q = e.target.value;
        setSelectedMasjid(q);
        const qi = q.trim().toLowerCase();

        if (qi.length === 0) {
            setFilteredMasjids([]);
            setMasjidSuggestionsVisible(false);
            setMasjidHighlight(-1);
            setSelectedMasjidData(null);
            return;
        }

        // scoring: exact full-match > startsWith > includes
        const score = (m) => {
            const name = (m.masjidName || "").toLowerCase();
            const colony = (m.colony || "").toLowerCase();
            const locality = (m.locality || "").toLowerCase();
            if (qi === name || qi === colony || qi === locality) return 100;
            if (name.startsWith(qi) || colony.startsWith(qi) || locality.startsWith(qi)) return 80;
            if (name.includes(qi) || colony.includes(qi) || locality.includes(qi)) return 50;
            return 0;
        };

        const filtered = visibleMasjids
            .map((m) => ({ m, s: score(m) }))
            .filter((x) => x.s > 0)
            .sort((a, b) => b.s - a.s || a.m.masjidName.localeCompare(b.m.masjidName))
            .map((x) => x.m);

        setFilteredMasjids(filtered);
        setMasjidSuggestionsVisible(qi.length >= 1 && (filtered.length > 0 || qi.length >= 4));
        setMasjidHighlight(-1);

        // If exact match (score 100) exists, preselect it
        const exact = visibleMasjids.find((m) => (m.masjidName || "") === q || (m.colony || "") === q || (m.locality || "") === q);
        if (exact) {
            setSelectedMasjidData(exact);
            // if user typed an exact match, blur to close keyboard
            try {
                setTimeout(() => {
                    try {
                        if (masjidInputRef && masjidInputRef.current && typeof masjidInputRef.current.blur === "function") {
                            masjidInputRef.current.blur();
                        }
                    } catch (err) { }
                    try {
                        if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
                            document.activeElement.blur();
                        }
                    } catch (err) { }
                }, 50);
            } catch (e) {
                // ignore
            }
        } else {
            setSelectedMasjidData(null);
        }
    };

    const selectMasjid = (masjid) => {
        setSelectedMasjid(masjid.masjidName);
        setSelectedMasjidData(masjid);
        setMasjidSuggestionsVisible(false);
        setFilteredMasjids([]);
        setMasjidHighlight(-1);
        // Blur the input to close mobile keyboard after selecting a masjid
        try {
            setTimeout(() => {
                try {
                    if (masjidInputRef && masjidInputRef.current && typeof masjidInputRef.current.blur === "function") {
                        masjidInputRef.current.blur();
                    }
                } catch (err) { }
                try {
                    if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
                        document.activeElement.blur();
                    }
                } catch (err) { }
            }, 50);
        } catch (e) {
            // ignore
        }
    };

    const handleMasjidKeyDown = (e) => {
        if (!masjidSuggestionsVisible) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setMasjidHighlight((i) => Math.min(i + 1, filteredMasjids.length - 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setMasjidHighlight((i) => Math.max(i - 1, 0));
        } else if (e.key === "Enter") {
            e.preventDefault();
            const sel = filteredMasjids[masjidHighlight] || filteredMasjids[0];
            if (sel) selectMasjid(sel);
        } else if (e.key === "Escape") {
            setMasjidSuggestionsVisible(false);
        }
    };

    // clear helpers for the small X buttons
    const clearMasjid = (e) => {
        e.preventDefault();
        setSelectedMasjid("");
        setSelectedMasjidData(null);
        setFilteredMasjids([]);
        setMasjidSuggestionsVisible(false);
        setMasjidHighlight(-1);
        // ensure keyboard is hidden when clearing
        try {
            setTimeout(() => {
                try {
                    if (masjidInputRef && masjidInputRef.current && typeof masjidInputRef.current.blur === "function") {
                        masjidInputRef.current.blur();
                    }
                } catch (err) { }
                try {
                    if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
                        document.activeElement.blur();
                    }
                } catch (err) { }
            }, 50);
        } catch (e) {
            // ignore
        }
    };

    const selectedMasjidExact = visibleMasjids.some((m) => m.masjidName === selectedMasjid);
    const showMasjidDropdown = masjidSuggestionsVisible || (selectedMasjid.trim().length >= 4 && !selectedMasjidExact);

    const getMapUrl = () => {
        if (!selectedMasjidData) return "";
        return (
            selectedMasjidData.mapUrl ||
            selectedMasjidData.map_url ||
            selectedMasjidData.map ||
            selectedMasjidData.pasteMapUrl ||
            encodeURI(
                `https://www.google.com/maps/search/?api=1&query=${selectedMasjidData.masjidName
                } ${selectedMasjidData.colony} ${selectedMasjidData.locality || ""
                }`
            )
        );
    };

    const handleLink = async () => {
        const mapUrl = getMapUrl();
        if (!mapUrl) {
            showToast("Location is not added for this masjid.", "error");
            return;
        }

        // Parse intent:// URLs to extract the actual browser URL
        const parseIntentUrl = (url) => {
            if (!url) return url;

            // If it's not an intent URL, return as-is
            if (!url.toLowerCase().startsWith('intent://')) {
                return url;
            }

            // Extract browser_fallback_url from intent URL if present
            const fallbackMatch = url.match(/S\.browser_fallback_url=([^;#]+)/);
            if (fallbackMatch && fallbackMatch[1]) {
                try {
                    return decodeURIComponent(fallbackMatch[1]);
                } catch (e) {
                    return fallbackMatch[1];
                }
            }

            // Otherwise extract the core URL
            // intent://maps.app.goo.gl/xxxxx;end; -> https://maps.app.goo.gl/xxxxx
            let parsedUrl = url
                .replace(/^intent:\/\//i, 'https://')  // Replace intent:// with https://
                .replace(/;end;?$/i, '')                // Remove trailing ;end; or ;end
                .split(';')[0]                          // Take everything before first semicolon
                .split('#')[0];                         // Remove any hash fragments

            return parsedUrl;
        };

        const finalUrl = parseIntentUrl(mapUrl);
        console.log('Opening URL:', finalUrl); // Debug log

        try {
            // Check if running in Tauri mobile app
            if (typeof window !== "undefined" && window.__TAURI__) {
                try {
                    // Dynamically import Tauri opener plugin
                    const { open } = await import("@tauri-apps/plugin-opener");

                    // Use Tauri's open function with the parsed URL
                    await open(finalUrl);
                    return;
                } catch (err) {
                    console.error("Tauri opener failed:", err);
                    // Fall through to window.open
                }
            }

            // For web browsers
            window.open(finalUrl, "_blank", "noopener,noreferrer");
        } catch (err) {
            console.error("Failed to open map URL:", err);
            showToast("Unable to open the map on this device.", "error");
        }
    };

    const reportUs = () => {
        setReportVisible(true);
    };

    const copyNumber = async () => {
        const text = reportPhone || "";
        if (!text) return;
        // Prefer modern clipboard API
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                throw new Error("navigator.clipboard not available");
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (e) {
            // Fallback for older browsers: use a temporary textarea + execCommand
            try {
                const ta = document.createElement("textarea");
                ta.value = text;
                // Prevent scrolling to bottom
                ta.style.position = "fixed";
                ta.style.top = "0";
                ta.style.left = "0";
                ta.style.opacity = "0";
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                const successful = document.execCommand("copy");
                document.body.removeChild(ta);
                if (successful) {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                } else {
                    showToast("Copy failed. Please copy manually.", "error");
                }
            } catch (err) {
                console.error("Copy failed", err);
                showToast("Copy failed. Please copy manually.", "error");
            }
        }
    };

    const [copiedMap, setCopiedMap] = useState(false);

    const copyMapUrl = async () => {
        const mapUrl = getMapUrl();
        if (!mapUrl) {
            showToast("Location is not added for this masjid.", "error");
            return;
        }
        const text = mapUrl;
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                setCopiedMap(true);
                setTimeout(() => setCopiedMap(false), 2000);
                showToast("Map URL copied to clipboard.", "success");
                return;
            }
            throw new Error("navigator.clipboard not available");
        } catch (e) {
            try {
                const ta = document.createElement("textarea");
                ta.value = text;
                ta.style.position = "fixed";
                ta.style.top = "0";
                ta.style.left = "0";
                ta.style.opacity = "0";
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                const successful = document.execCommand("copy");
                document.body.removeChild(ta);
                if (successful) {
                    setCopiedMap(true);
                    setTimeout(() => setCopiedMap(false), 2000);
                    showToast("Map URL copied to clipboard.", "success");
                } else {
                    showToast("Failed to copy map URL.", "error");
                }
            } catch (err) {
                console.error("Copy failed", err);
                showToast("Failed to copy map URL.", "error");
            }
        }
    };

    const getJamatTimes = () => {
        if (!selectedMasjidData) return [];
        return [
            {
                name: "Fajr",
                time: selectedMasjidData.fazar,
                color: "border-blue-500",
            },
            {
                name: "Zuhr",
                time: selectedMasjidData.zuhar,
                color: "border-red-500",
            },
            {
                name: "Asar",
                time: selectedMasjidData.asar,
                color: "border-yellow-500",
            },
            {
                name: "Maghrib",
                time: selectedMasjidData.maghrib,
                color: "border-pink-500",
            },
            {
                name: "Isha",
                time: selectedMasjidData.isha,
                color: "border-indigo-500",
            },
            {
                name: "Juma",
                time: selectedMasjidData.juma,
                color: "border-green-500",
            },
        ];
    };

    // Note: remove blocking early returns so the UI renders even when
    // loading or an error occurs (offline mode). We still track `loading`
    // and `error` states and show contextual UI inside the main render.

    return (
        <div className="min-h-screen bg-base-200 pb-12">
            <div className="w-full max-w-md md:max-w-2xl mx-auto px-4 md:px-6 pt-3 flex flex-col gap-4">
                {/* header */}
                <PageHeader title="Jama'at Times" onBack={() => router.push("/")} className="mb-0" />
                <p className="-mt-2 text-xs text-amber-100/70 light:text-base-content/60">
                    <MapPin className="inline w-3 h-3 mr-1 text-primary" />
                    Bilaspur &amp; Raipur (C.G) only
                </p>

                <DigitalClock />

                {isOffline && (
                    <div className="alert alert-warning py-2 justify-center shadow">
                        <span className="font-bold">No Internet</span>
                    </div>
                )}

                {/* search + filters */}
                <div className="rounded-2xl p-px bg-gradient-to-r from-emerald-400/30 via-white/[0.05] to-amber-300/25 shadow-[0_12px_26px_rgba(0,0,0,0.45)] light:shadow-[0_8px_24px_rgba(15,23,42,0.07)]">
                <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#16241c] via-[#121a15] to-[#14110d] flex flex-col gap-3 light:bg-none light:bg-base-100">
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-amber-200/70 pointer-events-none" />
                        <input
                            ref={masjidInputRef}
                            className="input w-full h-12 pl-11 pr-10 rounded-xl bg-black/25 border border-white/10! focus:border-primary/60! focus:outline-none placeholder:text-base-content/40 light:bg-base-200 light:border-base-300"
                            value={selectedMasjid}
                            onChange={handleMasjidChange}
                            onKeyDown={handleMasjidKeyDown}
                            onFocus={() => {
                                if (selectedMasjid.trim().length > 0 && filteredMasjids.length > 0)
                                    setMasjidSuggestionsVisible(true);
                            }}
                            onBlur={() => setTimeout(() => setMasjidSuggestionsVisible(false), 150)}
                            placeholder="Search masjid or colony"
                            aria-autocomplete="list"
                        />
                        {selectedMasjid.length > 0 && (
                            <button
                                type="button"
                                onMouseDown={(ev) => ev.preventDefault()}
                                onClick={clearMasjid}
                                className="absolute right-2 top-1/2 -translate-y-1/2 transform text-primary bg-primary/10 hover:bg-primary/20 rounded-full p-1.5 z-50"
                                aria-label="Clear search"
                            >
                                <FaTimes className="w-3.5 h-3.5" />
                            </button>
                        )}

                        {showMasjidDropdown && (
                            <ul className="absolute left-0 right-0 mt-1 z-50 max-h-56 overflow-auto bg-base-100 border border-primary/20 rounded-xl shadow-xl">
                                {filteredMasjids.length > 0 ? (
                                    filteredMasjids.map((m, idx) => (
                                        <li
                                            key={m.id}
                                            className={`px-3 py-2.5 cursor-pointer border-b border-white/[0.04] last:border-0 hover:bg-primary/10 ${idx === masjidHighlight ? "bg-primary/10" : ""} light:border-base-300`}
                                            onMouseDown={(ev) => ev.preventDefault()}
                                            onClick={() => selectMasjid(m)}
                                        >
                                            <div className="font-semibold text-primary">{m.masjidName}</div>
                                            <div className="text-sm text-base-content/50">{m.colony}{m.locality ? `, ${m.locality}` : ""}</div>
                                        </li>
                                    ))
                                ) : selectedMasjid.trim().length >= 4 ? (
                                    <li key="no-match" className="px-3 py-2 text-center text-sm text-primary opacity-80 cursor-default">{isOffline ? "No Internet" : "No Match Found"}</li>
                                ) : null}
                            </ul>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleAutoLocate}
                            disabled={autoLocating}
                            className="btn btn-primary flex-1 min-w-0 h-11 min-h-0 px-3 text-[13px] whitespace-nowrap flex-nowrap rounded-full font-semibold"
                        >
                            {autoLocating ? (
                                <>
                                    <span className="loading loading-spinner loading-sm"></span>
                                    Locating...
                                </>
                            ) : (
                                <>
                                    <MapPin className="w-4 h-4 text-amber-200" />
                                    Nearby Masjid
                                </>
                            )}
                        </button>
                        <label className="shrink-0 whitespace-nowrap flex items-center gap-1.5 h-11 px-2.5 rounded-full bg-black/25 border border-white/10 text-[13px] font-semibold text-primary cursor-pointer select-none light:bg-base-200 light:border-base-300">
                            <input
                                type="checkbox"
                                className="toggle toggle-sm toggle-primary"
                                checked={onlyRaipur}
                                onChange={(e) => setOnlyRaipur(e.target.checked)}
                                aria-label="Show only Raipur masjids"
                            />
                            Only Raipur
                        </label>
                    </div>
                </div>
                </div>

                {mapEmbedUrl && (
                    <div className="rounded-2xl overflow-hidden border border-primary/20">
                        <iframe
                            title="Embedded Map"
                            src={mapEmbedUrl}
                            className="w-full"
                            style={{ height: 300, border: 0 }}
                            loading="lazy"
                        />
                    </div>
                )}

                {/* jamat times */}
                <div className="rounded-2xl p-px bg-gradient-to-r from-emerald-400/25 via-white/[0.05] to-amber-300/20 shadow-[0_12px_26px_rgba(0,0,0,0.45)] light:shadow-[0_8px_24px_rgba(15,23,42,0.07)]">
                <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-[#16241c] via-[#121a15] to-[#14110d] light:bg-none light:bg-base-100">
                    {selectedMasjidData && (
                        <div className="px-4 py-3 bg-gradient-to-r from-primary/15 to-transparent border-b border-white/[0.05] flex items-center gap-3 light:border-base-300">
                            <span className="shrink-0 w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
                                <FaMosque className="w-5 h-5 text-primary" />
                            </span>
                            <div className="min-w-0">
                                <div className="font-bold text-primary leading-tight">{selectedMasjidData.masjidName}</div>
                                <div className="text-sm text-base-content/60 truncate">
                                    {selectedMasjidData.colony}
                                    {selectedMasjidData.locality && <span>, {selectedMasjidData.locality}</span>}
                                </div>
                            </div>
                        </div>
                    )}
                    <div className="p-3">
                        {selectedMasjidData ? (
                            getJamatTimes().map((prayer) => {
                                const isChanged = changedPrayers.includes(prayer.name);
                                return (
                                    <div
                                        key={prayer.name}
                                        title={isChanged ? `${prayer.name} time changed today` : undefined}
                                        className={`group relative flex justify-between items-center border-l-4 ${prayer.color} rounded-xl px-4 py-3 mb-2 last:mb-0 transition-all duration-500 ${isChanged
                                            ? "bg-primary/20 shadow-md scale-[1.02]"
                                            : "bg-base-200"
                                            }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className={`font-semibold text-base ${isChanged ? "text-primary" : ""}`}>
                                                {prayer.name}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-lg font-bold">
                                                {prayer.time}
                                            </span>
                                            {isChanged && (
                                                <span className="absolute -top-2 right-2 bg-primary text-white text-xs px-2  rounded-full shadow-sm animate-pulse z-10">
                                                    Jamat Time Changed
                                                </span>
                                            )}
                                        </div>

                                        {/* Tooltip on hover if changed */}
                                        {isChanged && (
                                            <div className="pointer-events-none absolute -top-8 right-0 opacity-0 group-hover:opacity-100 transition-opacity bg-black text-white text-xs py-1 px-2 rounded shadow-lg whitespace-nowrap z-50">
                                                {prayer.name} time changed today
                                            </div>
                                        )}
                                    </div>
                                )
                            })
                        ) : (
                            <div className="flex flex-col items-center justify-center py-10 px-6">
                                <div className="w-16 h-16 mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                                    <FaMosque
                                        className="w-10 h-10 text-primary"
                                        aria-hidden="true"
                                    />
                                </div>
                                <h3 className="text-lg font-semibold text-center text-primary">
                                    Select a masjid to view Jama'at times
                                </h3>
                                <p className="mt-1 text-xs text-center text-base-content/50">Search above or tap Nearby Masjid</p>
                            </div>
                        )}
                    </div>
                </div>
                </div>
                {selectedMasjidData && (
                    <div className="text-center">
                        <p className="text-xs text-base-content/50 mb-2">
                            {savedMasjid?.masjidName ===
                                selectedMasjidData.masjidName &&
                                savedMasjid?.colony === selectedMasjidData.colony
                                ? ""
                                : "Save this masjid details permanently to view Jama'at times"}
                        </p>
                        <button
                            type="button"
                            onClick={saveMasjidToLocalStorage}
                            disabled={
                                savedMasjid?.masjidName ===
                                selectedMasjidData.masjidName &&
                                savedMasjid?.colony ===
                                selectedMasjidData.colony
                            }
                            className={`group relative w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-base shadow-lg transition-all duration-300 transform overflow-hidden ${savedMasjid?.masjidName ===
                                selectedMasjidData.masjidName &&
                                savedMasjid?.colony ===
                                selectedMasjidData.colony
                                ? "bg-green-500 text-white cursor-not-allowed opacity-80"
                                : "bg-gradient-to-r from-primary via-primary to-primary/90 hover:from-primary/90 hover:via-primary hover:to-primary text-white hover:scale-105 hover:shadow-xl active:scale-95"
                                }`}
                        >
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
                            {savedMasjid?.masjidName ===
                                selectedMasjidData.masjidName &&
                                savedMasjid?.colony ===
                                selectedMasjidData.colony ? (
                                <Check className="w-5 h-5 relative z-10" />
                            ) : (
                                <Save className="w-5 h-5 relative z-10 group-hover:rotate-12 transition-transform duration-300" />
                            )}
                            <span className="relative z-10">
                                {savedMasjid?.masjidName ===
                                    selectedMasjidData.masjidName &&
                                    savedMasjid?.colony ===
                                    selectedMasjidData.colony
                                    ? "Already Saved"
                                    : "Save This Masjid"}
                            </span>
                        </button>

                    </div>
                )}
                {selectedMasjidData && (
                    <div>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={copyMapUrl}
                                aria-label="Copy map URL"
                                className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-primary/15 active:bg-primary/25 text-primary text-sm font-semibold"
                            >
                                {copiedMap ? <FaCheck className="w-4 h-4 text-green-500" /> : <FaCopy className="w-4 h-4" />}
                                Copy Location
                            </button>
                            <button
                                type="button"
                                onClick={reportUs}
                                className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-error/15 active:bg-error/25 text-error text-sm font-semibold"
                            >
                                <FaWhatsapp className="w-4 h-4" />
                                Time Changed?
                            </button>
                        </div>
                        <div>
                            {reportVisible && (
                                <div className="relative mt-3 w-full max-w-full">
                                    <div className="p-3 rounded-md flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border border-base-200 bg-base-100 dark:bg-base-900 dark:border-base-700 text-left">
                                        <div className="flex items-start md:items-center gap-3 flex-1 min-w-0">
                                            <div className="text-sm text-base-content dark:text-base-content/80 min-w-0">
                                                <div className="mb-1 md:mb-0 break-words whitespace-normal">Mistake in Jamat times — report us by sending correct Jamat time on WhatsApp</div>
                                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                                    <div className="inline-flex items-center gap-2 text-green-600 break-words">
                                                        <FaWhatsapp className="w-4 h-4" />
                                                        <a
                                                            href={`https://wa.me/${formatPhoneForWhatsApp(reportPhone)}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="font-mono select-none underline underline-offset-2 break-words"
                                                            aria-label={`Open WhatsApp chat with ${reportPhone}`}
                                                        >
                                                            {reportPhone}
                                                        </a>
                                                        <button
                                                            type="button"
                                                            onClick={copyNumber}
                                                            aria-label="Copy phone number"
                                                            className="inline-flex items-center justify-center p-1 rounded-md text-base-content hover:bg-base-200 dark:hover:bg-base-800"
                                                        >
                                                            {copied ? (
                                                                <FaCheck className="w-4 h-4 text-green-600" />
                                                            ) : (
                                                                <FaCopy className="w-4 h-4" />
                                                            )}
                                                        </button>
                                                    </div>

                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setReportVisible(false)}
                                        aria-label="Close report message"
                                        className="absolute -top-3 -right-3 w-8 h-8 flex items-center justify-center bg-base-200 dark:bg-base-800 text-base-content rounded-full shadow-sm hover:bg-primary hover:text-white transition"
                                    >
                                        <FaTimes className="w-3 h-3" />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                )}

            </div>

        </div>
    );
}
