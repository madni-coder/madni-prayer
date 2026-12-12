"use client";
import React, { useState, useEffect } from "react";
import PageHeader from "../../components/PageHeader.client";
import { FaUser, FaEnvelope, FaMapMarkerAlt, FaMosque, FaPhone, FaSignOutAlt, FaTrashAlt, FaPencilAlt, FaCheck, FaTimes } from "react-icons/fa";
import apiClient from "../../lib/apiClient";
import AuthPanel, { CompleteProfile, needsSetup } from "../../components/AuthPanel.client";
import RhLoader from "../../components/RhLoader.client";
import AnimatedLooader from "../../components/animatedLooader";
import AddressSelect from "../../components/AddressSelect.client";
import AreaMasjidSelect from "../../components/AreaMasjidSelect.client";
import ErrorPopup from "../../components/ErrorPopup";
import NekiDashboard from "./NekiDashboard";
import { useRouter } from "next/navigation";

export default function MyProfilePage() {
    const router = useRouter();
    const [returnTo, setReturnTo] = useState(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const sp = new URLSearchParams(window.location.search);
            const rt = sp.get('returnTo');
            if (rt) setReturnTo(rt);
        } catch (e) {
            // ignore
        }
    }, []);
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [authStep, setAuthStep] = useState("start");
    const [gender, setGender] = useState("");
    const [fullName, setFullName] = useState("");
    const [address, setAddress] = useState("");
    const [areaMasjid, setAreaMasjid] = useState("");
    const [areaRaipur, setAreaRaipur] = useState(); // city of the picked area masjid, drives the address tab
    const [mobileValue, setMobileValue] = useState("");
    const [email, setEmail] = useState("");
    const [showSuccessToast, setShowSuccessToast] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [profileUser, setProfileUser] = useState(null);
    const [draft, setDraft] = useState(null); // non-null = editing
    const [tab, setTab] = useState("neki"); // "neki" | "profile"
    const [initializing, setInitializing] = useState(true);
    const [apiErrorPopup, setApiErrorPopup] = useState(null);

    // On mount: show the saved login straight from localStorage, no network call.
    useEffect(() => {
        try {
            const ud = JSON.parse(localStorage.getItem('userData'));
            if (ud) applyUser(ud);
            if (ud || localStorage.getItem('userSession')) setIsAuthenticated(true);
            localStorage.removeItem('registerUsers'); // old all-users cache
        } catch (err) {
            console.error('Auth check error', err);
        }
        setInitializing(false);
    }, []);

    // If profileUser is populated (from API or localStorage), ensure we mark as authenticated
    useEffect(() => {
        if (profileUser) setIsAuthenticated(true);
    }, [profileUser]);

    function applyUser(u) {
        setProfileUser(u);
        setFullName(u?.fullName || '');
        setEmail(u?.email || '');
        setAddress(u?.address || '');
        setAreaMasjid(u?.areaMasjid || '');
        setMobileValue(u?.mobile || '');
        setGender(u?.gender || '');
    }

    // Leave the page only after the loader has been seen, so login doesn't jump abruptly.
    const [redirecting, setRedirecting] = useState(false);
    useEffect(() => {
        if (!redirecting) return;
        const t = setTimeout(() => router.push(returnTo), 1200);
        return () => clearTimeout(t);
    }, [redirecting, returnTo, router]);
    // Came from tasbih/zikr etc. → go back there; otherwise stay here on Meri Nekiyaan.
    const goBack = () => { setTab("neki"); if (returnTo) setRedirecting(true); };

    // AuthPanel already saved userData; new accounts stay here to fill CompleteProfile.
    function handleLoggedIn(user) {
        applyUser(user);
        setTab("neki");
        setIsAuthenticated(true);
        setSuccessMessage(user?.fullName ? "Logged in successfully!" : "Verified! Complete your profile.");
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 2000);
        if (!needsSetup(user)) goBack();
    }


    function startEdit() {
        setTab("profile");
        setDraft({ fullName, address, areaMasjid, mobile: mobileValue });
    }

    async function saveProfile(e) {
        e.preventDefault();
        const name = draft.fullName.trim();
        const mobile = draft.mobile;
        if (!name) return setApiErrorPopup('Please enter your full name.');
        if (!draft.areaMasjid) return setApiErrorPopup('Please select your area masjid.');
        if (!draft.address.trim()) return setApiErrorPopup('Please enter your address.');
        // an older saved number that isn't 10 digits must not block editing the other fields
        if (mobile && mobile !== mobileValue && mobile.length !== 10) return setApiErrorPopup('Mobile number must be 10 digits.');
        setLoading(true);
        try {
            // empty optional fields are saved as null
            const { data } = await apiClient.patch('/api/auth/register', {
                id: profileUser.id,
                fullName: name,
                address: draft.address.trim(),
                areaMasjid: draft.areaMasjid,
                mobile: mobile || null,
            });
            applyUser(data.user);
            try { localStorage.setItem('userData', JSON.stringify(data.user)); } catch (e) { }
            setDraft(null); // stays in edit mode on failure so nothing typed is lost
            setSuccessMessage('Profile updated');
            setShowSuccessToast(true);
            setTimeout(() => setShowSuccessToast(false), 2000);
        } catch (err) {
            console.error('Update error', err);
            setApiErrorPopup(err?.response?.data ? JSON.stringify(err.response.data, null, 2) : String(err?.message || err));
        } finally {
            setLoading(false);
        }
    }

    // Function to get initials from full name
    const getInitials = (name) => {
        if (!name) return 'U';
        const parts = name.trim().split(' ');
        if (parts.length === 1) return parts[0][0].toUpperCase();
        return (parts[0][0] + parts[1][0]).toUpperCase();
    };

    const tabSwitcher = (
        <div role="tablist" className="grid grid-cols-2 gap-1 p-1 mt-1 rounded-full bg-primary/10 border border-primary/25">
            {[["neki", "Meri Nekiyaan"], ["profile", "Profile"]].map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)}
                    className={`h-9 rounded-full text-sm font-semibold transition-colors ${tab === id ? "bg-primary text-primary-content" : "text-base-content/70"}`}>
                    {label}
                </button>
            ))}
        </div>
    );

    return (
        <div className="relative min-h-screen overflow-hidden bg-base-100 pb-24 pt-3 px-4">
            {/* Subtle pattern SVG */}
            <svg className="absolute inset-0 w-full h-full opacity-5 pointer-events-none" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <pattern id="p" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M40 0 L0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.08" />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#p)" />
            </svg>

            <div className="w-full max-w-full relative z-10">

                {/* Title Section */}
                <PageHeader title="My Profile" onBack={() => router.push("/")} className="!mb-3" />
                {/* Full Width Form */}
                <div className="w-full">
                    {initializing ? (
                        <div className="w-full flex justify-center py-12"><RhLoader overlay={false} message="Loading profile..." /></div>
                    ) : isAuthenticated ? (
                        profileUser && needsSetup(profileUser) ? (
                            <CompleteProfile user={profileUser} onDone={(u) => { applyUser(u); goBack(); }} />
                        ) : (
                            <div className="w-full max-w-2xl mx-auto">
                                {/* Identity header */}
                                <div className="flex items-center gap-4 py-1">
                                    <div className="rh-gold-rim p-[3px] shrink-0">
                                        <div className="w-16 h-16 rounded-full bg-base-100 flex items-center justify-center text-xl font-bold font-serif text-yellow-400 light:text-yellow-600">
                                            {getInitials(fullName || profileUser?.fullName)}
                                        </div>
                                    </div>
                                    <div className="min-w-0 flex-1 text-lg leading-tight font-bold font-serif text-base-content break-words">{fullName || profileUser?.fullName || 'User'}</div>
                                    {!draft && (
                                        <button type="button" onClick={startEdit} className="btn btn-ghost h-10 min-h-10 px-4 shrink-0 rounded-full border border-yellow-400/40 bg-yellow-400/10 text-yellow-400 light:text-yellow-700">
                                            <FaPencilAlt /> Edit
                                        </button>
                                    )}
                                </div>

                                {/* Gold divider with a small diamond */}
                                <div aria-hidden="true" className="flex items-center gap-3 mt-4 mb-1">
                                    <span className="h-px flex-1 bg-gradient-to-r from-transparent to-yellow-400/40" />
                                    <span className="w-1.5 h-1.5 rotate-45 bg-yellow-400" />
                                    <span className="h-px flex-1 bg-gradient-to-l from-transparent to-yellow-400/40" />
                                </div>

                                {!draft && tabSwitcher}

                                {tab === "neki" && !draft && profileUser && <NekiDashboard user={profileUser} />}

                                <form onSubmit={saveProfile} className={tab === "profile" || draft ? "" : "hidden"}>
                                    <div className="divide-y divide-yellow-400/10 light:divide-base-300">
                                        {[
                                            { field: 'fullName', label: 'Full Name', Icon: FaUser, value: fullName || profileUser?.fullName, hide: !draft }, // the header already shows the name
                                            { label: 'Email', Icon: FaEnvelope, value: email || profileUser?.email, hide: !(email || profileUser?.email) },
                                            { field: 'address', label: 'Saved Address', Icon: FaMapMarkerAlt, value: address || profileUser?.address },
                                            { field: 'areaMasjid', label: 'Area Masjid', Icon: FaMosque, value: areaMasjid || profileUser?.areaMasjid },
                                            { field: 'mobile', label: 'Mobile Number', Icon: FaPhone, value: mobileValue || profileUser?.mobile, digits: true },
                                        ].filter(r => !r.hide).map(({ field, label, Icon, value, digits }) => (
                                            <div key={label} className="flex items-center gap-4 py-3.5">
                                                <div className="w-11 h-11 rounded-2xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400 light:text-yellow-600 shrink-0">
                                                    <Icon className="text-lg" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-[11px] uppercase tracking-[0.15em] text-yellow-400/80 light:text-yellow-700">{label}</div>
                                                    {!draft || !field ? (
                                                        <div className={`text-base font-semibold break-words mt-0.5 ${value ? 'text-base-content' : 'text-base-content/45 font-normal'}`}>{value || 'Not provided'}</div>
                                                    ) : field === 'areaMasjid' ? (
                                                        <div className="mt-1">
                                                            <AreaMasjidSelect value={draft.areaMasjid} onChange={(v) => setDraft((d) => ({ ...d, areaMasjid: v }))} onCityChange={setAreaRaipur} />
                                                        </div>
                                                    ) : field === 'address' ? (
                                                        <div className="mt-1">
                                                            <AddressSelect value={draft.address} onChange={(v) => setDraft((d) => ({ ...d, address: v }))} raipur={areaRaipur} />
                                                        </div>
                                                    ) : (
                                                        <input
                                                            aria-label={label}
                                                            className="input input-bordered border-primary/40 rounded-full w-full h-11 text-base mt-1"
                                                            value={draft[field]}
                                                            inputMode={digits ? 'numeric' : undefined}
                                                            onChange={(e) => {
                                                                const v = e.target.value;
                                                                if (!digits || (/^\d*$/.test(v) && v.length <= 10)) setDraft((d) => ({ ...d, [field]: v }));
                                                            }}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {draft && (
                                        <div className="flex gap-3 pt-3">
                                            <button type="button" className="btn btn-ghost rounded-full flex-1" onClick={() => setDraft(null)} disabled={loading}>
                                                <FaTimes /> Cancel
                                            </button>
                                            <button type="submit" className="btn btn-primary rounded-full flex-1" disabled={loading}>
                                                {loading ? <span className="loading loading-spinner loading-sm" /> : <><FaCheck /> Save</>}
                                            </button>
                                        </div>
                                    )}
                                </form>

                                <div className={draft || tab !== "profile" ? "hidden" : "flex flex-col gap-2 pt-5"}>
                                    <button
                                        onClick={() => {
                                            localStorage.removeItem('userSession');
                                            localStorage.removeItem('userData');
                                            localStorage.removeItem('neki_cache');
                                            setIsAuthenticated(false);
                                            setProfileUser(null);
                                            setSuccessMessage("Logged out successfully!");
                                            setShowSuccessToast(true);
                                            setTimeout(() => setShowSuccessToast(false), 3000);
                                        }}
                                        className="btn btn-ghost h-12 rounded-full w-full text-base border border-yellow-400/40 bg-yellow-400/10 text-yellow-400 light:text-yellow-700"
                                    >
                                        <FaSignOutAlt /> Log Out
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setShowDeleteModal(true)}
                                        className="btn btn-ghost btn-sm rounded-full self-center text-base-content/60"
                                    >
                                        <FaTrashAlt /> Delete my account
                                    </button>
                                </div>

                                {showDeleteModal && (
                                    <div className="fixed inset-0 z-50 flex items-center justify-center">
                                        <div className="absolute inset-0 bg-black/50" onClick={() => setShowDeleteModal(false)} />
                                        <div className="relative w-full max-w-md mx-4 rounded-3xl p-6 shadow-xl z-10 bg-base-100 text-base-content border border-base-content/10" onClick={(e) => e.stopPropagation()}>
                                            <h3 className="text-lg font-bold mb-2">Delete account?</h3>
                                            <p className="mb-5 text-sm text-base-content/70">Deleting the account will lose all your data. Are you sure?</p>
                                            <div className="flex items-center justify-end gap-3">
                                                <button autoFocus type="button" className="btn btn-primary rounded-full" onClick={() => setShowDeleteModal(false)}>No</button>
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary rounded-full"
                                                    onClick={async () => {
                                                        try {
                                                            await apiClient.delete('/api/auth/delete', { data: { id: profileUser?.id, email: profileUser?.email } });
                                                            try { localStorage.removeItem('userSession'); } catch (e) { }
                                                            try { localStorage.removeItem('userData'); } catch (e) { }
                                                            setShowDeleteModal(false);
                                                            setIsAuthenticated(false);
                                                            setProfileUser(null);
                                                            setSuccessMessage('Account deleted');
                                                            setShowSuccessToast(true);
                                                            setTimeout(() => setShowSuccessToast(false), 3000);
                                                            try { router.push('/'); } catch (e) { }
                                                        } catch (err) {
                                                            console.error('Delete error', err);
                                                            setError(err?.response?.data?.error || 'Failed to delete account');
                                                            setApiErrorPopup(err?.response?.data ? JSON.stringify(err.response.data, null, 2) : String(err));
                                                        }
                                                    }}
                                                >
                                                    Yes, delete
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    ) : (
                        <div className="w-full max-w-2xl mx-auto">
                            {(tab === "neki" || authStep === "start") && tabSwitcher}
                            {tab === "neki" ? <NekiDashboard guest onLogin={() => setTab("profile")} /> : <div className="pt-4"><AuthPanel returnTo={returnTo} onLoggedIn={handleLoggedIn} onStepChange={setAuthStep} /></div>}
                        </div>
                    )}
                </div>
            </div>
            {redirecting && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-base-100">
                    <AnimatedLooader message="Logged in! Taking you in..." />
                </div>
            )}
            {/* The new Error Popup component */}
            <ErrorPopup error={apiErrorPopup} onClose={() => setApiErrorPopup(null)} />

            {showSuccessToast && (
                <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-3xl">
                    <div className="bg-primary text-primary-content px-6 py-3 rounded-full shadow-lg flex items-center gap-3 w-full h-12">
                        <div className="flex items-center gap-3 flex-1">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                            <span className="font-semibold truncate">{successMessage}</span>
                        </div>
                    </div>
                </div>
            )}
            {/* Logout card shown inside profile grid (rendered below Mobile card) */}
        </div>
        // </div>
    );
}

