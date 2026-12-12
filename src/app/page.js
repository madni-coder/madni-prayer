"use client";

import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import CardLink from "../components/CardLink.client";
import RhLoader from "../components/RhLoader.client";
import {
    FaQuran,
    FaPeopleArrows,
    FaClock,
    FaRegCompass,
    FaGift,
    FaUser,
    FaStore,
    FaBriefcase,
    FaRegIdBadge,
    FaMosque,
    FaFileAlt,
    FaPuzzlePiece,
} from "react-icons/fa";
import { FaUserGroup } from 'react-icons/fa6'
import { MdOutlineLyrics } from "react-icons/md";
import { Megaphone, UsersRound, CalendarRange } from "lucide-react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import TasbihSvgIcon from "../components/TasbihSvgIcon";
// import AppTitle from "../components/AppTitle.client";
import DownloadAppBanner from "../components/DownloadAppBanner.client";
import apiClient from "../lib/apiClient";
import HomePrayerWidget from "../components/HomePrayerWidget.client";

const sections = [
    {
        name: "Jama'at Times",
        href: "/jamat-times",
        noLoader: true, // opens straight away; the logo loader looked like the intro
        icon: <FaPeopleArrows className="text-4xl lg:text-5xl text-pink-500 drop-shadow-[0_0_15px_rgba(236,72,153,0.5)]" />,
        accent: '#ec4899',
    },
    {
        name: "Prayer Times",
        href: "/prayer-times",
        icon: <FaClock className="text-4xl lg:text-5xl text-yellow-500 drop-shadow-[0_0_15px_rgba(234,179,8,0.5)]" />,
        accent: '#f59e0b',
    },


    {
        name: "Qibla Finder",
        href: "/qibla",
        icon: <FaRegCompass className="text-4xl lg:text-5xl text-blue-400 drop-shadow-[0_0_15px_rgba(96,165,250,0.5)]" />,
        accent: '#60a5fa',
    },
    {
        name: "Quran Sharif",
        href: "/quran",
        icon: <FaQuran className="text-4xl lg:text-5xl text-green-400 drop-shadow-[0_0_15px_rgba(74,222,128,0.5)]" />,
        accent: '#4ade80',
    },
    {
        name: "Tasbih Counter",
        href: "/tasbih",
        icon: <div className="drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]"><TasbihSvgIcon className="w-12 h-12 lg:w-16 lg:h-16" /></div>,
        accent: '#06b6d4',
    },
    {
        name: "Zikr",
        href: "/zikr",
        icon: (
            <img src="/iconZikr.png" alt="Zikr" className="w-8 h-8 lg:w-14 lg:h-14 object-contain bg-white rounded-full p-1 drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]" />
        ),
        accent: '#ffffff',
    },
    {
        name: "Aelaan Naama",
        href: "/notice",
        icon: <Megaphone className="text-4xl lg:text-5xl text-blue-400 drop-shadow-[0_0_15px_rgba(96,165,250,0.5)]" />,
        accent: '#60a5fa',
    },
    {
        name: "Islamic Games",
        href: "/games",
        icon: <FaPuzzlePiece className="text-4xl lg:text-5xl text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" />,
        accent: '#facc15',
    },
    {
        name: "Naat Lyrics",
        href: "/naat",
        icon: <MdOutlineLyrics className="text-4xl lg:text-5xl text-amber-300 drop-shadow-[0_0_15px_rgba(252,211,77,0.5)]" />,
        accent: '#fcd34d',
    },
    {
        name: "Weekly Rewards",
        href: "/rewards",
        icon: <FaGift className="text-4xl lg:text-5xl text-pink-500 drop-shadow-[0_0_15px_rgba(236,72,153,0.5)]" />,
        accent: '#ec4899',
    },
    {
        name: "Events & Programs",
        href: "/events",
        icon: (
            <CalendarRange className="text-4xl lg:text-5xl text-rose-500 drop-shadow-[0_0_15px_rgba(244,63,94,0.5)]" />
        ),
        accent: '#f43f5e',
    },
    {
        name: "Raahe Tijarat",
        href: "/local-stores",
        icon: (
            <FaStore className="text-4xl lg:text-5xl text-emerald-400 drop-shadow-[0_0_15px_rgba(52,211,153,0.5)]" />
        ),
        accent: '#34d399',
    },
    {
        name: "Job Portal",
        href: "/jobPortal/jobLists",
        icon: (
            <FaBriefcase className="text-4xl lg:text-5xl text-purple-400 drop-shadow-[0_0_15px_rgba(192,132,252,0.5)]" />
        ),
        accent: '#c084fc',
    },
    {
        name: "Masjid Committee",
        href: "/committee",
        icon: (
            <FaUserGroup className="text-4xl lg:text-5xl text-indigo-400 drop-shadow-[0_0_15px_rgba(129,140,248,0.5)]" />
        ),
        accent: '#818cf8',
    },
    {
        name: "All Masjids",
        href: "/masjidLists",
        icon: (
            <FaMosque className="text-4xl lg:text-5xl text-teal-400 drop-shadow-[0_0_15px_rgba(45,212,191,0.5)]" />
        ),
        accent: '#2dd4bf',
    },
    {
        name: "Contact Us",
        href: "/contactUs",
        icon: (
            <FaRegIdBadge className="text-4xl lg:text-5xl text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" />
        ),
        accent: '#f59e0b',
    },

    {
        name: "Privacy Policy",
        href: "/privacy",
        icon: (
            <FaFileAlt className="text-4xl lg:text-5xl text-slate-400 drop-shadow-[0_0_15px_rgba(148,163,184,0.5)]" />
        ),
        accent: '#94a3b8',
    },
    {
        name: "My Profile",
        href: "/myProfile",
        icon: (
            <FaUser className="text-4xl lg:text-5xl text-cyan-500 drop-shadow-[0_0_15px_rgba(6,182,212,0.5)]" />
        ),
        accent: '#06b6d4',
    }
];

// ─── Supabase client (client-side, anon key only) ───────────────────────────
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// Cache TTL: only re-fetch from the API if the cached value is older than this
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

function getCachedTotal() {
    try {
        const raw = sessionStorage.getItem("notice_total_cache");
        if (!raw) return null;
        const { total, ts } = JSON.parse(raw);
        if (Date.now() - ts < CACHE_TTL_MS) return total;
    } catch (_) {/* ignore */ }
    return null; // cache miss or expired
}

function setCachedTotal(total) {
    try {
        sessionStorage.setItem(
            "notice_total_cache",
            JSON.stringify({ total, ts: Date.now() })
        );
    } catch (_) {/* ignore */ }
}

export default function Home() {
    const [showLoader, setShowLoader] = useState(false);
    const [unseenCount, setUnseenCount] = useState(0);
    const [showAll, setShowAll] = useState(false);

    useEffect(() => {
        let mounted = true;

        function computeUnseen(total) {
            const lastSeen =
                parseInt(localStorage.getItem("notice_last_seen_count") || "0", 15) || 0;
            return Math.max(0, total - lastSeen);
        }

        async function fetchAndCache() {
            try {
                const { data } = await apiClient.get("/api/api-notice");
                const imgs = data?.images || [];
                const total = Array.isArray(imgs) ? imgs.length : 0;
                setCachedTotal(total);
                if (mounted) setUnseenCount(computeUnseen(total));
            } catch (e) {
                if (mounted) setUnseenCount(0);
            }
        }

        // On mount: use cache if fresh, otherwise fetch
        const cached = getCachedTotal();
        if (cached !== null) {
            setUnseenCount(computeUnseen(cached));
        } else {
            fetchAndCache();
        }

        // On focus: only re-fetch if cache is stale (avoids repeated API calls)
        const onFocus = () => {
            if (getCachedTotal() === null) fetchAndCache();
        };
        window.addEventListener("focus", onFocus);

        // ── Supabase Realtime: instant badge update when admin uploads ──────
        // Wrapped in try/catch: with no internet, the underlying WebSocket
        // connect can throw synchronously on some WebViews (observed on iOS
        // offline). Since there's no root error boundary, an uncaught throw
        // here would blank the entire app instead of just skipping realtime.
        let channel = null;
        try {
            channel = supabase
                .channel("notice-updates")
                .on("broadcast", { event: "new-notice" }, ({ payload }) => {
                    if (!mounted) return;
                    const newTotal = payload?.total;
                    if (typeof newTotal === "number") {
                        setCachedTotal(newTotal);
                        setUnseenCount(computeUnseen(newTotal));
                    } else {
                        // Fallback: invalidate cache so next focus re-fetches
                        try { sessionStorage.removeItem("notice_total_cache"); } catch (_) { }
                        fetchAndCache();
                    }
                })
                .subscribe();
        } catch (e) {
            channel = null;
        }

        return () => {
            mounted = false;
            window.removeEventListener("focus", onFocus);
            if (channel) {
                try {
                    supabase.removeChannel(channel);
                } catch (_) { }
            }
        };
    }, []);


    return (
        <main
            className="flex min-h-screen flex-col items-center justify-start pt-3 sm:pt-8 bg-[oklch(20.84%_0.008_17.911)] text-rh-cream light:bg-[#f3f4f1] light:text-slate-800 p-4 sm:p-6 pb-24 sm:pb-32 relative overflow-hidden"
            style={{
                paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 2rem)",
            }}
        >
            {/* Background Abstract Glows */}
            <div className="absolute top-0 left-0 w-[40vw] h-[40vw] max-w-[500px] max-h-[500px] bg-primary/15 light:bg-primary/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-[40vw] h-[40vw] max-w-[500px] max-h-[500px] bg-rh-gold-dark/15 light:bg-rh-gold/15 rounded-full blur-[100px] pointer-events-none" />

            <header className="text-center relative z-15 w-full max-w-4xl mx-auto">
                <DownloadAppBanner />
            </header>

            {/* ===== Raahe Hidayat title (commented out) =====
            <header className=" text-center mb-15 sm:mb-14 relative z-15 w-full max-w-4xl mx-auto">
                <div className="relative flex flex-col items-center mt-[-30px]">
                    <DownloadAppBanner />

                    {/ * Glowing background blur (base-200 like + white) * /}

                    <AppTitle />

                    {/ * Glowing underline accent * /}
                    <div className="mt-[-2] sm:mt-4 h-[3px] w-32 sm:w-48 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_15px_rgba(30,184,84,0.8)] relative overflow-hidden">
                        <div className="absolute inset-0 w-[50%] bg-white/60 -translate-x-[200%] skew-x-[-30deg] animate-[shimmer_2.5s_infinite]" />
                    </div>
                </div>

            </header>
            ===== end Raahe Hidayat title ===== */}

            <HomePrayerWidget onDelayedShow={setShowLoader} />

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 w-full max-w-7xl relative z-15 px-0 sm:px-4">
                {(showAll ? sections : sections.slice(0, 8)).map((section, idx) => {
                    const isNotice = section.href === "/notice";

                    // Card container using header's glowing frosted-glass styling
                    const baseClass =
                        "group relative flex flex-col items-center justify-center gap-3 sm:gap-4 p-4 sm:p-6 rounded-3xl " +
                        "bg-gradient-to-b from-[#0b2540]/30 via-[#072033]/25 to-[#04121a]/30 backdrop-blur-sm " +
                        "border border-white/[0.04] " +
                        "shadow-[0_12px_30px_rgba(2,6,23,0.6),inset_0_1px_0_rgba(255,255,255,0.02)] " +
                        "hover:shadow-[0_16px_40px_rgba(2,6,23,0.7),inset_0_1px_0_rgba(255,255,255,0.03)] " +
                        "active:shadow-[0_6px_16px_rgba(0,0,0,0.8),inset_4px_4px_10px_rgba(0,0,0,0.5)] " +
                        // only animate transform (cheap, GPU): transition-all re-painted the blurred shadows every frame on tap
                        "transform transition-transform duration-150 ease-out active:filter-none " +
                        "hover:-translate-y-2 hover:scale-[1.03] active:translate-y-1 active:scale-95 " +
                        "h-[140px] sm:h-[180px] w-full overflow-hidden " +
                        // light mode: plain white card, soft shadow
                        "light:bg-none light:bg-white light:backdrop-blur-none light:border-slate-200/80 " +
                        "light:shadow-[0_8px_24px_rgba(15,23,42,0.07)] light:hover:shadow-[0_14px_32px_rgba(15,23,42,0.11)] " +
                        "light:active:shadow-[0_3px_10px_rgba(15,23,42,0.08)]";

                    const noticeHighlight = isNotice && unseenCount > 0
                        ? " ring-2 ring-rh-gold/70 shadow-[0_0_20px_rgba(212,175,55,0.35)]"
                        : "";

                    return (
                        <motion.div
                            key={section.name}
                            initial={idx >= 8 ? { opacity: 0, y: 24, scale: 0.92 } : false}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.4, delay: idx >= 8 ? (idx - 8) * 0.05 : 0, ease: "easeOut" }}
                        >
                        <CardLink
                            href={section.href}
                            className={baseClass + noticeHighlight}
                            onDelayedShow={setShowLoader}
                            noLoader={section.noLoader}
                        >
                            {/* Inner Glass Highlights Wrapper */}
                            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-3xl" style={{ backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.1) 0%, transparent 60%)' }} />

                            {/* Notification Badge */}
                            {isNotice && unseenCount > 0 && (
                                <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-30">
                                    <span className="flex items-center justify-center bg-gradient-to-br from-red-500 to-red-700 text-white font-bold text-xs sm:text-sm py-1 px-2.5 rounded-full border-2 border-rh-surface light:border-white shadow-[0_4px_8px_rgba(239,68,68,0.6)] animate-pulse">
                                        {unseenCount > 3 ? "3+" : unseenCount}
                                    </span>
                                </div>
                            )}

                            {/* Elevated Icon Container (transparent glass) */}
                            <div className="relative z-20 flex-shrink-0 p-4 sm:p-5 w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-white/10 backdrop-blur-[14px] border border-white/[0.08] shadow-[inset_2px_2px_10px_rgba(0,0,0,0.5),inset_-1px_-1px_6px_rgba(255,255,255,0.08),0_12px_28px_rgba(0,0,0,0.65)] light:bg-[#eef1f4] light:border-white light:shadow-[inset_0_2px_6px_rgba(15,23,42,0.06),0_6px_14px_rgba(15,23,42,0.10)] transition-all duration-300 group-hover:-translate-y-1 flex items-center justify-center overflow-hidden">
                                {/* clear glass gradient with subtle reflections */}
                                <div className="absolute inset-0 rounded-xl pointer-events-none light:hidden" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.01) 50%, rgba(0,0,0,0.15) 100%)' }} />
                                {/* glass corner reflection */}
                                <div className="absolute -top-6 -left-6 w-28 h-28 rounded-full opacity-12 pointer-events-none light:hidden" style={{ background: 'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.2), rgba(255,255,255,0.05) 30%, transparent 55%)' }} />
                                {/* glass highlight bar */}
                                <div className="absolute top-1.5 left-3 right-3 h-0.5 rounded-full opacity-20 bg-white/80 blur-[2px] pointer-events-none light:hidden" />

                                <div className="relative z-10 transform transition-transform duration-300 group-hover:scale-110">
                                    {section.icon}
                                </div>

                                {section.accent && (
                                    <div className="absolute inset-0 flex items-end justify-center pointer-events-none">
                                        <div
                                            className={`rounded-full h-[3px] w-16 sm:w-12 mb-2 ${section.accent === "#ffffff" ? "light:!bg-slate-400" : ""}`}
                                            style={{
                                                background: section.accent,
                                                boxShadow: `0 6px 12px ${section.accent}22`,
                                                opacity: 0.95,
                                            }}
                                        />
                                    </div>
                                )}

                            </div>

                            {/* Text */}
                            <h2 className="relative z-20 text-xs sm:text-base font-bold text-center text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] light:text-slate-800 light:drop-shadow-none transition-colors mt-1 px-1">
                                {section.name}
                            </h2>
                        </CardLink>
                        </motion.div>
                    );
                })}
            </div>

            {!showAll && (
                <motion.button
                    type="button"
                    onClick={() => setShowAll(true)}
                    whileTap={{ scale: 0.95 }}
                    className="relative z-15 mt-6 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-8 py-3 text-sm font-bold text-primary backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.35),0_0_20px_color-mix(in_oklab,var(--color-primary)_25%,transparent),inset_0_1px_0_rgba(255,255,255,0.25)] light:bg-primary/10 light:shadow-[0_8px_24px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.8)]"
                >
                    Show more
                    <motion.span animate={{ y: [0, 3, 0] }} transition={{ repeat: Infinity, duration: 1.2 }}>
                        <ChevronDown size={18} />
                    </motion.span>
                </motion.button>
            )}

            {showLoader && <RhLoader message="Please wait..." />}

            <style jsx global>{`
                @keyframes shimmer {
                    100% { transform: translateX(150%) skew-x-[-30deg]; }
                }
            `}</style>
        </main>
    );
}
