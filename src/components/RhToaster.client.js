"use client";
import { ToastContainer, Slide } from "react-toastify";
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from "lucide-react";

// The one app-wide toast: bottom-center pill (the original "Please turn on your internet" look).
// Colour comes from the toast type via .rh-toast--* in globals.css: success = primary, error, warning, info.
// Client component because the icon prop is a function (can't be passed from the server layout).
const ICONS = { success: CheckCircle2, error: XCircle, warning: AlertTriangle };

function icon({ type, isLoading }) {
    const I = isLoading ? Loader2 : ICONS[type] || Info;
    return <span className="rh-toast-icon"><I size={15} strokeWidth={2.5} className={isLoading ? "animate-spin" : ""} /></span>;
}

export default function RhToaster() {
    return (
        <ToastContainer
            position="bottom-center"
            autoClose={2500}
            hideProgressBar
            closeButton={false}
            newestOnTop
            closeOnClick
            pauseOnFocusLoss={false}
            draggable
            transition={Slide}
            theme="dark"
            icon={icon}
            toastClassName={({ type, defaultClassName }) => `${defaultClassName} rh-toast rh-toast--${type}`}
        />
    );
}
