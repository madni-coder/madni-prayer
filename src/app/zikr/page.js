"use client";
import React, { useEffect, useState, useRef } from "react";
import { toast } from "react-toastify";
import { FaAngleLeft, FaPlus } from "react-icons/fa";
import { useRouter } from "next/navigation";
import AnimatedLooader from "../../components/animatedLooader";
import apiClient from "../../lib/apiClient";

const ZIKR_OPTIONS = [
    "Surah Yaseen",
    "Surah Ikhlas",
    "Astagfaar",
    "Subhan Allah",
    "Surah Rehman",
    "Surah Mulk",
];

export default function Page() {
    const router = useRouter();
    const [theme, setTheme] = useState("system");
    const [selected, setSelected] = useState("");
    const [count, setCount] = useState("");

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [history, setHistory] = useState(() => {
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem("zikrHistory");
            return saved ? JSON.parse(saved) : [];
        }
        return [];
    });
    const [savedMobile, setSavedMobile] = useState(() => {
        if (typeof window !== "undefined") {
            return localStorage.getItem("userMobile") || "";
        }
        return "";
    });
    const [isUserLoggedIn, setIsUserLoggedIn] = useState(() => {
        if (typeof window !== "undefined") {
            const userData = localStorage.getItem('userData');
            return !!userData;
        }
        return false;
    });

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
    const [showAddModal, setShowAddModal] = useState(false);
    const [customName, setCustomName] = useState("");
    const [customOptions, setCustomOptions] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef(null);
    const fetchedRef = useRef(false);

    useEffect(() => {
        function handleClickOutside(e) {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target)
            ) {
                setShowDropdown(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [dropdownRef]);

    useEffect(() => {
        const saved = typeof window !== "undefined" && localStorage.getItem("theme");
        if (saved) setTheme(saved);
        applyTheme(saved || "system");

        if (typeof window !== "undefined" && window.matchMedia) {
            const mq = window.matchMedia("(prefers-color-scheme: dark)");
            const onChange = () => applyTheme(localStorage.getItem("theme") || "system");
            if (mq.addEventListener) mq.addEventListener("change", onChange);
            return () => mq.removeEventListener && mq.removeEventListener("change", onChange);
        }
    }, []);

    // Sync history to localStorage whenever it changes
    useEffect(() => {
        if (typeof window !== "undefined") {
            localStorage.setItem("zikrHistory", JSON.stringify(history));
        }
    }, [history]);

    // Fetch zikr history from API on mount if not present in localStorage
    useEffect(() => {
        if (typeof window === "undefined") return;
        try {
            const saved = localStorage.getItem("zikrHistory");
            // If a user is logged in, always fetch from server to get their personal records.
            // If no user is logged in, use cached history (if present) to avoid unnecessary API calls.
            const userRaw = localStorage.getItem('userData');
            if (!userRaw && saved && JSON.parse(saved).length > 0) {
                // already have saved history and no authenticated user, no need to call API
                return;
            }

            // Prevent double-fetch in React StrictMode during development
            if (fetchedRef.current) return;
            fetchedRef.current = true;

            (async () => {
                try {
                    const res = await apiClient.get("/api/api-zikr");
                    const data = res?.data;
                    if (Array.isArray(data) && data.length > 0) {
                        // Determine currently logged-in user (if any)
                        let user = null;
                        try {
                            const userRaw2 = localStorage.getItem('userData');
                            user = userRaw2 ? JSON.parse(userRaw2) : null;
                        } catch (e) {
                            user = null;
                        }

                        // If user is present, filter server records to that user only.
                        const matched = (user)
                            ? data.filter((item) => {
                                const itemMobile = item.mobile ? String(item.mobile).toLowerCase() : "";
                                const itemFull = item.fullName ? String(item.fullName).toLowerCase() : "";
                                const checkValues = [user.mobile, user.email, user.fullName].filter(Boolean).map(v => String(v).toLowerCase());
                                return checkValues.some(val => val && (val === itemMobile || val === itemFull));
                            })
                            : [];

                        // Map only the matched entries (if user not logged in, we keep history empty)
                        const mapped = matched.map((item) => {
                            const zikrName = Array.isArray(item.zikrTypes)
                                ? item.zikrTypes[0]
                                : item.zikrType || item.zikr || "Unknown";
                            const cnt = Number(item.zikrCounts ?? item.count ?? 0);
                            const dt = item.createdAt ? new Date(item.createdAt) : new Date();
                            return {
                                zikr: zikrName,
                                count: cnt,
                                weeklyCounts: cnt,
                                date: dt.toLocaleDateString(),
                                time: dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true }),
                            };
                        });

                        setHistory(mapped);
                        localStorage.setItem("zikrHistory", JSON.stringify(mapped));
                    }
                } catch (err) {
                    console.error("Error fetching zikr history:", err);
                }
            })();
        } catch (e) {
            console.error(e);
        }
    }, []);

    function applyTheme(t) {
        const root = document.documentElement;
        if (!root) return;
        if (t === "system") {
            root.removeAttribute("data-theme");
            localStorage.removeItem("theme");
        } else {
            root.setAttribute("data-theme", t === "dark" ? "night" : "light");
            localStorage.setItem("theme", t);
        }
        setTheme(t);
    }

    function effectiveTheme() {
        if (theme && theme !== "system") return theme;
        if (typeof window !== "undefined" && window.matchMedia) {
            return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        }
        return "light";
    }

    function handleSubmit(e) {
        e?.preventDefault();

        if (isSubmitting) return;
        const num = Number(count);
        if (!selected) {
            toast.error("Please select a Zikr option.");
            return;
        }
        if (!count || Number.isNaN(num) || num <= 0 || !Number.isInteger(num)) {
            toast.error("Please enter number.");
            return;
        }

        // Check if user is logged in
        const userData = localStorage.getItem('userData');

        if (userData) {
            // User exists, call zikr API directly
            submitZikrForAuthenticatedUser();
        } else {
            // User not logged in, redirect to profile page with returnTo
            const returnTo = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/zikr';
            router.push(`/myProfile?returnTo=${encodeURIComponent(returnTo)}`);
        }
    }



    async function submitZikrForAuthenticatedUser() {
        try {
            setIsSubmitting(true);
            const userData = JSON.parse(localStorage.getItem("userData"));

            const { data } = await apiClient.post("/api/api-zikr", {
                gender: userData.gender,
                fullName: userData.fullName,
                address: userData.address,
                areaMasjid: userData.areaMasjid,
                mobile: userData.mobile || userData.email,
                zikrType: selected,
                zikrCounts: Number(count),
            });

            if (data && !data.error) {
                const newEntry = {
                    zikr: selected,
                    count: Number(count),
                    weeklyCounts: Number(count),
                    date: new Date().toLocaleDateString(),
                    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true }),
                };
                setHistory((prev) => [newEntry, ...prev]);
                setSelected("");
                setCount("");

                toast.success("Zikr submitted successfully!");
            } else {
                toast.error(data?.error || "Failed to submit. Please try again.");
            }
        } catch (error) {
            console.error("Error submitting zikr:", error);
            toast.error("Failed to submit. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    }

    // Clear zikr history from server and local state
    const [isClearing, setIsClearing] = useState(false);
    async function handleClearHistory() {
        try {
            setIsClearing(true);

            // If user is not logged in, only clear local history
            const userRaw = typeof window !== 'undefined' && localStorage.getItem('userData');
            if (!userRaw) {
                setHistory([]);
                localStorage.removeItem("zikrHistory");
                toast.success("Zikr history cleared locally. Login to remove server records.");
                return;
            }

            // Call DELETE API to clear history from the database (route.js) scoped to current user
            const user = JSON.parse(userRaw);
            const mobileParam = user.mobile || user.email || '';
            const fullNameParam = user.fullName || '';
            const qs = new URLSearchParams();
            if (mobileParam) qs.append('mobile', mobileParam);
            if (fullNameParam) qs.append('fullName', fullNameParam);
            const res = await apiClient.delete(`/api/api-zikr?${qs.toString()}`);
            const data = res?.data;

            // Clear local state/storage after successful server deletion
            setHistory([]);
            localStorage.removeItem("zikrHistory");

            if (data && typeof data.deletedCount !== 'undefined') {
                toast.success(`Zikr history cleared from  database).`);
            } else {
                toast.success("Zikr history cleared from database.");
            }
        } catch (err) {
            console.error("Error clearing history:", err);
            toast.error(err?.response?.data?.error || "Failed to clear history. Please try again.");
        } finally {
            setIsClearing(false);
            setShowClearHistoryConfirm(false);
        }
    }



    return (
        <div
            className="min-h-screen py-8"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6rem)' }}
        >
            <div className="max-w-3xl mx-auto px-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-9">
                    <div>
                        <button
                            className="btn btn-ghost gap-2 text-primary"
                            onClick={() => router.push("/")}
                            aria-label="Back to Home"
                            style={{ alignSelf: "flex-start" }}
                        >
                            <FaAngleLeft /> Back
                        </button>
                        <h1 className="text-2xl sm:text-3xl  font-semibold rh-heading">
                            Aaj Aapne Kya Padha
                        </h1>
                        <img
                            src="/zikrImg.jpg"
                            alt="Zikr"
                            className={`mt-4 w-full max-w-full h-auto rounded-lg object-cover sm:h-40 transition-shadow duration-300 ${effectiveTheme() === "dark"
                                ? "border-4 border-emerald-400/60 shadow-lg"
                                : "border-2 border-emerald-400/30 shadow-sm"
                                }`}
                        />
                    </div>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="p-2 relative z-10"
                    aria-label="Zikr registration form"
                >

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="col-span-1 sm:col-span-2">
                            <label className="label">
                                <span className="label-text  mb-2 font-bold text-white">Zikr</span>
                            </label>
                            <div className="relative" ref={dropdownRef}>
                                <button
                                    type="button"
                                    className="w-full select select-bordered flex justify-between items-center px-4 py-2"
                                    onClick={() => setShowDropdown((s) => !s)}
                                    aria-haspopup="listbox"
                                    aria-expanded={showDropdown}
                                >
                                    <span className={`${selected ? '' : 'text-primary/60'}`}>
                                        {selected || 'Select'}
                                    </span>
                                    <span className="opacity-70">▾</span>
                                </button>

                                {showDropdown && (
                                    <div className="absolute left-0 right-0 mt-2 z-50">
                                        <div className="bg-base-200 rounded-2xl shadow-xl border border-primary/20 overflow-hidden">
                                            <div className="p-3">
                                                <input
                                                    type="search"
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    placeholder="Search..."
                                                    className="input input-sm w-full mb-3 rounded-full bg-base-100/10 placeholder:text-primary/60"
                                                    aria-label="Search zikr"
                                                />

                                                <div className="max-h-56 overflow-auto bg-base-100/20 rounded-md">
                                                    {(() => {
                                                        const allOptions = [
                                                            ...customOptions,
                                                            ...ZIKR_OPTIONS,
                                                        ];
                                                        const q = searchQuery.trim().toLowerCase();
                                                        let filtered = q
                                                            ? allOptions.filter((o) =>
                                                                o.toLowerCase().includes(q)
                                                            )
                                                            : allOptions;
                                                        // ensure selected is visible
                                                        if (selected && !filtered.includes(selected)) {
                                                            filtered = [selected, ...filtered];
                                                        }
                                                        if (filtered.length === 0) {
                                                            return (
                                                                <div className="p-3 text-center text-sm text-primary/70">No results</div>
                                                            );
                                                        }
                                                        return filtered.map((o) => (
                                                            <button
                                                                key={o}
                                                                type="button"
                                                                className={`w-full text-left px-3 py-2 hover:bg-primary/5 transition flex items-center justify-between ${o === selected ? 'bg-primary/10' : ''}`}
                                                                onClick={() => {
                                                                    setSelected(o);
                                                                    setShowDropdown(false);
                                                                    setSearchQuery("");
                                                                }}
                                                            >
                                                                <span>{customOptions.includes(o) ? `★ ${o}` : o}</span>
                                                                {o === selected && <span className="text-primary font-bold">✓</span>}
                                                            </button>
                                                        ));
                                                    })()}
                                                </div>

                                                <div className="mt-2 flex justify-end">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-ghost gap-2"
                                                        onClick={() => {
                                                            setShowAddModal(true);
                                                            setShowDropdown(false);
                                                            setCustomName("");
                                                        }}
                                                    >
                                                        <FaPlus /> Add Your Own
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="label">
                                <span className="label-text mb-2 font-bold text-white">How many times</span>
                            </label>
                            <input
                                inputMode="numeric"
                                pattern="[0-9]*"
                                type="number"
                                min="1"
                                value={count}
                                onChange={(e) => setCount(e.target.value.replace(/[^0-9]/g, ""))}
                                className="input input-bordered w-full"
                                placeholder="Enter number"
                                aria-label="How many times"
                            />
                        </div>

                        <div className="flex items-end justify-end">
                            <button
                                className="btn btn-primary w-full sm:w-auto"
                                type="submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? (
                                    <AnimatedLooader className="inline-block" />
                                ) : (
                                    "Submit"
                                )}
                            </button>
                        </div>
                    </div>
                </form>


                {/* Zikr history list moved below to span full width */}
            </div>

            {/* Full-width Zikr history container */}
            <div className="w-full">
                <div className="mt-6 mb-14 p-2 sm:p-4">
                    <h3 className="text-xl font-bold mb-6 text-primary flex items-center justify-between">
                        <span className="flex items-center gap-2">
                            <span className="inline-block w-1 h-6 bg-primary rounded-full"></span>
                            Zikr History
                        </span>
                        {history.length > 0 && (
                            <button
                                className="btn btn-ghost btn-sm text-error border-2 border-error hover:bg-error hover:text-white transition-all duration-300 rounded-full"
                                aria-label="Clear History"
                                onClick={() => setShowClearHistoryConfirm(true)}
                            >
                                Delete History
                            </button>
                        )}
                    </h3>
                    {history.length === 0 ? (
                        <div className="text-center text-base text-primary/70 py-8">
                            No history yet. Register your zikr to see it here.
                        </div>
                    ) : (
                        <>
                            <div className="mb-6 flex justify-center">
                                <div className="relative inline-block">
                                    <div className="absolute inset-0 bg-gradient-to-r from-primary/30 via-primary/50 to-primary/30 rounded-2xl blur-xl"></div>
                                    <div className="relative bg-gradient-to-r from-primary/20 to-primary/30 backdrop-blur-sm px-8 py-4 rounded-2xl border-2 border-primary/40 shadow-xl">
                                        <div className="text-center">
                                            <div className="text-xs font-semibold text-primary/80 uppercase tracking-wider mb-1">Total Counts</div>
                                            <div className="text-4xl font-black text-primary">
                                                {history
                                                    .reduce(
                                                        (sum, item) => sum + Number(item.count),
                                                        0
                                                    )
                                                    .toLocaleString()}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="w-full bg-base-100/50 rounded-lg border border-primary/10 ">
                                <div className="w-full">
                                    <table className="table w-full text-primary">
                                        <thead>
                                            <tr className="bg-primary/10 border-b-2 border-primary/30">
                                                <th className="px-2 sm:px-4 py-3 text-primary font-bold text-left">Zikr Name</th>
                                                <th className="px-2 sm:px-4 py-3 text-primary font-bold text-center">Counts</th>
                                                <th className="px-2 sm:px-4 py-3 text-primary font-bold text-left">Date & Time</th>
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
                                                    className="hover:bg-primary/5 transition-colors duration-200 border-b border-primary/5"
                                                >
                                                    <td className="align-middle px-2 sm:px-4 py-3 font-medium">
                                                        <div className="break-words">{item.zikr}</div>
                                                    </td>
                                                    <td className="align-middle px-2 sm:px-4 py-3 text-center">
                                                        <span className="inline-block bg-primary/20 text-white font-bold px-2 sm:px-3 py-1 rounded-full text-sm sm:text-base">
                                                            {item.count
                                                                .toString()
                                                                .padStart(2, "0")}
                                                        </span>
                                                    </td>
                                                    <td className="align-middle px-2 sm:px-4 py-3 text-xs sm:text-sm opacity-90">
                                                        <div className="break-words">{item.date}<br className="sm:hidden" /><span className="hidden sm:inline"> </span>{item.time}</div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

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
                        </>
                    )}
                </div>
            </div>

            {/* Clear History confirmation modal */}
            {showClearHistoryConfirm && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className="modal-box text-center">
                            <h3 className="font-bold text-lg text-error">
                                Clear History
                            </h3>
                            <p className="py-4">
                                Are you sure you want to clear all Zikr history permanently?
                            </p>
                            <div className="modal-action justify-center">
                                <button
                                    className="btn btn-error"
                                    onClick={() => handleClearHistory()}
                                    disabled={isClearing}
                                >
                                    {isClearing ? (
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

            {/* Add Your Own modal */}
            {showAddModal && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
                    <div className="modal modal-open">
                        <div className="modal-box">
                            <h3 className="font-bold text-lg">Add Your Own</h3>
                            <p className="py-2">Enter a name for your custom Zikr</p>
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text font-bold">Name</span>
                                </label>
                                <input
                                    type="text"
                                    value={customName}
                                    onChange={(e) => setCustomName(e.target.value)}
                                    className="input input-bordered w-full"
                                    placeholder="Enter name"
                                    aria-label="Custom Zikr name"
                                />
                            </div>
                            <div className="modal-action">
                                <button
                                    className="btn btn-primary"
                                    onClick={() => {
                                        if (!customName || !customName.trim()) {
                                            toast.error("Please enter a name.");
                                            return;
                                        }
                                        const name = customName.trim();
                                        setCustomOptions((prev) => [
                                            name,
                                            ...prev.filter((p) => p !== name),
                                        ]);
                                        setSelected(name);
                                        setShowAddModal(false);
                                    }}
                                >
                                    Add
                                </button>
                                <button
                                    className="btn btn-ghost"
                                    onClick={() => {
                                        setShowAddModal(false);
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}


        </div>
    );
}


