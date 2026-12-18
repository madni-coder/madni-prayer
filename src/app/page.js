"use client";

import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import CardLink from "../components/CardLink.client";
import RhLoader from "../components/RhLoader.client";
import {
    FaGift,
    FaUser,
    FaStore,
    FaBriefcase,
    FaRegIdBadge,
    FaMosque,
    FaFileAlt,
} from "react-icons/fa";
import { FaUserGroup } from 'react-icons/fa6'
import { MdOutlineLyrics } from "react-icons/md";
import { Megaphone, CalendarRange } from "lucide-react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import HomeCardIcon from "../components/HomeCardIcons";
// import AppTitle from "../components/AppTitle.client";
import DownloadAppBanner from "../components/DownloadAppBanner.client";
import apiClient from "../lib/apiClient";
import HomePrayerWidget from "../components/HomePrayerWidget.client";
import OtaDebugBar from "../components/OtaDebugBar.client";

// icon is drawn in currentColor = accent (see .home-card in globals.css)
const sections = [
    { name: "Jama'at Times", href: "/jamat-times", icon: <HomeCardIcon name="jamaat" />, accent: "#f43f9e", noLoader: true /* opens straight away; the logo loader looked like the intro */ },
    { name: "Prayer Times", href: "/prayer-times", icon: <HomeCardIcon name="clock" />, accent: "#facc15", glow: "#d99b26" },
    { name: "Qibla Finder", href: "/qibla", icon: <HomeCardIcon name="qibla" />, accent: "#60a5fa", glow: "#4f6bed" },
    { name: "Quran Sharif", href: "/quran", icon: <HomeCardIcon name="quran" />, accent: "#22c55e" },
    { name: "Tasbih Counter", href: "/tasbih", icon: <HomeCardIcon name="tasbih" />, accent: "#22d3ee" },
    { name: "Zikr", href: "/zikr", icon: <HomeCardIcon name="zikr" />, accent: "#fef3c7", glow: "#c8a96a" },
    { name: "Aelaan Naama", href: "/notice", icon: <Megaphone size={36} />, accent: "#60a5fa", glow: "#4f6bed" },
    { name: "Islamic Games", href: "/games", icon: <HomeCardIcon name="games" />, accent: "#facc15", glow: "#d99b26" },
    { name: "Naat Lyrics", href: "/naat", icon: <MdOutlineLyrics size={36} />, accent: "#fcd34d" },
    { name: "Weekly Rewards", href: "/rewards", icon: <FaGift size={36} />, accent: "#ec4899" },
    { name: "Events & Programs", href: "/events", icon: <CalendarRange size={36} />, accent: "#f43f5e" },
    { name: "Raahe Tijarat", href: "/local-stores", icon: <FaStore size={36} />, accent: "#34d399" },
    { name: "Job Portal", href: "/jobPortal/jobLists", icon: <FaBriefcase size={36} />, accent: "#c084fc" },
    { name: "Masjid Committee", href: "/committee", icon: <FaUserGroup size={36} />, accent: "#818cf8" },
    { name: "All Masjids", href: "/masjidLists", icon: <FaMosque size={36} />, accent: "#2dd4bf" },
    { name: "Contact Us", href: "/contactUs", icon: <FaRegIdBadge size={36} />, accent: "#f59e0b" },
    { name: "Privacy Policy", href: "/privacy", icon: <FaFileAlt size={36} />, accent: "#94a3b8" },
    { name: "My Profile", href: "/myProfile", icon: <FaUser size={36} />, accent: "#06b6d4" },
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

// Module-level: survives page navigation, resets only when the app is reopened
let showAllOnce = false;

export default function Home() {
    const [showLoader, setShowLoader] = useState(false);
    const [unseenCount, setUnseenCount] = useState(0);
    const [showAll, setShowAll] = useState(showAllOnce);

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

            <OtaDebugBar />
            <HomePrayerWidget onDelayedShow={setShowLoader} />

            <div className="mt-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 w-full max-w-7xl relative z-15 px-[18px] sm:px-4">
                {(showAll ? sections : sections.slice(0, 8)).map((section, idx) => {
                    const hasUnseen = section.href === "/notice" && unseenCount > 0;
                    return (
                        <motion.div
                            key={section.name}
                            initial={idx >= 8 ? { opacity: 0, y: 24, scale: 0.92 } : false}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.4, delay: idx >= 8 ? (idx - 8) * 0.05 : 0, ease: "easeOut" }}
                        >
                            <CardLink
                                href={section.href}
                                className={"home-card" + (hasUnseen ? " home-card-alert" : "")}
                                style={{ "--accent": section.accent, "--glow": section.glow || section.accent }}
                                aria-label={hasUnseen ? `${section.name}, ${unseenCount} new` : undefined}
                                onDelayedShow={setShowLoader}
                                noLoader={section.noLoader}
                            >
                                <span className="home-card-glow" aria-hidden="true" />
                                <span className="home-card-shine" aria-hidden="true" />
                                <span className="home-card-icon">{section.icon}</span>
                                <span className="home-card-label">{section.name}</span>
                                {hasUnseen && (
                                    <span className="home-card-badge" aria-hidden="true">{unseenCount > 3 ? "3+" : unseenCount}</span>
                                )}
                            </CardLink>
                        </motion.div>
                    );
                })}
            </div>

            {!showAll && (
                <motion.button
                    type="button"
                    onClick={() => setShowAll((showAllOnce = true))}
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
