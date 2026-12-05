"use client";

import { useEffect, useState, useRef } from "react";
import { FaAngleLeft } from "react-icons/fa";
import { useRouter } from "next/navigation";
import { useNoticeContext } from "../../context/NoticeContext";

export default function NoticeFeed() {
    const { images: contextImages, loading, error, fetchAll } = useNoticeContext();
    const router = useRouter();

    useEffect(() => {
        // ALWAYS fetch forces upon entering this page (real-time updates)
        async function fetchNotices() {
            try {
                const data = await fetchAll({ force: true });
                const total = Array.isArray(data) ? data.length : data ? 1 : 0;
                localStorage.setItem("notice_last_seen_count", String(total));
                sessionStorage.removeItem("notice_total_cache");
            } catch (e) {
                // ignore
            }
        }
        fetchNotices();
    }, [fetchAll]);

    // Show newest images first based on context items
    const images = Array.isArray(contextImages) ? contextImages.slice().reverse() : [];

    return (
        <div className="min-h-screen relative flex flex-col items-center bg-base-200 pt-6 pb-24">
            <div className="w-full max-w-xs mx-auto">
                <div className="mb-8 flex items-center gap-4">
                    <button
                        className="flex items-center gap-2 text-lg text-primary hover:text-emerald-600 font-semibold"
                        onClick={() => router.push("/")}
                        aria-label="Back to Home"
                    >
                        <FaAngleLeft /> Back
                    </button>

                    <h1 className="text-3xl md:text-4xl font-bold rh-heading ml-2 text-left">
                        Aelaan
                    </h1>
                </div>
            </div>
            <div className="w-full max-w-xs mx-auto space-y-6 pb-4">
                {error && (
                    <div className="text-sm text-error p-3">Error: {error}</div>
                )}

                {loading ? (
                    <div className="flex flex-col items-center justify-center min-h-[50vh]">
                        <span className="loading loading-spinner loading-lg text-primary"></span>
                        <span className="mt-2 text-primary font-semibold">
                            Loading Elaan...
                        </span>
                    </div>
                ) : (
                    images.map((img, idx) => (
                        <div
                            key={idx}
                            className="w-full rounded-2xl shadow-lg bg-base-100 overflow-hidden flex flex-col border-4 border-primary"
                            style={{ aspectRatio: "9/16", maxWidth: 360 }}
                        >
                            <div
                                className="relative w-full h-0 flex items-center justify-center bg-base-100"
                                style={{ paddingBottom: "177.77%" }}
                            >
                                <img
                                    src={img.imageSrc}
                                    alt={img.imageName}
                                    className="object-contain w-full h-full"
                                    style={{
                                        position: "absolute",
                                        top: 0,
                                        left: 0,
                                    }}
                                />
                            </div>
                            <div className="p-3 flex flex-col gap-1">
                                <span className="font-semibold text-base-content">
                                    {img.imageName}
                                </span>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
