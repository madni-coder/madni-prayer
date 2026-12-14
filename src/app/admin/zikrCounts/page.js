"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useZikrContext } from "../../../context/ZikrContext";
import AdminLoader from "../components/AdminLoader";
// no icon needed for this table view

export const dynamic = 'force-static';

export default function ZikrCountsPage() {
    const router = useRouter();
    const { zikrList, loading: zikrLoading, fetchAll } = useZikrContext();
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize] = useState(15); // fixed page size (changed to 15)
    const [query, setQuery] = useState('');

    useEffect(() => {
        // Check authentication on client side
        const isAuthenticated =
            localStorage.getItem("isAuthenticated") === "true";
        if (!isAuthenticated) {
            router.push("/login");
            return;
        }
        setLoading(false);
    }, [router]);

    // no users fetch — this page only shows zikr records

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    // reset page when data changes
    useEffect(() => {
        setCurrentPage(1);
    }, [zikrList]);

    useEffect(() => {
        setCurrentPage(1);
    }, [query]);

    // no local filtering/pagination — show all zikr records in a table

    // Group duplicate entries by mobile (fallback to fullName+address) and aggregate counts/types
    const grouped = React.useMemo(() => {
        const map = new Map();
        for (const r of zikrList) {
            const key = r.mobile && String(r.mobile).trim() !== ''
                ? String(r.mobile).trim()
                : `${(r.fullName || '').trim()}||${(r.address || '').trim()}`;

            const incomingTypes = Array.isArray(r.zikrTypes)
                ? r.zikrTypes
                : (r.zikrType ? [r.zikrType] : []);

            if (map.has(key)) {
                const ex = map.get(key);
                ex.zikrCounts = (Number(ex.zikrCounts) || 0) + (Number(r.zikrCounts) || 0);
                const merged = new Set([...(ex.zikrTypes || []), ...incomingTypes.filter(Boolean)]);
                ex.zikrTypes = Array.from(merged);
                const exTime = new Date(ex.updatedAt || ex.createdAt || 0).getTime();
                const inTime = new Date(r.updatedAt || r.createdAt || 0).getTime();
                if (inTime > exTime) {
                    ex.updatedAt = r.updatedAt || r.createdAt;
                }
                ex.repIds.push(r.id);
            } else {
                map.set(key, {
                    id: r.id,
                    repIds: [r.id],
                    gender: r.gender,
                    fullName: r.fullName,
                    address: r.address,
                    areaMasjid: r.areaMasjid,
                    mobile: r.mobile,
                    zikrTypes: incomingTypes.filter(Boolean),
                    zikrCounts: Number(r.zikrCounts) || 0,
                    createdAt: r.createdAt,
                    updatedAt: r.updatedAt || r.createdAt,
                });
            }
        }
        return Array.from(map.values());
    }, [zikrList]);

    // apply name search filter
    const filteredGrouped = React.useMemo(() => {
        const q = (query || '').trim().toLowerCase();
        if (!q) return grouped;
        return grouped.filter((g) => (g.fullName || '').toLowerCase().includes(q));
    }, [grouped, query]);

    // pagination calculations (computed in component scope so JSX can access)
    const totalPages = Math.max(1, Math.ceil(filteredGrouped.length / pageSize));
    const start = (currentPage - 1) * pageSize;
    const pageItems = filteredGrouped.slice(start, start + pageSize);
    const startItem = filteredGrouped.length === 0 ? 0 : start + 1;
    const endItem = Math.min(start + pageSize, filteredGrouped.length);

    // Show loading while checking authentication
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <AdminLoader inline message="Loading..." />
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl shadow p-0 mt-8">
            <div className="p-4 border-b">
                <h2 className="text-lg font-bold text-black">Zikr Records</h2>
            </div>

            <div className="p-4">
                <div className="mb-4 flex items-center gap-2">
                    <input
                        aria-label="Search by name"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search by name..."
                        className="input input-bordered w-full max-w-xs bg-white text-black placeholder-gray-400 border-gray-300"
                    />
                    {query && (
                        <button
                            className="px-3 py-1 border rounded bg-white"
                            onClick={() => setQuery('')}
                        >
                            Clear
                        </button>
                    )}
                </div>
                {zikrLoading ? (
                    <AdminLoader inline message="Loading zikr records..." />
                ) : grouped.length === 0 ? (
                    <div className="text-sm text-gray-500">No zikr records found.</div>
                ) : filteredGrouped.length === 0 ? (
                    <div className="text-sm text-gray-500">No records match your search.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="table w-full">
                            <thead>
                                <tr className="bg-cyan-500">
                                    <th className="text-left text-white">S.No</th>
                                    <th className="text-left text-white">Gender</th>
                                    <th className="text-left text-white">Full Name</th>
                                    <th className="text-left text-white">Address</th>
                                    <th className="text-left text-white">Area Masjid</th>
                                    <th className="text-left text-white">Zikr Counts</th>
                                    <th className="text-left text-white">Last Updated</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pageItems.map((z, idx) => {
                                    const recordId = z.id ?? start + idx;
                                    const handleOpen = () => router.push(`/admin/zikrCounts/${recordId}`);
                                    return (
                                        <tr
                                            key={recordId}
                                            className="border-b last:border-b-0 hover:bg-emerald-50 cursor-pointer"
                                            onClick={handleOpen}
                                            tabIndex={0}
                                            role="button"
                                            onKeyDown={(e) => { if (e.key === 'Enter') handleOpen(); }}
                                            title={z.fullName ? `Open ${z.fullName}` : 'Open zikr record'}
                                        >
                                            <td className="py-3 text-gray-800">{start + idx + 1}</td>
                                            <td className="py-3 text-gray-800">{z.gender ?? "-"}</td>
                                            <td className="py-3 text-gray-800">{z.fullName ?? "-"}</td>
                                            <td className="py-3 text-gray-800">{z.address ?? "-"}</td>
                                            <td className="py-3 text-gray-800">{z.areaMasjid ?? "-"}</td>
                                            {/* Mobile column intentionally hidden for privacy */}
                                            <td className="py-3 text-orange-800 font-bold">{z.zikrCounts ?? 0}</td>
                                            <td className="py-3 text-sm text-gray-500">{z.updatedAt ? new Date(z.updatedAt).toLocaleString() : (z.createdAt ? new Date(z.createdAt).toLocaleString() : "-")}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        {/* Pagination - always visible */}
                        <div className="mt-4 flex items-center justify-between border-t pt-3">
                            <div className="text-sm text-gray-600">Showing {startItem} to {endItem} of {grouped.length} entries</div>
                            <div className="flex items-center gap-2">

                                <button
                                    className="px-3 py-1 bg-white border rounded "
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={currentPage === 1 || grouped.length === 0}
                                >
                                    Prev
                                </button>
                                {Array.from({ length: totalPages }).map((_, i) => (
                                    <button
                                        key={i}
                                        onClick={() => setCurrentPage(i + 1)}
                                        className={`px-3 py-1 border rounded ${currentPage === i + 1 ? 'bg-cyan-500 text-black' : 'bg-white'}`}
                                    >
                                        {i + 1}
                                    </button>
                                ))}
                                <button
                                    className="px-3 py-1 bg-black border rounded "
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={currentPage >= totalPages || grouped.length === 0}
                                >
                                    Next
                                </button>

                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
