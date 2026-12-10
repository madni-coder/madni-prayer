"use client";
// Google / Apple sign-in through Supabase OAuth. Always runs in a real browser:
//   /auth/social?provider=google&returnTo=/tasbih   (web)  → logs in, redirects back
//   /auth/social?provider=apple&nonce=<hex>         (app)  → opened in the system browser by
//     AuthPanel; the result is parked under the nonce and the app picks it up by polling.
// Google: with NEXT_PUBLIC_GOOGLE_CLIENT_ID set we go to Google ourselves (#id_token=…), so its
// screen names our domain instead of <project>.supabase.co. That needs <origin>/auth/social as an
// authorised redirect URI on the Google web client.
// Apple (and Google without the env) goes through Supabase and returns #access_token=….
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import apiClient from "@/lib/apiClient";
import { saveLoggedInUser, needsSetup } from "@/components/AuthPanel.client";
import RhLoader from "@/components/RhLoader.client";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const randomHex = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");

const safePath = (p) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/");

function SocialAuth() {
    const sp = useSearchParams();
    const [msg, setMsg] = useState("Please wait…");
    const [done, setDone] = useState(false);
    const [backToApp, setBackToApp] = useState(false);
    const ran = useRef(false);

    useEffect(() => {
        // Once only: dropping the token from the URL below updates `sp`, and a second run
        // finds no token or provider and shows "Invalid login link".
        if (ran.current) return;
        ran.current = true;
        (async () => {
            const hash = new URLSearchParams(window.location.hash.slice(1));
            const idToken = hash.get("id_token");
            // Google only returns to the bare /auth/social, so what we were doing is kept in sessionStorage.
            const google = idToken ? JSON.parse(sessionStorage.getItem("googleAuth") || "null") : null;
            if (idToken && (!google || google.state !== hash.get("state"))) return setMsg("Login session expired. Please try again.");

            const params = google ? new URLSearchParams(google.query) : sp;
            const provider = params.get("provider");
            const nonce = params.get("nonce") || "";
            const returnTo = safePath(params.get("returnTo"));

            const oauthError = hash.get("error_description") || hash.get("error") || sp.get("error_description");
            if (oauthError) return setMsg(oauthError);

            let accessToken = hash.get("access_token");
            const supabase = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
                auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
            });

            if (!accessToken && !idToken) {
                if (!["google", "apple"].includes(provider)) return setMsg("Invalid login link.");
                if (provider === "google" && GOOGLE_CLIENT_ID) {
                    const state = randomHex(), raw = randomHex();
                    sessionStorage.setItem("googleAuth", JSON.stringify({ state, raw, query: window.location.search }));
                    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
                        client_id: GOOGLE_CLIENT_ID,
                        redirect_uri: `${window.location.origin}/auth/social`,
                        response_type: "id_token",
                        scope: "openid email profile",
                        prompt: "select_account",
                        nonce: await sha256(raw),
                        state,
                    })}`;
                    return;
                }
                const back = new URLSearchParams(nonce ? { nonce, ...(params.get("back") && { back: "1" }) } : { returnTo });
                const { error } = await supabase().auth.signInWithOAuth({
                    provider,
                    options: { redirectTo: `${window.location.origin}/auth/social?${back}` },
                });
                if (error) setMsg(error.message);
                return; // browser is redirecting to Google/Apple
            }

            window.history.replaceState(null, "", window.location.pathname + window.location.search); // drop the token from the URL
            if (idToken) {
                const { data, error } = await supabase().auth.signInWithIdToken({ provider: "google", token: idToken, nonce: google.raw });
                if (error) return setMsg(error.message);
                accessToken = data.session.access_token;
            }
            const { data } = await apiClient.post("/api/auth/oauth", { access_token: accessToken, nonce: nonce || undefined });
            if (nonce) {
                setDone(true);
                if (params.get("back")) {
                    setBackToApp(true);
                    window.location.href = "raahehidayat://login"; // browsers may ignore this without a tap; the button covers it
                }
                return setMsg("Login successful! Now go back to the Raahe Hidayat app.");
            }
            saveLoggedInUser(data.user);
            window.location.replace(needsSetup(data.user) ? `/myProfile?returnTo=${encodeURIComponent(returnTo)}` : returnTo);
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
                {done && (backToApp
                    ? <a href="raahehidayat://login" className="btn btn-primary w-full rounded-xl">Back to Raahe Hidayat</a>
                    : <p className="text-sm text-base-content/60">Close this page (Done / ✕) to return.</p>)}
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
