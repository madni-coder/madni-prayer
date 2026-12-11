"use client";
// Login / signup UI used by /myProfile: phone OTP, Google, Apple, email-or-phone
// password, forgot password (OTP → new password) and the "complete profile" step.
// API: /api/auth/{otp/send,otp/verify,oauth,login,register}. Saves `userData`
// in localStorage like the old flow, so tasbih/zikr keep working.
import { useEffect, useRef, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { SiApple } from "react-icons/si"; // official Apple mark
import { Phone, Lock, Mail, KeyRound, ArrowLeft, Eye, EyeOff, User, MapPin, ShieldCheck, Timer, RotateCw, Check } from "lucide-react";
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

const Labeled = ({ label, required, hint, children }) => (
    <div className="space-y-2">
        <p className="text-sm font-semibold text-base-content px-1">
            {label} {required && <span className="text-primary">*</span>}
            {hint && <span className="font-normal text-base-content/50">({hint})</span>}
        </p>
        {children}
    </div>
);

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

// Four digit boxes drawn under one invisible input, so SMS autofill and paste keep working.
function OtpInput({ value, onChange, onComplete, invalid }) {
    const [focused, setFocused] = useState(false);
    const caretToEnd = (e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length);
    return (
        <div className="relative w-full max-w-[17rem] mx-auto">
            <div className="grid grid-cols-4 gap-3" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => {
                    const active = focused && i === Math.min(value.length, 3);
                    const tone = invalid ? "bg-error/15" : value[i] || active ? "bg-primary/20" : "bg-primary/10";
                    return (
                        <div key={i} className={`h-16 rounded-2xl flex items-center justify-center text-3xl font-bold text-base-content transition-all duration-150 ${tone} ${active ? "-translate-y-0.5" : ""}`}>
                            {value[i] || (active && <span className="w-0.5 h-7 rounded-full bg-primary animate-pulse" />)}
                        </div>
                    );
                })}
            </div>
            <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="4-digit OTP"
                maxLength={4}
                autoFocus
                className="absolute inset-0 w-full h-full bg-transparent text-transparent caret-transparent text-base border-0 outline-none focus:outline-none focus-visible:outline-none !shadow-none selection:bg-transparent"
                value={value}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSelect={caretToEnd}
                onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "").slice(0, 4);
                    onChange(v);
                    if (v.length === 4) onComplete?.(v);
                }}
            />
        </div>
    );
}

function OtpHeader({ title, to, onChange }) {
    return (
        <div className="text-center">
            <div className="mx-auto mb-4 w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center">
                    <ShieldCheck className="w-7 h-7 text-primary" />
                </div>
            </div>
            <h2 className="text-2xl font-bold text-primary">{title}</h2>
            <p className="text-sm text-base-content/70 mt-2">Enter the 4-digit code sent to</p>
            <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2">
                <b className="text-base-content tracking-wide break-all">{to}</b>
                <button type="button" onClick={onChange} className="text-sm font-semibold text-primary underline py-1">Change</button>
            </p>
        </div>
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
    const waiting = left > 0;
    return (
        <div className="flex flex-col items-center gap-2">
            <p className="text-sm text-base-content/60">Didn&apos;t receive the code?</p>
            <button type="button" onClick={onResend} disabled={busy || waiting}
                className="btn btn-warning w-full h-12 rounded-xl gap-2 text-base shadow-md disabled:!bg-warning/10 disabled:!border-warning/40 disabled:!text-base-content/70 disabled:shadow-none">
                {waiting ? (
                    <>
                        <Timer className="w-5 h-5 text-warning" />
                        Resend OTP in <span className="font-bold tabular-nums text-base-content">00:{String(left).padStart(2, "0")}</span>
                    </>
                ) : (
                    <><RotateCw className="w-5 h-5" /> Resend OTP</>
                )}
            </button>
        </div>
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

export default function AuthPanel({ returnTo, onLoggedIn, onStepChange }) {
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

    // The page hides its tabs mid-flow: switching tab unmounts this panel and loses the OTP step.
    useEffect(() => onStepChange?.(step), [step, onStepChange]);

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
            setResendLeft(data.resendIn || 30);
            setInfo(data.bypass ? "Enter any 4 digits to continue." : data.channel === "email" ? "OTP sent to your email. Check inbox/spam." : "OTP sent by SMS.");
            setCode("");
            setStep(nextStep);
        } catch (e) {
            setError(apiError(e));
            const wait = e?.response?.data?.retryAfter;
            if (wait && wait < 60 && step === nextStep) setResendLeft(wait);
        } finally {
            setBusy(false);
        }
    }

    async function verifyLogin(c = code) {
        if (verifying.current || c.length !== 4) return;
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
        if (code.length !== 4) return setError("Enter the 4-digit OTP.");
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
    const submitBtn = (label, disabled) => (
        <button type="submit" disabled={busy || disabled} className="btn btn-primary w-full h-12 rounded-xl text-base">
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
            <form className={`${card} !space-y-6`} onSubmit={(e) => { e.preventDefault(); verifyLogin(); }}>
                <BackLink onClick={() => go("start")} />
                <OtpHeader title="Verify your number" to={`+91 ${phone}`} onChange={() => go("start")} />
                <OtpInput value={code} onChange={setCode} onComplete={verifyLogin} invalid={!!error && !code} />
                <Msg error={error} info={info} />
                {submitBtn("Verify & Continue", code.length !== 4)}
                <ResendButton left={resendLeft} busy={busy} onResend={() => sendOtp("login", "otp")} />
                <p className="text-xs text-base-content/50 text-center">Code is valid for 5 minutes. Never share it with anyone.</p>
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
                <OtpHeader title="Set new password" to={identifier} onChange={() => go("forgot")} />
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
        <form onSubmit={save} className="w-full max-w-md mx-auto space-y-5 pb-6">
            <Title sub="A few more details help us show you the right masjid and times.">Complete your profile</Title>
            <Labeled label="Full name" required>
                <Field icon={User}>
                    <input type="text" autoComplete="name" aria-label="Full name" placeholder="Enter your full name" className={`${inputCls} pl-11`} value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </Field>
            </Labeled>
            <Labeled label="Gender" hint="optional">
                <div className="grid grid-cols-2 gap-3">
                    {["Male", "Female"].map((g) => (
                        <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(gender === g ? "" : g)}
                            className={`h-12 rounded-xl flex items-center justify-center gap-2 font-semibold transition-colors ${gender === g ? "bg-primary text-primary-content" : "bg-primary/10 text-base-content/80"}`}>
                            {gender === g && <Check className="w-4 h-4" />} {g}
                        </button>
                    ))}
                </div>
            </Labeled>
            {!user.phone && <Labeled label="Mobile number" hint="optional">
                <PhoneInput value={mobile} onChange={setMobile} />
            </Labeled>}
            <AreaMasjidSelect label="Area masjid" value={areaMasjid} onChange={setAreaMasjid} />
            <Labeled label="Address" required>
                <Field icon={MapPin}>
                    <input type="text" autoComplete="street-address" aria-label="Address" placeholder="Colony, Area, City" className={`${inputCls} pl-11`} value={address} onChange={(e) => setAddress(e.target.value)} />
                </Field>
            </Labeled>
            <Msg error={error} />
            <button type="submit" disabled={busy} className="btn btn-primary w-full h-12 rounded-xl text-base">
                {busy ? <span className="loading loading-spinner loading-sm" /> : "Save & Continue"}
            </button>
        </form>
    );
}
