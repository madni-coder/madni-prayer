"use client";

import React, { useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CardLink({ href, children, onDelayedShow, delay = 800, className, onTap, ...props }) {
    const router = useRouter();
    const timerRef = useRef();

    const linkRef = useRef();

    // Non-blocking feedback: a thin top progress bar + the tapped card dims with a small spinner.
    // The current page stays visible, so slow networks never show a full-screen loader.
    const showPending = () => {
        if (typeof document === "undefined") return;
        linkRef.current?.classList.add("rh-nav-pending");
        if (document.getElementById("global-navigation-loader")) return;
        const bar = document.createElement("div");
        bar.id = "global-navigation-loader";
        bar.className = "rh-nav-progress";
        document.body.appendChild(bar);
    };

    const removeOverlay = () => {
        if (typeof document === "undefined") return;
        linkRef.current?.classList.remove("rh-nav-pending");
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

        // show non-blocking progress feedback during navigation
        showPending();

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
            removeOverlay();
        };
    }, []);

    return (
        <a ref={linkRef} href={href} {...props} onClick={handleClick} className={className}>
            {children}
        </a>
    );
}
