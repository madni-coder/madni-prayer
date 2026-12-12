"use client";

import React, { useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CardLink({ href, children, onDelayedShow, delay = 800, className, onTap, noLoader, ...props }) {
    const router = useRouter();
    const timerRef = useRef();
    const cardRef = useRef();

    const createOverlay = (text) => {
        if (typeof document === "undefined") return;
        if (document.getElementById("global-navigation-loader")) return;
        const overlay = document.createElement("div");
        overlay.id = "global-navigation-loader";
        overlay.className = "rh-loader-backdrop";
        // Same markup as RhLoader.client.js (styles in globals.css)
        overlay.innerHTML = `
            <div class="rh-loader">
                <div class="rh-loader-logo"><img src="/logo-sm.webp" alt="" /></div>
                <div class="rh-loader-bar"></div>
                <div class="rh-loader-text">${text || "Loading..."}</div>
            </div>`;

        document.body.appendChild(overlay);
    };

    const removeOverlay = () => {
        if (typeof document === "undefined") return;
        cardRef.current?.classList.remove("rh-card-tapped");
        document.getElementById("rh-nav-bar")?.remove();
        const el = document.getElementById("global-navigation-loader");
        if (el) el.remove();
    };

    const handleClick = async (e) => {
        e.preventDefault();

        // call optional tap handler (used for vibration feedback)
        try {
            if (typeof onTap === "function") onTap(e);
        } catch (err) {
            // ignore
        }

        // instant feedback (the full loader only fades in after 350 ms): card press + top progress bar
        cardRef.current?.classList.add("rh-card-tapped");
        if (!document.getElementById("rh-nav-bar")) {
            const bar = document.createElement("div");
            bar.id = "rh-nav-bar";
            bar.className = "rh-nav-bar";
            document.body.appendChild(bar);
        }

        // show a global overlay spinner so it remains visible during navigation
        if (!noLoader) createOverlay("Please wait...");

        // capture current URL so we can detect a successful navigation
        const startHref = typeof window !== "undefined" ? window.location.href : "";

        // navigate - await if router.push returns a promise
        try {
            const pushResult = router.push(href);
            // if push returns a promise, await it
            if (pushResult && typeof pushResult.then === "function") {
                try {
                    await pushResult;
                } catch (e) {
                    // ignore; we'll detect nav via href change below or remove on error
                }
            }
        } catch (err) {
            removeOverlay();
            if (onDelayedShow) onDelayedShow(false);
            return;
        }

        // poll until the URL changes (client navigation finished), then remove overlay
        const checkInterval = setInterval(() => {
            if (typeof window === "undefined") return;
            if (window.location.href !== startHref) {
                removeOverlay();
                clearInterval(checkInterval);
            }
        }, 100);

        // safety: remove overlay after 10s to avoid stuck state
        setTimeout(() => {
            removeOverlay();
            clearInterval(checkInterval);
        }, 10000);
    };

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    return (
        <a ref={cardRef} href={href} {...props} onClick={handleClick} className={className}>
            {children}
        </a>
    );
}
