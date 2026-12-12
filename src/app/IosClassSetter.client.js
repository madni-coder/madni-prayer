"use client";
import { useEffect } from "react";

export default function IosClassSetter() {
    useEffect(() => {
        try {
            const ua = navigator.userAgent || navigator.vendor || window.opera;
            const isIOS = /iPad|iPhone|iPod/.test(ua) ||
                (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
            if (isIOS) {
                document.documentElement.classList.add("is-ios");
                // iOS only: draw under the status bar so TopNav fills it (no brown strip above the header).
                // Next re-writes its viewport meta on navigation, dropping viewport-fit → safe-area 0 →
                // TopNav slid under the clock. Re-apply whenever <head> changes.
                const fit = () =>
                    document.querySelectorAll('meta[name="viewport"]').forEach((vp) => {
                        if (!vp.content.includes("viewport-fit")) vp.content += ", viewport-fit=cover";
                    });
                fit();
                const mo = new MutationObserver(fit);
                mo.observe(document.head, { subtree: true, childList: true, attributes: true, attributeFilter: ["content"] });
                return () => mo.disconnect();
            }
            else document.documentElement.classList.remove("is-ios");
        } catch (e) {
            // silently fail
        }
    }, []);

    return null;
}
