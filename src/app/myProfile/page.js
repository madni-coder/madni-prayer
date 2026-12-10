"use client";
import React, { useState, useEffect } from "react";
import PageHeader from "../../components/PageHeader.client";
import { FaUser, FaEnvelope, FaMapMarkerAlt, FaMosque, FaPhone, FaSignOutAlt, FaTrashAlt, FaPencilAlt, FaCheck, FaTimes } from "react-icons/fa";
import apiClient from "../../lib/apiClient";
import AuthPanel, { CompleteProfile } from "../../components/AuthPanel.client";
import RhLoader from "../../components/RhLoader.client";
import AreaMasjidSelect from "../../components/AreaMasjidSelect.client";
import ErrorPopup from "../../components/ErrorPopup";
import { useRouter } from "next/navigation";

// New account (no name) or social/OTP signup that hasn't filled or skipped the extra details yet.
function needsSetup(u) {
    if (!u.fullName) return true;
    if (u.mobile || u.address || u.areaMasjid) return false;
    try { return !localStorage.getItem("profileSetupDone"); } catch (e) { return false; }
}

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
    const [gender, setGender] = useState("");
    const [fullName, setFullName] = useState("");
    const [address, setAddress] = useState("");
    const [areaMasjid, setAreaMasjid] = useState("");
    const [mobileValue, setMobileValue] = useState("");
    const [email, setEmail] = useState("");
    const [showSuccessToast, setShowSuccessToast] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [profileUser, setProfileUser] = useState(null);
    const [draft, setDraft] = useState(null); // non-null = editing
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
        const t = setTimeout(() => router.push(returnTo || '/'), 1200);
        return () => clearTimeout(t);
    }, [redirecting, returnTo, router]);
    const goBack = () => setRedirecting(true);

    // AuthPanel already saved userData; new accounts stay here to fill CompleteProfile.
    function handleLoggedIn(user) {
        applyUser(user);
        setIsAuthenticated(true);
        setSuccessMessage(user?.fullName ? "Logged in successfully!" : "Verified! Complete your profile.");
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 2000);
        if (!needsSetup(user)) goBack();
    }


    function startEdit() {
        setDraft({ fullName, address, areaMasjid, mobile: mobileValue });
    }

    async function saveProfile(e) {
        e.preventDefault();
        const name = draft.fullName.trim();
        const mobile = draft.mobile;
        if (!name) return setApiErrorPopup('Please enter your full name.');
        // an older saved number that isn't 10 digits must not block editing the other fields
        if (mobile && mobile !== mobileValue && mobile.length !== 10) return setApiErrorPopup('Mobile number must be 10 digits.');
        setLoading(true);
        try {
            // empty optional fields are saved as null
            const { data } = await apiClient.patch('/api/auth/register', {
                id: profileUser.id,
                fullName: name,
                address: draft.address.trim() || null,
                areaMasjid: draft.areaMasjid || null,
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

    return (
        <div className="relative min-h-screen overflow-hidden bg-base-100 pb-24 pt-6 px-4">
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
                <PageHeader title="My Profile" onBack={() => router.push("/")} className="mb-4" />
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
                                <div className="flex items-center gap-4 pb-5 border-b border-base-content/10">
                                    <div className="w-16 h-16 rounded-full bg-primary text-primary-content flex items-center justify-center text-2xl font-bold shrink-0">
                                        {getInitials(fullName || profileUser?.fullName)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs uppercase tracking-wider text-base-content/60">Welcome</div>
                                        <div className="text-xl font-bold text-base-content truncate">{fullName || profileUser?.fullName || 'User'}</div>
                                    </div>
                                    {!draft && (
                                        <button type="button" onClick={startEdit} className="btn btn-primary btn-sm rounded-full shrink-0">
                                            <FaPencilAlt /> Edit
                                        </button>
                                    )}
                                </div>

                                <form onSubmit={saveProfile}>
                                    <div className="divide-y divide-base-content/10">
                                        {[
                                            { field: 'fullName', label: 'Full Name', Icon: FaUser, value: fullName || profileUser?.fullName },
                                            { label: 'Email', Icon: FaEnvelope, value: email || profileUser?.email, hide: !(email || profileUser?.email) },
                                            { field: 'address', label: 'Saved Address', Icon: FaMapMarkerAlt, value: address || profileUser?.address },
                                            { field: 'areaMasjid', label: 'Area Masjid', Icon: FaMosque, value: areaMasjid || profileUser?.areaMasjid },
                                            { field: 'mobile', label: 'Mobile Number', Icon: FaPhone, value: mobileValue || profileUser?.mobile, digits: true },
                                        ].filter(r => !r.hide).map(({ field, label, Icon, value, digits }) => (
                                            <div key={label} className="flex items-center gap-4 py-4">
                                                <div className="w-10 h-10 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                                                    <Icon className="text-base" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-xs text-base-content/60">{label}</div>
                                                    {!draft || !field ? (
                                                        <div className={`text-sm font-semibold truncate ${value ? 'text-base-content' : 'text-base-content/45 font-normal'}`}>{value || 'Not provided'}</div>
                                                    ) : field === 'areaMasjid' ? (
                                                        <div className="mt-1">
                                                            <AreaMasjidSelect value={draft.areaMasjid} onChange={(v) => setDraft((d) => ({ ...d, areaMasjid: v }))} />
                                                        </div>
                                                    ) : (
                                                        <input
                                                            aria-label={label}
                                                            className="input input-bordered border-primary/40 rounded-full w-full h-10 text-sm mt-1"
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
                                        <div className="flex gap-3 pt-4">
                                            <button type="button" className="btn btn-ghost rounded-full flex-1" onClick={() => setDraft(null)} disabled={loading}>
                                                <FaTimes /> Cancel
                                            </button>
                                            <button type="submit" className="btn btn-primary rounded-full flex-1" disabled={loading}>
                                                {loading ? <span className="loading loading-spinner loading-sm" /> : <><FaCheck /> Save</>}
                                            </button>
                                        </div>
                                    )}
                                </form>

                                <div className={draft ? "hidden" : "flex flex-col gap-3 pt-6"}>
                                    <button
                                        onClick={() => {
                                            localStorage.removeItem('userSession');
                                            localStorage.removeItem('userData'); localStorage.removeItem('profileSetupDone');
                                            setIsAuthenticated(false);
                                            setProfileUser(null);
                                            setSuccessMessage("Logged out successfully!");
                                            setShowSuccessToast(true);
                                            setTimeout(() => setShowSuccessToast(false), 3000);
                                        }}
                                        className="btn btn-primary rounded-full w-full"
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
                                                            try { localStorage.removeItem('userData'); localStorage.removeItem('profileSetupDone'); } catch (e) { }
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
                        <AuthPanel returnTo={returnTo} onLoggedIn={handleLoggedIn} />
                    )}
                </div>
            </div>
            {redirecting && <RhLoader message="Logged in! Taking you in..." />}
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

