"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

// Small bar shown while the device has no connection. Pages keep working on
// saved data (see the offline cache in src/lib/apiClient.js).
export default function OfflineBanner() {
    const [offline, setOffline] = useState(false);

    useEffect(() => {
        const update = () => setOffline(!navigator.onLine);
        update();
        window.addEventListener("online", update);
        window.addEventListener("offline", update);
        return () => {
            window.removeEventListener("online", update);
            window.removeEventListener("offline", update);
        };
    }, []);

    if (!offline) return null;

    return (
        <div
            role="status"
            className="fixed inset-x-0 bottom-0 z-[110] flex items-center justify-center gap-2 bg-warning px-3 pt-2 text-center text-xs font-medium text-warning-content"
            style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom, 0px))" }}
        >
            <WifiOff size={14} className="shrink-0" />
            <span>You are offline. Showing saved data — turn on internet for the latest updates.</span>
        </div>
    );
}
