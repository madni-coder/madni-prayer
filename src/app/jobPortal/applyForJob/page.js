"use client";

import { useState } from "react";
import PageHeader from "../../../components/PageHeader.client";
import { useRouter } from "next/navigation";
import {
    FaUser,
    FaEnvelope,
    FaBriefcase,
    FaRupeeSign,
    FaClock,
    FaTools,
    FaMapMarkerAlt,
    FaCity,
    FaCheckCircle,
    FaPhone,
    FaCalendarAlt,
    FaVenusMars,
} from "react-icons/fa";
import RhLoader from "../../../components/RhLoader.client";
import apiClient from "../../../lib/apiClient";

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
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    if (age < 0 || age > 120) return null;
    return age;
}

export default function JobSeekersPage() {
    const router = useRouter();
    const [showLoader, setShowLoader] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [formData, setFormData] = useState({
        fullName: "",
        email: "",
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
    const [errors, setErrors] = useState({});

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

    const genderOptions = ["Male", "Female", "Other"];

    // Auto-format DOB input as dd/mm/yyyy while typing
    const formatDob = (raw) => {
        // Strip non-digits
        const digits = raw.replace(/\D/g, "");
        let formatted = digits;
        if (digits.length > 2 && digits.length <= 4) {
            formatted = digits.slice(0, 2) + "/" + digits.slice(2);
        } else if (digits.length > 4) {
            formatted = digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4, 8);
        }
        return formatted;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        if (name === "mobile" || name === "expectedSalary") {
            const numericValue = value.replace(/[^0-9]/g, "");
            setFormData((prev) => ({ ...prev, [name]: numericValue }));
        } else if (name === "dateOfBirth") {
            const formatted = formatDob(value);
            setFormData((prev) => ({ ...prev, dateOfBirth: formatted }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }

        if (errors[name]) {
            setErrors((prev) => ({ ...prev, [name]: "" }));
        }
    };

    const validateForm = () => {
        const newErrors = {};

        if (!formData.fullName.trim()) newErrors.fullName = "Full name is required";

        if (!formData.email.trim()) {
            newErrors.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = "Invalid email format";
        }

        if (!formData.mobile.trim()) {
            newErrors.mobile = "Mobile number is required";
        } else if (!/^\d{10,15}$/.test(formData.mobile.replace(/\s/g, ""))) {
            newErrors.mobile = "Invalid mobile number";
        }

        if (formData.dateOfBirth && formData.dateOfBirth.length > 0) {
            if (formData.dateOfBirth.length < 10) {
                newErrors.dateOfBirth = "Please enter a complete date (dd/mm/yyyy)";
            } else if (calculateAge(formData.dateOfBirth) === null) {
                newErrors.dateOfBirth = "Invalid date of birth";
            }
        }

        if (!formData.gender) newErrors.gender = "Please select your gender";

        if (!formData.jobCategory) {
            newErrors.jobCategory = "Please select a job category";
        } else if (formData.jobCategory === "Other" && !formData.otherCategory.trim()) {
            newErrors.otherCategory = "Please specify your job category";
        }

        if (!formData.expectedSalary.trim()) newErrors.expectedSalary = "Expected salary is required";

        if (!formData.experience.trim()) {
            newErrors.experience = "Years of experience is required";
        } else if (isNaN(formData.experience) || formData.experience < 0) {
            newErrors.experience = "Please enter a valid number";
        }

        if (!formData.skills.trim()) newErrors.skills = "Skills are required";
        if (!formData.address.trim()) newErrors.address = "Address is required";
        if (!formData.city.trim()) newErrors.city = "City is required";

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        if (validateForm()) {
            setShowLoader(true);

            apiClient.post("/api/api-job-seekers", formData)
                .then((response) => {
                    setShowLoader(false);
                    setShowSuccess(true);

                    if (response.data && response.data.id) {
                        localStorage.setItem("jobSeekerId", response.data.id);
                    }

                    setTimeout(() => {
                        setShowSuccess(false);
                        setFormData({
                            fullName: "",
                            email: "",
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
                        router.push("/jobPortal/jobLists");
                    }, 3000);
                })
                .catch((error) => {
                    console.error("Error submitting application:", error);
                    setShowLoader(false);
                    alert("Failed to submit application. Please try again.");
                });
        }
    };

    const handleBack = () => {
        router.push("/jobPortal/jobLists");
    };

    const computedAge = calculateAge(formData.dateOfBirth);

    return (
        <div className="min-h-screen bg-[#09152a] text-stone-200 p-4 sm:p-6 pb-24 light:bg-base-200 light:text-base-content/85">
            <div className="max-w-4xl mx-auto">
                <PageHeader title="Apply for Job" subtitle="Fill out the form below to submit your application" onBack={handleBack} className="mb-6" />

                {/* Success Message */}
                {showSuccess && (
                    <div className="mb-6 bg-emerald-500/20 border border-emerald-500 rounded-lg p-4 flex items-center gap-3 animate-pulse">
                        <FaCheckCircle className="text-emerald-400 text-2xl" />
                        <div>
                            <p className="font-semibold text-emerald-400">Application Submitted Successfully!</p>
                            <p className="text-sm text-stone-300 light:text-base-content/75">Redirecting you back to jobs...</p>
                        </div>
                    </div>
                )}

                {/* Form */}
                <form
                    onSubmit={handleSubmit}
                    className="p-2 sm:p-4"
                >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                        {/* Full Name */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaUser />
                                Full Name *
                            </label>
                            <input
                                type="text"
                                name="fullName"
                                value={formData.fullName}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.fullName ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder="Enter your full name"
                            />
                            {errors.fullName && (
                                <p className="text-red-400 text-xs mt-1">{errors.fullName}</p>
                            )}
                        </div>

                        {/* Email */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaEnvelope />
                                Email Address *
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.email ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder="your.email@example.com"
                            />
                            {errors.email && (
                                <p className="text-red-400 text-xs mt-1">{errors.email}</p>
                            )}
                        </div>

                        {/* Mobile */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaPhone />
                                Mobile Number *
                            </label>
                            <input
                                type="tel"
                                name="mobile"
                                value={formData.mobile}
                                onChange={handleChange}
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength="15"
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.mobile ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder="9876543210"
                            />
                            {errors.mobile && (
                                <p className="text-red-400 text-xs mt-1">{errors.mobile}</p>
                            )}
                        </div>

                        {/* Date of Birth */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaCalendarAlt />
                                Date of Birth (dd/mm/yyyy)
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="dateOfBirth"
                                    value={formData.dateOfBirth}
                                    onChange={handleChange}
                                    inputMode="numeric"
                                    maxLength="10"
                                    className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.dateOfBirth ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                        } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 pr-28 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                    placeholder="dd/mm/yyyy"
                                />
                                {/* Live Age Badge */}
                                {computedAge !== null && (
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 bg-emerald-600/80 text-white text-xs font-semibold px-2 py-1 rounded-full pointer-events-none">
                                        Age: {computedAge} yrs
                                    </span>
                                )}
                            </div>
                            {errors.dateOfBirth && (
                                <p className="text-red-400 text-xs mt-1">{errors.dateOfBirth}</p>
                            )}
                            {computedAge !== null && (
                                <p className="text-emerald-300 text-xs mt-1">
                                    ✓ Your age is <strong>{computedAge} years</strong>
                                </p>
                            )}
                        </div>

                        {/* Gender */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaVenusMars />
                                Gender *
                            </label>
                            <select
                                name="gender"
                                value={formData.gender}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.gender ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white light:bg-base-100 light:text-base-content`}
                            >
                                <option value="">Select gender</option>
                                {genderOptions.map((g) => (
                                    <option key={g} value={g}>
                                        {g}
                                    </option>
                                ))}
                            </select>
                            {errors.gender && (
                                <p className="text-red-400 text-xs mt-1">{errors.gender}</p>
                            )}
                        </div>

                        {/* Job Category */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaBriefcase />
                                Job Category *
                            </label>
                            <select
                                name="jobCategory"
                                value={formData.jobCategory}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.jobCategory ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white light:bg-base-100 light:text-base-content`}
                            >
                                <option value="">Select category</option>
                                {jobCategories.map((category) => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </select>
                            {errors.jobCategory && (
                                <p className="text-red-400 text-xs mt-1">{errors.jobCategory}</p>
                            )}
                        </div>

                        {/* Other Category Input */}
                        {formData.jobCategory === "Other" && (
                            <div>
                                <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                    <FaBriefcase />
                                    Specify Job Category *
                                </label>
                                <input
                                    type="text"
                                    name="otherCategory"
                                    value={formData.otherCategory}
                                    onChange={handleChange}
                                    className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.otherCategory ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                        } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                    placeholder="Enter your job category"
                                />
                                {errors.otherCategory && (
                                    <p className="text-red-400 text-xs mt-1">{errors.otherCategory}</p>
                                )}
                            </div>
                        )}

                        {/* Expected Salary */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaRupeeSign />
                                Expected Salary *
                            </label>
                            <input
                                type="text"
                                name="expectedSalary"
                                value={formData.expectedSalary}
                                onChange={handleChange}
                                inputMode="numeric"
                                pattern="[0-9]*"
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.expectedSalary ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder="e.g., 50000"
                            />
                            {errors.expectedSalary && (
                                <p className="text-red-400 text-xs mt-1">{errors.expectedSalary}</p>
                            )}
                        </div>

                        {/* Years of Experience */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaClock />
                                Years of Experience *
                            </label>
                            <input
                                type="number"
                                name="experience"
                                value={formData.experience}
                                onChange={handleChange}
                                min="0"
                                step="0.5"
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.experience ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder=""
                            />
                            {errors.experience && (
                                <p className="text-red-400 text-xs mt-1">{errors.experience}</p>
                            )}
                        </div>

                        {/* Skills */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaTools />
                                Skills *
                            </label>
                            <textarea
                                name="skills"
                                value={formData.skills}
                                onChange={handleChange}
                                rows="3"
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.skills ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 resize-none light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder=""
                            />
                            {errors.skills && (
                                <p className="text-red-400 text-xs mt-1">{errors.skills}</p>
                            )}
                        </div>

                        {/* Full Address */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaMapMarkerAlt />
                                Full Address *
                            </label>
                            <textarea
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                rows="2"
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.address ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 resize-none light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder="Enter your complete address"
                            />
                            {errors.address && (
                                <p className="text-red-400 text-xs mt-1">{errors.address}</p>
                            )}
                        </div>

                        {/* City */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaCity />
                                City *
                            </label>
                            <input
                                type="text"
                                name="city"
                                value={formData.city}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-[#1e2f3f] border ${errors.city ? "border-red-500" : "border-[#4a4126] light:border-secondary/30"
                                    } rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500 light:bg-base-100 light:text-base-content light:placeholder:text-base-content/45`}
                                placeholder=""
                            />
                            {errors.city && (
                                <p className="text-red-400 text-xs mt-1">{errors.city}</p>
                            )}
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="mt-8 flex flex-col sm:flex-row gap-4">
                        <button
                            type="button"
                            onClick={handleBack}
                            className="flex-1 py-3 bg-[#1e2f3f] hover:bg-[#2d3f54] rounded-lg font-semibold transition-colors light:bg-base-100"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-yellow-600 hover:from-emerald-600 hover:to-yellow-600 rounded-lg font-semibold transition-all transform hover:scale-105 shadow-lg"
                        >
                            Submit Application
                        </button>
                    </div>
                </form>
            </div>

            {showLoader && <RhLoader message="Submitting your application..." />}
        </div>
    );
}
