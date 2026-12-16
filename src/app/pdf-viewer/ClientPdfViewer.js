"use client";
import React, { useEffect, useState, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import QuranLoader from "../../components/QuranLoader";

// Render a PDF page and keep only its ink: paper → transparent, ink → opaque.
// The result is used as a CSS mask over the theme text colour, so the page
// looks like an app screen and follows dark/light mode with no re-render.
async function renderInkMask(page) {
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    await page.render({ canvasContext: ctx, viewport }).promise;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        // luminance ≥ 235 (paper) → clear, ≤ 60 (ink) → solid, smooth in between
        d[i + 3] = Math.max(0, Math.min(255, ((235 - l) * 255) / 175));
        d[i] = d[i + 1] = d[i + 2] = 0;
    }
    ctx.putImageData(img, 0, 0);
    // toBlob encodes off the main thread and yields a short blob: URL. A multi-MB
    // data: URL froze the WebView (sync encode + huge style strings on every re-render).
    const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    canvas.width = canvas.height = 0; // free the backing store now
    return URL.createObjectURL(blob);
}

// Para/Surah PDFs are small and bundled → render every page up front.
// ponytail: above this, pages render on scroll so a big PDF can't run the WebView out of memory.
const EAGER_MAX_PAGES = 120;

export default function ClientPdfViewer({ file: fileProp, zoom = 1 }) {
    const router = useRouter();
    const searchParams = useSearchParams?.();
    const paramFile = searchParams ? searchParams.get("file") : null;
    const paramTitle = searchParams ? searchParams.get("title") : null;
    const file = fileProp || paramFile || "";
    const isStandalone = !fileProp;
    const title =
        paramTitle ||
        (file
            ? file.split("/").pop().replace(/\.pdf$/i, "").replace(/[-_]/g, " ")
            : "PDF Viewer");

    const [loading, setLoading] = useState(true);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [currentPage, setCurrentPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [err, setErr] = useState(null);
    const [url, setUrl] = useState("");
    const [pages, setPages] = useState([]);
    const [pdfDoc, setPdfDoc] = useState(null);
    const [renderedPages, setRenderedPages] = useState(new Set());
    const [retryKey, setRetryKey] = useState(0);

    const observerRef = useRef(null);
    const pageRefsRef = useRef({});
    const renderedPagesRef = useRef(new Set());
    const scrollContainerRef = useRef(null);
    const blobUrlsRef = useRef([]); // page masks, revoked when the PDF changes / viewer closes
    const mask = async (page) => {
        const u = await renderInkMask(page);
        blobUrlsRef.current.push(u);
        return u;
    };

    // Re-center horizontal scroll whenever zoom changes so
    // the page stays in the middle, not shifted to the right.
    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        const id = setTimeout(() => {
            if (!scrollContainerRef.current) return;
            const { scrollWidth, clientWidth } = scrollContainerRef.current;
            if (scrollWidth > clientWidth) {
                scrollContainerRef.current.scrollLeft = (scrollWidth - clientWidth) / 2;
            }
        }, 30); // wait one paint for layout to settle
        return () => clearTimeout(id);
    }, [zoom]);

    // ── PDF URL setup ──────────────────────────────────────────────────────────
    useEffect(() => {
        setErr(null);
        setLoading(true);
        setLoadingProgress(0);
        setCurrentPage(0);
        setTotalPages(0);
        if (!file) { setUrl(""); setLoading(false); return; }
        setUrl(file);
    }, [file]);

    // ── PDF loading & rendering ────────────────────────────────────────────────
    useEffect(() => {
        if (!url) return;
        let cancelled = false;

        async function loadPdf() {
            setErr(null);
            setLoading(true);
            setLoadingProgress(0);
            setPages([]);
            setRenderedPages(new Set());

            try {
                const pdfjsPath = "/pdfjs/pdf.min.mjs";
                const workerPath = "/pdfjs/pdf.worker.min.mjs";

                let pdfjsLib;
                try {
                    const mod = await import(/* webpackIgnore: true */ pdfjsPath);
                    pdfjsLib = mod.default || mod;
                } catch {
                    throw new Error("Failed to load PDF library. Please try again.");
                }
                if (pdfjsLib.GlobalWorkerOptions) {
                    pdfjsLib.GlobalWorkerOptions.workerSrc = workerPath;
                }
                if (cancelled) return;
                setLoadingProgress(5);

                // Real progress: read the file in chunks (5% → 60%)
                const resp = await fetch(url, {
                    method: "GET",
                    credentials: "same-origin",
                    mode: "cors",
                });
                if (!resp.ok)
                    throw new Error(`Failed to fetch PDF: ${resp.status} ${resp.statusText}`);
                const size = Number(resp.headers.get("content-length")) || 0;
                let data;
                if (resp.body && size) {
                    const reader = resp.body.getReader();
                    const chunks = [];
                    let got = 0;
                    for (;;) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        if (cancelled) { reader.cancel(); return; }
                        chunks.push(value);
                        got += value.length;
                        setLoadingProgress(5 + Math.round(Math.min(1, got / size) * 55));
                    }
                    data = new Uint8Array(got);
                    let off = 0;
                    for (const c of chunks) { data.set(c, off); off += c.length; }
                } else {
                    data = new Uint8Array(await resp.arrayBuffer()); // no size → can't track
                }
                if (cancelled) return;
                setLoadingProgress(60);

                const pdf = await pdfjsLib.getDocument({ data }).promise;
                if (cancelled) return;
                setLoadingProgress(65);

                const totalPagesCount = pdf.numPages;
                setTotalPages(totalPagesCount);
                setPdfDoc(pdf);
                pageRefsRef.current = {};

                const pageArray = new Array(totalPagesCount).fill(null);
                const done = new Set();
                const renderInto = async (i) => {
                    try {
                        pageArray[i - 1] = await mask(await pdf.getPage(i));
                        done.add(i);
                    } catch (pe) {
                        console.error(`Error rendering page ${i}:`, pe);
                    }
                };

                // Loader stays until the first 2 pages are drawn (65% → 100%)
                const initialCount = Math.min(totalPagesCount, 2);
                for (let i = 1; i <= initialCount; i++) {
                    setCurrentPage(i);
                    await renderInto(i);
                    if (cancelled) return;
                    setLoadingProgress(65 + Math.round((i / initialCount) * 35));
                }
                setPages([...pageArray]);
                setRenderedPages(new Set(done));
                renderedPagesRef.current = done;
                setLoading(false);

                // Then draw every remaining page right away (file is already in
                // memory). Huge PDFs (Kanzul Imaan) stay lazy via the observer below.
                if (totalPagesCount <= EAGER_MAX_PAGES) {
                    for (let i = initialCount + 1; i <= totalPagesCount; i++) {
                        await new Promise((r) => setTimeout(r, 30)); // let taps/scroll through between pages
                        if (cancelled) return;
                        await renderInto(i);
                        if (cancelled) return;
                        setPages([...pageArray]);
                    }
                    setRenderedPages(new Set(done));
                }
            } catch (e) {
                console.error("PDF render error:", e);
                setErr(e.message || String(e));
            } finally {
                setLoading(false);
            }
        }

        loadPdf();
        return () => {
            cancelled = true;
            blobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
            blobUrlsRef.current = [];
        };
    }, [url, retryKey]);

    // ── Lazy page rendering ────────────────────────────────────────────────────
    const renderPage = useCallback(
        async (pageNum) => {
            if (!pdfDoc || renderedPagesRef.current.has(pageNum)) return;
            try {
                const dataUrl = await mask(await pdfDoc.getPage(pageNum));
                setPages((prev) => {
                    const n = [...prev];
                    n[pageNum - 1] = dataUrl;
                    return n;
                });
                setRenderedPages((prev) => {
                    const next = new Set(prev);
                    next.add(pageNum);
                    renderedPagesRef.current = next;
                    return next;
                });
            } catch (e) {
                console.error(`Error rendering page ${pageNum}:`, e);
            }
        },
        [pdfDoc]
    );

    // ── Intersection observer for lazy loading ─────────────────────────────────
    useEffect(() => {
        if (!pdfDoc || totalPages <= EAGER_MAX_PAGES) return;
        observerRef.current = new IntersectionObserver(
            (entries) =>
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const pageNum = parseInt(entry.target.dataset.page);
                        renderPage(pageNum);
                        setCurrentPage(pageNum);
                    }
                }),
            { rootMargin: "500px" }
        );
        return () => { observerRef.current?.disconnect(); observerRef.current = null; };
    }, [pdfDoc, totalPages, renderPage]);

    useEffect(() => {
        if (!observerRef.current) return;
        Object.values(pageRefsRef.current).forEach(
            (el) => el && observerRef.current.observe(el)
        );
    }, [pages, totalPages]);

    // ── Render ─────────────────────────────────────────────────────────────────
    if (!file) {
        return (
            <div className="p-6 text-center text-base-content/60">
                No file specified.
            </div>
        );
    }

    // zoom is applied as image width so layout reflows naturally — no page overlap.
    // On web/tablet the page is capped at a book-like width instead of stretching edge to edge.
    const PAGE_MAX = 820;
    const isZoomed = zoom > 1.01;
    const imageWidth = `min(${Math.min(zoom, 1) * 100}%, ${Math.round(PAGE_MAX * zoom)}px)`;
    const scrollWidth = `min(${Math.round(zoom * 100)}%, ${Math.round(PAGE_MAX * zoom)}px)`;

    return (
        <div
            className="bg-base-100 light:bg-[#faf6ea]"
            style={{
                width: "100%",
                height: isStandalone ? "100svh" : "100%",
                display: "flex",
                flexDirection: "column",
            }}
        >
            {/* Standalone header (when opened as a full /pdf-viewer page) */}
            {isStandalone && (
                <header
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 16px",
                        background: "inherit",
                        borderBottom: "1px solid color-mix(in oklab, var(--color-primary) 20%, transparent)",
                        position: "sticky",
                        top: 0,
                        zIndex: 10,
                        flexShrink: 0,
                    }}
                >
                    <span
                        className="text-primary"
                        style={{
                            fontWeight: 600,
                            fontSize: 17,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            marginRight: 8,
                        }}
                    >
                        {title}
                    </span>
                    <button
                        className="btn btn-sm btn-secondary"
                        style={{ flexShrink: 0 }}
                        onClick={() => router.back()}
                        aria-label="Go back"
                    >
                        Close
                    </button>
                </header>
            )}

            <QuranLoader
                isVisible={loading}
                progress={loadingProgress}
                title={
                    loadingProgress < 60
                        ? "Loading Quran PDF..."
                        : loadingProgress < 65
                        ? "Preparing Document..."
                        : "Rendering Pages..."
                }
                subtitle={
                    loadingProgress < 60
                        ? "Please wait while we fetch the PDF file"
                        : loadingProgress < 65
                        ? "Processing the document for viewing"
                        : totalPages > 0
                        ? `Rendering page ${currentPage} of ${totalPages}`
                        : "Preparing pages for rendering..."
                }
            />

            {err ? (
                <div style={{ padding: 24, textAlign: "center" }}>
                    <div className="text-error" style={{ marginBottom: 16 }}>
                        <p style={{ fontWeight: 600, marginBottom: 8 }}>
                            Unable to display PDF
                        </p>
                        <p style={{ fontSize: 14 }}>{err}</p>
                    </div>
                    <button
                        className="btn btn-primary"
                        onClick={() => setRetryKey((k) => k + 1)}
                    >
                        Retry
                    </button>
                </div>
            ) : (
                <div
                    ref={scrollContainerRef}
                    style={{
                        flex: 1,
                        minHeight: 0,
                        overflowX: isZoomed ? "auto" : "hidden",
                        overflowY: "auto",
                        WebkitOverflowScrolling: "touch",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            padding: "8px 0 24px",
                            minWidth: isZoomed ? scrollWidth : "100%",
                        }}
                    >
                        {pages.map((dataUrl, idx) => (
                            <div
                                key={idx}
                                ref={(el) => (pageRefsRef.current[idx] = el)}
                                data-page={idx + 1}
                                className="border-b border-primary/15 light:border-black/10 last:border-b-0"
                                style={{
                                    width: "100%",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    padding: "12px 0",
                                    minHeight: dataUrl ? "auto" : "100vh",
                                }}
                            >
                                {dataUrl ? (
                                    // ink mask painted in the theme text colour; the hidden
                                    // <img> only gives the box its height
                                    <div
                                        className="bg-white light:bg-[#111]"
                                        style={{
                                            // width drives zoom — layout reflows so pages never overlap
                                            width: imageWidth,
                                            WebkitMaskImage: `url("${dataUrl}")`,
                                            maskImage: `url("${dataUrl}")`,
                                            WebkitMaskSize: "100% 100%",
                                            maskSize: "100% 100%",
                                        }}
                                    >
                                        <img
                                            src={dataUrl}
                                            alt={`page-${idx + 1}`}
                                            style={{ width: "100%", height: "auto", display: "block", opacity: 0 }}
                                            draggable={false}
                                        />
                                    </div>
                                ) : (
                                    <div className="text-base-content/40" style={{ padding: 24 }}>
                                        Page {idx + 1}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}