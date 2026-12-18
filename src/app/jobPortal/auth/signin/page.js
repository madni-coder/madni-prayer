"use client";

import { useState } from "react";
import PageHeader from "../../../../components/PageHeader.client";
import { useRouter } from "next/navigation";
import apiClient from "@/lib/apiClient";
import { FaEnvelope, FaLock } from "react-icons/fa";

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
        <div className="min-h-screen bg-base-100 text-base-content p-4 sm:p-6 pb-24">
            <div className="max-w-md mx-auto">
                <PageHeader title="Welcome" subtitle="Sign in to access your profile" onBack={() => router.push("/jobPortal/jobLists")} className="mb-6" />

                {/* Sign In Form */}
                <div className="p-2 md:p-4">
                    {error && (
                        <div className="mb-4 p-3 bg-error/15 border border-error/40 rounded-xl text-error text-sm">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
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
                                placeholder="Enter your email"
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
                                placeholder="Enter your password"
                            />
                        </div>

                        {/* Sign In Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-primary text-primary-content hover:brightness-110 py-3 rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                        >
                            {loading ? "Signing In..." : "Sign In"}
                        </button>
                    </form>

                    {/* Sign Up Link */}
                    <div className="mt-6 text-center">
                        <p className="text-base-content/65 text-base">
                            Don't have an account?{" "}
                            <button
                                onClick={() => router.push("/jobPortal/auth/signup")}
                                className="text-primary font-semibold hover:text-primary underline"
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
