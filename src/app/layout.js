import { Geist, Geist_Mono } from "next/font/google";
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

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata = {
    title: "Raahe Hidayat Web",
    description: "Raahe Hidayat Bsp",
};

export default function RootLayout({ children }) {
    // suppressHydrationWarning: extensions (e.g. LastPass) add attributes to <html> before React loads
    return (
        <html lang="en" data-theme="forest" suppressHydrationWarning>
            <head>
                {/* Apply the light theme (all pages except admin/login, same rule as TopNav) before first paint (TopNav keeps it in sync after). */}
                <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("rh_home_theme")==="light"&&!/^\\/(admin|login)(\\/|$)/.test(location.pathname))document.documentElement.dataset.theme="rh-light"}catch(e){}` }} />
            </head>
            <body
                className={`${geistSans.variable} ${geistMono.variable} antialiased`}
            >
                <TopNav />

                <IosClassSetter />
                <UpdateBanner />
                <OfflineBanner />
                <OtaUpdater />
                <TouchFeedback />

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
