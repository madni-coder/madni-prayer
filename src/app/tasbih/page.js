"use client";
import React, { useState, useCallback, useEffect, useRef } from "react";
import PageHeader from "../../components/PageHeader.client";
import { haptic } from "../../lib/haptics";
import { toast } from "react-toastify";
import { RotateCw, Trash2, Palette, ChevronRight } from "lucide-react";
import { PiFingerprint } from "react-icons/pi";
import { TbMosque, TbTarget } from "react-icons/tb";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { useRouter } from "next/navigation";
import apiClient from "../../lib/apiClient";
import AnimatedLooader from "../../components/animatedLooader";
import { TallyCounter, WaterCounter, BeadsCounter, GemstoneCounter } from "./counters";

// Counter skins the user can switch between (more types get added here one by one).
const COUNTER_TYPES = [
    { id: "classic", label: "Classic" },
    { id: "1", label: "Type 1" },
    { id: "2", label: "Type 2" },
    { id: "3", label: "Type 3" },
    { id: "4", label: "Type 4" },
];

export default function Tasbih() {
    // Initialize count from localStorage
    const [count, setCount] = useState(0);
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [showLimitReached, setShowLimitReached] = useState(false);
    const [history, setHistory] = useState([]);
    const [deleteIndex, setDeleteIndex] = useState(null);
    const [isClearingHistory, setIsClearingHistory] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [theme, setTheme] = useState("system");
    const [target, setTarget] = useState(100);
    const [targetInput, setTargetInput] = useState("");
    const [showTargetTooltip, setShowTargetTooltip] = useState(false);
    const [showTargetReached, setShowTargetReached] = useState(false);
    const [allowContinueAfterTarget, setAllowContinueAfterTarget] = useState(false);
    const [showManualInput, setShowManualInput] = useState(false);
    const [manualTargetValue, setManualTargetValue] = useState("");
    // Card carousel state
    const [currentCard, setCurrentCard] = useState(0);
    // Show / hide carousel/cards wrapper
    const [showCards, setShowCards] = useState(false);
    // Press animation state for the main tap button
    const [pressing, setPressing] = useState(false);
    const [counterType, setCounterType] = useState("classic");

    const startPress = useCallback(() => {
        // Immediate visual press
        setPressing(true);
        try { createRipple(); applyGlow(); } catch (e) { }
        // Fallback clear in case animationend doesn't fire
        window.setTimeout(() => setPressing(false), 260);
    }, []);

    // ref for inner tap circle to apply ripple/glow
    const tapInnerRef = useRef(null);

    const createRipple = useCallback(() => {
        try {
            // On the outer button (not the clipped dome) so the ripple can spread past the edge
            const el = tapInnerRef.current?.parentElement;
            if (!el) return;
            const r = document.createElement('span');
            r.className = 'tap-ripple';
            el.appendChild(r);
            r.addEventListener('animationend', () => r.remove());
        } catch (e) {
            // ignore
        }
    }, []);

    const applyGlow = useCallback(() => {
        try {
            const el = tapInnerRef.current;
            if (!el) return;
            el.classList.add('tap-glow-strong');
            window.setTimeout(() => el.classList.remove('tap-glow-strong'), 580);
        } catch (e) { }
    }, []);

    const cards = [
        {
            title: 'रोज़ी में बरकत',
            content: `अल्लाहुम्मा स़ल्लि अला मुहम्मदिन अब्दिका व रसूलिका व स़ल्लि अलल मुअमिनीना व मुअमिनाति वल मुस्लिमीना वल मुस्लिमाति,\nजिस शख्स की ये ख्वाहिश हाे कि उसका माल बढ जाए, वो इस Darood Sharif को पढा करै,`
        },
        {
            title: 'अस्सी साल की इबादत का सवाब',
            content: `अल्लाहुम्मा स़ल्लि अला मुहम्मदि निन नबीय्यिल उम्मिय्यि व अला आलिही व स़ल्लिम तस्लीमा,\nजुमअ के दिन जहाँ नमाजे अस्र पढी हो उसी जगह उठने से पहले अस्सी मर्तबा ये दुरूद शरीफ़ Darood Sharif पढ़ने से अस्सी साल के गुनाह मुआफ होते हैं, और अस्सी साल की इबादत کا सवाब मिलता है,`
        },
        {
            title: 'दुरूदे इस्मे आज़म',
            content: `अल्लाहु रब्बु मुहम्मदिन स़ल्ला अलैहि वसल्लमा, नहनु इबादु मुहम्मदिन स़ल्ला अलैहि वसल्लमा,\nये दुरूद शरीफ़ Darood Sharif को  सौ मर्तबा रोजाना अपना मअमूल बना लीजिए, फिर इसकी बरकात देखिए कि दीन व दुनिया के हर काम मेंकामयाबी आपके क़दम चूमेगी नाकामी की बादे ख़ज़ाँ कभी दूर से भी नहीं गुज़रेगी,`
        },
        {
            title: 'खजिनए फ़ज़ाइलो बरकात',
            content: `सल्लल्लाहु अलन-नबीय्यिल उम्मिय्यि व आलिही सल्लल्लाहु अलेहि वसल्लमा सलातवें व सलामन अलैका या रसूलल्लाह\nये दुरूद शरीफ़ Darood Sharif हर नमाज़ खुसूसन नमाजे जुम्मा के बाद मदीना मुनव्वरा की जानिब मुँह करके सौ मर्तबा पढने से बे-शुमार फ़जाएलाे बरकात हासिल होते हैं,`
        },
        {
            title: 'तमाम औकात में दुरूद शरीफ़',
            content: `अल्लाहुम्मा स़ल्लि अला मुहम्मदिन फी अव्वलि कलामिना, अल्लाहुम्मा स़ल्लि अला मुहम्मदिन फी औ-सति कलामिना,अल्लाहुम्मा स़ल्लि अला मुहम्मदिन फी आख़िरि कलामिना,\nशैखुल इस्लाम अबुल अब्बास ने फ़रमाया जाे शख्स दिन और रात मेंतीन तीन मर्तबा ये दुरूद शरीफ़ Darood Sharif पढे वाे गाेया रात व दिन के तमाम औकात में दुरूद भेंजता रहा,`
        },
        {
            title: 'दस नेकिया',
            content: `मौलाया स़ल्लि व स़ल्लिम दाइमन अ-ब-दन अला हबीबिका खै़रिल-खल्कि कुल्लिहिमी,\nअल्लाह तआला दुरूद शरीफ़ Darood Sharif पढ़ने वाले के लिए दस नेकियाँ लिख देता है, उसके दस दर्जे बुलंद कर देता है और दस गुनाह मुआफ कर देता है,`
        },
        {
            title: 'दोज़ख़ से नजात',
            content: `अल्लाहुम्मा स़ल्लि अला मुहम्मदि निन नबीय्यिल उम्मिय्यि व अला आलिही वसल्लिम,\nहजरत खल्लाद रहमतुल्लाह अलैह जुम्मा के दिन ये दुरूद शरीफ़ एक हजार मर्तबा पढा करते थे, उनके इन्तिकाल के बाद उनके तकिया के नीचे से एक कागज मिला जिस पर लिखा हुआ था, कि ये ख़ल्लाद दिन कसीर के लिए दोज़ख़ से आजादी का परवाना है,`
        },
        {
            title: 'जन्नत में ठिकाना',
            content: `अल्लाहुम्मा स़ल्लि अला मुहम्मदि निन नबीय्यिल उम्मिय्यि अलैंहिस-सलामु,\nजुम्मा के दिन एक हजार मर्तबा ये दुरूद शरीफ़ Darood Sharif पढने वाले को मरने से पहले जन्नत यें उसका ठिकाना दिखा दिया जाएगा,`
        },

    ];
    const carouselRef = useRef(null);
    const touchStartX = useRef(null);
    const cardRefs = useRef([]);
    const [carouselHeight, setCarouselHeight] = useState(0);
    const [expandedCards, setExpandedCards] = useState(() => Array(cards.length).fill(false));

    useEffect(() => {
        // Disable automatic sliding via keyboard and touch/swipe.
        // Cards will only change through explicit buttons and dot controls.
        return () => { };
    }, [cards.length]);


    // Measure active card height and set container height so it resizes to content
    useEffect(() => {
        const measure = () => {
            const el = cardRefs.current[currentCard];
            if (el && typeof el.offsetHeight === 'number') {
                setCarouselHeight(el.offsetHeight);
            } else {
                setCarouselHeight(0);
            }
        };

        // measure after paint
        requestAnimationFrame(measure);

        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, [currentCard, cards.length, expandedCards]);
    // Warn user if they try to set a new target while an active one exists
    const [showActiveTargetWarning, setShowActiveTargetWarning] = useState(false);
    const [pendingTarget, setPendingTarget] = useState(null);
    const [showIncompleteTargetWarning, setShowIncompleteTargetWarning] = useState(false);
    const [allowFreeCounting, setAllowFreeCounting] = useState(false);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const entriesPerPage = 6;
    const totalPages = Math.ceil(history.length / entriesPerPage);
    const paginatedHistory = history.slice(
        (currentPage - 1) * entriesPerPage,
        currentPage * entriesPerPage
    );
    // Clear history confirmation modal
    const [showClearHistoryConfirm, setShowClearHistoryConfirm] =
        useState(false);

    const router = useRouter();

    // Load saved state after mount (reading localStorage during render breaks hydration).
    // Must stay above the persist effects below so they don't overwrite it first.
    useEffect(() => {
        try {
            setCount(Number(localStorage.getItem("tasbihCount")) || 0);
            setHistory(JSON.parse(localStorage.getItem("duroodHistory") || "[]"));
            const free = localStorage.getItem("tasbihAllowFree") === "1";
            setTarget(free ? 0 : Number(localStorage.getItem("tasbihTarget")) || 100);
            setAllowFreeCounting(free);
            const t = localStorage.getItem("tasbihType");
            if (COUNTER_TYPES.some((x) => x.id === t)) setCounterType(t);
        } catch (e) { }
    }, []);

    // Sync count to localStorage whenever it changes
    useEffect(() => {
        if (typeof window !== "undefined") {
            localStorage.setItem("tasbihCount", count);
        }
    }, [count]);

    // Sync history to localStorage whenever it changes
    useEffect(() => {
        if (typeof window !== "undefined") {
            localStorage.setItem("duroodHistory", JSON.stringify(history));
        }
    }, [history]);

    // Persist target
    useEffect(() => {
        if (typeof window !== "undefined") {
            localStorage.setItem("tasbihTarget", String(target || 0));
        }
    }, [target]);

    // Persist allowFreeCounting (No Target) so selection survives redirects/navigation
    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            if (allowFreeCounting) {
                localStorage.setItem('tasbihAllowFree', '1');
                // ensure numeric target is cleared
                localStorage.removeItem('tasbihTarget');
            } else {
                localStorage.removeItem('tasbihAllowFree');
            }
        } catch (e) {
            // ignore storage errors
        }
    }, [allowFreeCounting]);

    // Detect theme changes
    useEffect(() => {
        if (typeof window !== "undefined") {
            const savedTheme = localStorage.getItem("theme") || "system";
            setTheme(savedTheme);

            const observer = new MutationObserver(() => {
                const currentTheme = localStorage.getItem("theme") || "system";
                setTheme(currentTheme);
            });

            observer.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ["data-theme", "class"],
            });

            return () => observer.disconnect();
        }
    }, []);

    // play a short tick sound using WebAudio (no external assets)
    const playTick = useCallback(() => {
        if (typeof window === 'undefined') return;
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            // reuse a single context on window to avoid repeated creations
            if (!window.__tasbihAudioCtx) window.__tasbihAudioCtx = new AudioContext();
            const ctx = window.__tasbihAudioCtx;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1000, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.12, now + 0.002);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.09);
        } catch (err) {
            // ignore any audio errors; non-critical
        }
    }, []);

    // Helper function to show toast (react-toastify)
    const showToast = (t) => {
        if (!t) return;
        if (t.type === "error") toast.error(t.text || t.message || String(t));
        else toast.success(t.text || t.message || String(t));
    };

    // local-only submit (skip API call) used by modal Skip action
    const skipSubmit = (countToSubmit) => {
        const v = Number(countToSubmit);
        if (!v || v <= 0) {
            showToast({ type: 'error', text: 'Count Value must be greater than 0' });
            return;
        }

        const newEntry = {
            count: v,
            weeklyCounts: v,
            date: new Date().toLocaleDateString(),
            time: new Date().toLocaleTimeString(),
        };
        setHistory((prev) => [newEntry, ...prev]);
        setCount(0);
        setTarget(100);
        if (typeof window !== 'undefined') localStorage.removeItem('tasbihTarget');
        setShowTargetReached(false);
        setAllowContinueAfterTarget(false);
        setAllowFreeCounting(false);
        showToast({ type: 'success', text: 'Count saved locally' });
    };

    // Helper to get effective theme
    const effectiveTheme = () => {
        if (theme === "system") {
            return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        }
        return theme;
    };

    // Counter tap haptic (the counter button opts out of the global TouchFeedback buzz)
    const triggerVibration = useCallback(() => haptic("medium"), []);

    // shared increment handler (respects custom target and global 10000 limit)
    const increment = useCallback(() => {
        // Prevent starting if no target is set (unless free counting is enabled)
        if (!allowFreeCounting && (!target || target <= 0)) {
            // show themed tooltip on target field
            setShowTargetTooltip(true);
            // clear after a short delay so mobile users see it
            setTimeout(() => setShowTargetTooltip(false), 3500);
            return;
        }

        setCount((c) => {
            // global hard limit
            if (c >= 10000) {
                setShowLimitReached(true);
                return c;
            }

            // if a custom target is set and user hasn't opted to continue,
            // show target reached modal when about to reach/just reached target
            if (target > 0 && !allowContinueAfterTarget) {
                if (c + 1 > target) {
                    // do not increment beyond target until user chooses to continue
                    setShowTargetReached(true);
                    return c;
                }
                if (c + 1 === target) {
                    triggerVibration();
                    try { playTick(); } catch (e) { }
                    try { createRipple(); applyGlow(); } catch (e) { }
                    setShowTargetReached(true);
                    return c + 1;
                }
            }

            triggerVibration(); // Add vibration feedback
            try { playTick(); } catch (e) { }
            try { createRipple(); applyGlow(); } catch (e) { }
            return c + 1;
        });
    }, [triggerVibration, target, allowContinueAfterTarget, playTick, allowFreeCounting]);

    // submit helper used by main submit button and target modal
    const submitCount = async (countToSubmit) => {
        if (!countToSubmit || Number(countToSubmit) <= 0) {
            showToast({ type: 'error', text: 'Count Value must be greater than 0' });
            return;
        }

        // If user has an active target that's not yet completed, warn them instead of submitting
        if (target > 0 && count < target) {
            setShowIncompleteTargetWarning(true);
            return;
        }

        const userData = localStorage.getItem('userData');

        if (userData) {
            try {
                setSubmitting(true);
                const user = JSON.parse(userData);
                // Create new history entry
                const newEntry = {
                    count: countToSubmit,
                    weeklyCounts: countToSubmit,
                    date: new Date().toLocaleDateString(),
                    time: new Date().toLocaleTimeString(),
                };
                const { data } = await apiClient.post(
                    '/api/api-tasbihUsers',
                    {
                        fullName: user.fullName,
                        address: user.address,
                        mobileNumber: user.mobile || user.email,
                        tasbihCount: countToSubmit,
                        weeklyCounts: countToSubmit,
                        history: [newEntry],
                    }
                );

                if (data && data.ok) {
                    setHistory((prev) => [newEntry, ...prev]);
                    setCount(0);
                    setTarget(100);
                    if (typeof window !== 'undefined') localStorage.removeItem('tasbihTarget');
                    setShowTargetReached(false);
                    setAllowContinueAfterTarget(false);
                    setAllowFreeCounting(false);
                    showToast({ type: 'success', text: 'Durood Counts Submitted Successfully' });
                } else {
                    showToast({ type: 'error', text: (data && data.message) || 'Failed to submit. Please try again.' });
                }
            } catch (error) {
                // eslint-disable-next-line no-console
                console.error('Error submitting tasbih:', error);
                showToast({ type: 'error', text: 'Failed to submit. Please try again.' });
            } finally {
                setSubmitting(false);
            }
        } else {
            const returnTo = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/tasbih';
            router.push(`/myProfile?returnTo=${encodeURIComponent(returnTo)}`);
        }
    };

    // Dial scale: a full circle with ruler-style ticks and a progress ring that fills
    // clockwise from the top. With a target it fills toward it; with no target it laps every 100.
    const hasTarget = target > 0;
    const frac = hasTarget
        ? Math.min(count / target, 1)
        : (count > 0 ? (((count - 1) % 100) + 1) / 100 : 0);
    const GR = 96;
    const polar = (deg, r) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];
    const NT = 100; // scale divisions; every 10th is a long tick, every 5th medium
    const ticks = Array.from({ length: NT }).map((_, i) => {
        const long = i % 10 === 0, mid = i % 5 === 0;
        const deg = (360 * i) / NT;
        const [x1, y1] = polar(deg, GR - 6), [x2, y2] = polar(deg, GR - (long ? 17 : mid ? 14 : 11));
        const lit = (i + 1) / NT <= frac + 1e-9 && frac > 0;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={lit ? "#facc15" : "#fff"} strokeOpacity={lit ? 0.95 : 0.28} strokeWidth={long ? 1.6 : 0.9} />;
    });

    return (
        <section className="flex flex-col items-center min-h-screen px-4 py-1 bg-base-100 text-base-content">
            {/* Press animation keyframes for the tap button */}
            <style>{`
                @keyframes pressAnim {
                    0% { transform: translateY(0) scale(1); }
                    35% { transform: translateY(6px) scale(0.95); box-shadow: 0 2px 0 #0d4426, 0 4px 10px rgba(0,0,0,0.5), inset 0 3px 10px rgba(0,0,0,0.35); }
                    70% { transform: translateY(-1px) scale(1.02); }
                    100% { transform: translateY(0) scale(1); }
                }
                /* 3D counter dial */
                /* Tasbih dial: beads float on a soft green glow (no disc) */
                .tb-dial { position: relative; width: min(336px, calc(100vw - 24px)); aspect-ratio: 1; border-radius: 9999px; flex-shrink: 0;
                    background: radial-gradient(circle, rgba(30,184,84,0.16), rgba(30,184,84,0.04) 55%, transparent 70%); }
                /* Centre screen with a metallic gold rim */
                .tb-screen { position: absolute; inset: 17%; border-radius: 9999px; border: 2.5px solid transparent; overflow: hidden;
                    background: radial-gradient(circle at 50% 35%, #173524, #0b1a11 70%) padding-box,
                                linear-gradient(135deg, #f3dc93, #a9812c 50%, #e6c873) border-box;
                    box-shadow: 0 10px 26px rgba(0,0,0,0.6), 0 0 18px rgba(30,184,84,0.18), inset 0 6px 16px rgba(0,0,0,0.6);
                    display: flex; flex-direction: column; align-items: center; justify-content: center; }
                /* Invisible oval hit area around the button (~48px left/right, ~28px
                   above/below): near-misses still count, corners don't (oval, not box). */
                .tb-bezel::before { content: ""; position: absolute; inset: -28px -48px; border-radius: 50%; }
                /* 3D tap dome */
                .tb-bezel { padding: 10px; border-radius: 9999px;
                    background: linear-gradient(180deg, #2a2828, #121111);
                    box-shadow: 0 0 0 2px #c9a43a, 0 0 0 4px rgba(0,0,0,0.55), 0 0 22px rgba(30,184,84,0.2), 0 16px 30px rgba(0,0,0,0.6),
                                inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -4px 10px rgba(0,0,0,0.6); }
                .tb-dome { background: radial-gradient(circle at 50% 28%, #2f9e5a, #1f7f47 50%, #155f36 100%);
                    box-shadow: 0 8px 0 #0d4426, 0 14px 22px rgba(0,0,0,0.55), inset 0 -6px 12px rgba(0,0,0,0.25), inset 0 3px 6px rgba(255,255,255,0.18);
                    transition: transform 120ms ease, box-shadow 120ms ease; }
                .tb-dome::before { content: ""; position: absolute; top: 7%; left: 20%; right: 20%; height: 34%; border-radius: 9999px;
                    background: linear-gradient(180deg, rgba(255,255,255,0.22), rgba(255,255,255,0)); pointer-events: none; }
                button:active .tb-dome { transform: translateY(6px) scale(0.96);
                    box-shadow: 0 2px 0 #0d4426, 0 4px 10px rgba(0,0,0,0.5), inset 0 3px 10px rgba(0,0,0,0.35); }
                @keyframes rippleAnim { 0% { transform: scale(1); opacity: 0.55; } 100% { transform: scale(1.3); opacity: 0; } }
                .tap-ripple { position: absolute; inset: 0; border-radius: 999px; border: 3px solid rgba(255,255,255,0.5); background: transparent; pointer-events: none; animation: rippleAnim 500ms ease-out forwards; }
                .tap-glow-strong { filter: drop-shadow(0 0 8px rgba(255,255,255,0.14)); }
            `}</style>
            {/* Header */}
            <PageHeader title="Tasbih Counter" onBack={() => router.push("/")} className="self-stretch w-full max-w-3xl mx-auto mb-2" />
            <div className="w-full max-w-3xl flex items-center gap-2">


            </div>

            {/* Hidden message removed from page — now shown only in modal */}

            {/* Card */}
            {/* Make this entire card respond to pointer and keyboard so taps anywhere increment the counter */}
            <div
                className="w-full max-w-3xl  p-4 flex flex-col items-center "
            >
                {/* Header row with label and reset button */}
                <div
                    className="w-full flex items-center justify-end mb-2"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                >
                    <button
                        aria-label="Reset"
                        className="btn btn-circle border border-white/10 bg-gradient-to-b from-white/10 to-white/[0.02] shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] text-base-content light:border-base-300 light:bg-none light:bg-base-100 light:shadow-[0_6px_18px_rgba(15,23,42,0.07)]"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowResetConfirm(true);
                        }}
                    >
                        <RotateCw className="h-6 w-6" />
                    </button>
                </div>
                <div className="h-px w-full bg-gradient-to-r from-transparent via-primary/40 to-transparent my-2" />

                {/* Target setter - Beautiful Dropdown */}
                <div className="w-full p-4 rounded-2xl border border-primary/25 bg-gradient-to-b from-primary/10 to-black/20 shadow-[0_12px_26px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)] light:to-base-100 light:shadow-[0_8px_24px_rgba(15,23,42,0.07)]">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-3 w-full md:w-auto">
                            <label className="text-sm font-semibold text-primary">Set Target:</label>
                            <select
                                aria-label="Select Target Value"
                                className="select select-bordered select-sm bg-base-100 border-primary/30 focus:border-primary focus:outline-none w-full md:w-40 font-medium text-primary shadow-sm"
                                value={allowFreeCounting ? "no-target" : (target || "")}
                                onChange={(e) => {
                                    const value = e.target.value;
                                    // If there's an active target that isn't completed, block changing it
                                    if (target > 0 && count > 0 && count < target) {
                                        setPendingTarget(value);
                                        setShowActiveTargetWarning(true);
                                        return;
                                    }

                                    if (value === "manual") {
                                        setShowManualInput(true);
                                        setAllowFreeCounting(false);
                                    } else if (value === "no-target") {
                                        // Allow free counting without any target restrictions
                                        setTarget(0);
                                        setAllowFreeCounting(true);
                                        setShowTargetTooltip(false);
                                        setAllowContinueAfterTarget(false);
                                        if (typeof window !== 'undefined') localStorage.removeItem('tasbihTarget');
                                        showToast({ type: 'success', text: `No target — free counting enabled` });
                                    } else if (value) {
                                        const v = Number(value);
                                        setTarget(v);
                                        setShowTargetTooltip(false);
                                        setAllowContinueAfterTarget(false);
                                        setAllowFreeCounting(false);
                                        showToast({ type: 'success', text: `Target set to ${v}` });
                                    }
                                }}
                            >
                                <option value="" disabled hidden>Please Select</option>
                                <option value="manual">⚙️ Manual</option>
                                <option value="no-target" className="text-error">No Target</option>
                                <option value="33">33</option>
                                <option value="100">100</option>
                                <option value="200">200</option>
                                <option value="400">400</option>
                                <option value="500">500</option>
                                <option value="700">700</option>
                                <option value="1000">1000</option>
                            </select>
                        </div>

                        {/* Tooltip shown when user attempts to start without setting a target */}
                        {showTargetTooltip && (
                            <div className={
                                "text-xs px-3 py-1.5 rounded-lg border font-medium " +
                                (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                    ? 'bg-error text-white border-error/30'
                                    : 'bg-error/10 text-error border-error/20')
                            }>
                                ⚠️ Please set a target first
                            </div>
                        )}

                        <div className="text-sm font-medium text-primary/90 w-full md:w-auto text-center md:text-right">
                            <div className="flex flex-col items-center md:items-end gap-2">
                                {allowFreeCounting ? (
                                    <span className="bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/20">No Target</span>
                                ) : target > 0 ? (
                                    <span className="bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/20"><TbTarget className="inline -mt-0.5 mr-1 text-secondary" />Target: <strong className="text-primary">{target}</strong></span>
                                ) : (
                                    <span className="text-primary/60">No target set</span>
                                )}

                                {/* Show/Hide toggle for the info cards (underline link) */}
                                <button
                                    onClick={() => setShowCards((s) => !s)}
                                    aria-expanded={showCards}
                                    className={
                                        "text-sm underline underline-offset-4 font-medium focus:outline-none " +
                                        (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                            ? 'text-primary/90'
                                            : 'text-primary')
                                    }
                                >
                                    {showCards ? 'Hide Durood Sharif' : 'Show Durood Sharif'}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Collapsible wrapper for carousel controls + cards (starts from carousel buttons down) */}
                    <div
                        className={
                            "w-full overflow-hidden transition-[max-height,opacity] duration-300 " +
                            (showCards ? 'max-h-[1600px] opacity-100 mt-2' : 'max-h-0 opacity-0')
                        }
                        aria-hidden={!showCards}
                    >
                        <div className="w-full flex items-center justify-center gap-6 mb-2 mt-[-4]">
                            <button
                                aria-label="Previous info card"
                                onClick={() => setCurrentCard((c) => (c - 1 + cards.length) % cards.length)}
                                className={
                                    "flex items-center justify-center w-11 h-11 rounded-full text-primary border shadow-md hover:scale-105 transition-transform focus:outline-none mt-2 " +
                                    (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                        ? 'bg-stone/10 border-stone/20'
                                        : 'bg-primary/8 border-primary/20')
                                }
                            >
                                <FaArrowLeft className="h-5 w-5" />
                            </button>

                            <button
                                aria-label="Next info card"
                                onClick={() => setCurrentCard((c) => (c + 1) % cards.length)}
                                className={
                                    "flex items-center justify-center w-11 h-11 rounded-full text-primary border shadow-md hover:scale-105 transition-transform focus:outline-none mt-2 " +
                                    (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                        ? 'bg-stone/10 border-stone/20'
                                        : 'bg-primary/8 border-primary/20')
                                }
                            >
                                <FaArrowRight className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Cards Carousel - theme aware, responsive */}
                        <div className="w-full mb-4">
                            <div ref={carouselRef} className="relative w-full max-w-3xl mx-auto">


                                <div
                                    className={
                                        "overflow-hidden rounded-xl border p-0 " +
                                        (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                            ? 'bg-stone/6 border-stone/20'
                                            : 'bg-base-100/60 border-primary/10')
                                    }
                                    style={{ height: carouselHeight ? `${carouselHeight}px` : 'auto', transition: 'height 280ms ease' }}
                                >
                                    <div
                                        className="flex items-start transition-transform duration-300 ease-in-out"
                                        style={{ transform: `translateX(-${currentCard * 100}%)` }}
                                    >
                                        {cards.map((card, idx) => (
                                            <div
                                                key={idx}
                                                ref={(el) => (cardRefs.current[idx] = el)}
                                                style={{ flex: '0 0 100%' }}
                                                className="w-full p-3 flex flex-col gap-2"
                                            >
                                                <h4 className="text-lg font-semibold  text-warning mt-[-4]">{card.title}</h4>
                                                <div className="text-sm leading-relaxed">
                                                    {(() => {
                                                        const lines = card.content.split('\n');
                                                        return (
                                                            <>
                                                                <p className="text-xl text-primary/90">{lines[0]}</p>
                                                                {expandedCards[idx]
                                                                    ? lines.slice(1).map((line, i) => (
                                                                        <p key={i} className="text-sm text-info italic">
                                                                            {line}
                                                                        </p>
                                                                    ))
                                                                    : null}
                                                            </>
                                                        );
                                                    })()}

                                                    <div className="mt-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setExpandedCards((prev) => {
                                                                    const copy = Array.from(prev);
                                                                    copy[idx] = !copy[idx];
                                                                    return copy;
                                                                })
                                                            }
                                                            className="btn btn-ghost btn-sm px-3 text-error"
                                                        >
                                                            {expandedCards[idx] ? "Hide Fazilat" : "View Fazilat"}
                                                        </button>
                                                    </div>
                                                </div>

                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Dots */}
                                <div className="flex gap-2 justify-center mt-3">
                                    {cards.map((_, i) => (
                                        <button
                                            key={i}
                                            onClick={() => setCurrentCard(i)}
                                            aria-label={`Go to card ${i + 1}`}
                                            className={
                                                "w-3 h-3 rounded-full transition-colors " +
                                                (i === currentCard ? 'bg-primary' : 'bg-primary/30')
                                            }
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Counter type: one button, each tap switches to the next design */}
                <button
                    type="button"
                    onClick={() => {
                        const i = COUNTER_TYPES.findIndex((x) => x.id === counterType);
                        const next = COUNTER_TYPES[(i + 1) % COUNTER_TYPES.length].id;
                        setCounterType(next);
                        try { localStorage.setItem("tasbihType", next); } catch (e) { }
                    }}
                    aria-label="Change counter design"
                    className="mt-4 flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 text-primary text-sm font-semibold"
                >
                    <Palette className="h-4 w-4 text-warning" />
                    {COUNTER_TYPES.find((x) => x.id === counterType)?.label}
                    <ChevronRight className="h-4 w-4 opacity-70" />
                </button>

                {counterType === "1" ? (
                    <TallyCounter count={count} target={target} onTap={increment} onReset={() => setShowResetConfirm(true)} />
                ) : counterType === "2" ? (
                    <WaterCounter count={count} target={target} frac={frac} onTap={increment} onReset={() => setShowResetConfirm(true)} />
                ) : counterType === "3" ? (
                    <BeadsCounter count={count} target={target} onTap={increment} onReset={() => setShowResetConfirm(true)} />
                ) : counterType === "4" ? (
                    <GemstoneCounter count={count} target={target} onTap={increment} onReset={() => setShowResetConfirm(true)} />
                ) : (<>
                {/* Tasbih dial: progress ticks + gold stars, mosque medallion on top, count in the centre */}
                <div className="tb-dial mt-6 mb-2 flex items-center justify-center">
                    <svg viewBox="-110 -110 220 220" width="100%" height="100%" overflow="visible" className="absolute inset-0 pointer-events-none" aria-hidden="true">
                        <defs>
                            <linearGradient id="tbGold" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0" stopColor="#f3dc93" />
                                <stop offset="0.5" stopColor="#a9812c" />
                                <stop offset="1" stopColor="#e6c873" />
                            </linearGradient>
                            <linearGradient id="tbArc" x1="0" y1="1" x2="1" y2="0">
                                <stop offset="0" stopColor="#1fb854" />
                                <stop offset="0.55" stopColor="#c9d65a" />
                                <stop offset="1" stopColor="#facc15" />
                            </linearGradient>
                            <radialGradient id="tbMedal" cx="35%" cy="30%" r="80%">
                                <stop offset="0" stopColor="#1f8f4a" />
                                <stop offset="1" stopColor="#0b3a20" />
                            </radialGradient>
                        </defs>
                        {/* track + progress ring (starts at the top, runs clockwise) */}
                        <circle r={GR} fill="none" stroke="#fff" strokeOpacity="0.09" strokeWidth="3" />
                        {frac > 0 && (
                            <circle r={GR} pathLength="100" fill="none" stroke="url(#tbArc)" strokeWidth="3" strokeLinecap="round"
                                strokeDasharray={`${frac * 100} 100`} transform="rotate(-90)"
                                style={{ filter: "drop-shadow(0 0 4px rgba(250,204,21,0.55))", transition: "stroke-dasharray 200ms ease" }} />
                        )}
                        <circle r={GR + 8} fill="none" stroke="#c9a43a" strokeOpacity="0.4" strokeWidth="0.7" />
                        {ticks}
                        {/* medallion on top */}
                        <g transform={`translate(0 ${-GR})`} style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.6))" }}>
                            <circle r="12.5" fill="url(#tbGold)" />
                            <circle r="10.5" fill="url(#tbMedal)" />
                            <TbMosque x={-7} y={-7.5} size={14} color="#facc15" />
                        </g>
                    </svg>
                    <div className="tb-screen">
                        {/* faint mosque skyline */}
                        <svg viewBox="0 0 100 40" className="absolute top-[14%] w-[62%] text-primary" aria-hidden="true">
                            <g fill="currentColor" fillOpacity="0.22">
                                <rect x="14" y="10" width="4" height="30" />
                                <polygon points="13.5,10 16,3 18.5,10" />
                                <rect x="82" y="10" width="4" height="30" />
                                <polygon points="81.5,10 84,3 86.5,10" />
                                <path d="M22 40 V32 Q22 26 27 25 Q32 26 32 32 V40 Z" />
                                <path d="M68 40 V32 Q68 26 73 25 Q78 26 78 32 V40 Z" />
                                <path d="M32 40 V26 Q32 12 50 8 Q68 12 68 26 V40 Z" />
                                <rect x="49.4" y="1" width="1.2" height="7" />
                            </g>
                        </svg>
                        <div className="relative mt-5 text-[44px] font-bold leading-none tabular-nums text-[#fdf6e3] drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                            {count.toString().padStart(2, "0")}
                        </div>
                        <div className="relative mt-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-warning">
                            <span className="h-px w-5 bg-gradient-to-r from-transparent to-yellow-500/80" />
                            {target > 0 ? `of ${target}` : "Count"}
                            <span className="h-px w-5 bg-gradient-to-l from-transparent to-yellow-500/80" />
                        </div>
                    </div>
                </div>

                {/* Large tappable area */}
                <div className="flex flex-col items-center gap-6 w-full">
                    <button
                        data-no-touch-fx
                        onClick={() => increment()}
                        onPointerDown={startPress}
                        onTouchStart={startPress}
                        aria-disabled={!allowFreeCounting && target <= 0}
                        aria-label="Increment Tasbih"
                        className="relative rounded-full focus:outline-none tb-bezel"
                        title="Tap to increment"
                    >
                        <span
                            onAnimationEnd={() => setPressing(false)}
                            style={{ animation: pressing ? 'pressAnim 260ms cubic-bezier(.2,.9,.3,1)' : 'none' }}
                            ref={tapInnerRef}
                            className={
                                "relative flex items-center justify-center w-32 h-32 rounded-full overflow-hidden " +
                                'tb-dome text-white'
                            }
                        >
                            <PiFingerprint className="relative h-16 w-16 text-white/90 drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]" />
                        </span>
                    </button>

                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-base-content/80">
                        <span className="h-px w-8 bg-gradient-to-r from-transparent to-yellow-500/70" />
                        Tap to count
                        <span className="h-px w-8 bg-gradient-to-l from-transparent to-yellow-500/70" />
                    </div>
                </div>
                </>)}
            </div>

            {/* Limit reached modal */}
            {showLimitReached && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className="modal-box text-center">
                            <h3 className="font-bold text-lg text-primary">
                                🎉 Congratulations!
                            </h3>
                            <p className="py-4">
                                You have reached the maximum count of 10,000!
                                Please reset the counter to continue.
                            </p>
                            <div className="modal-action justify-center">
                                <button
                                    className="btn btn-primary"
                                    onClick={() => {
                                        setCount(0);
                                        setTarget(100);
                                        if (typeof window !== 'undefined') localStorage.removeItem('tasbihTarget');
                                        setShowManualInput(false);
                                        setShowLimitReached(false);
                                        setShowTargetReached(false);
                                        setAllowContinueAfterTarget(false);
                                        setAllowFreeCounting(false);
                                        setPendingTarget(null);
                                    }}
                                >
                                    Reset Counter
                                </button>
                                <button
                                    className="btn btn-ghost"
                                    onClick={() => setShowLimitReached(false)}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Reset confirmation modal */}
            {showResetConfirm && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className="modal-box text-center">
                            <h3 className="font-bold text-lg">Reset Counter</h3>
                            <p className="py-4">
                                Are you sure you want to reset the tasbih
                                counter?
                            </p>
                            <div className="modal-action justify-center">
                                <button
                                    className="btn btn-primary"
                                    onClick={() => {
                                        setCount(0);
                                        setTarget(100);
                                        if (typeof window !== 'undefined') localStorage.removeItem('tasbihTarget');
                                        setShowManualInput(false);
                                        setShowResetConfirm(false);
                                        setShowTargetReached(false);
                                        setAllowContinueAfterTarget(false);
                                        setAllowFreeCounting(false);
                                        setPendingTarget(null);
                                    }}
                                >
                                    Yes
                                </button>
                                <button
                                    className="btn btn-ghost"
                                    onClick={() => setShowResetConfirm(false)}
                                >
                                    No
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Target achieved modal (theme aware) */}
            {showTargetReached && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className={
                            "modal-box text-center " +
                            (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                ? 'bg-stone text-stone-content'
                                : 'bg-base-100 text-primary')
                        }>
                            <h3 className="font-bold text-lg">Target Achieved</h3>
                            <p className="py-4">
                                You have reached your target of <strong className="text-primary">{target}</strong>.
                                Would you like to Submit Or Skip?
                            </p>
                            <div className="modal-action justify-center flex gap-3">
                                <button
                                    className="btn btn-primary w-36"
                                    onClick={() => submitCount(target > 0 ? target : count)}
                                    disabled={submitting}
                                >
                                    {submitting ? <AnimatedLooader className="inline-block" /> : 'Submit'}
                                </button>
                                <button
                                    className="btn btn-secondary w-36"
                                    onClick={() => skipSubmit(target > 0 ? target : count)}
                                >
                                    Skip
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Warning shown when user tries to change target while an active one exists */}
            {showActiveTargetWarning && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className={
                            "modal-box text-center " +
                            (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                ? 'bg-stone text-stone-content'
                                : 'bg-base-100 text-primary')
                        }>
                            <h3 className="font-bold text-lg">Active Target In Progress</h3>
                            <p className="py-4">
                                You already have an active target of <strong className="text-primary">{target}</strong>.
                                Please reset or complete the current target before setting a new one.
                            </p>
                            <div className="modal-action justify-center flex gap-3">
                                <button
                                    className="btn btn-secondary w-36"
                                    onClick={() => {
                                        // Reset current progress and apply pending target
                                        setCount(0);
                                        setShowActiveTargetWarning(false);
                                        setShowTargetReached(false);
                                        setAllowContinueAfterTarget(false);
                                        if (pendingTarget === 'manual') {
                                            setTarget(0);
                                            setShowManualInput(true);
                                            setAllowFreeCounting(false);
                                        } else if (pendingTarget === 'no-target') {
                                            setTarget(0);
                                            setAllowFreeCounting(true);
                                            if (typeof window !== 'undefined') localStorage.removeItem('tasbihTarget');
                                            showToast({ type: 'success', text: `No target — free counting enabled` });
                                        } else if (pendingTarget) {
                                            const v = Number(pendingTarget);
                                            setTarget(v);
                                            setAllowFreeCounting(false);
                                            showToast({ type: 'success', text: `Target set to ${v}` });
                                        }
                                        setPendingTarget(null);
                                    }}
                                >
                                    Reset & Set
                                </button>
                                <button
                                    className="btn btn-ghost w-36"
                                    onClick={() => {
                                        setShowActiveTargetWarning(false);
                                        setPendingTarget(null);
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Warning shown when user tries to submit before completing the active target */}
            {showIncompleteTargetWarning && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className={
                            "modal-box text-center " +
                            (typeof window !== 'undefined' && effectiveTheme() === 'dark'
                                ? 'bg-stone text-stone-content'
                                : 'bg-base-100 text-primary')
                        }>
                            <h3 className="font-bold text-lg">Target Incomplete</h3>
                            <p className="py-4">
                                Your target is not completed.
                            </p>
                            <div className="modal-action justify-center">
                                <button
                                    className="btn btn-primary"
                                    onClick={() => setShowIncompleteTargetWarning(false)}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}



            {/* Durood history list */}
            <div className="w-full max-w-3xl mt-6 mb-14 p-6">
                <button
                    className="btn btn-sm btn-primary mb-4"
                    onClick={() => submitCount(count)}
                    disabled={submitting}
                    aria-label="Register Durood"
                >
                    {submitting ? (
                        <AnimatedLooader className="inline-block" />
                    ) : (
                        'Submit Durood Sharif'
                    )}
                </button>
                <h3 className="text-lg font-bold mb-4 text-primary">
                    <span>Durood History</span>
                    <button
                        className="btn btn-ghost btn-sm text-error border border-error hover:bg-error/10 float-right"
                        style={{ float: "right" }}
                        aria-label="Clear History"
                        onClick={() => setShowClearHistoryConfirm(true)}
                    >
                        Delete History
                    </button>
                </h3>
                {history.length === 0 ? (
                    <div className="text-center text-base text-primary/70">
                        No history yet. Register your durood to see it here.
                    </div>
                ) : (
                    <>
                        {/* Desktop / Tablet: scrollable fixed table to avoid layout shift */}
                        <div className="hidden md:block w-full overflow-x-auto">
                            <table className="table table-fixed w-full text-primary text-l">
                                <thead>
                                    <tr>
                                        <th className="w-24">Counts</th>
                                        <th className="w-40">Date</th>
                                        <th className="w-36">Time</th>
                                        {/* Action column removed */}
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedHistory.map((item, idx) => (
                                        <tr
                                            key={
                                                idx +
                                                (currentPage - 1) *
                                                entriesPerPage
                                            }
                                        >
                                            <td className="align-middle">
                                                {item.count
                                                    .toString()
                                                    .padStart(2, "0")}
                                            </td>
                                            <td className="align-middle">
                                                {item.date}
                                            </td>
                                            <td className="align-middle">
                                                {new Date(
                                                    `1970-01-01T${item.time}`
                                                ).toLocaleTimeString([], {
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                    hour12: true,
                                                })}
                                            </td>
                                            {/* Action button removed */}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile: stacked cards for each history row to avoid narrow columns and right overflow */}
                        <div className="md:hidden flex flex-col gap-3">
                            {paginatedHistory.map((item, idx) => (
                                <div
                                    key={
                                        idx + (currentPage - 1) * entriesPerPage
                                    }
                                    className="w-full bg-base-100 rounded-lg p-3 flex items-center justify-between border"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="font-mono text-lg text-primary w-12 text-center">
                                            {item.count
                                                .toString()
                                                .padStart(2, "0")}
                                        </div>
                                        <div className="flex flex-col text-sm text-primary/90">
                                            <span className="font-semibold">
                                                {item.date}
                                            </span>
                                            <span className="text-xs text-primary/70">
                                                {new Date(
                                                    `1970-01-01T${item.time}`
                                                ).toLocaleTimeString([], {
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                    hour12: true,
                                                })}
                                            </span>
                                        </div>
                                    </div>
                                    <div>{/* Action button removed */}</div>
                                </div>
                            ))}
                        </div>

                        {/* Pagination controls */}
                        {history.length > entriesPerPage && (
                            <div className="flex justify-center items-center gap-3 mt-6">
                                <button
                                    className="btn btn-sm btn-primary btn-outline hover:scale-105 transition-transform"
                                    disabled={currentPage === 1}
                                    onClick={() =>
                                        setCurrentPage(currentPage - 1)
                                    }
                                >
                                    Previous
                                </button>
                                <span className="px-4 py-2 font-semibold bg-primary/10 rounded-full text-primary">
                                    Page {currentPage} of {totalPages}
                                </span>
                                <button
                                    className="btn btn-sm btn-primary btn-outline hover:scale-105 transition-transform"
                                    disabled={currentPage === totalPages}
                                    onClick={() =>
                                        setCurrentPage(currentPage + 1)
                                    }
                                >
                                    Next
                                </button>
                            </div>
                        )}

                        <div className="mt-4 text-right text-lg font-bold text-primary">
                            Total Counts:{" "}
                            {history
                                .reduce(
                                    (sum, item) => sum + Number(item.count),
                                    0
                                )
                                .toString()
                                .padStart(2, "0")}
                        </div>
                    </>
                )}
            </div>

            {/* Delete confirmation modal */}
            {/* Clear History confirmation modal */}
            {showClearHistoryConfirm && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className="modal-box text-center">
                            <h3 className="font-bold text-lg text-error">
                                Clear History
                            </h3>
                            <p className="py-4">
                                Are you sure you want to clear all Durood
                                history permanently?
                            </p>
                            <div className="modal-action justify-center">
                                <button
                                    className="btn btn-secondary"
                                    onClick={async () => {
                                        if (isClearingHistory) return;
                                        setIsClearingHistory(true);
                                        try {
                                            const userData = typeof window !== 'undefined' && localStorage.getItem('userData');
                                            if (userData) {
                                                try {
                                                    const user = JSON.parse(userData);
                                                    await apiClient.delete('/api/api-tasbihUsers', {
                                                        data: {
                                                            mobileNumber: user.mobile || user.email,
                                                            clearHistory: true,
                                                        }
                                                    });

                                                    // Only clear local state after successful server deletion
                                                    setHistory([]);
                                                    localStorage.removeItem('duroodHistory');
                                                    showToast({ type: 'success', text: 'History cleared successfully!' });
                                                } catch (error) {
                                                    console.error('Error clearing history from database:', error);
                                                    showToast({ type: 'error', text: 'Failed to clear history from server.' });
                                                }
                                            } else {
                                                // No authenticated user: clear local only
                                                setHistory([]);
                                                localStorage.removeItem('duroodHistory');
                                                showToast({ type: 'success', text: 'Durood history cleared locally.' });
                                            }
                                        } finally {
                                            setIsClearingHistory(false);
                                            setShowClearHistoryConfirm(false);
                                        }
                                    }}
                                    disabled={isClearingHistory}
                                >
                                    {isClearingHistory ? (
                                        <AnimatedLooader className="inline-block" />
                                    ) : (
                                        "Yes"
                                    )}
                                </button>
                                <button
                                    className="btn btn-ghost"
                                    onClick={() =>
                                        setShowClearHistoryConfirm(false)
                                    }
                                >
                                    No
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {deleteIndex !== null && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50 ">
                    <div className="modal modal-open">
                        <div className="modal-box text-center">
                            <h3 className="font-bold text-lg">Delete Entry</h3>
                            <p className="py-4">
                                Are you sure you want to delete this entry?
                            </p>
                            <div className="modal-action justify-center">
                                <button
                                    className="btn btn-secondary"
                                    onClick={() => {
                                        setHistory(
                                            history.filter(
                                                (_, i) => i !== deleteIndex
                                            )
                                        );
                                        setDeleteIndex(null);
                                    }}
                                >
                                    Yes
                                </button>
                                <button
                                    className="btn btn-ghost"
                                    onClick={() => setDeleteIndex(null)}
                                >
                                    No
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Manual Target Input Modal */}
            {showManualInput && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50 backdrop-blur-sm">
                    <div className="modal modal-open">
                        <div className="modal-box text-center border border-primary/20 shadow-2xl">
                            <h3 className="font-bold text-xl text-primary mb-2">
                                🎯 Enter Custom Target
                            </h3>
                            <p className="text-sm text-primary/70 mb-4">
                                Set your own custom target count
                            </p>
                            <input
                                type="number"
                                min="1"
                                max="10000"
                                inputMode="numeric"
                                className="input input-bordered w-full max-w-xs text-center text-lg font-semibold border-primary/30 focus:border-primary"
                                value={manualTargetValue}
                                onChange={(e) => setManualTargetValue(e.target.value.replace(/[^0-9]/g, ''))}
                                placeholder="Enter count"
                                autoFocus
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        const v = Number(manualTargetValue || 0);
                                        if (!v || v <= 0) {
                                            showToast({ type: 'error', text: 'Enter a valid target (> 0)' });
                                            return;
                                        }
                                        if (v > 10000) {
                                            showToast({ type: 'error', text: 'Target cannot exceed 10,000' });
                                            return;
                                        }
                                        setTarget(v);
                                        setShowTargetTooltip(false);
                                        setAllowContinueAfterTarget(false);
                                        setManualTargetValue('');
                                        setShowManualInput(false);
                                        showToast({ type: 'success', text: `Target set to ${v}` });
                                    }
                                }}
                            />
                            <div className="modal-action justify-center">
                                <button
                                    className="btn btn-primary px-6"
                                    onClick={() => {
                                        const v = Number(manualTargetValue || 0);
                                        if (!v || v <= 0) {
                                            showToast({ type: 'error', text: 'Enter a valid target (> 0)' });
                                            return;
                                        }
                                        if (v > 10000) {
                                            showToast({ type: 'error', text: 'Target cannot exceed 10,000' });
                                            return;
                                        }
                                        setTarget(v);
                                        setShowTargetTooltip(false);
                                        setAllowContinueAfterTarget(false);
                                        setManualTargetValue('');
                                        setShowManualInput(false);
                                        showToast({ type: 'success', text: `Target set to ${v}` });
                                    }}
                                >
                                    Set Target
                                </button>
                                <button
                                    className="btn btn-ghost"
                                    onClick={() => {
                                        setShowManualInput(false);
                                        setManualTargetValue('');
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

        </section>
    );
}

