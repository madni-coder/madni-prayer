"use client";

// In-page loading indicator: a small spinner (+ optional message). The big
// logo loader (RhLoader) is shown only once, while a page is opening
// (CardLink) — using it here too made two loaders appear back to back.
export default function AnimatedLooader({ className = "", message = "Submitting..." }) {
    if (className.includes("inline")) {
        return <span className={`loading loading-spinner loading-sm text-warning ${className}`} aria-label={message} />;
    }
    return (
        <div className={`flex flex-col items-center gap-3 py-6 ${className}`} aria-live="polite">
            <span className="loading loading-spinner loading-lg text-primary" />
            {message && <span className="text-sm text-base-content/70">{message}</span>}
        </div>
    );
}
