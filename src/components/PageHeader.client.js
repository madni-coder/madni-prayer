"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

// 3D "< Back" pill. Without in-app history (deep link / cold start) it goes home,
// since router.back() would do nothing in the Tauri WebView.
export function BackButton({ onClick, className = "" }) {
    const router = useRouter();
    const goBack = () => {
        if (onClick) return onClick();
        if (window.history.length > 1) router.back();
        else router.push("/");
    };
    return (
        <button type="button" onClick={goBack} aria-label="Go back" className={`rh-back ${className}`}>
            <span className="rh-back-icon">
                <ChevronLeft className="w-5 h-5" strokeWidth={3} />
            </span>
            <span className="rh-back-text">Back</span>
        </button>
    );
}

// Back button first, page title right after it: "< Back  Jama'at Times".
export default function PageHeader({ title, subtitle, onBack, right, className = "" }) {
    return (
        <div className={`flex items-center gap-3 mb-4 ${className}`}>
            <BackButton onClick={onBack} />
            <div className="min-w-0 flex-1">
                <h1 className="rh-heading text-xl sm:text-2xl md:text-3xl leading-tight break-words">{title}</h1>
                {subtitle && <p className="text-xs sm:text-sm text-base-content/60 mt-0.5">{subtitle}</p>}
            </div>
            {right}
        </div>
    );
}
