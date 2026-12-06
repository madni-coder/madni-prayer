"use client";

// Page-open loader: logo with a gold light sweep + shimmering app name.
// Styles: "PAGE-OPEN LOADER" in globals.css. CardLink injects the same markup.
export default function RhLoader({ message = "Please wait...", overlay = true }) {
    const body = (
        <div className="rh-loader" aria-live="polite">
            <div className="rh-loader-logo"><img src="/logo-sm.webp" alt="" /></div>
            <div className="rh-loader-bar" />
            {message && <div className="rh-loader-text">{message}</div>}
        </div>
    );
    return overlay ? <div className="rh-loader-backdrop">{body}</div> : body;
}
