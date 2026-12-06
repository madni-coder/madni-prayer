"use client";

import { useState, useEffect } from "react";
import PageHeader from "../../../components/PageHeader.client";
import { useRouter } from "next/navigation";
import { FaBriefcase, FaMapMarkerAlt, FaClock, FaRupeeSign, FaArrowLeft, FaBullhorn, FaSearch, FaCopy, FaPhone, FaUser, FaPlusCircle } from "react-icons/fa";
import RhLoader from "../../../components/RhLoader.client";
import apiClient from "../../../lib/apiClient";

// module-level cache/guard to prevent duplicate requests (helps in dev StrictMode)
let _jobListsCache = null;
let _jobListsRequested = false;

export default function ViewJobsPage() {
    const router = useRouter();
    const [selectedJob, setSelectedJob] = useState(null);
    const [showLoader, setShowLoader] = useState(false);
    const [copied, setCopied] = useState(false);
    const [jobs, setJobs] = useState([]);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    // Check authentication status on mount and when window gains focus
    useEffect(() => {
        const checkAuth = () => {
            const auth = localStorage.getItem("jobSeekerAuth");
            setIsAuthenticated(!!auth);
        };

        checkAuth();

        // Re-check authentication when window gains focus (user comes back to tab)
        window.addEventListener('focus', checkAuth);

        return () => {
            window.removeEventListener('focus', checkAuth);
        };
    }, []);

    const handleCopy = async (text) => {
        if (!text) return;
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = text;
                textarea.setAttribute('readonly', '');
                textarea.style.position = 'absolute';
                textarea.style.left = '-9999px';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Copy failed', err);
        }
    };
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState("");
    const jobsPerPage = 5; // show pagination after every 5 entries

    useEffect(() => {
        // A job was just posted elsewhere in this session — bypass the cache
        // so the newly created job shows up immediately.
        const needsRefresh = typeof window !== "undefined" && sessionStorage.getItem("jp_refresh_joblists");

        if (_jobListsRequested && !needsRefresh) {
            // another mount already requested; reuse cached data if available
            if (_jobListsCache) {
                setJobs(_jobListsCache);
                setLoading(false);
            }
            return;
        }

        if (needsRefresh) {
            sessionStorage.removeItem("jp_refresh_joblists");
        }

        _jobListsRequested = true;

        async function fetchJobs() {
            try {
                const { data } = await apiClient.get("/api/api-job-lists");
                _jobListsCache = data || [];
                setJobs(_jobListsCache);
            } catch (error) {
                console.error("Error fetching jobs:", error);
                _jobListsCache = [];
                setJobs([]);
            } finally {
                setLoading(false);
            }
        }

        fetchJobs();
    }, []);

    // Filter jobs based on search term
    const filteredJobs = jobs.filter(job =>
        job.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.company?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.location?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Calculate pagination values
    const indexOfLastJob = currentPage * jobsPerPage;
    const indexOfFirstJob = indexOfLastJob - jobsPerPage;
    const currentJobs = filteredJobs.slice(indexOfFirstJob, indexOfLastJob);
    const totalPages = Math.ceil(filteredJobs.length / jobsPerPage);

    const handlePageChange = (pageNumber) => {
        setCurrentPage(pageNumber);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleViewJob = (job) => {
        setSelectedJob(job);
    };

    const handleBack = () => {
        if (selectedJob) {
            setSelectedJob(null);
        } else {
            router.push("/");
        }
    };

    const handleJobSeekerRedirect = () => {
        setShowLoader(true);
        setTimeout(() => {
            router.push("/jobPortal/applyForJob");
        }, 500);
    };

    const handleEmployerRedirect = () => {
        setShowLoader(true);
        setTimeout(() => {
            router.push("/jobPortal/hire");
        }, 500);
    };

    const handlePostJobRedirect = () => {
        setShowLoader(true);
        setTimeout(() => {
            router.push("/jobPortal/postJob");
        }, 500);
    };

    const handleMyProfile = () => {
        setShowLoader(true);
        setTimeout(() => {
            // Check authentication before redirecting
            const auth = localStorage.getItem("jobSeekerAuth");
            if (auth) {
                router.push("/jobPortal/Resume");
            } else {
                router.push("/jobPortal/auth/signin");
            }
        }, 500);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0a0f1e] via-[#0d1528] to-[#0a0f1e] text-stone-200 pb-20 light:text-base-content/85 light:bg-none light:bg-base-200">
            {/* Header Section */}
            <div className="bg-gradient-to-r from-[#1a1f35] to-[#141929] border-b border-emerald-500/20 shadow-xl light:bg-none light:bg-base-100">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 sm:py-6">
                    {/* Mobile Layout */}
                    <div className="flex flex-col gap-3">
                        <PageHeader title="Job Portal" onBack={handleBack} className="mb-0" />

                        {/* Row 2: Action Buttons */}
                        <div className="flex items-center justify-center sm:justify-end gap-2 sm:gap-3">
                            <button
                                onClick={handleMyProfile}
                                className="group flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 rounded-lg sm:rounded-xl transition-all duration-300 transform hover:scale-105 hover:shadow-[0_0_20px_rgba(59,130,246,0.4)] shadow-lg text-sm sm:text-base"
                            >
                                <FaUser className="text-sm sm:text-base group-hover:scale-110 transition-transform duration-300" />
                                <span className="font-semibold">{isAuthenticated ? "My Profile" : "Apply For Job"}</span>
                            </button>

                            <button
                                onClick={handleEmployerRedirect}
                                className="group flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 rounded-lg sm:rounded-xl transition-all duration-300 transform hover:scale-105 hover:shadow-[0_0_20px_rgba(16,185,129,0.4)] shadow-lg text-sm sm:text-base"
                            >
                                <FaBullhorn className="text-sm sm:text-base group-hover:scale-110 transition-transform duration-300" />
                                <span className="font-semibold">Hire Now</span>
                            </button>

                            <button
                                onClick={handlePostJobRedirect}
                                className="group flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-gradient-to-r from-emerald-500 to-yellow-600 hover:from-emerald-600 hover:to-yellow-600 rounded-lg sm:rounded-xl transition-all duration-300 transform hover:scale-105 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] shadow-lg text-sm sm:text-base"
                            >
                                <FaPlusCircle className="text-sm sm:text-base group-hover:scale-110 transition-transform duration-300" />
                                <span className="font-semibold">Post a Job</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
                {/* Job List or Details */}
                {!selectedJob ? (
                    <>
                        {/* Search Bar */}
                        <div className="mb-8">
                            <div className="relative max-w-2xl mx-auto">
                                <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                                    <FaSearch className="text-emerald-400 text-lg" />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Search by job title or company"
                                    value={searchTerm}
                                    onChange={(e) => {
                                        setSearchTerm(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    className="w-full pl-14 pr-4 py-4 bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl text-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all duration-300 light:bg-base-200 light:border-base-300 light:text-base-content light:placeholder:text-base-content/45"
                                />
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex items-center justify-center py-32">
                                <div className="flex flex-col items-center gap-4">
                                    <div className="relative">
                                        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-emerald-500"></div>
                                        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                                            <FaBriefcase className="text-emerald-500 text-xl animate-pulse" />
                                        </div>
                                    </div>
                                    <p className="text-stone-400 font-medium light:text-base-content/65">Loading amazing opportunities...</p>
                                </div>
                            </div>
                        ) : filteredJobs.length === 0 ? (
                            <div className="flex items-center justify-center py-32">
                                <div className="text-center">
                                    <div className="mb-4">
                                        <FaBriefcase className="text-6xl text-stone-600 mx-auto mb-4" />
                                    </div>
                                    <p className="text-stone-400 text-lg font-medium mb-2 light:text-base-content/65">
                                        {searchTerm ? "No jobs found matching your search" : "No jobs available at the moment"}
                                    </p>
                                    {searchTerm && (
                                        <button
                                            onClick={() => setSearchTerm("")}
                                            className="mt-4 px-6 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 rounded-lg text-emerald-400 font-medium transition-all duration-300"
                                        >
                                            Clear Search
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-8">
                                {/* Results Count */}
                                <div className="flex items-center justify-between px-2">
                                    <p className="text-stone-400 text-sm light:text-base-content/65">
                                        <span className="text-emerald-400 font-semibold">Total {filteredJobs.length} Jobs</span>
                                    </p>
                                </div>

                                {/* Job Cards Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                    {currentJobs.map((job, index) => (
                                        <div
                                            key={job.id}
                                            className="group relative bg-gradient-to-br from-white/5 to-white/[0.02] backdrop-blur-sm rounded-2xl p-6 border border-white/10 hover:border-emerald-500/50 transition-all duration-500 hover:shadow-[0_0_30px_rgba(168,85,247,0.3)] hover:-translate-y-1 light:border-base-300 light:bg-none light:bg-base-100 light:shadow-[0_6px_18px_rgba(15,23,42,0.07)]"
                                            style={{
                                                animationDelay: `${index * 100}ms`
                                            }}
                                        >
                                            {/* Gradient overlay on hover */}
                                            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/0 to-yellow-500/0 group-hover:from-emerald-500/5 group-hover:to-yellow-500/5 rounded-2xl transition-all duration-500 pointer-events-none"></div>

                                            <div className="relative z-10">
                                                <div className="flex items-start justify-between mb-4">
                                                    <div className="flex-1 pr-3">
                                                        <h2 className="text-xl font-bold text-white mb-2 line-clamp-2 group-hover:text-emerald-400 transition-colors duration-300 light:text-base-content">
                                                            {job.title}
                                                        </h2>
                                                        <p className="text-emerald-400 font-semibold text-sm">
                                                            {job.company}
                                                        </p>
                                                    </div>
                                                    <div className="bg-gradient-to-br from-emerald-500/20 to-yellow-500/20 p-3 rounded-xl flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
                                                        <FaBriefcase className="text-xl text-emerald-400" />
                                                    </div>
                                                </div>

                                                <div className="space-y-2.5 mb-5">
                                                    <div className="flex items-center gap-2.5 text-sm text-stone-300 light:text-base-content/75">
                                                        <div className="flex items-center justify-center w-8 h-8 bg-emerald-500/10 rounded-lg">
                                                            <FaMapMarkerAlt className="text-emerald-400 text-xs" />
                                                        </div>
                                                        <span className="line-clamp-1">{job.location}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2.5 text-sm text-stone-300 light:text-base-content/75">
                                                        <div className="flex items-center justify-center w-8 h-8 bg-emerald-500/10 rounded-lg">
                                                            <FaClock className="text-emerald-400 text-xs" />
                                                        </div>
                                                        <span>{job.type}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2.5 text-sm text-stone-300 light:text-base-content/75">
                                                        <div className="flex items-center justify-center w-8 h-8 bg-emerald-500/10 rounded-lg">
                                                            <FaRupeeSign className="text-emerald-400 text-xs" />
                                                        </div>
                                                        <span className="font-semibold text-emerald-300">{job.salary}</span>
                                                    </div>

                                                </div>

                                                <button
                                                    onClick={() => handleViewJob(job)}
                                                    className="w-full py-3 text-sm bg-gradient-to-r from-emerald-500 to-yellow-600 hover:from-emerald-600 hover:to-yellow-600 rounded-xl font-bold transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-emerald-500/50"
                                                >
                                                    View Details
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="mt-10 flex justify-center items-center gap-3">
                                        <button
                                            onClick={() => handlePageChange(currentPage - 1)}
                                            disabled={currentPage === 1}
                                            className={`px-5 py-3 rounded-xl font-semibold transition-all duration-300 ${currentPage === 1
                                                ? 'bg-white/5 text-stone-500 cursor-not-allowed border border-white/5 light:bg-base-200 light:border-base-300'
                                                : 'bg-white/5 backdrop-blur-sm text-white hover:bg-gradient-to-r hover:from-emerald-500 hover:to-yellow-600 border border-white/10 hover:border-transparent hover:shadow-lg hover:shadow-emerald-500/30 light:bg-base-200 light:border-base-300'
                                                }`}
                                        >
                                            Previous
                                        </button>

                                        <div className="flex gap-2">
                                            {[...Array(totalPages)].map((_, index) => {
                                                const pageNumber = index + 1;
                                                return (
                                                    <button
                                                        key={pageNumber}
                                                        onClick={() => handlePageChange(pageNumber)}
                                                        className={`px-4 py-3 rounded-xl font-semibold transition-all duration-300 ${currentPage === pageNumber
                                                            ? 'bg-gradient-to-r from-emerald-500 to-yellow-600 text-white shadow-lg shadow-emerald-500/50 scale-110'
                                                            : 'bg-white/5 backdrop-blur-sm text-white hover:bg-white/10 border border-white/10 hover:border-emerald-500/50'
                                                            }`}
                                                    >
                                                        {pageNumber}
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <button
                                            onClick={() => handlePageChange(currentPage + 1)}
                                            disabled={currentPage === totalPages}
                                            className={`px-5 py-3 rounded-xl font-semibold transition-all duration-300 ${currentPage === totalPages
                                                ? 'bg-white/5 text-stone-500 cursor-not-allowed border border-white/5 light:bg-base-200 light:border-base-300'
                                                : 'bg-white/5 backdrop-blur-sm text-white hover:bg-gradient-to-r hover:from-emerald-500 hover:to-yellow-600 border border-white/10 hover:border-transparent hover:shadow-lg hover:shadow-emerald-500/30 light:bg-base-200 light:border-base-300'
                                                }`}
                                        >
                                            Next
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                ) : (
                    <div className="max-w-4xl mx-auto">
                        {/* Job Details Card */}
                        <div className="bg-gradient-to-br from-white/5 to-white/[0.02] backdrop-blur-sm rounded-3xl border border-white/10 shadow-2xl light:border-base-300 light:bg-none light:bg-base-100 light:shadow-[0_6px_18px_rgba(15,23,42,0.07)]">
                            {/* Header Section with Job Info */}
                            <div className="bg-gradient-to-r from-emerald-600/10 via-yellow-600/10 to-emerald-600/10 p-8 sm:p-10 border-b border-white/10 light:border-base-300">
                                <div className="flex items-center gap-5">
                                    <div className="bg-gradient-to-br from-emerald-500 to-yellow-600 p-5 rounded-2xl shadow-lg">
                                        <FaBriefcase className="text-4xl text-white" />
                                    </div>
                                    <div className="flex-1">
                                        <h2 className="text-3xl sm:text-4xl font-bold text-white mb-1 leading-tight light:text-base-content">
                                            {selectedJob.title}
                                        </h2>
                                        <p className="text-emerald-400 font-semibold text-xl">
                                            {selectedJob.company}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Content - Clean List Style */}
                            <div className="p-8 sm:p-10">
                                <div className="space-y-6">
                                    {/* Location */}
                                    <div className="flex items-center gap-4 py-4 border-b border-white/5 light:border-base-300">
                                        <FaMapMarkerAlt className="text-emerald-400 text-2xl flex-shrink-0" />
                                        <div className="flex-1">
                                            <p className="text-sm text-stone-400 mb-1 light:text-base-content/65">Location</p>
                                            <p className="text-lg font-semibold text-white light:text-base-content">{selectedJob.location}</p>
                                        </div>
                                    </div>

                                    {/* Job Type */}
                                    <div className="flex items-center gap-4 py-4 border-b border-white/5 light:border-base-300">
                                        <FaClock className="text-emerald-400 text-2xl flex-shrink-0" />
                                        <div className="flex-1">
                                            <p className="text-sm text-stone-400 mb-1 light:text-base-content/65">Job Type</p>
                                            <p className="text-lg font-semibold text-white light:text-base-content">{selectedJob.type}</p>
                                        </div>
                                    </div>

                                    {/* Salary */}
                                    <div className="flex items-center gap-4 py-4 border-b border-white/5 light:border-base-300">
                                        <FaRupeeSign className="text-emerald-400 text-2xl flex-shrink-0" />
                                        <div className="flex-1">
                                            <p className="text-sm text-stone-400 mb-1 light:text-base-content/65">Salary</p>
                                            <p className="text-lg font-semibold text-emerald-300">{selectedJob.salary}</p>
                                        </div>
                                    </div>

                                    {/* Job Description */}
                                    <div className="flex items-start gap-4 py-4 border-b border-white/5 light:border-base-300">
                                        <FaBriefcase className="text-emerald-400 text-2xl flex-shrink-0 mt-1" />
                                        <div className="flex-1">
                                            <p className="text-sm text-stone-400 mb-2 light:text-base-content/65">Job Description</p>
                                            <p className="text-base text-stone-200 leading-relaxed light:text-base-content/85">{selectedJob.description}</p>
                                        </div>
                                    </div>

                                    {/* Requirements */}
                                    {selectedJob.requirements && selectedJob.requirements.length > 0 && (
                                        <div className="py-4 border-b border-white/5 light:border-base-300">
                                            <p className="text-sm text-stone-400 mb-3 light:text-base-content/65">Requirements</p>
                                            <ul className="space-y-2.5 ml-2">
                                                {selectedJob.requirements.map((req, index) => (
                                                    <li key={index} className="flex items-start gap-3 text-stone-200 light:text-base-content/85">
                                                        <span className="text-emerald-400 mt-1">✓</span>
                                                        <span className="leading-relaxed">{req}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {/* Responsibilities */}
                                    {selectedJob.responsibilities && selectedJob.responsibilities.length > 0 && (
                                        <div className="py-4">
                                            <p className="text-sm text-stone-400 mb-3 light:text-base-content/65">Responsibilities</p>
                                            <ul className="space-y-2.5 ml-2">
                                                {selectedJob.responsibilities.map((resp, index) => (
                                                    <li key={index} className="flex items-start gap-3 text-stone-200 light:text-base-content/85">
                                                        <span className="text-emerald-400 mt-1">→</span>
                                                        <span className="leading-relaxed">{resp}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {/* Contact Mobile */}
                                    {selectedJob.mobile && (
                                        <div className="flex items-center gap-4 py-4 border-b border-white/5 light:border-base-300">
                                            <FaPhone className="text-emerald-400 text-2xl flex-shrink-0" />
                                            <div className="flex-1">
                                                <p className="text-sm text-stone-400 mb-1 light:text-base-content/65">Call Us</p>
                                                <div className="flex items-center gap-3">
                                                    <p className="text-lg font-semibold text-white light:text-base-content">{selectedJob.mobile}</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopy(selectedJob.mobile)}
                                                        className="p-2 rounded-md bg-white/5 hover:bg-white/10 text-stone-200 flex items-center gap-2 light:bg-base-200 light:hover:bg-base-300 light:text-base-content/85"
                                                    >
                                                        <FaCopy />
                                                        <span className="text-sm">{copied ? 'Copied' : 'Copy'}</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                <div className="flex flex-col sm:flex-row gap-4 mt-10 pt-8 border-t border-white/10 light:border-base-300">
                                    <button
                                        onClick={() => setSelectedJob(null)}
                                        className="flex items-center justify-center gap-2 flex-1 py-4 bg-white/5 backdrop-blur-sm hover:bg-white/10 border border-white/10 hover:border-emerald-500/50 rounded-xl font-semibold transition-all duration-300 text-white light:bg-base-200 light:hover:bg-base-300 light:border-base-300 light:text-base-content"
                                    >
                                        <FaArrowLeft className="text-sm" />
                                        Back to Jobs
                                    </button>

                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {showLoader && <RhLoader message="Loading..." />}
        </div>
    );
}
