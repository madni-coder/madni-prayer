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
        <div className="min-h-screen bg-base-100 text-base-content p-4 sm:p-6 pb-24">
            <div className="max-w-4xl mx-auto">
                <PageHeader title="Apply for Job" subtitle="Fill out the form below to submit your application" onBack={handleBack} className="mb-6" />

                {/* Success Message */}
                {showSuccess && (
                    <div className="mb-6 bg-primary/20 border border-primary rounded-xl p-4 flex items-center gap-3 animate-pulse">
                        <FaCheckCircle className="text-primary text-2xl" />
                        <div>
                            <p className="font-semibold text-primary">Application Submitted Successfully!</p>
                            <p className="text-sm text-base-content/80">Redirecting you back to jobs...</p>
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
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaUser />
                                Full Name *
                            </label>
                            <input
                                type="text"
                                name="fullName"
                                value={formData.fullName}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.fullName ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45`}
                                placeholder="Enter your full name"
                            />
                            {errors.fullName && (
                                <p className="text-error text-xs mt-1">{errors.fullName}</p>
                            )}
                        </div>

                        {/* Email */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaEnvelope />
                                Email Address *
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.email ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45`}
                                placeholder="your.email@example.com"
                            />
                            {errors.email && (
                                <p className="text-error text-xs mt-1">{errors.email}</p>
                            )}
                        </div>

                        {/* Mobile */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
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
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.mobile ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45`}
                                placeholder="9876543210"
                            />
                            {errors.mobile && (
                                <p className="text-error text-xs mt-1">{errors.mobile}</p>
                            )}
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
                                    name="dateOfBirth"
                                    value={formData.dateOfBirth}
                                    onChange={handleChange}
                                    inputMode="numeric"
                                    maxLength="10"
                                    className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.dateOfBirth ? "border-error" : "border-primary/40"
                                        } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45 pr-28`}
                                    placeholder="dd/mm/yyyy"
                                />
                                {/* Live Age Badge */}
                                {computedAge !== null && (
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 bg-primary/80 text-primary-content text-xs font-semibold px-2 py-1 rounded-full pointer-events-none">
                                        Age: {computedAge} yrs
                                    </span>
                                )}
                            </div>
                            {errors.dateOfBirth && (
                                <p className="text-error text-xs mt-1">{errors.dateOfBirth}</p>
                            )}
                            {computedAge !== null && (
                                <p className="text-primary text-xs mt-1">
                                    ✓ Your age is <strong>{computedAge} years</strong>
                                </p>
                            )}
                        </div>

                        {/* Gender */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaVenusMars />
                                Gender *
                            </label>
                            <select
                                name="gender"
                                value={formData.gender}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.gender ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content`}
                            >
                                <option value="">Select gender</option>
                                {genderOptions.map((g) => (
                                    <option key={g} value={g}>
                                        {g}
                                    </option>
                                ))}
                            </select>
                            {errors.gender && (
                                <p className="text-error text-xs mt-1">{errors.gender}</p>
                            )}
                        </div>

                        {/* Job Category */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaBriefcase />
                                Job Category *
                            </label>
                            <select
                                name="jobCategory"
                                value={formData.jobCategory}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.jobCategory ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content`}
                            >
                                <option value="">Select category</option>
                                {jobCategories.map((category) => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </select>
                            {errors.jobCategory && (
                                <p className="text-error text-xs mt-1">{errors.jobCategory}</p>
                            )}
                        </div>

                        {/* Other Category Input */}
                        {formData.jobCategory === "Other" && (
                            <div>
                                <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                    <FaBriefcase />
                                    Specify Job Category *
                                </label>
                                <input
                                    type="text"
                                    name="otherCategory"
                                    value={formData.otherCategory}
                                    onChange={handleChange}
                                    className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.otherCategory ? "border-error" : "border-primary/40"
                                        } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45`}
                                    placeholder="Enter your job category"
                                />
                                {errors.otherCategory && (
                                    <p className="text-error text-xs mt-1">{errors.otherCategory}</p>
                                )}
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
                                name="expectedSalary"
                                value={formData.expectedSalary}
                                onChange={handleChange}
                                inputMode="numeric"
                                pattern="[0-9]*"
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.expectedSalary ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45`}
                                placeholder="e.g., 50000"
                            />
                            {errors.expectedSalary && (
                                <p className="text-error text-xs mt-1">{errors.expectedSalary}</p>
                            )}
                        </div>

                        {/* Years of Experience */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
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
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.experience ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45`}
                                placeholder=""
                            />
                            {errors.experience && (
                                <p className="text-error text-xs mt-1">{errors.experience}</p>
                            )}
                        </div>

                        {/* Skills */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaTools />
                                Skills *
                            </label>
                            <textarea
                                name="skills"
                                value={formData.skills}
                                onChange={handleChange}
                                rows="3"
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.skills ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45 resize-none`}
                                placeholder=""
                            />
                            {errors.skills && (
                                <p className="text-error text-xs mt-1">{errors.skills}</p>
                            )}
                        </div>

                        {/* Full Address */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaMapMarkerAlt />
                                Full Address *
                            </label>
                            <textarea
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                rows="2"
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.address ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45 resize-none`}
                                placeholder="Enter your complete address"
                            />
                            {errors.address && (
                                <p className="text-error text-xs mt-1">{errors.address}</p>
                            )}
                        </div>

                        {/* City */}
                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-primary">
                                <FaCity />
                                City *
                            </label>
                            <input
                                type="text"
                                name="city"
                                value={formData.city}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 bg-primary/10 rounded-2xl border ${errors.city ? "border-error" : "border-primary/40"
                                    } rounded-xl focus:outline-none focus:border-primary transition-colors text-base-content placeholder:text-base-content/45`}
                                placeholder=""
                            />
                            {errors.city && (
                                <p className="text-error text-xs mt-1">{errors.city}</p>
                            )}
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
                            className="flex-1 py-3 bg-primary text-primary-content hover:brightness-110 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-lg"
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
