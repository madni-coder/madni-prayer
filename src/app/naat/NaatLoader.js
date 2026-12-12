"use client";

// Naat-page loader: app icon + durood while content loads (bar reuses .rh-loader-bar sweep).
export default function NaatLoader() {
    return (
        <div className="flex flex-col items-center gap-4 py-16" aria-live="polite">
            <span className="w-20 h-20 rounded-full bg-primary/10 border border-primary/20 grid place-items-center">
                <img src="/logo-sm.webp" alt="" className="w-12 h-12 object-contain" />
            </span>
            <p dir="rtl" className="text-xl text-base-content/80">اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ</p>
            <p className="px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-semibold">Durood Sharif padh lijiye</p>
            <div className="rh-loader-bar" />
        </div>
    );
}
