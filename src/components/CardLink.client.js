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
        const el = document.getElementById("global-navigation-loader");
        if (el) el.remove();
    };

    const handleClick = (e) => {
        e.preventDefault();

        // call optional tap handler (used for vibration feedback)
        try {
            if (typeof onTap === "function") onTap(e);
        } catch (err) {
            // ignore
        }

        // instant feedback (the full loader only fades in after 350 ms): card press
        cardRef.current?.classList.add("rh-card-tapped");

        // show a global overlay spinner so it remains visible during navigation
        if (!noLoader) createOverlay("Please wait...");

        // capture current URL so we can detect a successful navigation
        const startHref = typeof window !== "undefined" ? window.location.href : "";

        // Let the press-in paint BEFORE router.push: rendering the next
        // page blocks the main thread, which used to freeze the card mid-press ("hang").
        requestAnimationFrame(() => setTimeout(() => {
            try {
                router.push(href);
            } catch (err) {
                removeOverlay();
                if (onDelayedShow) onDelayedShow(false);
                return;
            }

            // poll until the URL changes (client navigation finished), then remove overlay
            const checkInterval = setInterval(() => {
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
        }, 0));
    };

    // Prefetch the target page's code once the home page is idle, so the tap doesn't wait on a download.
    useEffect(() => {
        const t = setTimeout(() => { try { router.prefetch(href); } catch {} }, 1000);
        return () => clearTimeout(t);
    }, [href, router]);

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
