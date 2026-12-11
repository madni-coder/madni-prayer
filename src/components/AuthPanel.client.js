"use client";
// Login / signup UI used by /myProfile: phone OTP, Google, Apple, email-or-phone
// password, forgot password (OTP → new password) and the "complete profile" step.
// API: /api/auth/{otp/send,otp/verify,oauth,login,register}. Saves `userData`
// in localStorage like the old flow, so tasbih/zikr keep working.
import { useEffect, useRef, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { SiApple } from "react-icons/si"; // official Apple mark
import { Phone, Lock, Mail, KeyRound, ArrowLeft, Eye, EyeOff, User, MapPin } from "lucide-react";
import apiClient from "../lib/apiClient";
import RhLoader from "./RhLoader.client";
import AreaMasjidSelect from "./AreaMasjidSelect.client";

const WEB_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "https://raahehidayat.vercel.app";
const apiError = (e) => e?.response?.data?.error || e?.message || "Something went wrong. Please try again.";
const randomHex = (bytes) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");

export function saveLoggedInUser(user) {
    try {
        localStorage.setItem("userData", JSON.stringify(user));
    } catch { /* storage full / private mode */ }
}

// Every account must give an address and area masjid before using the profile.
export const needsSetup = (u) => !u?.fullName || !u.address || !u.areaMasjid;

// Counts down `seconds` to 0; returns [left, restart(n)].
function useCountdown() {
    const [left, setLeft] = useState(0);
    useEffect(() => {
        if (left <= 0) return;
        const t = setTimeout(() => setLeft((s) => s - 1), 1000);
        return () => clearTimeout(t);
    }, [left]);
    return [left, setLeft];
}

const inputCls = "input w-full h-12 rounded-xl bg-transparent text-base-content border-primary/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40";

function Field({ icon: Icon, children }) {
    return (
        <div className="relative">
            <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-base-content/50 z-10 pointer-events-none" />
            {children}
        </div>
    );
}

function PhoneInput({ value, onChange, autoFocus }) {
    return (
        <div className="relative">
            <span className="absolute left-0 top-0 bottom-0 flex items-center pl-4 pr-3 border-r border-primary/30 text-primary font-semibold z-10 pointer-events-none">+91</span>
            <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                placeholder="Mobile number"
                className={`${inputCls} pl-[4.5rem] tracking-wide`}
                value={value}
                autoFocus={autoFocus}
                onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
            />
        </div>
    );
}

function OtpInput({ value, onChange, onComplete }) {
    return (
        <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="••••••"
            autoFocus
            className={`${inputCls} text-center text-2xl tracking-[0.6em] font-bold`}
            value={value}
            onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                onChange(v);
                if (v.length === 6) onComplete?.(v);
            }}
        />
    );
}

function PasswordInput({ value, onChange, placeholder = "Password", autoComplete = "current-password" }) {
    const [show, setShow] = useState(false);
    return (
        <Field icon={Lock}>
            <input
                type={show ? "text" : "password"}
                autoComplete={autoComplete}
                placeholder={placeholder}
                className={`${inputCls} pl-11 pr-12`}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
            <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-base-content/60">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
        </Field>
    );
}

function ResendButton({ left, onResend, busy }) {
    return left > 0 ? (
        <p className="text-sm text-base-content/60 text-center">Resend OTP in <span className="font-semibold text-base-content">{left}s</span></p>
    ) : (
        <button type="button" onClick={onResend} disabled={busy} className="text-sm font-semibold text-primary underline mx-auto block">
            Resend OTP
        </button>
    );
}

function Msg({ error, info }) {
    if (error) return <div className="rounded-xl bg-error/15 border border-error/30 text-error px-4 py-3 text-sm">{error}</div>;
    if (info) return <div className="rounded-xl bg-primary/10 border border-primary/30 text-base-content px-4 py-3 text-sm">{info}</div>;
    return null;
}

const Title = ({ children, sub }) => (
    <div className="mb-1">
        <h2 className="text-xl font-bold text-primary">{children}</h2>
        {sub && <p className="text-sm text-base-content/70 mt-1">{sub}</p>}
    </div>
);

const BackLink = ({ onClick }) => (
    <button type="button" onClick={onClick} className="flex items-center gap-1 text-sm text-base-content/70 mb-2">
        <ArrowLeft className="w-4 h-4" /> Back
    </button>
);

export default function AuthPanel({ returnTo, onLoggedIn }) {
    // start | otp | password | forgot | forgot-otp | social
    const [step, setStep] = useState("start");
    const [phone, setPhone] = useState("");
    const [code, setCode] = useState("");
    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [busy, setBusy] = useState(false); // true, or "google"/"apple" so only that button spins
    const [error, setError] = useState(null);
    const [info, setInfo] = useState(null);
    const [resendLeft, setResendLeft] = useCountdown();
    const [social, setSocial] = useState(null); // { provider, nonce, url }
    const verifying = useRef(false);
    // Closing the native Google/Apple sheet can leak its tap into the WebView (ghost click on Get OTP).
    const socialUntil = useRef(0);
    const otpTappedAt = useRef(0); // and the reverse: a Get OTP tap must not also open Google/Apple
    const [isAndroid, setIsAndroid] = useState(false); // no Apple login on Android
    useEffect(() => setIsAndroid(/Android/i.test(navigator.userAgent)), []);

    const go = (s) => { setError(null); setInfo(null); setCode(""); setStep(s); };

    const finish = (data) => {
        saveLoggedInUser(data.user);
        onLoggedIn?.(data.user, data);
    };

    // Body for otp/send + otp/verify from what the user typed.
    const target = (s = step) => {
        if (s === "otp") return { phone };
        return identifier.includes("@") ? { email: identifier.trim() } : { phone: identifier };
    };

    async function sendOtp(purpose, nextStep) {
        setError(null); setInfo(null); setBusy(true);
        try {
            const body = { ...target(nextStep), purpose };
            const { data } = await apiClient.post("/api/auth/otp/send", body);
            setResendLeft(data.resendIn || 60);
            setInfo(data.bypass ? "Enter any 6 digits to continue." : data.channel === "email" ? "OTP sent to your email. Check inbox/spam." : "OTP sent by SMS.");
            setCode("");
            setStep(nextStep);
        } catch (e) {
            setError(apiError(e));
            const wait = e?.response?.data?.retryAfter;
            if (wait && step === nextStep) setResendLeft(wait);
        } finally {
            setBusy(false);
        }
    }

    async function verifyLogin(c = code) {
        if (verifying.current || c.length !== 6) return;
        verifying.current = true; setBusy(true); setError(null);
        try {
            const { data } = await apiClient.post("/api/auth/otp/verify", { phone, code: c, purpose: "login" });
            finish(data);
        } catch (e) {
            setError(apiError(e)); setCode("");
        } finally {
            verifying.current = false; setBusy(false);
        }
    }

    async function resetPassword(e) {
        e.preventDefault();
        if (code.length !== 6) return setError("Enter the 6-digit OTP.");
        if (newPassword.length < 6) return setError("Password must be at least 6 characters.");
        if (newPassword !== confirmPassword) return setError("Passwords do not match.");
        setBusy(true); setError(null);
        try {
            const { data } = await apiClient.post("/api/auth/otp/verify", { ...target("forgot"), code, purpose: "reset", newPassword });
            finish(data);
        } catch (err) {
            setError(apiError(err));
        } finally {
            setBusy(false);
        }
    }

    async function passwordLogin(e) {
        e.preventDefault();
        if (!identifier.trim() || !password) return setError("Enter your email/mobile and password.");
        setBusy(true); setError(null);
        try {
            const { data } = await apiClient.post("/api/auth/login", { identifier: identifier.trim(), password });
            if (data?.session) try { localStorage.setItem("userSession", JSON.stringify(data.session)); } catch { }
            finish(data);
        } catch (err) {
            setError(apiError(err));
        } finally {
            setBusy(false);
        }
    }

    async function startSocial(provider) {
        if (Date.now() - otpTappedAt.current < 1500) return;
        setError(null);
        socialUntil.current = Infinity;
        try { await socialFlow(provider); } finally { socialUntil.current = Date.now() + 1500; }
    }

    async function socialFlow(provider) {
        const back = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/myProfile";
        if (!window.__TAURI_INTERNALS__) {
            window.location.href = `/auth/social?provider=${provider}&returnTo=${encodeURIComponent(back)}`;
            return;
        }
        // Native popups: Android 9.6.0+ Google account chooser; iOS 9.7.0+ Apple sheet and Google sign-in sheet.
        // Binaries without the plugin (or a phone without Google Play services) fall through to the in-app browser below.
        const googleClientId = isAndroid ? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID : process.env.NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID;
        let nativeErr = null;
        if (provider === "apple" ? !isAndroid : !!googleClientId) {
            let idToken;
            try {
                if (provider === "apple") {
                    const { invoke } = await import("@tauri-apps/api/core");
                    ({ identityToken: idToken } = await invoke("plugin:sign-in-with-apple|get_apple_id_credential", { payload: { scope: ["email", "fullName"] } }));
                } else {
                    const { signIn } = await import("@choochmeque/tauri-plugin-google-auth-api");
                    ({ idToken } = await signIn({ clientId: googleClientId, scopes: ["openid", "email", "profile"] }));
                }
            } catch (e) {
                if (/cancel|error 1001/i.test(String(e?.message || e))) return; // user closed the popup
                nativeErr = String(e?.message || e); // shown on the fallback screen so it can be reported
            }
            if (idToken) {
                setBusy(provider);
                try {
                    const { createClient } = await import("@supabase/supabase-js");
                    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
                        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
                    });
                    const { data: s, error: sErr } = await supabase.auth.signInWithIdToken({ provider, token: idToken });
                    if (sErr) throw sErr;
                    const { data } = await apiClient.post("/api/auth/oauth", { access_token: s.session.access_token });
                    finish(data);
                } catch (e) {
                    setError(apiError(e));
                } finally {
                    setBusy(false);
                }
                return;
            }
        }
        // In the app: Google/Apple block sign-in inside WebViews, so open the in-app browser
        // (Custom Tab / Safari sheet; system browser on older binaries) and poll the API with a random nonce until that login completes.
        const nonce = randomHex(24);
        const url = `${WEB_BASE}/auth/social?provider=${provider}&nonce=${nonce}`;
        try {
            const { openUrl } = await import("@tauri-apps/plugin-opener");
            // back=1: this binary has the raahehidayat:// link, so the page can offer "Back to app".
            try { await openUrl(isAndroid ? `${url}&back=1` : url, "inAppBrowser"); }
            catch { await openUrl(url); } // binaries up to 9.4.0 don't permit inAppBrowser
        } catch {
            window.open(url, "_blank");
        }
        setSocial({ provider, nonce, url });
        setStep("social");
        if (nativeErr) setError(`Google popup failed: ${nativeErr}`);
    }

    useEffect(() => {
        if (step !== "social" || !social) return;
        let stopped = false;
        const started = Date.now();
        const poll = async () => {
            if (stopped) return;
            if (Date.now() - started > 10 * 60 * 1000) {
                stopped = true; setStep("start"); setError("Login timed out. Please try again.");
                return;
            }
            try {
                const res = await apiClient.post("/api/auth/oauth", { poll: social.nonce });
                if (res.status === 200 && res.data?.user && !stopped) { stopped = true; finish(res.data); }
            } catch { /* offline for a moment — keep polling */ }
        };
        const timer = setInterval(poll, 2500);
        // Back in the app: either the login finished or the user closed/cancelled the sign-in page.
        // Poll now and once more after a short grace (server may lag the redirect); still no user → cancelled.
        const onVisible = async () => {
            if (document.visibilityState !== "visible" || stopped) return;
            await poll();
            if (stopped) return;
            await new Promise((r) => setTimeout(r, 4000));
            await poll();
            if (!stopped && document.visibilityState === "visible") { stopped = true; setSocial(null); go("start"); }
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => { stopped = true; clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, social]);

    // No card surface: the form sits straight on the page background (see CLAUDE.md "No cards").
    const card = "w-full max-w-md mx-auto space-y-4";
    const submitBtn = (label) => (
        <button type="submit" disabled={busy} className="btn btn-primary w-full h-12 rounded-xl text-base">
            {busy ? <span className="loading loading-spinner loading-sm" /> : label}
        </button>
    );

    if (step === "social") {
        const name = social?.provider === "apple" ? "Apple" : "Google";
        return (
            <div className={`${card} text-center`}>
                <RhLoader overlay={false} message="" />
                <Title sub={`Complete the ${name} sign-in and we'll log you in automatically. If the sign-in page stays open after success, close it.`}>
                    Waiting for {name}…
                </Title>
                <Msg error={error} />
                <button type="button" className="btn btn-primary w-full rounded-xl" onClick={() => startSocial(social.provider)}>Open sign-in again</button>
                <button type="button" className="btn btn-secondary w-full rounded-xl" onClick={() => { setSocial(null); go("start"); }}>Cancel</button>
            </div>
        );
    }

    if (step === "otp") {
        return (
            <form className={card} onSubmit={(e) => { e.preventDefault(); verifyLogin(); }}>
                <BackLink onClick={() => go("start")} />
                <Title sub={<>Enter the 6-digit code sent to <b className="text-base-content">+91 {phone}</b></>}>Verify mobile</Title>
                <OtpInput value={code} onChange={setCode} onComplete={verifyLogin} />
                <Msg error={error} info={info} />
                {submitBtn("Verify & Continue")}
                <ResendButton left={resendLeft} busy={busy} onResend={() => sendOtp("login", "otp")} />
            </form>
        );
    }

    if (step === "password") {
        return (
            <form className={card} onSubmit={passwordLogin}>
                <BackLink onClick={() => go("start")} />
                <Title sub="Use the email or mobile number of your account.">Login with password</Title>
                <Field icon={Mail}>
                    <input type="text" autoComplete="username" placeholder="Email or mobile number" className={`${inputCls} pl-11`}
                        value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
                </Field>
                <PasswordInput value={password} onChange={setPassword} />
                <Msg error={error} info={info} />
                {submitBtn("Login")}
                <button type="button" onClick={() => go("forgot")} className="text-sm font-semibold text-primary underline mx-auto block">
                    Forgot password?
                </button>
            </form>
        );
    }

    if (step === "forgot") {
        return (
            <form className={card} onSubmit={(e) => { e.preventDefault(); sendOtp("reset", "forgot-otp"); }}>
                <BackLink onClick={() => go("password")} />
                <Title sub="We'll send an OTP to your registered mobile number or email.">Forgot password</Title>
                <Field icon={KeyRound}>
                    <input type="text" autoComplete="username" placeholder="Email or mobile number" className={`${inputCls} pl-11`}
                        value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
                </Field>
                <Msg error={error} info={info} />
                {submitBtn("Send OTP")}
            </form>
        );
    }

    if (step === "forgot-otp") {
        return (
            <form className={card} onSubmit={resetPassword}>
                <BackLink onClick={() => go("forgot")} />
                <Title sub={<>OTP sent to <b className="text-base-content">{identifier}</b></>}>Set new password</Title>
                <OtpInput value={code} onChange={setCode} />
                <PasswordInput value={newPassword} onChange={setNewPassword} placeholder="New password (min 6 characters)" autoComplete="new-password" />
                <PasswordInput value={confirmPassword} onChange={setConfirmPassword} placeholder="Confirm new password" autoComplete="new-password" />
                <Msg error={error} info={info} />
                {submitBtn("Save password & Login")}
                <ResendButton left={resendLeft} busy={busy} onResend={() => sendOtp("reset", "forgot-otp")} />
            </form>
        );
    }

    // start
    return (
        <div className="w-full max-w-md mx-auto">
            <p className="text-sm text-base-content/70 mb-3 px-1">Login or create your account in seconds</p>

            <form className="space-y-3" onSubmit={(e) => {
                e.preventDefault();
                if (Date.now() < socialUntil.current) return; // ghost click from the sign-in sheet
                otpTappedAt.current = Date.now();
                if (phone.length !== 10) return setError("Enter your 10-digit mobile number.");
                sendOtp("login", "otp");
            }}>
                <PhoneInput value={phone} onChange={setPhone} />
                <button type="submit" disabled={!!busy} className="btn btn-primary w-full h-12 rounded-xl text-base gap-2">
                    {busy === true ? <span className="loading loading-spinner loading-sm" /> : <><Phone className="w-4 h-4" /> Get OTP</>}
                </button>
                <Msg error={error} info={info} />
            </form>

            <div className="flex items-center gap-3 text-xs text-base-content/50 my-4">
                <span className="flex-1 h-px bg-primary/20" /> or continue with <span className="flex-1 h-px bg-primary/20" />
            </div>

            <div className={`grid gap-3 ${isAndroid ? "grid-cols-1" : "grid-cols-2"}`}>
                <button type="button" onClick={() => startSocial("google")} disabled={!!busy}
                    className="btn btn-outline btn-primary h-12 rounded-xl gap-2 font-semibold">
                    {busy === "google" ? <span className="loading loading-spinner loading-sm" /> : <><FcGoogle className="w-5 h-5" /> Google</>}
                </button>
                {!isAndroid && (
                    <button type="button" onClick={() => startSocial("apple")} disabled={!!busy}
                        className="btn btn-outline btn-primary h-12 rounded-xl gap-2 font-semibold">
                        {busy === "apple" ? <span className="loading loading-spinner loading-sm" /> : <><SiApple className="w-[18px] h-[18px] -mt-0.5 text-base-content" /> Apple</>}
                    </button>
                )}
            </div>

            <button type="button" onClick={() => go("password")}
                className="mt-2 mx-auto flex items-center gap-2 text-sm font-semibold text-primary py-2 px-3">
                <Lock className="w-4 h-4" /> Login with email / password
            </button>

            <p className="text-xs text-base-content/50 text-center mt-2">
                By continuing you agree to our{" "}
                <a href="/privacy" className="underline text-primary">Terms &amp; Privacy Policy</a>
            </p>
        </div>
    );
}

// Shown after the first OTP/Google/Apple login when the account has no name yet.
export function CompleteProfile({ user, onDone }) {
    const [fullName, setFullName] = useState(user?.fullName || "");
    const [gender, setGender] = useState(user?.gender || "");
    const [areaMasjid, setAreaMasjid] = useState(user?.areaMasjid || "");
    const [address, setAddress] = useState(user?.address || "");
    const [mobile, setMobile] = useState(user?.mobile || "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    async function save(e) {
        e.preventDefault();
        if (!fullName.trim()) return setError("Please enter your full name.");
        if (!areaMasjid) return setError("Please select your area masjid.");
        if (!address.trim()) return setError("Please enter your address.");
        if (!user.phone && mobile && mobile.length !== 10) return setError("Mobile number must be 10 digits.");
        setBusy(true); setError(null);
        try {
            const { data } = await apiClient.patch("/api/auth/register", {
                id: user.id, fullName: fullName.trim(), gender, areaMasjid, address: address.trim(),
                ...(!user.phone && { mobile: mobile || null }), // phone logins already have their number
            });
            saveLoggedInUser(data.user);
            onDone?.(data.user);
        } catch (err) {
            setError(apiError(err));
        } finally {
            setBusy(false);
        }
    }

    return (
        <form onSubmit={save} className="w-full max-w-md mx-auto space-y-4">
            <Title sub="A few more details help us show you the right masjid and times.">Complete your profile</Title>
            <Field icon={User}>
                <input type="text" autoComplete="name" placeholder="Full name *" className={`${inputCls} pl-11`} value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
            </Field>
            <select value={gender} onChange={(e) => setGender(e.target.value)} className="select w-full h-12 rounded-xl bg-transparent text-base-content border-primary/40 focus:border-primary">
                <option value="">Gender (optional)</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
            </select>
            {!user.phone && <Field icon={Phone}>
                <input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="Mobile number (optional)" className={`${inputCls} pl-11`} value={mobile} onChange={(e) => { const v = e.target.value; if (/^\d*$/.test(v) && v.length <= 10) setMobile(v); }} />
            </Field>}
            <AreaMasjidSelect value={areaMasjid} onChange={setAreaMasjid} />
            <Field icon={MapPin}>
                <input type="text" autoComplete="street-address" placeholder="Colony, Area, City *" className={`${inputCls} pl-11`} value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
            <Msg error={error} />
            <button type="submit" disabled={busy} className="btn btn-primary w-full h-12 rounded-xl text-base">
                {busy ? <span className="loading loading-spinner loading-sm" /> : "Save & Continue"}
            </button>
        </form>
    );
}
