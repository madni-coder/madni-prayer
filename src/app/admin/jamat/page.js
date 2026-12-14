"use client";
import { useState, useEffect, useRef } from "react";
import { FaPencilAlt, FaCheckCircle } from "react-icons/fa";
import { X } from "lucide-react";
import { useAllMasjidContext } from "../../../context/AllMasjidContext";
import { useJamatTimeContext } from "../../../context/JamatTimeContext";
import { useRouter } from "next/navigation";
import AdminLoader from "../components/AdminLoader";

const prayers = [
    { name: "Fajr", defaultTime: "6:00" },
    { name: "Zuhar", defaultTime: "1:30" },
    { name: "Asr", defaultTime: "4:30" },
    { name: "Maghrib", defaultTime: "6:15" },
    { name: "Isha", defaultTime: "8:45" },
    { name: "Juma", defaultTime: "1:30" }, // Added Juma below Isha
];

export default function JamatTimesPage() {
    const router = useRouter();
    const fetchedMasjidsRef = useRef(false);
    const { masjids, fetchAll: fetchAllMasjids } = useAllMasjidContext();
    const { patch: patchJamatTime } = useJamatTimeContext();

    // All state hooks at the top level - called unconditionally
    const [loading, setLoading] = useState(true);
    const [colonies, setColonies] = useState([]);
    const [selectedColony, setSelectedColony] = useState("");
    const [selectedMasjid, setSelectedMasjid] = useState("");
    const [times, setTimes] = useState(prayers.map((p) => p.defaultTime));
    const [editIdx, setEditIdx] = useState(null);
    const [editValue, setEditValue] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState("");
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [authLoading, setAuthLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState(""); // unified search for masjid or locality

    // Authentication check effect
    useEffect(() => {
        const checkAuth = () => {
            const authenticated =
                typeof window !== "undefined" &&
                localStorage.getItem("isAuthenticated") === "true";

            if (!authenticated) {
                router.push("/login");
            } else {
                setIsAuthenticated(true);
            }
            setAuthLoading(false);
        };

        checkAuth();
    }, [router]);

    // Fetch colonies and masjids effect
    useEffect(() => {
        if (!isAuthenticated || fetchedMasjidsRef.current) return;
        fetchedMasjidsRef.current = true; // de-dupe in StrictMode/dev and avoid loops
        const ac = new AbortController();

        const fetchData = async () => {
            setLoading(true);
            setError("");
            try {
                setLoading(true);

                // Fetch masjids via context
                await fetchAllMasjids();
            } catch (error) {
                if (error.name !== "AbortError") {
                    console.error("Error fetching data:", error);
                    setError("Error fetching data");
                }
            } finally {
                setLoading(false);
            }
        };

        fetchData();
        return () => ac.abort();
    }, [isAuthenticated, fetchAllMasjids]);

    // Derive colonies from context masjids
    useEffect(() => {
        if (masjids.length > 0) {
            const uniqueColonies = [
                ...new Set(
                    masjids
                        .map((masjid) => masjid.colony)
                        .filter(Boolean)
                ),
            ];
            setColonies(uniqueColonies.map((colony) => ({ name: colony })));
        }
    }, [masjids]);

    // Fetch jamat times effect
    useEffect(() => {
        if (!isAuthenticated) return;

        const fetchJamatTimes = async () => {
            setLoading(true);
            setError("");
            if (!selectedMasjid) {
                setTimes(prayers.map((p) => p.defaultTime));
                setLoading(false);
                return;
            }
            try {
                const masjidData = masjids.find(
                    (m) => m.id === selectedMasjid
                );
                if (masjidData) {
                    const newTimes = prayers.map((prayer, idx) => {
                        let value;
                        switch (prayer.name) {
                            case "Fajr":
                                value = masjidData.fazar; // backend field may be 'fazar'
                                break;
                            case "Zuhar":
                                value = masjidData.zuhar;
                                break;
                            case "Asr":
                                value = masjidData.asar;
                                break;
                            case "Maghrib":
                                value = masjidData.maghrib;
                                break;
                            case "Isha":
                                value = masjidData.isha;
                                break;
                            case "Juma":
                                value = masjidData.juma;
                                break;
                            default:
                                value = prayer.defaultTime;
                        }
                        return normalizeTime(value, prayer.defaultTime);
                    });
                    setTimes(newTimes);
                } else {
                    setError("Masjid data not found");
                    setTimes(prayers.map((p) => p.defaultTime));
                }
            } catch (e) {
                console.error("Error fetching jamat times", e);
                setError("Error fetching jamat times");
                setTimes(prayers.map((p) => p.defaultTime));
            } finally {
                setLoading(false);
            }
        };

        fetchJamatTimes();
    }, [selectedColony, selectedMasjid, masjids, isAuthenticated]);

    // Show loading spinner while checking authentication
    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <AdminLoader inline message="Loading..." />
            </div>
        );
    }

    // Don't render main content if not authenticated
    if (!isAuthenticated) {
        return null;
    }

    const handleTimeChange = (idx, value) => {
        setTimes((times) => times.map((t, i) => (i === idx ? value : t)));
    };

    const handleEdit = (idx) => {
        setEditIdx(idx);
        setEditValue(times[idx]);
    };

    const handleSave = async (idx) => {
        const newTime = editValue;
        setTimes((times) => times.map((t, i) => (i === idx ? newTime : t)));
        setEditIdx(null);

        // If a masjid is selected, save to database
        if (selectedMasjid) {
            await saveJamatTimes(idx, newTime);
        }
    };

    const saveJamatTimes = async (changedIdx, newTime) => {
        setSaving(true);
        setSaveMessage("");
        setError("");

        try {
            // Find the selected masjid data to get the ID
            const masjidData = masjids.find(
                (m) => m.id === selectedMasjid
            );

            if (!masjidData) {
                setError("Masjid data not found");
                return;
            }

            // Prepare the update data
            const updateData = {
                id: masjidData.id,
            };

            // Map the current times to API fields
            prayers.forEach((prayer, idx) => {
                const time = idx === changedIdx ? newTime : times[idx];
                switch (prayer.name) {
                    case "Fajr":
                        updateData.fazar = time;
                        break;
                    case "Zuhar":
                        updateData.zuhar = time;
                        break;
                    case "Asr":
                        updateData.asar = time;
                        break;
                    case "Maghrib":
                        updateData.maghrib = time;
                        break;
                    case "Isha":
                        updateData.isha = time;
                        break;
                    case "Juma":
                        updateData.juma = time;
                        break;
                }
            });
            const response = await patchJamatTime(updateData);

            setSaveMessage("Jamat times saved successfully!");
            setTimeout(() => setSaveMessage(""), 3000);

            // Refresh masjids from context
            await fetchAllMasjids();
        } catch (error) {
            console.error("Error saving jamat times:", error);
            setError(error?.response?.data?.error || "Error saving jamat times");
        } finally {
            setSaving(false);
        }
    };

    const handleClearColony = () => {
        setSelectedColony("");
    };

    const handleClearMasjid = () => {
        setSelectedMasjid("");
    };

    // Handle selection from unified search (masjid name or colony)
    const handleSearchSelect = (value) => {
        if (!value) return;
        // exact masjid name match
        const exactMasjid = masjids.find((m) => m.masjidName === value);
        if (exactMasjid) {
            setSelectedMasjid(exactMasjid.id);
            setSelectedColony(exactMasjid.colony || "");
            setSearchQuery(exactMasjid.masjidName);
            return;
        }
        // exact colony match
        const colonyMatch = colonies.find((c) => (c.name || c) === value);
        if (colonyMatch) {
            setSelectedColony(colonyMatch.name || colonyMatch);
            setSelectedMasjid("");
            setSearchQuery(colonyMatch.name || colonyMatch);
            return;
        }
        // no exact match: leave as typed
    };

    // Derived selected masjid object for display (name + address)
    const selectedMasjidData = masjids.find((m) => m.id === selectedMasjid) || null;

    return (
        <div className="min-h-screen bg-white flex flex-col items-center py-10">
            <div className="flex flex-col md:flex-row gap-4 mb-8 w-full max-w-5xl items-stretch md:items-center px-4">
                {/* Unified Search Input for Masjid or Locality */}
                <div className="flex-1 relative">
                    <input
                        type="text"
                        placeholder="Search for masjid or locality"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="input w-full bg-white border text-gray-800 text-base md:text-lg h-12 md:h-14 pr-10"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => {
                                setSearchQuery("");
                                setSelectedColony("");
                                setSelectedMasjid("");
                            }}
                            className="absolute right-1 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 z-20"
                            title="Clear search"
                        >
                            <X size={20} />
                        </button>
                    )}

                    {/* Suggestions dropdown: render masjid name + colony/address */}
                    {searchQuery.trim().length > 0 && (!selectedMasjidData || searchQuery !== selectedMasjidData.masjidName) && (
                        <div className="absolute left-0 right-0 mt-2 z-30">
                            <div className="bg-white border rounded shadow-lg max-h-60 overflow-auto">
                                {masjids
                                    .filter((m) => {
                                        const q = searchQuery.toLowerCase();
                                        return (
                                            (m.masjidName || "").toLowerCase().includes(q) ||
                                            (m.colony || "").toLowerCase().includes(q) ||
                                            (m.locality || "").toLowerCase().includes(q)
                                        );
                                    })
                                    .slice(0, 50)
                                    .map((m) => (
                                        <button
                                            key={m.id}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => {
                                                setSelectedMasjid(m.id);
                                                setSelectedColony(m.colony || "");
                                                setSearchQuery(m.masjidName);
                                            }}
                                            className="w-full text-left p-3 hover:bg-gray-50 flex flex-col"
                                        >
                                            <span className="font-semibold text-gray-800">
                                                {m.masjidName}
                                            </span>
                                            <span className="text-sm text-gray-500 mt-1">
                                                {m.colony || m.locality || ""}
                                            </span>
                                        </button>
                                    ))}
                                {masjids.filter((m) => {
                                    const q = searchQuery.toLowerCase();
                                    return (
                                        (m.masjidName || "").toLowerCase().includes(q) ||
                                        (m.colony || "").toLowerCase().includes(q) ||
                                        (m.locality || "").toLowerCase().includes(q)
                                    );
                                }).length === 0 && (
                                        <div className="p-3 text-sm text-gray-500">No results</div>
                                    )}
                            </div>
                        </div>
                    )}
                </div>
                {/* Reset button removed */}
            </div>
            <h1 className="text-3xl font-bold mb-8 text-center text-gray-800">
                Jamat Time Table
            </h1>
            <div className="overflow-x-auto w-full max-w-5xl px-4">
                {error && (
                    <div className="alert alert-warning mb-4 text-sm">
                        {error}
                    </div>
                )}
                {saveMessage && (
                    <div className="alert alert-success mb-4 text-sm">
                        {saveMessage}
                    </div>
                )}

                {selectedMasjidData && (
                    <div className="mb-4 p-3 bg-white border rounded-md shadow-sm">
                        <div className="text-lg font-semibold text-gray-800">
                            {selectedMasjidData.masjidName}
                        </div>
                        <div className="text-sm text-gray-600 mt-1">
                            {selectedMasjidData.colony || selectedMasjidData.locality || selectedMasjidData.address || ""}
                            {selectedMasjidData.locality && selectedMasjidData.colony && (
                                <span>, {selectedMasjidData.locality}</span>
                            )}
                        </div>
                    </div>
                )}
                <table className="table w-full border border-gray-200 bg-gray-50 text-sm md:text-base">
                    <thead className="bg-gray-100">
                        <tr>
                            <th className="text-gray-700 w-24 md:w-32">Prayer</th>
                            <th className="text-gray-700 w-32 md:w-40">Time</th>
                            <th className="text-gray-700 w-20 md:w-24">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {prayers.map((prayer, idx) => (
                            <tr
                                key={prayer.name}
                                className="border-b border-gray-200 h-12"
                            >
                                <td
                                    className={[
                                        "font-semibold border-b-2 text-base py-2 px-2 w-32",
                                        idx === 0
                                            ? "text-green-600 border-green-400"
                                            : idx === 1
                                                ? "text-pink-500 border-pink-300"
                                                : idx === 2
                                                    ? "text-yellow-600 border-yellow-400"
                                                    : idx === 3
                                                        ? "text-red-500 border-red-400"
                                                        : idx === 4
                                                            ? "text-blue-500 border-blue-400"
                                                            : idx === 5
                                                                ? "text-[#8B4513] border-[#8B4513]"
                                                                : "",
                                    ].join(" ")}
                                >
                                    {prayer.name}
                                </td>
                                <td className="text-blue-700 font-semibold text-sm md:text-base py-2 px-2 w-32 md:w-40">
                                    {editIdx === idx ? (
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9:]*"
                                            className="input input-bordered input-sm bg-white text-gray-800 border-gray-300 text-sm md:text-base w-24 text-center"
                                            value={editValue}
                                            onChange={(e) =>
                                                setEditValue(e.target.value)
                                            }
                                            autoFocus
                                        />
                                    ) : (
                                        times[idx]
                                    )}
                                </td>
                                <td className="py-2 px-2 w-24">
                                    {editIdx === idx ? (
                                        <button
                                            className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded flex items-center"
                                            onClick={() => handleSave(idx)}
                                            title="Save time"
                                        >
                                            <FaCheckCircle size={18} />
                                        </button>
                                    ) : (
                                        <button
                                            className="bg-green-500 hover:bg-green-600 text-white p-2 rounded flex items-center justify-center"
                                            onClick={() => handleEdit(idx)}
                                            title="Edit time"
                                        >
                                            <FaPencilAlt size={18} />
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {!error && !loading && !selectedMasjid && (
                    <p className="text-center text-gray-500 text-md mt-4">
                        Select a masjid to load jamat times.
                    </p>
                )}
            </div>
        </div>
    );
}

// Normalize incoming time from API
function normalizeTime(value, fallback) {
    if (!value) return String(fallback || "").replace(/ am| pm/gi, "");
    return String(value).trim().toLowerCase().replace(/ am| pm/gi, "");
}
