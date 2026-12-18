"use client";

import { useState, useEffect } from "react";
import PageHeader from "../../../components/PageHeader.client";
import { useRouter } from "next/navigation";
import { FaBriefcase, FaMapMarkerAlt, FaClock, FaRupeeSign, FaArrowLeft, FaSearch, FaCopy, FaPhone, FaUser, FaPlusCircle, FaUsers, FaChevronRight } from "react-icons/fa";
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
        window.scrollTo(0, 0);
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

    const DetailRow = ({ icon: Icon, label, children }) => (
        <div className="flex items-start gap-3 py-3 border-b border-primary/15">
            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/15 text-primary shrink-0">
                <Icon className="text-sm" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-xs uppercase tracking-wide text-base-content/55">{label}</p>
                <div className="text-base font-semibold text-base-content break-words">{children}</div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-base-100 text-base-content pb-20">
            <div className="max-w-3xl mx-auto px-4 pt-3">
                <PageHeader title={selectedJob ? "Job Details" : "Job Portal"} onBack={handleBack} />

                {!selectedJob ? (
                    <>
                        {/* Who are you? — two clear intents */}
                        <section className="space-y-4 mb-6">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-warning mb-2">Looking for a job?</p>
                                <button
                                    onClick={handleMyProfile}
                                    className="w-full flex items-center gap-3 p-3 rounded-2xl border border-primary/40 bg-primary/10 text-left active:scale-[0.98] transition"
                                >
                                    <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-primary text-primary-content shrink-0">
                                        <FaUser />
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block font-semibold">{isAuthenticated ? "My Profile" : "Apply for a Job"}</span>
                                        <span className="block text-xs text-base-content/60">
                                            {isAuthenticated ? "View or update your resume" : "Create your profile so employers can find you"}
                                        </span>
                                    </span>
                                    <FaChevronRight className="text-primary/70 shrink-0" />
                                </button>
                            </div>

                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-warning mb-2">Want to hire?</p>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        onClick={handlePostJobRedirect}
                                        className="flex flex-col items-start gap-2 p-3 rounded-2xl border border-primary/40 bg-primary/10 text-left active:scale-[0.98] transition"
                                    >
                                        <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary text-primary-content">
                                            <FaPlusCircle />
                                        </span>
                                        <span className="font-semibold leading-tight">Post a Job</span>
                                        <span className="text-xs text-base-content/60 leading-snug">Add a vacancy to this list</span>
                                    </button>
                                    <button
                                        onClick={handleEmployerRedirect}
                                        className="flex flex-col items-start gap-2 p-3 rounded-2xl border border-primary/40 bg-primary/10 text-left active:scale-[0.98] transition"
                                    >
                                        <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-warning text-warning-content">
                                            <FaUsers />
                                        </span>
                                        <span className="font-semibold leading-tight">Find Candidates</span>
                                        <span className="text-xs text-base-content/60 leading-snug">Browse people looking for work</span>
                                    </button>
                                </div>
                            </div>
                        </section>

                        {/* Available jobs */}
                        <div className="flex items-baseline justify-between mb-3">
                            <h2 className="rh-heading text-lg">Available Jobs</h2>
                            {!loading && <span className="text-sm text-base-content/60">{filteredJobs.length} jobs</span>}
                        </div>

                        <label className="flex items-center gap-3 px-4 py-3 mb-4 rounded-2xl border border-primary/40 bg-primary/10 focus-within:border-primary">
                            <FaSearch className="text-primary shrink-0" />
                            <input
                                type="text"
                                placeholder="Search title, company or city"
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="w-full bg-transparent outline-none text-base-content placeholder:text-base-content/45"
                            />
                        </label>

                        {loading ? (
                            <div className="flex justify-center py-20">
                                <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin" aria-hidden="true" />
                            </div>
                        ) : filteredJobs.length === 0 ? (
                            <div className="text-center py-16">
                                <FaBriefcase className="text-5xl text-base-content/25 mx-auto mb-3" />
                                <p className="text-base-content/65 mb-4">
                                    {searchTerm ? "No jobs match your search" : "No jobs available right now"}
                                </p>
                                {searchTerm && (
                                    <button onClick={() => setSearchTerm("")} className="btn btn-secondary btn-sm rounded-xl">
                                        Clear Search
                                    </button>
                                )}
                            </div>
                        ) : (
                            <>
                                <div className="space-y-3">
                                    {currentJobs.map((job) => (
                                        <button
                                            key={job.id}
                                            onClick={() => handleViewJob(job)}
                                            className="w-full flex items-center gap-3 p-4 rounded-2xl border border-primary/25 text-left active:scale-[0.99] transition"
                                        >
                                            <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-primary/15 text-primary shrink-0">
                                                <FaBriefcase />
                                            </span>
                                            <span className="flex-1 min-w-0">
                                                <span className="block font-semibold text-base-content line-clamp-1">{job.title}</span>
                                                <span className="block text-sm text-warning line-clamp-1">{job.company}</span>
                                                <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-base-content/65">
                                                    {job.location && (
                                                        <span className="flex items-center gap-1"><FaMapMarkerAlt className="text-primary" />{job.location}</span>
                                                    )}
                                                    {job.type && (
                                                        <span className="flex items-center gap-1"><FaClock className="text-primary" />{job.type}</span>
                                                    )}
                                                    {job.salary && (
                                                        <span className="flex items-center gap-1"><FaRupeeSign className="text-primary" />{job.salary}</span>
                                                    )}
                                                </span>
                                            </span>
                                            <FaChevronRight className="text-primary/70 shrink-0" />
                                        </button>
                                    ))}
                                </div>

                                {totalPages > 1 && (
                                    <div className="mt-6 flex justify-center items-center gap-2 flex-wrap">
                                        <button
                                            onClick={() => handlePageChange(currentPage - 1)}
                                            disabled={currentPage === 1}
                                            className="btn btn-sm btn-outline btn-primary rounded-xl"
                                        >
                                            Prev
                                        </button>
                                        {[...Array(totalPages)].map((_, index) => {
                                            const pageNumber = index + 1;
                                            return (
                                                <button
                                                    key={pageNumber}
                                                    onClick={() => handlePageChange(pageNumber)}
                                                    className={`btn btn-sm rounded-xl ${currentPage === pageNumber ? "btn-primary" : "btn-ghost"}`}
                                                >
                                                    {pageNumber}
                                                </button>
                                            );
                                        })}
                                        <button
                                            onClick={() => handlePageChange(currentPage + 1)}
                                            disabled={currentPage === totalPages}
                                            className="btn btn-sm btn-outline btn-primary rounded-xl"
                                        >
                                            Next
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </>
                ) : (
                    <div>
                        <div className="flex items-center gap-4 mb-4">
                            <span className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary text-primary-content shrink-0">
                                <FaBriefcase className="text-2xl" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="text-2xl font-bold text-base-content leading-tight break-words">{selectedJob.title}</h2>
                                <p className="text-warning font-semibold">{selectedJob.company}</p>
                            </div>
                        </div>

                        <DetailRow icon={FaMapMarkerAlt} label="Location">{selectedJob.location}</DetailRow>
                        <DetailRow icon={FaClock} label="Job Type">{selectedJob.type}</DetailRow>
                        <DetailRow icon={FaRupeeSign} label="Salary"><span className="text-primary">{selectedJob.salary}</span></DetailRow>

                        {selectedJob.description && (
                            <div className="py-4 border-b border-primary/15">
                                <p className="text-xs uppercase tracking-wide text-base-content/55 mb-1">Job Description</p>
                                <p className="text-base-content/85 leading-relaxed whitespace-pre-line">{selectedJob.description}</p>
                            </div>
                        )}

                        {selectedJob.requirements && selectedJob.requirements.length > 0 && (
                            <div className="py-4 border-b border-primary/15">
                                <p className="text-xs uppercase tracking-wide text-base-content/55 mb-2">Requirements</p>
                                <ul className="space-y-2">
                                    {selectedJob.requirements.map((req, index) => (
                                        <li key={index} className="flex items-start gap-2 text-base-content/85">
                                            <span className="text-primary">✓</span>
                                            <span className="leading-relaxed">{req}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {selectedJob.responsibilities && selectedJob.responsibilities.length > 0 && (
                            <div className="py-4 border-b border-primary/15">
                                <p className="text-xs uppercase tracking-wide text-base-content/55 mb-2">Responsibilities</p>
                                <ul className="space-y-2">
                                    {selectedJob.responsibilities.map((resp, index) => (
                                        <li key={index} className="flex items-start gap-2 text-base-content/85">
                                            <span className="text-primary">→</span>
                                            <span className="leading-relaxed">{resp}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {selectedJob.mobile && (
                            <div className="flex items-center gap-3 py-4">
                                <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary/15 text-primary shrink-0">
                                    <FaPhone className="text-sm" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs uppercase tracking-wide text-base-content/55">Contact</p>
                                    <p className="text-base font-semibold">{selectedJob.mobile}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleCopy(selectedJob.mobile)}
                                    className="btn btn-sm btn-outline btn-primary rounded-xl"
                                >
                                    <FaCopy />
                                    {copied ? "Copied" : "Copy"}
                                </button>
                            </div>
                        )}

                        <button
                            onClick={() => setSelectedJob(null)}
                            className="btn btn-secondary w-full rounded-2xl mt-6"
                        >
                            <FaArrowLeft className="text-sm" />
                            Back to Jobs
                        </button>
                    </div>
                )}
            </div>

            {showLoader && <RhLoader message="Loading..." />}
        </div>
    );
}
