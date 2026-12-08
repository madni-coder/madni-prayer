"use client";
import React, { useState, useEffect } from "react";
import PageHeader from "../../components/PageHeader.client";
import { FaUser, FaEnvelope, FaMapMarkerAlt, FaMosque, FaPhone, FaSignOutAlt, FaTrashAlt, FaPencilAlt, FaCheck, FaTimes } from "react-icons/fa";
import apiClient from "../../lib/apiClient";
import AuthPanel, { CompleteProfile } from "../../components/AuthPanel.client";
import RhLoader from "../../components/RhLoader.client";
import ErrorPopup from "../../components/ErrorPopup";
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
    const [gender, setGender] = useState("");
    const [fullName, setFullName] = useState("");
    const [address, setAddress] = useState("");
    const [areaMasjid, setAreaMasjid] = useState("");
    const [mobileValue, setMobileValue] = useState("");
    const [email, setEmail] = useState("");
    const [showSuccessToast, setShowSuccessToast] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [profileLoading, setProfileLoading] = useState(true);
    const [profileUser, setProfileUser] = useState(null);
    const [editField, setEditField] = useState(null);
    const [tempValue, setTempValue] = useState('');
    const [initializing, setInitializing] = useState(true);
    const [apiErrorPopup, setApiErrorPopup] = useState(null);

    // On mount: check for auth token/session. If present, fetch user details from API.
    useEffect(() => {
        try {
            if (typeof window === 'undefined') return;
            const sessionRaw = localStorage.getItem('userSession');
            const userDataRaw = localStorage.getItem('userData');

            if (sessionRaw || userDataRaw) {
                setIsAuthenticated(true);
                setProfileLoading(true);

                // Prefer local userData to display quickly, but still call API to get latest data
                let localEmail = null;
                let localId = null;
                if (userDataRaw) {
                    try {
                        const ud = JSON.parse(userDataRaw);
                        localEmail = ud.email || null;
                        localId = ud.id || null;
                        setProfileUser(ud);
                        setFullName(ud.fullName || '');
                        setEmail(ud.email || '');
                        setAddress(ud.address || '');
                        setAreaMasjid(ud.areaMasjid || '');
                        setMobileValue(ud.mobile || '');
                        setGender(ud.gender || '');
                    } catch (e) {
                        // ignore parse error
                    }
                }

                // Call GET API once (cache in localStorage) to fetch latest users and pick matching user by email
                (async () => {
                    try {
                        let users = null;

                        // Try to read cached users from localStorage
                        try {
                            const cached = localStorage.getItem('registerUsers');
                            if (cached) users = JSON.parse(cached);
                        } catch (e) {
                            // if parse fails, remove corrupt cache
                            try { localStorage.removeItem('registerUsers'); } catch (ee) { }
                            users = null;
                        }

                        // If no cache, call the API once and store the result
                        if (!users) {
                            try {
                                const res = await apiClient.get('/api/auth/register');
                                users = res?.data?.users || [];
                                try {
                                    localStorage.setItem('registerUsers', JSON.stringify(users));
                                } catch (e) {
                                    // ignore storage errors (e.g., quota)
                                }
                            } catch (err) {
                                console.error('Failed to fetch register users', err);
                                setApiErrorPopup(err?.response?.data ? JSON.stringify(err.response.data, null, 2) : String(err));
                                users = [];
                            }
                        }

                        const matchEmail = localEmail || (sessionRaw ? (() => { try { return JSON.parse(sessionRaw).user?.email } catch (e) { return null } })() : null);
                        if ((localId || matchEmail) && Array.isArray(users)) {
                            const found = users.find(u => (localId && u.id === localId) || (matchEmail && u.email === matchEmail));
                            if (found) {
                                setProfileUser(found);
                                setFullName(found.fullName || '');
                                setEmail(found.email || '');
                                setAddress(found.address || '');
                                setAreaMasjid(found.areaMasjid || '');
                                setMobileValue(found.mobile || '');
                                setGender(found.gender || '');
                            }
                        }
                    } catch (err) {
                        console.error('Failed to fetch profile users', err);
                    } finally {
                        setProfileLoading(false);
                        setInitializing(false);
                    }
                })();
            } else {
                // No session found
                setProfileLoading(false);
                setInitializing(false);
            }
        } catch (err) {
            console.error('Auth check error', err);
            setProfileLoading(false);
            setInitializing(false);
        }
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

    function goBack() {
        try { router.push(returnTo || '/'); } catch (e) { window.location.href = returnTo || '/'; }
    }

    // AuthPanel already saved userData; new accounts stay here to fill CompleteProfile.
    function handleLoggedIn(user) {
        applyUser(user);
        setIsAuthenticated(true);
        setSuccessMessage(user?.fullName ? "Logged in successfully!" : "Verified! Complete your profile.");
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 2000);
        if (user?.fullName) goBack();
    }

    const isDark = typeof window !== "undefined" && document.documentElement.getAttribute("data-theme") === "dark";

    function handleEditClick(field) {
        setEditField(field);
        if (field === 'fullName') setTempValue(fullName || profileUser?.fullName || '');
        else if (field === 'address') setTempValue(address || profileUser?.address || '');
        else if (field === 'areaMasjid') setTempValue(areaMasjid || profileUser?.areaMasjid || '');
        else if (field === 'mobile') setTempValue(mobileValue || profileUser?.mobile || '');
        else setTempValue('');
    }

    async function saveField(field) {
        if (!profileUser) {
            setError('No user to update');
            return;
        }
        setLoading(true);
        try {
            const payload = { id: profileUser.id };
            // treat empty string as null for optional fields
            payload[field] = tempValue === '' ? null : tempValue;

            const res = await apiClient.patch('/api/auth/register', payload);
            const data = res?.data;
            if (data?.user) {
                const user = data.user;
                setProfileUser(user);
                setFullName(user.fullName || '');
                setAddress(user.address || '');
                setAreaMasjid(user.areaMasjid || '');
                setMobileValue(user.mobile || '');
                try { localStorage.setItem('userData', JSON.stringify(user)); } catch (e) { }
                // Also update registerUsers cache if present so UI doesn't keep showing stale cached user list
                try {
                    const cached = localStorage.getItem('registerUsers');
                    if (cached) {
                        const usersArr = JSON.parse(cached);
                        const idx = usersArr.findIndex(u => u.id === user.id || u.email === user.email);
                        if (idx !== -1) {
                            usersArr[idx] = user;
                        } else {
                            usersArr.unshift(user);
                        }
                        localStorage.setItem('registerUsers', JSON.stringify(usersArr));
                    }
                } catch (e) { }
                setSuccessMessage('Profile updated');
                setShowSuccessToast(true);
                setTimeout(() => setShowSuccessToast(false), 2000);
            } else {
                setError(data?.error || 'Failed to update');
            }
        } catch (err) {
            console.error('Update error', err);
            const msg = err?.response?.data?.error || err?.message || 'Update failed';
            setError(msg);
            const errDetails = err.response?.data ? JSON.stringify(err.response.data, null, 2) : (err.message + (err.config ? `\\nTarget: ${err.config.baseURL || ''}${err.config.url}\\nMethod: ${err.config.method}` : ''));
            setApiErrorPopup(errDetails);
        } finally {
            setLoading(false);
            setEditField(null);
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
                <PageHeader title="My Profile" onBack={() => router.push("/")} className="mb-8" />
                {/* Full Width Form */}
                <div className="w-full">
                    {initializing ? (
                        <div className="w-full flex justify-center py-12"><RhLoader overlay={false} message="Loading profile..." /></div>
                    ) : isAuthenticated ? (
                        profileLoading ? (
                            <div className="w-full flex justify-center py-12"><RhLoader overlay={false} message="Loading profile..." /></div>
                        ) : profileUser && !profileUser.fullName ? (
                            <CompleteProfile user={profileUser} onDone={(u) => { applyUser(u); goBack(); }} />
                        ) : (
                            <div className="w-full space-y-2 p-2">
                                {/* Welcome Banner */}
                                <div className="bg-gradient-to-r from-primary to-secondary p-2 flex items-center gap-3 rounded-xl ">
                                    <div className="w-12 h-12 rounded-xl bg-white/30 backdrop-blur-sm flex items-center justify-center border-2 border-white/50">
                                        <span className="text-2xl font-bold text-white">
                                            {getInitials(fullName || profileUser?.fullName)}
                                        </span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-white/90 text-xxl font-medium">Welcome</div>
                                        <div className="text-white text-lg font-bold truncate">{fullName || profileUser?.fullName || 'User'}</div>
                                    </div>
                                </div>

                                {/* Profile Items List */}
                                {/* Full Name */}
                                <div className="flex items-center gap-3 p-3">
                                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                                        <FaUser className="text-base text-white light:text-base-content" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-xs text-base-content/60 dark:text-base-content/70">My Profile</div>
                                        {editField === 'fullName' ? (
                                            <div className="flex items-center gap-2">
                                                <input
                                                    className="input input-ghost w-full h-8 p-0 text-sm"
                                                    value={tempValue}
                                                    onChange={(e) => setTempValue(e.target.value)}
                                                    autoFocus
                                                />
                                                <button aria-label="Save full name" className="btn btn-sm btn-square btn-primary" onClick={() => saveField('fullName')} disabled={loading}>
                                                    <FaCheck />
                                                </button>
                                                <button aria-label="Cancel full name edit" className="btn btn-sm btn-square btn-ghost" onClick={() => setEditField(null)} disabled={loading}>
                                                    <FaTimes />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="font-semibold text-sm text-base-content truncate">{fullName || profileUser?.fullName || 'Not Provided'}</div>
                                                <button title="Edit Full Name" onClick={() => handleEditClick('fullName')} className="ml-2 text-base text-base-content/60 hover:text-primary">
                                                    <FaPencilAlt />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Email */}
                                {(email || profileUser?.email) && <div className="flex items-center gap-3 p-3">
                                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                                        <FaEnvelope className="text-base text-white light:text-base-content" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-xs text-base-content/60 dark:text-base-content/70">Email</div>
                                        <div className="font-semibold text-sm text-base-content truncate">{email || profileUser?.email}</div>
                                    </div>
                                </div>}

                                {/* Address */}
                                <div className="flex items-center gap-3 p-3">
                                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                                        <FaMapMarkerAlt className="text-base text-white light:text-base-content" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-xs text-base-content/60 dark:text-base-content/70">Saved Addresses</div>
                                        {editField === 'address' ? (
                                            <div className="flex items-center gap-2">
                                                <input className="input input-ghost w-full h-8 p-0 text-sm" value={tempValue} onChange={(e) => setTempValue(e.target.value)} autoFocus />
                                                <button aria-label="Save address" className="btn btn-sm btn-square btn-primary" onClick={() => saveField('address')} disabled={loading}>
                                                    <FaCheck />
                                                </button>
                                                <button aria-label="Cancel address edit" className="btn btn-sm btn-square btn-ghost" onClick={() => setEditField(null)} disabled={loading}>
                                                    <FaTimes />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="font-semibold text-sm text-base-content truncate">{address || profileUser?.address || 'Not Provided'}</div>
                                                <button title="Edit Address" onClick={() => handleEditClick('address')} className="ml-2 text-base text-base-content/60 hover:text-primary">
                                                    <FaPencilAlt />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Area Masjid */}
                                <div className="flex items-center gap-3 p-3">
                                    <div className="w-10 h-10 rounded-full bg-secondary/20 flex items-center justify-center flex-shrink-0">
                                        <FaMosque className="text-base text-white light:text-base-content" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-xs text-base-content/60 dark:text-base-content/70">Area Masjid</div>
                                        {editField === 'areaMasjid' ? (
                                            <div className="flex items-center gap-2">
                                                <input className="input input-ghost w-full h-8 p-0 text-sm" value={tempValue} onChange={(e) => setTempValue(e.target.value)} autoFocus />
                                                <button aria-label="Save area masjid" className="btn btn-sm btn-square btn-primary" onClick={() => saveField('areaMasjid')} disabled={loading}>
                                                    <FaCheck />
                                                </button>
                                                <button aria-label="Cancel area masjid edit" className="btn btn-sm btn-square btn-ghost" onClick={() => setEditField(null)} disabled={loading}>
                                                    <FaTimes />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="font-semibold text-sm text-base-content truncate">{areaMasjid || profileUser?.areaMasjid || 'Not Provided'}</div>
                                                <button title="Edit Area Masjid" onClick={() => handleEditClick('areaMasjid')} className="ml-2 text-base text-base-content/60 hover:text-primary">
                                                    <FaPencilAlt />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Mobile */}
                                <div className="flex items-center gap-3 p-3">
                                    <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                                        <FaPhone className="text-base text-white light:text-base-content" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-xs text-base-content/60 dark:text-base-content/70">Mobile Number</div>
                                        {editField === 'mobile' ? (
                                            <div className="flex items-center gap-2">
                                                <input className="input input-ghost w-full h-8 p-0 text-sm" value={tempValue} onChange={(e) => {
                                                    const v = e.target.value;
                                                    if (/^\d*$/.test(v) && v.length <= 10) setTempValue(v);
                                                }} autoFocus />
                                                <button aria-label="Save mobile" className="btn btn-sm btn-square btn-primary" onClick={() => saveField('mobile')} disabled={loading}>
                                                    <FaCheck />
                                                </button>
                                                <button aria-label="Cancel mobile edit" className="btn btn-sm btn-square btn-ghost" onClick={() => setEditField(null)} disabled={loading}>
                                                    <FaTimes />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="font-semibold text-sm text-base-content truncate">{mobileValue || profileUser?.mobile || 'Not Provided'}</div>
                                                <button title="Edit Mobile" onClick={() => handleEditClick('mobile')} className="ml-2 text-base text-base-content/60 hover:text-primary">
                                                    <FaPencilAlt />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Delete Account (theme-aware) */}
                                <div className="flex items-center gap-3 p-3">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${'bg-red-600/20'}`}>
                                        <FaTrashAlt className={`text-red-300 text-base`} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <button
                                            type="button"
                                            onClick={() => setShowDeleteModal(true)}
                                            className="ml-auto text-sm text-error underline underline-offset-2 hover:opacity-80 bg-transparent p-0 border-0"
                                            aria-label="Delete My Account"
                                        >
                                            Delete My Account
                                        </button>
                                    </div>
                                </div>
                                {showDeleteModal && (
                                    <div className="fixed inset-0 z-50 flex items-center justify-center">
                                        <div className="absolute inset-0 bg-black/50" onClick={() => setShowDeleteModal(false)} />
                                        <div
                                            className={`relative w-full max-w-md mx-4 rounded-xl p-6 shadow-lg z-10 ${isDark ? 'bg-neutral-900/95 text-white light:bg-base-100 light:text-base-content' : 'rh-card text-base-content'}`}
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <h3 className="text-lg text-black font-bold mb-3">Confirm Delete ?</h3>
                                            <p className={`mb-4 text-stone-300 light:text-base-content/75`}>Deleting the account will lose all your data, are you sure you want to delete?</p>
                                            <div className="flex items-center justify-end gap-3">
                                                <button autoFocus type="button" className="btn btn-primary" onClick={() => setShowDeleteModal(false)}>No</button>
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary"
                                                    onClick={async () => {
                                                        try {
                                                            // call delete API
                                                            await apiClient.delete('/api/auth/delete', { data: { id: profileUser?.id, email: profileUser?.email } });

                                                            // on success, clear local session and navigate away
                                                            try { localStorage.removeItem('userSession'); } catch (e) { }
                                                            try { localStorage.removeItem('userData'); } catch (e) { }
                                                            // Remove from registerUsers cache as well
                                                            try {
                                                                const cached = localStorage.getItem('registerUsers');
                                                                if (cached) {
                                                                    let usersArr = JSON.parse(cached);
                                                                    usersArr = usersArr.filter(u => u.id !== profileUser?.id);
                                                                    localStorage.setItem('registerUsers', JSON.stringify(usersArr));
                                                                }
                                                            } catch (e) { }
                                                            setShowDeleteModal(false);
                                                            setIsAuthenticated(false);
                                                            setProfileUser(null);
                                                            setSuccessMessage('Account deleted');
                                                            setShowSuccessToast(true);
                                                            setTimeout(() => setShowSuccessToast(false), 3000);
                                                            // redirect to home or login
                                                            try { router.push('/'); } catch (e) { }
                                                        } catch (err) {
                                                            console.error('Delete error', err);
                                                            setError(err?.response?.data?.error || 'Failed to delete account');
                                                            setApiErrorPopup(err?.response?.data ? JSON.stringify(err.response.data, null, 2) : String(err));
                                                        }
                                                    }}
                                                >
                                                    Yes
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Logout Button */}
                                <button
                                    onClick={() => {
                                        localStorage.removeItem('userSession');
                                        localStorage.removeItem('userData');
                                        setIsAuthenticated(false);
                                        setProfileUser(null);
                                        setSuccessMessage("Logged out successfully!");
                                        setShowSuccessToast(true);
                                        setTimeout(() => setShowSuccessToast(false), 3000);
                                    }}
                                    className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-gradient-to-r from-info to-info hover:opacity-90 transition-all shadow-lg"
                                >
                                    <FaSignOutAlt className="text-base text-white" />
                                    <span className="text-white font-bold text-base">Log Out</span>
                                </button>
                            </div>
                        )
                    ) : (
                        <AuthPanel returnTo={returnTo} onLoggedIn={handleLoggedIn} />
                    )}
                </div>
            </div>
            {/* The new Error Popup component */}
            <ErrorPopup error={apiErrorPopup} onClose={() => setApiErrorPopup(null)} />

            {showSuccessToast && (
                <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-3xl">
                    <div className="bg-emerald-500 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3 w-full h-12">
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

