"use client";
import React, { useState, useEffect } from "react";
import PageHeader from "../../components/PageHeader.client";
import { FaUser, FaEnvelope, FaMapMarkerAlt, FaMosque, FaPhone, FaSignOutAlt, FaTrashAlt, FaPencilAlt, FaCheck, FaTimes } from "react-icons/fa";
import apiClient from "../../lib/apiClient";
import AuthPanel, { CompleteProfile } from "../../components/AuthPanel.client";
import RhLoader from "../../components/RhLoader.client";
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
        if (!needsSetup(user)) goBack();
    }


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
                        ) : profileUser && needsSetup(profileUser) ? (
                            <CompleteProfile user={profileUser} onDone={(u) => { applyUser(u); goBack(); }} />
                        ) : (
                            <div className="w-full max-w-2xl mx-auto">
                                {/* Identity header */}
                                <div className="flex items-center gap-4 pb-5 border-b border-base-content/10">
                                    <div className="w-16 h-16 rounded-full bg-primary text-primary-content flex items-center justify-center text-2xl font-bold shrink-0">
                                        {getInitials(fullName || profileUser?.fullName)}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-xs uppercase tracking-wider text-base-content/60">Welcome</div>
                                        <div className="text-xl font-bold text-base-content truncate">{fullName || profileUser?.fullName || 'User'}</div>
                                    </div>
                                </div>

                                <div className="divide-y divide-base-content/10">
                                    {[
                                        { field: 'fullName', label: 'Full Name', Icon: FaUser, value: fullName || profileUser?.fullName },
                                        { label: 'Email', Icon: FaEnvelope, value: email || profileUser?.email, readOnly: true, hide: !(email || profileUser?.email) },
                                        { field: 'address', label: 'Saved Address', Icon: FaMapMarkerAlt, value: address || profileUser?.address },
                                        { field: 'areaMasjid', label: 'Area Masjid', Icon: FaMosque, value: areaMasjid || profileUser?.areaMasjid },
                                        { field: 'mobile', label: 'Mobile Number', Icon: FaPhone, value: mobileValue || profileUser?.mobile, digits: true },
                                    ].filter(r => !r.hide).map(({ field, label, Icon, value, readOnly, digits }) => (
                                        <div key={label} className="flex items-center gap-4 py-4">
                                            <div className="w-10 h-10 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                                                <Icon className="text-base" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-xs text-base-content/60">{label}</div>
                                                {editField === field ? (
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <input
                                                            className="input input-bordered border-primary/40 rounded-full w-full h-9 text-sm"
                                                            value={tempValue}
                                                            inputMode={digits ? 'numeric' : undefined}
                                                            onChange={(e) => {
                                                                const v = e.target.value;
                                                                if (!digits || (/^\d*$/.test(v) && v.length <= 10)) setTempValue(v);
                                                            }}
                                                            autoFocus
                                                        />
                                                        <button aria-label={`Save ${label}`} className="btn btn-sm btn-circle btn-primary" onClick={() => saveField(field)} disabled={loading}><FaCheck /></button>
                                                        <button aria-label={`Cancel ${label} edit`} className="btn btn-sm btn-circle btn-ghost" onClick={() => setEditField(null)} disabled={loading}><FaTimes /></button>
                                                    </div>
                                                ) : (
                                                    <div className={`text-sm font-semibold truncate ${value ? 'text-base-content' : 'text-base-content/45 font-normal'}`}>{value || 'Not provided'}</div>
                                                )}
                                            </div>
                                            {!readOnly && editField !== field && (
                                                <button aria-label={`Edit ${label}`} onClick={() => handleEditClick(field)} className="btn btn-sm btn-circle btn-ghost text-primary">
                                                    <FaPencilAlt />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                <div className="flex flex-col gap-3 pt-6">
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
                                                            try {
                                                                const cached = localStorage.getItem('registerUsers');
                                                                if (cached) {
                                                                    const usersArr = JSON.parse(cached).filter(u => u.id !== profileUser?.id);
                                                                    localStorage.setItem('registerUsers', JSON.stringify(usersArr));
                                                                }
                                                            } catch (e) { }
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

