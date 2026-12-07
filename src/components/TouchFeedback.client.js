"use client";
import { useEffect } from "react";
import { haptic } from "../lib/haptics";

const TAPPABLE = 'button, a[href], [role="button"], .btn, summary, label, select, input[type="checkbox"], input[type="radio"], input[type="submit"], [data-touch-fx]';

// One document-level listener: gold ripple at the touch point + light haptic
// on anything tappable. Opt out with data-no-touch-fx on the element/ancestor.
// Listens to click (not pointerdown) so starting a scroll doesn't buzz; the
// instant "press-in" comes from the :active CSS in globals.css.
export default function TouchFeedback() {
    useEffect(() => {
        let lastTap = 0;
        const onTap = (e) => {
            if (e.detail === 0) return; // keyboard / programmatic click
            const el = e.target.closest?.(TAPPABLE);
            if (!el || el.disabled || el.closest("[data-no-touch-fx]")) return;
            const r = document.createElement("span");
            r.className = "rh-ripple";
            r.style.left = `${e.clientX}px`;
            r.style.top = `${e.clientY}px`;
            document.body.appendChild(r);
            setTimeout(() => r.remove(), 500);
            lastTap = Date.now();
            haptic("medium"); // Android "light" (amp 30) is too faint on most phones
        };
        // Android hardware/gesture back + iOS swipe-back; skip if a tapped Back button already buzzed
        const onBack = () => { if (Date.now() - lastTap > 400) haptic("medium"); };
        const noop = () => {}; // iOS WebView only applies :active with a touch listener
        document.addEventListener("touchstart", noop, { passive: true });
        document.addEventListener("click", onTap, true);
        window.addEventListener("popstate", onBack);
        return () => {
            window.removeEventListener("popstate", onBack);
            document.removeEventListener("touchstart", noop);
            document.removeEventListener("click", onTap, true);
        };
    }, []);
    return null;
}
