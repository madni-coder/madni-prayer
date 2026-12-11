"use client";

// Re-mounts on every navigation (forward and back), replaying the fade.
// Opacity only: a transform would break position:fixed modals inside pages.
export default function Template({ children }) {
    return <div className="rh-page-enter">{children}</div>;
}
