"use client";
import { useEffect } from "react";
import { toast } from "react-toastify";
import { WifiOff } from "lucide-react";

// One-line 3s toast when the device goes offline. Pages keep working on
// saved data (see the offline cache in src/lib/apiClient.js).
// Styled by .rh-offline-toast in globals.css (works in forest + rh-light).
export default function OfflineBanner() {
    useEffect(() => {
        const show = () =>
            toast(
                <span className="flex items-center gap-2.5">
                    <span className="rh-offline-icon"><WifiOff size={15} strokeWidth={2.5} /></span>
                    <span>Please turn on your internet</span>
                </span>,
                {
                    toastId: "offline",
                    autoClose: 3000,
                    position: "top-center",
                    hideProgressBar: true,
                    closeButton: false,
                    icon: false,
                    className: "rh-offline-toast",
                }
            );
        if (!navigator.onLine) show();
        window.addEventListener("offline", show);
        return () => window.removeEventListener("offline", show);
    }, []);

    return null;
}
