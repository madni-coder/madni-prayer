"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import apiClient from "@/lib/apiClient";
import { FaEnvelope, FaLock, FaSignInAlt, FaArrowLeft } from "react-icons/fa";

export default function SignIn() {
    const router = useRouter();
    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const response = await apiClient.post("/api/api-job-seekers/auth", formData);

            if (response.data.success) {
                // Save authentication data to localStorage
                localStorage.setItem("jobSeekerEmail", response.data.user.email);
                localStorage.setItem("jobSeekerId", response.data.user.id);
                localStorage.setItem("jobSeekerAuth", "true");

                // Redirect to profile page
                router.push("/jobPortal/Resume");
            }
        } catch (err) {
            setError(err.response?.data?.error || "Invalid email or password");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#09152a] text-stone-200 p-4 sm:p-6 pb-24">
            <div className="max-w-md mx-auto">
                {/* Back Button */}
                <div className="mb-6">
                    <button
                        onClick={() => router.push("/jobPortal/jobLists")}
                        className="flex items-center gap-2 px-4 py-2 bg-[#243447] hover:bg-[#2d3f54] rounded-lg transition-colors"
                    >
                        <FaArrowLeft />
                        <span>Back to Job Portal</span>
                    </button>
                </div>

                {/* Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-yellow-600 rounded-full mb-4">
                        <FaSignInAlt className="text-white text-2xl" />
                    </div>
                    <h1 className="text-3xl font-bold mb-2 rh-heading">Welcome </h1>
                    <p className="text-stone-400">Sign in to access your profile</p>
                </div>

                {/* Sign In Form */}
                <div className="p-2 md:p-4">
                    {error && (
                        <div className="mb-4 p-3 bg-red-500/20 border border-red-500 rounded-lg text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Email */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaEnvelope />
                                Email Address *
                            </label>
                            <input
                                type="email"
                                required
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                className="w-full px-4 py-3 bg-[#1e2f3f] border border-[#4a4126] rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500"
                                placeholder="Enter your email"
                            />
                        </div>

                        {/* Password */}
                        <div>
                            <label className="flex items-center gap-2 text-sm font-semibold mb-2 text-emerald-400">
                                <FaLock />
                                Password *
                            </label>
                            <input
                                type="password"
                                required
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                className="w-full px-4 py-3 bg-[#1e2f3f] border border-[#4a4126] rounded-lg focus:outline-none focus:border-emerald-500 transition-colors text-white placeholder-stone-500"
                                placeholder="Enter your password"
                            />
                        </div>

                        {/* Sign In Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-gradient-to-r from-emerald-500 to-yellow-600 hover:from-emerald-600 hover:to-yellow-600 text-white py-3 rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-emerald-500/50"
                        >
                            {loading ? "Signing In..." : "Sign In"}
                        </button>
                    </form>

                    {/* Sign Up Link */}
                    <div className="mt-6 text-center">
                        <p className="text-stone-400 text-xl">
                            Don't have an account?{" "}
                            <button
                                onClick={() => router.push("/jobPortal/auth/signup")}
                                className="text-emerald-400 font-semibold hover:text-emerald-300 underline"
                            >
                                Register Now
                            </button>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
