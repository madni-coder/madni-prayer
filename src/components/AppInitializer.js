"use client";
import { useEffect } from "react";
import { installTauriGeolocationShim } from "../lib/geo";
import { useNoticeContext } from "../context/NoticeContext";
import { useAllMasjidContext } from "../context/AllMasjidContext";

// Module scope so it runs before any page effect calls navigator.geolocation.
installTauriGeolocationShim();

// Every page fetches its own data on mount, so we don't prefetch everything here.
// all-masjids is the one exception: it warms apiClient's offline cache so
// jamat times work offline even if that page was never opened while online.
export default function AppInitializer({ children }) {
    const { fetchAll: fetchNotices } = useNoticeContext();
    const { fetchAll: fetchAllMasjids } = useAllMasjidContext();

    useEffect(() => {
        fetchAllMasjids?.();
        // Keep the next 7 days of namaz voice alerts scheduled.
        import("../lib/prayerAnnounce").then((m) => m.syncAnnouncements());

        // Back online after an offline launch: refresh the context-backed lists
        // (masjidLists, notice) that may be showing cached data.
        const refresh = () => {
            fetchAllMasjids?.({ force: true });
            fetchNotices?.({ force: true });
        };
        window.addEventListener("online", refresh);

        // iOS forgets the compass (DeviceOrientation) permission on every app launch and
        // only allows re-requesting it inside a tap. So re-request it on the tap that opens
        // Qibla; the page awaits this instead of showing its "Enable GPS" button again.
        const regrantCompass = (e) => {
            if (!e.target.closest?.('a[href="/qibla"]')) return;
            if (localStorage.getItem("qiblaCompassPermission") !== "granted") return;
            const req = window.DeviceOrientationEvent?.requestPermission; // iOS only
            if (req) window.__rhCompassPerm = req.call(window.DeviceOrientationEvent).catch(() => "prompt");
        };
        document.addEventListener("click", regrantCompass, true);
        return () => {
            window.removeEventListener("online", refresh);
            document.removeEventListener("click", regrantCompass, true);
        };
    }, [fetchAllMasjids, fetchNotices]);

    return <>{children}</>;
}
