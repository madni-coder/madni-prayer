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

        // Back online after an offline launch: refresh the context-backed lists
        // (masjidLists, notice) that may be showing cached data.
        const refresh = () => {
            fetchAllMasjids?.({ force: true });
            fetchNotices?.({ force: true });
        };
        window.addEventListener("online", refresh);
        return () => window.removeEventListener("online", refresh);
    }, [fetchAllMasjids, fetchNotices]);

    return <>{children}</>;
}
