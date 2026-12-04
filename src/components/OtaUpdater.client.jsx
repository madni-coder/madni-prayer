"use client";
import { useEffect } from "react";

const MIN_CHECK_GAP_MS = 30 * 60 * 1000;

// Over-the-air frontend updates via tauri-plugin-hot-update (Rust side:
// src-tauri/src/lib.rs). A new bundle is downloaded silently in the
// background and applied on the NEXT cold launch of the app. Offline launches
// keep serving the last good bundle from disk.
export default function OtaUpdater() {
    useEffect(() => {
        if (typeof window === "undefined" || !window.__TAURI_INTERNALS__) return;

        let invoke = null;
        let lastCheck = 0;

        const check = async () => {
            if (!invoke || !navigator.onLine || Date.now() - lastCheck < MIN_CHECK_GAP_MS) return;
            lastCheck = Date.now();
            try {
                const res = await invoke("plugin:hot-update|download");
                console.log("[ota]", res?.status, res?.version ?? "");
            } catch (e) {
                console.warn("[ota] update check failed", e);
            }
        };
        const onVisible = () => {
            if (document.visibilityState === "visible") check();
        };

        (async () => {
            try {
                ({ invoke } = await import("@tauri-apps/api/core"));
                // Marks this bundle as good. If a launch never reaches this
                // line (crash / white screen), the plugin rolls back to the
                // previous bundle on the next launch.
                await invoke("plugin:hot-update|notify_app_ready");
            } catch (e) {
                console.warn("[ota] plugin unavailable", e); // older app build without OTA
                invoke = null;
                return;
            }
            check();
            document.addEventListener("visibilitychange", onVisible);
        })();

        return () => document.removeEventListener("visibilitychange", onVisible);
    }, []);

    return null;
}
