"use client";

import PageHeader from "../../../components/PageHeader.client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { FaEdit, FaBriefcase, FaEnvelope, FaPhone, FaMapMarkerAlt, FaMoneyBillWave, FaClock, FaTools, FaSignOutAlt, FaTrash } from "react-icons/fa";
import apiClient from "@/lib/apiClient";

// (module-level guard removed — use useRef instead to avoid HMR stale state)

export default function ResumePage() {
    const router = useRouter();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const profileRequestedRef = useRef(false);

    useEffect(() => {
        // Check authentication
        const isAuth = localStorage.getItem("jobSeekerAuth");
        if (!isAuth) {
            router.push("/jobPortal/auth/signin");
            return;
        }

        // Prevent duplicate requests in StrictMode (useRef resets on fresh mount)
        if (profileRequestedRef.current) return;
        profileRequestedRef.current = true;

        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            setError(null);

            const userId = localStorage.getItem("jobSeekerId");

            if (!userId) {
                router.push("/jobPortal/auth/signin");
                return;
            }

            const response = await apiClient.get(`/api/api-job-seekers?id=${userId}`);
            setProfile(response.data);
        } catch (err) {
            console.error("Error fetching profile:", err);
            if (err.response?.status === 404) {
                // User not found, clear localStorage and redirect to sign-in
                localStorage.removeItem("jobSeekerAuth");
                localStorage.removeItem("jobSeekerId");
                localStorage.removeItem("jobSeekerEmail");
                router.push("/jobPortal/auth/signin");
            } else {
                setError(err.response?.data?.error || err.message || "Failed to load profile");
            }
        } finally {
            setLoading(false);
        }
    };

    const handleBack = () => {
        router.push("/jobPortal/jobLists");
    };

    const handleEdit = () => {
        // Reset profile guard so fresh data is fetched when returning from edit page
        profileRequestedRef.current = false;
        router.push("/jobPortal/Resume/editResume");
    };

    const handleLogout = () => {
        // Clear authentication from localStorage
        localStorage.removeItem("jobSeekerAuth");
        localStorage.removeItem("jobSeekerId");
        localStorage.removeItem("jobSeekerEmail");

        // Reset request guard
        profileRequestedRef.current = false;

        // Redirect to sign-in page
        router.push("/jobPortal/auth/signin");
    };

    const handleDeleteAccount = async () => {
        setDeleting(true);
        try {
            const userId = localStorage.getItem("jobSeekerId");

            if (!userId || userId === "null" || isNaN(parseInt(userId))) {
                // No valid ID — just clear local state and redirect
                localStorage.removeItem("jobSeekerAuth");
                localStorage.removeItem("jobSeekerId");
                localStorage.removeItem("jobSeekerEmail");
                profileRequestedRef.current = false;
                router.push("/jobPortal/auth/signin");
                return;
            }

            await apiClient.delete(`/api/api-job-seekers?id=${userId}`);

            // Clear localStorage
            localStorage.removeItem("jobSeekerAuth");
            localStorage.removeItem("jobSeekerId");
            localStorage.removeItem("jobSeekerEmail");

            // Reset request guard
            profileRequestedRef.current = false;

            // Redirect to job portal
            router.push("/jobPortal/jobLists");
        } catch (error) {
            console.error("Error deleting account:", error);
            alert("Failed to delete account. Please try again.");
        } finally {
            setDeleting(false);
            setShowDeleteModal(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-base-100 flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-primary"></div>
                        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                            <FaBriefcase className="text-primary text-xl animate-pulse" />
                        </div>
                    </div>
                    <p className="text-base-content/65 font-medium">Loading your profile...</p>
                </div>
            </div>
        );
    }

    const handleApplyForJob = () => {
        router.push("/jobPortal/applyForJob");
    };

    if (error) {
        return (
            <div className="min-h-screen bg-base-100 text-base-content">
                {/* Header */}
                <div className="bg-base-100">
                    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-6">
                        <PageHeader title="My Profile" onBack={handleBack} className="mb-0" />
                    </div>
                </div>

                <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8 sm:py-12">
                    <div className="py-10 text-center">
                        <div className="mb-4 sm:mb-6">
                            <FaBriefcase className="text-5xl sm:text-6xl text-primary mx-auto mb-3 sm:mb-4" />
                            <h2 className="text-xl sm:text-2xl font-bold text-base-content mb-2">No Profile Found</h2>
                            <p className="text-base-content/80 text-base sm:text-lg">Create your profile to start applying for jobs</p>
                        </div>
                        <button
                            onClick={handleApplyForJob}
                            className="group inline-flex items-center gap-2 sm:gap-3 px-6 sm:px-8 py-3 sm:py-4 bg-primary text-primary-content hover:brightness-110 rounded-xl transition-all duration-300 transform hover:scale-105 shadow-lg text-sm sm:text-base"
                        >
                            <FaBriefcase className="text-base sm:text-lg group-hover:scale-110 transition-transform duration-300" />
                            <span className="font-bold">Apply for a Job</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (!profile) {
        return null;
    }

    return (
        <div className="min-h-screen bg-base-100 text-base-content pb-20">
            {/* Header */}
            <div className="bg-base-100">
                <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-6">
                    <PageHeader
                        title="My Profile"
                        onBack={handleBack}
                        className="mb-0"
                        right={
                    <button
                        onClick={handleEdit}
                        className="group flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-secondary text-secondary-content hover:brightness-110 rounded-xl sm:rounded-xl transition-all duration-300 transform hover:scale-105 shadow-lg text-sm sm:text-base"
                    >
                        <FaEdit className="text-xs sm:text-sm group-hover:scale-110 transition-transform duration-300" />
                        <span className="font-bold">Edit</span>
                    </button>
                        }
                    />
                </div>
            </div>

            {/* Profile Content */}
            <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
                {/* Name Section */}
                <div className="mb-6 sm:mb-8">
                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-base-content mb-2">{profile.fullName}</h2>
                    <div className="h-1 w-16 sm:w-24 bg-primary rounded-full"></div>
                </div>

                {/* Contact Information */}
                <div className="grid sm:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
                    <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4 bg-primary/10 rounded-xl border border-primary/25 hover:border-primary/50 transition-all duration-300">
                        <div className="p-2 sm:p-3 bg-primary/20 rounded-xl shrink-0">
                            <FaEnvelope className="text-primary text-lg sm:text-xl" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-base-content/65 text-xs sm:text-sm">Email</p>
                            <p className="text-base-content font-medium text-sm sm:text-base break-all">{profile.email}</p>
                        </div>
                    </div>

                    {profile.mobile && (
                        <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4 bg-primary/10 rounded-xl border border-primary/25 hover:border-primary/50 transition-all duration-300">
                            <div className="p-2 sm:p-3 bg-primary/20 rounded-xl shrink-0">
                                <FaPhone className="text-primary text-lg sm:text-xl" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-base-content/65 text-xs sm:text-sm">Mobile</p>
                                <p className="text-base-content font-medium text-sm sm:text-base">{profile.mobile}</p>
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4 bg-primary/10 rounded-xl border border-primary/25 hover:border-primary/50 transition-all duration-300">
                        <div className="p-2 sm:p-3 bg-primary/20 rounded-xl shrink-0">
                            <FaMapMarkerAlt className="text-primary text-lg sm:text-xl" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-base-content/65 text-xs sm:text-sm">City</p>
                            <p className="text-base-content font-medium text-sm sm:text-base">{profile.city}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4 bg-primary/10 rounded-xl border border-primary/25 hover:border-primary/50 transition-all duration-300">
                        <div className="p-2 sm:p-3 bg-warning/15 rounded-xl shrink-0">
                            <FaBriefcase className="text-warning text-lg sm:text-xl" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-base-content/65 text-xs sm:text-sm">Job Category</p>
                            <p className="text-base-content font-medium text-sm sm:text-base">{profile.jobCategory}</p>
                            {profile.otherCategory && (
                                <p className="text-base-content/65 text-xs sm:text-sm mt-1">({profile.otherCategory})</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Professional Details */}
                <div className="space-y-4 sm:space-y-6">
                    {/* Expected Salary */}
                    <div className="py-4 border-b border-primary/15">
                        <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                            <FaMoneyBillWave className="text-primary text-xl sm:text-2xl shrink-0" />
                            <h3 className="text-lg sm:text-xl font-bold text-base-content">Expected Salary</h3>
                        </div>
                        <p className="text-primary text-xl sm:text-2xl font-bold break-words">{profile.expectedSalary}</p>
                    </div>

                    {/* Experience */}
                    <div className="py-4 border-b border-primary/15">
                        <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                            <FaClock className="text-primary text-xl sm:text-2xl shrink-0" />
                            <h3 className="text-lg sm:text-xl font-bold text-base-content">Experience</h3>
                        </div>
                        <p className="text-primary text-base sm:text-lg">{profile.experience}</p>
                    </div>

                    {/* Skills */}
                    <div className="py-4 border-b border-primary/15">
                        <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                            <FaTools className="text-primary text-xl sm:text-2xl shrink-0" />
                            <h3 className="text-lg sm:text-xl font-bold text-base-content">Skills</h3>
                        </div>
                        <p className="text-base-content/80 text-base sm:text-lg leading-relaxed whitespace-pre-line break-words">{profile.skills}</p>
                    </div>

                    {/* Address */}
                    <div className="py-4 border-b border-primary/15">
                        <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                            <FaMapMarkerAlt className="text-warning text-xl sm:text-2xl shrink-0" />
                            <h3 className="text-lg sm:text-xl font-bold text-base-content">Address</h3>
                        </div>
                        <p className="text-base-content/80 text-base sm:text-lg leading-relaxed break-words">{profile.address}</p>
                    </div>

                </div>

                {/* Footer Info */}


                {/* Footer Section with Action Buttons */}
                <div className="mt-8 sm:mt-12 border-t border-primary/25 pt-8">
                    <div className="max-w-md mx-auto space-y-4">
                        {/* Logout Button */}
                        <button
                            onClick={handleLogout}
                            className="group w-full flex items-center justify-center gap-3 px-6 py-4 bg-primary text-primary-content hover:brightness-110 rounded-xl transition-all duration-300 transform hover:scale-[1.02] shadow-lg border border-primary/30"
                        >
                            <FaSignOutAlt className="text-lg group-hover:scale-110 transition-transform duration-300" />
                            <span className="font-bold text-lg">Logout</span>
                        </button>

                        {/* Delete Account Button */}
                        <button
                            onClick={() => setShowDeleteModal(true)}
                            className="group w-full flex items-center justify-center gap-3 px-6 py-4 bg-secondary text-secondary-content hover:brightness-110 rounded-xl transition-all duration-300 transform hover:scale-[1.02] shadow-lg border border-error/30"
                        >
                            <FaTrash className="text-base group-hover:scale-110 transition-transform duration-300" />
                            <span className="font-bold text-lg">Delete My Account</span>
                        </button>
                        <p className="text-base-content/50 text-xs text-center">This action cannot be undone</p>
                    </div>
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteModal && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn">
                    <div className="bg-base-100 border border-primary/30 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl transform animate-slideUp">
                        <div className="text-center mb-6">
                            <div className="inline-flex items-center justify-center w-20 h-20 bg-error/15 rounded-full mb-4 border-2 border-error/40">
                                <FaTrash className="text-error text-3xl" />
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-bold text-base-content mb-3">Delete Account?</h3>
                            <p className="text-base-content/65 text-sm sm:text-base leading-relaxed">
                                Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently removed.
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3">
                            <button
                                onClick={() => setShowDeleteModal(false)}
                                disabled={deleting}
                                className="flex-1 px-6 py-3.5 bg-primary/10 hover:bg-primary/15 rounded-xl transition-all duration-300 font-semibold text-base-content border border-primary/40 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDeleteAccount}
                                disabled={deleting}
                                className="flex-1 px-6 py-3.5 bg-secondary text-secondary-content hover:brightness-110 rounded-xl transition-all duration-300 font-semibold shadow-lg hover:shadow-red-500/50 disabled:opacity-50 disabled:cursor-not-allowed border border-error/50"
                            >
                                {deleting ? "Deleting..." : "Yes, Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
