import localFont from "next/font/local";
import "./globals.css";
import "react-toastify/dist/ReactToastify.css";
import { ToastContainer, Slide } from "react-toastify";
import TopNav from "./TopNav";
import BottomNav from "./BottomNav";
import IosClassSetter from "./IosClassSetter.client";
import UpdateBanner from "../components/UpdateBanner.client";
import OfflineBanner from "../components/OfflineBanner.client";
import OtaUpdater from "../components/OtaUpdater.client";
import TouchFeedback from "../components/TouchFeedback.client";
import AppProviders from "../context/AppProviders";
import RootErrorBoundary from "../components/RootErrorBoundary.client";
import IntroSplash from "../components/IntroSplash.client";

// Display font for the intro splash title
// Self-hosted: Google now serves Cinzel via a "/l/font?kit=…&skey=…" URL that
// Turbopack's next/font/google can't resolve, which broke `next build`.
const cinzel = localFont({
    src: "./fonts/cinzel-latin.woff2", // variable font, covers 700 + 900
    weight: "400 900",
    variable: "--font-cinzel",
});

export const metadata = {
    title: "Raahe Hidayat",
    verification: { google: "C9lPC-E1H6dMXqU9BYrz5ZlMWguu9YpHAn5Jj5qmKvk" }, // Search Console ownership (Google OAuth branding)
    description: "Raahe Hidayat: Islamic community app for Bilaspur with masjid jama'at times, prayer times, Qibla, Quran Sharif, tasbih and durood counters, notices, events and local services.",
};

export default function RootLayout({ children }) {
    // suppressHydrationWarning: extensions (e.g. LastPass) add attributes to <html> before React loads
    return (
        <html lang="en" data-theme="forest" suppressHydrationWarning>
            <head>
                {/* Apply the light theme (all pages except admin/login, same rule as TopNav) before first paint (TopNav keeps it in sync after). */}
                <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("rh_home_theme")==="light"&&!/^\\/(admin|login)(\\/|$)/.test(location.pathname))document.documentElement.dataset.theme="rh-light"}catch(e){}try{if(sessionStorage.getItem("rh_intro_seen")||!/^\\/(index(\\.html)?)?$/.test(location.pathname))document.documentElement.classList.add("rh-intro-seen")}catch(e){}` }} />
            </head>
            <body
                className={`${cinzel.variable} antialiased`}
            >
                <TopNav />

                <IosClassSetter />
                <UpdateBanner />
                <OfflineBanner />
                <OtaUpdater />
                <TouchFeedback />
                <IntroSplash />

                <RootErrorBoundary>
                    <AppProviders>
                        {children}
                    </AppProviders>
                </RootErrorBoundary>

                <ToastContainer
                    position="top-right"
                    autoClose={2000}
                    hideProgressBar={false}
                    newestOnTop={true}
                    closeOnClick={true}
                    rtl={false}
                    pauseOnFocusLoss={false}
                    draggable={true}
                    pauseOnHover={true}
                    transition={Slide}
                    theme="dark"
                />
                {/* <BottomNav /> */}
            </body>
        </html>
    );
}
