"use client";

import { useState } from "react";
import PageHeader from "../../../../components/PageHeader.client";
import { useRouter } from "next/navigation";
import apiClient from "@/lib/apiClient";
import { FaUser, FaEnvelope, FaLock, FaPhone, FaBriefcase, FaRupeeSign, FaClock, FaTools, FaMapMarkerAlt, FaCity, FaCalendarAlt, FaVenusMars } from "react-icons/fa";

// Calculate age from dd/mm/yyyy string
function calculateAge(dob) {
    if (!dob || dob.length < 10) return null;
    const parts = dob.split("/");
    if (parts.length !== 3) return null;
    const [day, month, year] = parts.map(Number);
    if (!day || !month || !year || year < 1900 || year > new Date().getFullYear()) return null;
    const birthDate = new Date(year, month - 1, day);
    if (isNaN(birthDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
    if (age < 0 || age > 120) return null;
    return age;
}

export default function SignUp() {
    const router = useRouter();
    const [formData, setFormData] = useState({
        fullName: "",
        email: "",
        password: "",
        mobile: "",
        dateOfBirth: "",
        gender: "",
        jobCategory: "",
        otherCategory: "",
        expectedSalary: "",
        experience: "",
        skills: "",
        address: "",
        city: "",
    });

    // Auto-format DOB input as dd/mm/yyyy
    const formatDob = (raw) => {
        const digits = raw.replace(/\D/g, "");
        if (digits.length > 4) return digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4, 8);
        if (digits.length > 2) return digits.slice(0, 2) + "/" + digits.slice(2);
        return digits;
    };
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const jobCategories = [
        "Software Developer",
        "Web Developer",
        "Mobile App Developer",
        "Data Analyst",
        "Graphic Designer",
        "Content Writer",
        "Digital Marketer",
        "Sales Executive",
        "Customer Service",
        "Accountant",
        "Teacher",
        "Other"
    ];

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        // Clear any stale auth data before attempting registration
        localStorage.removeItem("jobSeekerAuth");
        localStorage.removeItem("jobSeekerId");
        localStorage.removeItem("jobSeekerEmail");

        try {
            const response = await apiClient.post("/api/api-job-seekers", formData);

            // Save authentication data to localStorage
            localStorage.setItem("jobSeekerEmail", response.data.email);
            localStorage.setItem("jobSeekerId", response.data.id);
            localStorage.setItem("jobSeekerAuth", "true");

            // Redirect to profile page
            router.push("/jobPortal/Resume");
        } catch (err) {
            const msg = err.response?.data?.error || "Failed to create account. Please try again.";
            if (msg === "Email already exists") {
                setError("This email is already registered. Please sign in instead.");
            } else {
                setError(msg);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleBack = () => {
        router.push("/jobPortal/jobLists");
    };

    return (
        <div className="min-h-screen bg-base-100 text-base-content p-4 sm:p-6 pb-24">
            <div className="max-w-4xl mx-auto">
                <PageHeader title="Create Your Account" subtitle="Join our job portal and find your dream job" onBack={handleBack} className="mb-6" />

                {/* Sign Up Form */}
                <form onSubmit={handleSubmit} className="p-2 sm:p-4">
                    {error && (
                        <div className="mb-6 p-3 bg-error/15 border border-error/40 rounded-xl text-error text-sm">
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                        {/* Full Name */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaUser />
                                Full Name *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.fullName}
                                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                placeholder="Enter your full name"
                            />
                        </div>

                        {/* Email */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaEnvelope />
                                Email Address *
                            </label>
                            <input
                                type="email"
                                required
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                placeholder="your.email@example.com"
                            />
                        </div>

                        {/* Password */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaLock />
                                Password *
                            </label>
                            <input
                                type="password"
                                required
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                placeholder="Create a strong password"
                            />
                        </div>

                        {/* Mobile */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaPhone />
                                Mobile Number
                            </label>
                            <input
                                type="tel"
                                value={formData.mobile}
                                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                placeholder="9876543210"
                            />
                        </div>

                        {/* Date of Birth */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaCalendarAlt />
                                Date of Birth (dd/mm/yyyy)
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength="10"
                                    value={formData.dateOfBirth}
                                    onChange={(e) => setFormData({ ...formData, dateOfBirth: formatDob(e.target.value) })}
                                    className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45 pr-28"
                                    placeholder="dd/mm/yyyy"
                                />
                                {calculateAge(formData.dateOfBirth) !== null && (
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 bg-primary/80 text-primary-content text-xs font-semibold px-2 py-1 rounded-full pointer-events-none">
                                        Age: {calculateAge(formData.dateOfBirth)} yrs
                                    </span>
                                )}
                            </div>
                            {calculateAge(formData.dateOfBirth) !== null && (
                                <p className="text-primary text-xs mt-1">✓ Your age is <strong>{calculateAge(formData.dateOfBirth)} years</strong></p>
                            )}
                        </div>

                        {/* Gender */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaVenusMars />
                                Gender *
                            </label>
                            <select
                                required
                                value={formData.gender}
                                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content"
                            >
                                <option value="">Select gender</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        {/* Job Category */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaBriefcase />
                                Job Category *
                            </label>
                            <select
                                required
                                value={formData.jobCategory}
                                onChange={(e) => setFormData({ ...formData, jobCategory: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content"
                            >
                                <option value="">Select category</option>
                                {jobCategories.map((cat) => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>

                        {/* Other Category Input */}
                        {formData.jobCategory === "Other" && (
                            <div className="md:col-span-2">
                                <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                    <FaBriefcase />
                                    Specify Job Category *
                                </label>
                                <input
                                    type="text"
                                    value={formData.otherCategory}
                                    onChange={(e) => setFormData({ ...formData, otherCategory: e.target.value })}
                                    className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                    placeholder="Enter your job category"
                                />
                            </div>
                        )}

                        {/* Expected Salary */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaRupeeSign />
                                Expected Salary *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.expectedSalary}
                                onChange={(e) => setFormData({ ...formData, expectedSalary: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                placeholder="e.g., 50000"
                            />
                        </div>

                        {/* Years of Experience */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaClock />
                                Years of Experience *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.experience}
                                onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                placeholder="e.g., 2 years"
                            />
                        </div>

                        {/* Skills */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaTools />
                                Skills *
                            </label>
                            <textarea
                                required
                                value={formData.skills}
                                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                                rows={3}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45 resize-none"
                                placeholder="List your skills (e.g., JavaScript, React, Node.js)"
                            />
                        </div>

                        {/* Full Address */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaMapMarkerAlt />
                                Full Address *
                            </label>
                            <textarea
                                required
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                rows={2}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45 resize-none"
                                placeholder="Enter your complete address"
                            />
                        </div>

                        {/* City */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaCity />
                                City *
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.city}
                                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                className="w-full px-4 py-3 bg-primary/10 border border-primary/40 rounded-2xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45"
                                placeholder="Your city"
                            />
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="mt-8 flex flex-col sm:flex-row gap-4">
                        <button
                            type="button"
                            onClick={handleBack}
                            className="flex-1 py-3 bg-secondary text-secondary-content hover:brightness-110 rounded-2xl font-semibold transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-1 py-3 bg-primary text-primary-content hover:brightness-110 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? "Creating Account..." : "Create Account"}
                        </button>
                    </div>

                    {/* Sign In Link */}
                    <div className="mt-6 text-center">
                        <p className="text-base-content/65 text-sm">
                            Already have an account?{" "}
                            <button
                                type="button"
                                onClick={() => router.push("/jobPortal/auth/signin")}
                                className="text-primary font-semibold hover:text-primary"
                            >
                                Sign In
                            </button>
                        </p>
                    </div>
                </form>
            </div>
        </div>
    );
}
