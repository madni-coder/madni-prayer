"use client";

import PageHeader from "../../../../components/PageHeader.client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FaSave, FaBriefcase } from "react-icons/fa";
import apiClient from "@/lib/apiClient";

// module-level guard to prevent duplicate requests (helps in dev StrictMode)
let _editProfileRequested = false;

export default function EditResumePage() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState("");

    const [formData, setFormData] = useState({
        id: "",
        fullName: "",
        email: "",
        mobile: "",
        jobCategory: "",
        otherCategory: "",
        expectedSalary: "",
        experience: "",
        skills: "",
        address: "",
        city: "",
    });

    useEffect(() => {
        // Prevent duplicate requests
        if (_editProfileRequested) {
            return;
        }
        _editProfileRequested = true;

        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            setError(null);

            const userId = localStorage.getItem("jobSeekerId");

            if (!userId) {
                // Try to fetch all and get the first one
                const response = await apiClient.get("/api/api-job-seekers");
                if (response.data && response.data.length > 0) {
                    const profile = response.data[0];
                    localStorage.setItem("jobSeekerId", profile.id);
                    setFormData(profile);
                } else {
                    throw new Error("No profile found. Please create a profile first.");
                }
            } else {
                const response = await apiClient.get(`/api/api-job-seekers?id=${userId}`);
                setFormData(response.data);
            }
        } catch (err) {
            console.error("Error fetching profile:", err);
            setError(err.response?.data?.error || err.message || "Failed to load profile");
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            setSaving(true);
            setError(null);
            setSuccessMessage("");

            // Validate required fields (excluding fullName and email which are disabled)
            if (!formData.mobile ||
                !formData.jobCategory || !formData.expectedSalary ||
                !formData.experience || !formData.skills || !formData.address || !formData.city) {
                throw new Error("All fields are required");
            }

            // Use PATCH request to update (excluding fullName and email)
            await apiClient.patch(`/api/api-job-seekers?id=${formData.id}`, {
                mobile: formData.mobile,
                jobCategory: formData.jobCategory,
                otherCategory: formData.otherCategory,
                expectedSalary: formData.expectedSalary,
                experience: formData.experience,
                skills: formData.skills,
                address: formData.address,
                city: formData.city,
            });

            setSuccessMessage("Profile updated successfully!");

            // Reset guards for fresh data on next visit
            _editProfileRequested = false;

            // Redirect back to profile page after 1.5 seconds
            setTimeout(() => {
                router.push("/jobPortal/Resume");
            }, 1500);
        } catch (err) {
            console.error("Error updating profile:", err);
            setError(err.response?.data?.error || err.message || "Failed to update profile");
        } finally {
            setSaving(false);
        }
    };

    const handleBack = () => {
        // Reset guard for fresh data on next visit
        _editProfileRequested = false;
        router.push("/jobPortal/Resume");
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
                    <p className="text-base-content/65 font-medium">Loading profile...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-base-100 text-base-content pb-20">
            {/* Header */}
            <div className="bg-base-100">
                <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-6">
                    <PageHeader title="Edit Profile" onBack={handleBack} className="mb-0" />
                </div>
            </div>

            {/* Form Content */}
            <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
                {error && (
                    <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-error/15 border border-error/50 rounded-xl">
                        <p className="text-error text-sm sm:text-base">{error}</p>
                    </div>
                )}

                {successMessage && (
                    <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-primary/10 border border-primary/50 rounded-xl">
                        <p className="text-primary text-sm sm:text-base">{successMessage}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
                    {/* Full Name */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Full Name <span className="text-base-content/50">(Cannot be changed)</span>
                        </label>
                        <input
                            type="text"
                            name="fullName"
                            value={formData.fullName}
                            disabled
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content/65 text-sm sm:text-base placeholder:text-base-content/45 cursor-not-allowed opacity-60"
                            placeholder="Enter your full name"
                        />
                    </div>

                    {/* Email */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Email <span className="text-base-content/50">(Cannot be changed)</span>
                        </label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            disabled
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content/65 text-sm sm:text-base placeholder:text-base-content/45 cursor-not-allowed opacity-60"
                            placeholder="Enter your email"
                        />
                    </div>

                    {/* Mobile */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Mobile <span className="text-error">*</span>
                        </label>
                        <input
                            type="tel"
                            name="mobile"
                            value={formData.mobile}
                            onChange={handleChange}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300"
                            placeholder="Enter your mobile number"
                            required
                        />
                    </div>

                    {/* Job Category */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Job Category <span className="text-error">*</span>
                        </label>
                        <input
                            type="text"
                            name="jobCategory"
                            value={formData.jobCategory}
                            onChange={handleChange}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300"
                            placeholder="e.g., Software Developer, Designer"
                            required
                        />
                    </div>

                    {/* Other Category */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Other Category (Optional)
                        </label>
                        <input
                            type="text"
                            name="otherCategory"
                            value={formData.otherCategory}
                            onChange={handleChange}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300"
                            placeholder="Specify if other"
                        />
                    </div>

                    {/* Expected Salary */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Expected Salary <span className="text-error">*</span>
                        </label>
                        <input
                            type="text"
                            name="expectedSalary"
                            value={formData.expectedSalary}
                            onChange={handleChange}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300"
                            placeholder="e.g., ₹5,00,000 - ₹8,00,000 per annum"
                            required
                        />
                    </div>

                    {/* Experience */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Experience <span className="text-error">*</span>
                        </label>
                        <input
                            type="text"
                            name="experience"
                            value={formData.experience}
                            onChange={handleChange}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300"
                            placeholder="e.g., 3 years"
                            required
                        />
                    </div>

                    {/* Skills */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Skills <span className="text-error">*</span>
                        </label>
                        <textarea
                            name="skills"
                            value={formData.skills}
                            onChange={handleChange}
                            rows={6}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300 resize-none"
                            placeholder="List your skills, separated by commas or line breaks"
                            required
                        />
                    </div>

                    {/* City */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            City <span className="text-error">*</span>
                        </label>
                        <input
                            type="text"
                            name="city"
                            value={formData.city}
                            onChange={handleChange}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300"
                            placeholder="Enter your city"
                            required
                        />
                    </div>

                    {/* Address */}
                    <div>
                        <label className="block text-xs sm:text-sm font-medium text-base-content/80 mb-2">
                            Address <span className="text-error">*</span>
                        </label>
                        <textarea
                            name="address"
                            value={formData.address}
                            onChange={handleChange}
                            rows={4}
                            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-primary/10 border border-primary/40 rounded-2xl text-base-content text-sm sm:text-base placeholder:text-base-content/45 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all duration-300 resize-none"
                            placeholder="Enter your complete address"
                            required
                        />
                    </div>

                    {/* Submit Button */}
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 group flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-4 bg-primary text-primary-content hover:brightness-110 rounded-xl transition-all duration-300 transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 text-sm sm:text-base"
                        >
                            <FaSave className="text-base sm:text-lg group-hover:scale-110 transition-transform duration-300" />
                            <span className="font-bold">
                                {saving ? "Saving..." : "Save Changes"}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={handleBack}
                            disabled={saving}
                            className="px-4 sm:px-6 py-3 sm:py-4 bg-primary/10 hover:bg-primary/15 rounded-xl transition-all duration-300 border border-primary/25 hover:border-primary/50 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                        >
                            <span className="font-medium">Cancel</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
