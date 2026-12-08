"use client";
// Google / Apple sign-in through Supabase OAuth. Always runs in a real browser:
//   /auth/social?provider=google&returnTo=/tasbih   (web)  → logs in, redirects back
//   /auth/social?provider=apple&nonce=<hex>         (app)  → opened in the system browser by
//     AuthPanel; the result is parked under the nonce and the app picks it up by polling.
// Supabase sends the user back here with #access_token=… (implicit flow).
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import apiClient from "@/lib/apiClient";
import { saveLoggedInUser } from "@/components/AuthPanel.client";
import RhLoader from "@/components/RhLoader.client";

const safePath = (p) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/");

function SocialAuth() {
    const sp = useSearchParams();
    const [msg, setMsg] = useState("Please wait…");
    const [done, setDone] = useState(false);

    useEffect(() => {
        const provider = sp.get("provider");
        const nonce = sp.get("nonce") || "";
        const returnTo = safePath(sp.get("returnTo"));

        (async () => {
            const hash = new URLSearchParams(window.location.hash.slice(1));
            const oauthError = hash.get("error_description") || sp.get("error_description");
            if (oauthError) return setMsg(oauthError);

            const accessToken = hash.get("access_token");
            if (!accessToken) {
                if (!["google", "apple"].includes(provider)) return setMsg("Invalid login link.");
                const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
                    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
                });
                const back = new URLSearchParams(nonce ? { nonce } : { returnTo });
                const { error } = await supabase.auth.signInWithOAuth({
                    provider,
                    options: { redirectTo: `${window.location.origin}/auth/social?${back}` },
                });
                if (error) setMsg(error.message);
                return; // browser is redirecting to Google/Apple
            }

            window.history.replaceState(null, "", window.location.pathname + window.location.search); // drop the token from the URL
            const { data } = await apiClient.post("/api/auth/oauth", { access_token: accessToken, nonce: nonce || undefined });
            if (nonce) {
                setDone(true);
                return setMsg("Login successful! Now go back to the Raahe Hidayat app.");
            }
            saveLoggedInUser(data.user);
            window.location.replace(data.needsProfile ? `/myProfile?returnTo=${encodeURIComponent(returnTo)}` : returnTo);
        })().catch((e) => setMsg(e?.response?.data?.error || e?.message || "Login failed. Please try again."));
    }, [sp]);

    // Working → the app's standard loader (themed for dark + light in globals.css).
    if (!done && msg === "Please wait…") return <RhLoader message="Signing you in…" />;

    return (
        <div className="min-h-screen flex items-center justify-center px-6 bg-base-100">
            <div className="w-full max-w-sm text-center space-y-4">
                <img src="/logo-sm.webp" alt="Raahe Hidayat" className="w-52 mx-auto light:hidden" />
                <img src="/logo-light-sm.webp" alt="Raahe Hidayat" className="w-52 mx-auto hidden light:block" />
                <p className={`text-base ${done ? "text-primary font-semibold" : "text-base-content"}`}>{msg}</p>
                {done && <p className="text-sm text-base-content/60">You can close this tab.</p>}
            </div>
        </div>
    );
}

export default function SocialAuthPage() {
    return (
        <Suspense fallback={null}>
            <SocialAuth />
        </Suspense>
    );
}
