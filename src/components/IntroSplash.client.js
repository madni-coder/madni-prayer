"use client";

import { useLayoutEffect, useState } from "react";

// 2 s 3D intro, once per app launch (sessionStorage), home page (/) only. The <head> script in the
// root layout sets html.rh-intro-seen before paint so reloads don't flash it.
// Styles: "INTRO SPLASH" in globals.css.
const NAME = "Raahe Hidayat";

export default function IntroSplash() {
    const [show, setShow] = useState(true);

    // Layout effect + own checks: if React ever re-renders the document (hydration error), the
    // html class is gone, so don't trust it alone — this hides the intro before paint.
    useLayoutEffect(() => {
        let seen = document.documentElement.classList.contains("rh-intro-seen") || !/^\/(index(\.html)?)?$/.test(location.pathname);
        try { seen = seen || !!sessionStorage.getItem("rh_intro_seen"); sessionStorage.setItem("rh_intro_seen", "1"); } catch {}
        if (seen) return setShow(false);
        const t = setTimeout(() => setShow(false), 2000);
        return () => clearTimeout(t);
    }, []);

    if (!show) return null;
    return (
        <div className="rh-intro" aria-hidden="true">
            <div className="rh-intro-stage">
                <div className="rh-intro-logo"><img src="/logo-sm.webp" alt="" /></div>
                <h1 className="rh-intro-title">
                    {NAME.split("").map((c, i) => (
                        <span key={i} style={{ "--i": i }}>{c === " " ? " " : c}</span>
                    ))}
                </h1>
                <div className="rh-intro-line" />
            </div>
        </div>
    );
}
