"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Re-mounts when the top-level route changes, replaying the fade.
// Opacity only: a transform would break position:fixed modals inside pages.
export default function Template({ children }) {
    const pathname = usePathname();

    // App-wide rule: every page opens from the top, going forward or back.
    // pathname dep covers nested routes (/naat -> /naat/view), which don't re-mount this.
    useEffect(() => {
        window.history.scrollRestoration = "manual";
        window.scrollTo(0, 0);
    }, [pathname]);

    return <div className="rh-page-enter">{children}</div>;
}
