"use client";
import React, { useState, useEffect, useRef } from "react";
import PageHeader from "../../components/PageHeader.client";
import axios from "axios";
import { useRouter } from "next/navigation";
import apiClient from "../../lib/apiClient";
import ClientPdfViewer from "../pdf-viewer/ClientPdfViewer";
import surahs from "./surahs.json";
import { Sun, Moon } from "lucide-react";

// Detect Tauri environment
const isTauri = process.env.NEXT_PUBLIC_TAURI_BUILD === "1";

// Base URL of deployed site for API calls when running inside Tauri (static build has no Next API)
const REMOTE_API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;

// Para/Surah PDFs bundled into the app (scripts/download-quran-pdfs.js) — work offline
const OFFLINE_PDF_BASE = "/quran-pdfs";

// Static Para (Juz) data: 1-30 with custom names and Arabic only (ruku removed)
const paraNames = [
    { name: "Alif Laam Meem", arabic: "ٱلۤمّ" },
    { name: "Sayaqool", arabic: "سَيَقُولُ" },
    { name: "Tilka’r Rusul", arabic: "تِلْكَ ٱلرُّسُلُ" },
    { name: "Lan Tanaaloo", arabic: "لَن تَنَالُواْ" },
    { name: "Wa’l Mohsanat", arabic: "وَٱلْمُحْصَنَاتُ" },
    { name: "Ya Ayyuha’lladhina Aamanu", arabic: "لَا يُحِبُّ ٱللهُ" },
    { name: "Wa Iza Sami‘u", arabic: "وَإِذَا سَمِعُواْ" },
    { name: "Wa Lau Annana", arabic: "وَلَوْ أَنَّنَا" },
    { name: "Qad Aflaha", arabic: "قَالَ ٱلْمَلَأُ" },
    { name: "Wa A‘lamu", arabic: "وَٱعْلَمُواْ" },
    { name: "Ya Ayyuha’lladhina Aamanu La Tattakhizu", arabic: "يتعذرون" },
    { name: "Wa Mamin Daabbah", arabic: "وَمَا مِن دَآبَّةٍ" },
    { name: "Wa Ma Ubrioo", arabic: "وَمَآ أُبَرِّئُ" },
    { name: "Rubama", arabic: "رُّبَمَا" },
    { name: "Subhanalladhi", arabic: "سُبْحَٰنَ ٱلَّذِى" },
    { name: "Qala Alam", arabic: "قَالَ أَلَمْ" },
    { name: "Iqtarabat", arabic: "ٱقْتَرَبَتْ" },
    { name: "Qadd Aflaha", arabic: "قَدْ أَفْلَحَ" },
    { name: "Wa Qala’lladhina La Yarjuna", arabic: "وَقَالَ ٱلَّذِينَ " },
    { name: "A‘mman Khalaq", arabic: "أَمَّنْ خَلَقَ" },
    { name: "Utlu Ma Oohiya", arabic: "ٱتْلُ مَآ أُوحِىَ" },
    { name: "Wa Manyaqnut", arabic: "وَمَن يَقْنُتْ" },
    { name: "Wa Mali", arabic: "وَمَا لِىَ" },
    { name: "Faman Azlam", arabic: "فَمَنْ أَظْلَمُ" },
    { name: "Elahe Yuruddu", arabic: "إِلَيْهِ يُرَدُّ" },
    { name: "Ha’a Meem", arabic: "حم" },
    { name: "Qala Fama Khatbukum", arabic: "قَالَ فَمَا خَطْبُكُم" },
    { name: "Qadd Sami‘a’llahu", arabic: "قَدْ سَمِعَ ٱللَّهُ" },
    { name: "Tabarakalladhi", arabic: "تَبَارَكَ ٱلَّذِى" },
    { name: "‘Amma Yatasa’aloon", arabic: "عَمَّ " },
];

const paras = paraNames.map((p, i) => ({
    number: i + 1,
    name: p.name,
    arabic: p.arabic,
}));

// One shared request: React Strict Mode (dev) runs the effect twice, and
// re-opening the page shouldn't refetch either. Cleared on failure so it retries.
let paraPromise = null;
function getPara() {
    paraPromise ??= apiClient
        .get("/api/api-quran")
        .then(({ data }) => data.files)
        .catch((err) => {
            paraPromise = null;
            throw new Error(err?.message || "Failed to fetch para files");
        });
    return paraPromise;
}

async function getSurahPdf(surahName) {
    try {
        const { data } = await apiClient.get("/api/api-quran", {
            params: { surah: surahName },
        });
        return data.fileUrl;
    } catch (err) {
        throw new Error(err?.message || "Failed to fetch surah PDF");
    }
}

// Kanzul helper removed — use server API to resolve file and debug access

// First page revealed when a book's cover swings open: gilt frame, title cartouche, bismillah, text lines.
function BookPage({ title, loading = false }) {
    return (
        <span className="para-book-pages" aria-hidden="true">
            <span className="para-book-page">
                <span className="para-book-page-head" dir="rtl">{title}</span>
                <span className="para-book-bismillah" dir="rtl">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</span>
                <span className="para-book-lines" />
                {loading && <span className="loading loading-spinner loading-sm text-primary para-book-spinner" />}
            </span>
        </span>
    );
}

export default function Page() {
    const [search, setSearch] = useState("");
    const [view, setView] = useState("para"); // "para" is now default
    const [files, setFiles] = useState([]); // store API files
    const [showReader, setShowReader] = useState(false);
    const [currentPara, setCurrentPara] = useState(null);
    const [currentTitle, setCurrentTitle] = useState("");
    const [readerUrl, setReaderUrl] = useState("");
    const [zoom, setZoom] = useState(1);
    const [currentObjectUrl, setCurrentObjectUrl] = useState(null);
    const [kanzulLoading, setKanzulLoading] = useState(false);
    const [isLight, setIsLight] = useState(false);
    const [openingPara, setOpeningPara] = useState(null); // book whose cover is open (stays open while reading)
    const [readerOrigin, setReaderOrigin] = useState("50% 50%"); // reader grows out of the tapped book
    const [snapBooks, setSnapBooks] = useState(false); // close the book instantly when the reader closes
    const router = useRouter();

    // Theme note: allow user to record how many para they completed
    const [noteText, setNoteText] = useState("");
    const [completedPara, setCompletedPara] = useState("");
    const [noteSavedAt, setNoteSavedAt] = useState(null);
    const [noteHistory, setNoteHistory] = useState([]);

    // reader closed → shut the open book with no animation (it shouldn't visibly close)
    useEffect(() => {
        if (showReader || !openingPara) return;
        setSnapBooks(true);
        setOpeningPara(null);
        const id = setTimeout(() => setSnapBooks(false), 60);
        return () => clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showReader]);

    // tap a book: cover swings open, then the reader/loader grows out of its first page
    const openBook = (e, key, open) => {
        if (openingPara || kanzulLoading) return;
        const r = e.currentTarget.getBoundingClientRect();
        setReaderOrigin(`${Math.round(r.left + r.width * 0.55)}px ${Math.round(r.top + r.height / 2)}px`);
        setOpeningPara(key);
        setTimeout(async () => {
            let ok = false;
            try { ok = await open(); } catch { /* handled inside open() */ }
            if (!ok) setOpeningPara(null);
        }, 650);
    };

    // warm pdf.js while the user browses, so opening a book doesn't wait on parsing it
    useEffect(() => {
        const id = setTimeout(() => import(/* webpackIgnore: true */ "/pdfjs/pdf.min.mjs").catch(() => {}), 1500);
        return () => clearTimeout(id);
    }, []);

    useEffect(() => {
        try {
            const raw = localStorage.getItem("theme_note");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed) {
                    setNoteText(parsed.text || "");
                    setCompletedPara(parsed.completedPara || "");
                    setNoteSavedAt(parsed.savedAt || null);
                }
            }
            const rawHist = localStorage.getItem("theme_note_history");
            if (rawHist) {
                try {
                    const parsedHist = JSON.parse(rawHist);
                    if (Array.isArray(parsedHist) && parsedHist.length > 0) setNoteHistory([parsedHist[0]]);
                    else if (parsedHist && typeof parsedHist === 'object') setNoteHistory([parsedHist]);
                } catch (e) {
                    // ignore
                }
            }
        } catch (e) {
            // ignore
        }
    }, []);

    const saveThemeNote = () => {
        try {
            const payload = {
                text: noteText,
                completedPara: completedPara,
                savedAt: Date.now(),
            };
            localStorage.setItem("theme_note", JSON.stringify(payload));
            setNoteSavedAt(payload.savedAt);
            // keep only single latest history entry (overwrite)
            const newEntry = { text: noteText, savedAt: payload.savedAt };
            const newHist = [newEntry];
            try {
                localStorage.setItem("theme_note_history", JSON.stringify(newHist));
            } catch (e) {
                // ignore
            }
            setNoteHistory(newHist);
            setNoteText("");
            console.log("Theme note saved", payload);
        } catch (e) {
            console.error("Failed to save theme note", e);
            alert("Failed to save note");
        }
    };

    const clearThemeNote = () => {
        try {
            localStorage.removeItem("theme_note");
            localStorage.removeItem("theme_note_history");
        } catch (e) {
            // ignore
        }
        setNoteText("");
        setNoteHistory([]);
        setNoteSavedAt(null);
    };

    // keyboard handlers for reader modal + lock body scroll while open
    useEffect(() => {
        if (!showReader) return;
        const onKey = (e) => {
            if (e.key === "Escape") closeReader();
        };
        window.addEventListener("keydown", onKey);
        setIsLight(document.documentElement.dataset.theme === "rh-light");
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        // mark body so global CSS can hide fixed bottom nav
        document.body.classList.add("bottom-nav-hidden");
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = prevOverflow;
            document.body.classList.remove("bottom-nav-hidden");
        };
    }, [showReader]);

    // revoke any created object URL when reader closes
    useEffect(() => {
        if (showReader) return;
        if (currentObjectUrl) {
            try {
                URL.revokeObjectURL(currentObjectUrl);
            } catch (e) {
                // ignore
            }
            setCurrentObjectUrl(null);
        }
    }, [showReader, currentObjectUrl]);

    // Open reader modal for a surah
    const openSurahReader = async (surah) => {
        try {
            const proxied = isTauri
                ? `${OFFLINE_PDF_BASE}/surah-${surah.number}.pdf`
                : `/api/pdf-proxy?url=${encodeURIComponent(await getSurahPdf(surah.name))}`;

            setZoom(1);
            setCurrentPara(surah.number);
            setCurrentTitle(`${surah.number}. ${surah.name}`);
            setReaderUrl(proxied);
            setShowReader(true);
        } catch (error) {
            console.error("Error opening surah:", error);
            alert(`Error loading surah PDF: ${error.message || 'Unknown error'}. Please check your connection.`);
        }
    };

    // TopNav owns the theme (saved choice + animation); ask it to flip.
    const toggleTheme = (e) => {
        window.dispatchEvent(new CustomEvent("rh-toggle-theme", { detail: e.currentTarget }));
        setIsLight((v) => !v);
    };

    // The reader is a modal, not a route. Give it its own history entry so the
    // Android back button / back gesture closes it instead of leaving /quran.
    const readerHistoryRef = useRef(false);
    useEffect(() => {
        if (!showReader) return;
        if (!readerHistoryRef.current) {
            window.history.pushState(null, "", window.location.href);
            readerHistoryRef.current = true;
        }
        const onPop = () => {
            readerHistoryRef.current = false;
            setShowReader(false);
            setZoom(1);
        };
        window.addEventListener("popstate", onPop);
        return () => window.removeEventListener("popstate", onPop);
    }, [showReader]);

    // Close button / Escape: pop our entry (→ onPop closes the reader)
    const closeReader = () => {
        if (readerHistoryRef.current) window.history.back();
        else {
            setShowReader(false);
            setZoom(1);
        }
    };

    const isKanzul = (currentTitle || "").toLowerCase().includes("kanzul");

    const zoomStep = 0.25;
    const zoomMin = 0.5;
    const zoomMax = 3.0;
    const increaseZoom = () => setZoom(z => Math.min(zoomMax, +(z + zoomStep).toFixed(2)));
    const decreaseZoom = () => setZoom(z => Math.max(zoomMin, +(z - zoomStep).toFixed(2)));

    const openReader = (p) => {
        let url = `${OFFLINE_PDF_BASE}/para-${p.number}.pdf`;
        if (!isTauri) {
            const file = files.find((f) => f.id === p.number);
            if (!file) {
                console.error('Para file not found:', p.number);
                return false;
            }
            url = `/api/pdf-proxy?url=${encodeURIComponent(file.fileUrl)}`;
        }
        setZoom(1);
        setCurrentPara(p.number);
        setCurrentTitle(`Para ${p.number}`);
        setReaderUrl(url);
        setShowReader(true);
        return true;
    };

    const openKanzul = async () => {
        setKanzulLoading(true);
        try {
            const storageKey = `kanzul_imaan_pdf`;
            const saved = localStorage.getItem(storageKey);

            if (saved) {
                try {
                    const parsed = JSON.parse(saved);
                    if (parsed && parsed.type === "base64" && parsed.data) {
                        const byteCharacters = atob(parsed.data.split(",")[1] || parsed.data);
                        const byteNumbers = new Array(byteCharacters.length);
                        for (let i = 0; i < byteCharacters.length; i++) {
                            byteNumbers[i] = byteCharacters.charCodeAt(i);
                        }
                        const byteArray = new Uint8Array(byteNumbers);
                        const blob = new Blob([byteArray], { type: "application/pdf" });
                        const objUrl = URL.createObjectURL(blob);
                        setCurrentObjectUrl(objUrl);
                        setZoom(1);
                        setCurrentTitle('Kanzul Imaan');
                        setReaderUrl(objUrl);
                        setShowReader(true);
                        return true;
                    }
                } catch (e) {
                    console.warn("Failed to parse saved Kanzul Imaan PDF", e);
                }
            }

            const apiUrl = isTauri
                ? `${REMOTE_API_BASE}/api/kanzul`
                : '/api/kanzul';
            const { data } = await axios.get(apiUrl);
            const rawFileUrl = data.fileUrl || data.publicUrl || data.signedUrl || data.fallback;
            if (!rawFileUrl) throw new Error('No file URL returned from server');

            const proxied = isTauri
                ? `${REMOTE_API_BASE}/api/pdf-proxy?url=${encodeURIComponent(rawFileUrl)}`
                : `/api/pdf-proxy?url=${encodeURIComponent(rawFileUrl)}`;

            setZoom(1);
            setCurrentTitle('Kanzul Imaan');
            setReaderUrl(proxied);
            setShowReader(true);
            return true;
        } catch (err) {
            console.error('Failed to open Kanzul Imaan', err);
            alert(err.message || 'Failed to open Kanzul Imaan PDF');
            return false;
        } finally {
            setKanzulLoading(false);
        }
    };

    useEffect(() => {
        if (isTauri) return; // app uses bundled PDFs, no API needed
        getPara()
            .then((files) => {
                setFiles(files || []);
            })
            .catch((err) => {
                console.error("Error fetching para files:", err);
            });
    }, []);

    const filteredSurahs = surahs.filter(
        (s) =>
            s.name.toLowerCase().includes(search.toLowerCase()) ||
            s.arabic.includes(search) ||
            String(s.number) === search
    );
    const filteredParas = paras.filter(
        (p) =>
            p.name.toLowerCase().includes(search.toLowerCase()) ||
            p.arabic.includes(search) ||
            String(p.number) === search
    );

    return (
        <section className="flex flex-col items-center justify-center min-h-[70vh] px-4 pb-20 animate-fade-in bg-base-100 light:bg-[#f3f4f1]">
            <PageHeader title="Quran Sharif" onBack={() => router.push("/")} className="self-stretch max-w-4xl w-full mx-auto mt-2" />
            <div className="p-4 max-w-4xl w-full text-base-content pl-4 mx-auto">

                {/* Toggle buttons for Surah/Para/Kanzul Imaan */}
                {/* Theme Note moved to bottom; kept state and save handler only */}
                <div className="flex gap-2 mb-4">

                    <button
                        className={`btn btn-xxl ${view === "para" ? "btn-primary" : "btn-ghost"
                            }`}
                        onClick={() => setView("para")}
                    >
                        Para (Juz)
                    </button>
                    <button
                        className={`btn btn-xxl ${view === "surah" ? "btn-primary" : "btn-ghost"
                            }`}
                        onClick={() => setView("surah")}
                    >
                        Surah
                    </button>
                    <button
                        className={`btn btn-xxl ${view === "kanzul" ? "btn-primary" : "btn-ghost"}`}
                        onClick={() => setView("kanzul")}
                    >
                        Kanzul Imaan
                    </button>
                </div>
                <h1 className="rh-heading text-primary text-xl font-bold mb-4">Reminder Note</h1>

                <div className="mt-6 w-full">
                    <textarea
                        placeholder="Maine Aaj Kaha tak padh liya ..."
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        className="w-full textarea textarea-bordered light:bg-white"
                        rows={3}
                        style={{ resize: "vertical" }}
                    />
                    <div className="flex items-center justify-end mt-2 gap-2">
                        <button className="btn btn-primary" onClick={saveThemeNote}>
                            Save
                        </button>
                        <button className="btn btn-secondary" onClick={clearThemeNote}>
                            Clear
                        </button>
                    </div>
                    {/* History rows: show recent saves (most recent first) */}

                    <div className="mt-3 space-y-2">
                        {noteHistory.length === 0 ? (
                            <div className="text-sm text-base-content/60 mb-3">No notes yet.</div>
                        ) : (
                            noteHistory.map((h, idx) => (
                                <div key={h.savedAt || idx} className="p-3 bg-base-100 border border-info rounded-md mb-3 light:bg-white">
                                    <div className="text-xs text-base-content/60">{new Date(h.savedAt).toLocaleString()}</div>
                                    <div className="text-sm mt-1 text-white light:text-base-content font-bold">{h.text}</div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
                <div
                    className={
                        (view === "para"
                            ? "grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5"
                            : "grid grid-cols-1 sm:grid-cols-2 gap-3") + (snapBooks ? " para-books-snap" : "")
                    }
                >
                    {view === "surah" ? (
                        filteredSurahs.map((s) => (
                            <div
                                key={s.number}
                                className="neumorph-card flex flex-col items-center transition hover:scale-105 active:scale-95 hover:shadow-lg active:shadow-md cursor-pointer bg-base-100 border border-primary light:bg-white light:border-primary/40 light:shadow-[0_6px_18px_rgba(15,23,42,0.07)]"
                                style={{
                                    minHeight: 140,
                                    height: 140,
                                    maxHeight: 140,
                                    minWidth: 0,
                                    width: "100%",
                                    borderRadius: 12,
                                    position: "relative",
                                    padding: 12,
                                }}
                                onClick={() => openSurahReader(s)}
                            >
                                <div className="w-full flex justify-end items-start">
                                    <span className="text-xs text-primary" style={{ fontFamily: "serif" }}>
                                        ◤
                                    </span>
                                </div>
                                <span className="text-2xl mb-1 mt-2 text-center" style={{ fontWeight: 600 }}>
                                    {s.arabic}
                                </span>
                                <span className="text-lg text-white light:text-base-content font-bold text-center w-full truncate mt-2">{s.name}</span>
                                <div className="w-full flex justify-end items-end mt-auto">
                                    <span className="text-xs text-primary" style={{ fontFamily: "serif" }}>
                                        ◢
                                    </span>
                                </div>
                            </div>
                        ))
                    ) : view === "para" ? (
                        filteredParas.map((p) => {
                            return (
                                <button
                                    type="button"
                                    key={p.number}
                                    className={"para-book" + (openingPara === p.number ? " is-opening" : "")}
                                    aria-label={`Para ${p.number}`}
                                    onClick={(e) => openBook(e, p.number, () => openReader(p))}
                                >
                                    <BookPage title={p.arabic} />
                                    <span className="para-book-cover">
                                        <span className="para-book-inside" aria-hidden="true" />
                                        <span className="para-book-num">{p.number}</span>
                                        <span className="para-book-title" dir="rtl">{p.arabic}</span>
                                        <span className="para-book-name">{p.name}</span>
                                    </span>
                                </button>
                            );
                        })
                    ) : (
                        <div className="col-span-2 sm:col-span-4 flex justify-center pt-2">
                            <button
                                type="button"
                                className={"para-book para-book-lg" + (openingPara === "kanzul" ? " is-opening" : "")}
                                aria-label="Open Kanzul Imaan"
                                onClick={(e) => openBook(e, "kanzul", openKanzul)}
                            >
                                <BookPage title="کنز الایمان" loading={kanzulLoading} />
                                <span className="para-book-cover">
                                    <span className="para-book-inside" aria-hidden="true" />
                                    <span className="para-book-title" dir="rtl">کنز الایمان</span>
                                    <span className="para-book-label">KANZUL IMAAN</span>
                                </span>
                            </button>
                        </div>
                    )}
                    {(view === "surah" && filteredSurahs.length === 0) ||
                        (view === "para" && filteredParas.length === 0) ? (
                        <div className="col-span-2 sm:col-span-4 text-center text-base-content/60">
                            No {view === "surah" ? "Surah" : "Para"} found.
                        </div>
                    ) : null}
                </div>
                {/* Theme Note (bottom) - plain responsive textbox with Save */}

                {/* In-app full-window reader modal (mobile/tablet/web responsive) */}
                {showReader && (
                    <div className="fixed inset-0 z-[120] bg-base-100 light:bg-[#faf6ea] rh-reader-in" style={{ transformOrigin: readerOrigin }}>
                        <div className="flex flex-col h-screen w-screen">
                            <header className="flex items-center justify-between px-3 pb-3 bg-base-100 light:bg-[#faf6ea] border-b border-primary/20 light:border-black/10" style={{ paddingTop: "max(2.75rem, calc(env(safe-area-inset-top, 0px) + 0.75rem))" }}>
                                <div className="flex-1 min-w-0 mr-3">
                                    <span className="rh-heading text-primary font-bold text-lg leading-snug block truncate">
                                        {currentTitle || `Para ${currentPara ?? 2}`}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                    <button
                                        className="btn btn-sm btn-circle btn-ghost border border-primary/40 light:border-base-content/20"
                                        onClick={toggleTheme}
                                        aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
                                    >
                                        {isLight ? <Moon className="w-4 h-4 text-base-content" /> : <Sun className="w-4 h-4 text-yellow-400" />}
                                    </button>
                                    <button className="btn btn-sm btn-circle btn-outline btn-primary" onClick={decreaseZoom} aria-label="Zoom out">−</button>
                                    <div className="text-sm font-semibold text-base-content/80 min-w-[40px] text-center tabular-nums">{Math.round(zoom * 100)}%</div>
                                    <button className="btn btn-sm btn-circle btn-outline btn-primary" onClick={increaseZoom} aria-label="Zoom in">+</button>
                                    <button
                                        className="btn btn-sm btn-secondary rounded-full"
                                        onClick={closeReader}
                                    >
                                        Close
                                    </button>
                                </div>
                            </header>
                            <main className="relative flex-1 min-h-0" style={{ overflow: 'hidden' }}>
                                <ClientPdfViewer file={readerUrl} zoom={zoom} />
                            </main>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}