"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import apiClient from "../../../lib/apiClient";
import AdminLoader from "../components/AdminLoader";

// 1 … 4 5 6 … 20 — keeps the pager short for any page count
function pageList(cur, total) {
    const set = new Set([1, total, cur - 1, cur, cur + 1]);
    const out = [];
    let prev = 0;
    for (const n of [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)) {
        if (n - prev > 1) out.push("…" + n);
        out.push(n);
        prev = n;
    }
    return out;
}

export default function UsersPage() {
    const router = useRouter();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize] = useState(15);
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const confirmDelete = async () => {
        setDeleting(true);
        try {
            await apiClient.delete("/api/auth/delete", { data: { id: toDelete.id } });
            setUsers((list) => list.filter((x) => x.id !== toDelete.id));
            toast.success("User deleted");
            setToDelete(null);
        } catch (err) {
            toast.error(err?.response?.data?.error || "Failed to delete user");
        } finally {
            setDeleting(false);
        }
    };

    useEffect(() => {
        // fetch registered users from the API using axios
        (async () => {
            try {
                const { data } = await apiClient.get("/api/auth/register");
                if (data?.error) {
                    setError(data.error);
                } else if (Array.isArray(data)) {
                    // endpoint may return an array of users directly
                    setUsers(data);
                } else {
                    setUsers(data?.users || []);
                }
            } catch (err) {
                setError(err?.response?.data?.error || err.message || "Failed to fetch");
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // reset page when users change or when search query changes
    const [query, setQuery] = useState("");

    useEffect(() => {
        setCurrentPage(1);
    }, [query]);

    // ensure currentPage is within bounds when users or pageSize change
    useEffect(() => {
        const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
        setCurrentPage((p) => Math.min(p, totalPages));
    }, [users, pageSize]);

    // filtered users based on search query (name or email)
    const filteredUsers = useMemo(() => {
        const q = (query || "").trim().toLowerCase();
        // newest first (date + time)
        const sorted = [...users].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        if (!q) return sorted;
        return sorted.filter((u) => {
            const name = (u.fullName || u.name || "").toLowerCase();
            const email = (u.email || "").toLowerCase();
            // digits only for numbers so "+91 98765-43210" and "9876543210" both match
            const digits = q.replace(/\D/g, "");
            const nums = [u.phone, u.mobile].map((n) => (n || "").replace(/\D/g, ""));
            return name.includes(q) || email.includes(q) || (digits && nums.some((n) => n.includes(digits)));
        });
    }, [users, query]);

    // pagination calculations in component scope (use filteredUsers)
    const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
    const start = (currentPage - 1) * pageSize;
    const pageItems = filteredUsers.slice(start, start + pageSize);
    const startItem = filteredUsers.length === 0 ? 0 : start + 1;
    const endItem = Math.min(start + pageSize, filteredUsers.length);

    const go = (u) => {
        const id = u?.id || u?._id;
        if (id) router.push(`/admin/users/${id}`);
    };
    const nv = (v) => v || "—";
    const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");
    const initial = (u) => (u.fullName || u.name || u.email || "?").trim().charAt(0).toUpperCase();
    const weekAgo = Date.now() - 7 * 864e5;
    const newThisWeek = users.filter((u) => new Date(u.createdAt).getTime() > weekAgo).length;
    const delBtn = (u) => (
        <button
            className="btn btn-xs btn-outline btn-error"
            onClick={(e) => { e.stopPropagation(); setToDelete(u); }}
            onKeyDown={(e) => e.stopPropagation()}
        >
            Delete
        </button>
    );
    const Avatar = ({ u }) => (
        <div className="w-10 h-10 shrink-0 rounded-full bg-info/20 text-info font-bold flex items-center justify-center">
            {initial(u)}
        </div>
    );

    return (
        <div className="w-full mx-auto text-black">
            {/* header */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
                <div>
                    <h1 className="text-2xl font-semibold">Users</h1>
                    <p className="text-sm text-gray-500">Registered app users, newest first</p>
                </div>
                <div className="relative w-full md:w-80">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search by name, email or number"
                        aria-label="Search users by name, email or number"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 pr-16 text-sm outline-none focus:border-info"
                    />
                    {query && (
                        <button onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 px-2 py-1">
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* stats */}
            <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 py-3">
                    <div className="text-xs uppercase text-gray-500">Total users</div>
                    <div className="text-2xl font-semibold">{users.length}</div>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 py-3">
                    <div className="text-xs uppercase text-gray-500">New this week</div>
                    <div className="text-2xl font-semibold text-info">{newThisWeek}</div>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <AdminLoader inline />
                ) : error ? (
                    <div className="p-8 text-center text-sm text-red-600">{error}</div>
                ) : filteredUsers.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-600">No users found.</div>
                ) : (
                    <>
                        {/* desktop table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-200">
                                    <tr>
                                        <th className="px-4 py-3 text-left font-semibold w-12">#</th>
                                        <th className="px-4 py-3 text-left font-semibold">User</th>
                                        <th className="px-4 py-3 text-left font-semibold">Gender</th>
                                        <th className="px-4 py-3 text-left font-semibold">Address</th>
                                        <th className="px-4 py-3 text-left font-semibold">Area Masjid</th>
                                        <th className="px-4 py-3 text-left font-semibold">Joined</th>
                                        <th className="px-4 py-3 text-right font-semibold">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {pageItems.map((u, idx) => (
                                        <tr
                                            key={u.id || start + idx}
                                            className="hover:bg-info/5 cursor-pointer"
                                            onClick={() => go(u)}
                                            role="button"
                                            tabIndex={0}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(u); }
                                            }}
                                        >
                                            <td className="px-4 py-3 text-gray-500">{start + idx + 1}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <Avatar u={u} />
                                                    <div className="min-w-0">
                                                        <div className="font-medium truncate">{u.fullName || u.name || "Not Provided"}</div>
                                                        <div className="text-xs text-gray-500 truncate">{u.email || u.phone || u.mobile || "—"}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">{nv(u.gender)}</td>
                                            <td className="px-4 py-3 max-w-[14rem] break-words">{nv(u.address)}</td>
                                            <td className="px-4 py-3 max-w-[16rem] break-words">{nv(u.areaMasjid)}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-gray-600">{when(u.createdAt)}</td>
                                            <td className="px-4 py-3 text-right">{delBtn(u)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* mobile cards */}
                        <ul className="md:hidden divide-y divide-gray-100">
                            {pageItems.map((u, idx) => (
                                <li key={u.id || start + idx} className="p-4 active:bg-info/5" onClick={() => go(u)}>
                                    <div className="flex items-start gap-3">
                                        <Avatar u={u} />
                                        <div className="min-w-0 flex-1">
                                            <div className="font-medium truncate">{u.fullName || u.name || "Not Provided"}</div>
                                            <div className="text-xs text-gray-500 truncate">{u.email || u.phone || u.mobile || "—"}</div>
                                        </div>
                                        {delBtn(u)}
                                    </div>
                                    <dl className="mt-3 grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-1 text-xs">
                                        <dt className="text-gray-500">Gender</dt><dd>{nv(u.gender)}</dd>
                                        <dt className="text-gray-500">Address</dt><dd className="break-words">{nv(u.address)}</dd>
                                        <dt className="text-gray-500">Area Masjid</dt><dd className="break-words">{nv(u.areaMasjid)}</dd>
                                        <dt className="text-gray-500">Joined</dt><dd>{when(u.createdAt)}</dd>
                                    </dl>
                                </li>
                            ))}
                        </ul>

                        {/* pagination */}
                        <div className="px-4 py-3 border-t border-gray-200 flex flex-col sm:flex-row gap-3 items-center justify-between">
                            <div className="text-sm text-gray-500">Showing {startItem}–{endItem} of {filteredUsers.length}</div>
                            <div className="flex flex-wrap items-center justify-center gap-1">
                                <button
                                    className="btn btn-sm btn-ghost border-gray-300 text-black disabled:opacity-40"
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                >
                                    Prev
                                </button>
                                {pageList(currentPage, totalPages).map((n) =>
                                    typeof n === "string" ? (
                                        <span key={n} className="px-1 text-gray-400">…</span>
                                    ) : (
                                        <button
                                            key={n}
                                            onClick={() => setCurrentPage(n)}
                                            className={`btn btn-sm ${currentPage === n ? "btn-info text-white" : "btn-ghost border-gray-300 text-black"}`}
                                        >
                                            {n}
                                        </button>
                                    )
                                )}
                                <button
                                    className="btn btn-sm btn-ghost border-gray-300 text-black disabled:opacity-40"
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={currentPage >= totalPages}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {toDelete && (
                <div className="modal modal-open">
                    <div className="modal-box bg-white text-black">
                        <h3 className="font-bold text-lg">Delete user?</h3>
                        <p className="py-3 text-sm">
                            {toDelete.fullName || toDelete.name || toDelete.email || "This user"} and their
                            tasbih/zikr records will be permanently deleted.
                        </p>
                        <div className="modal-action">
                            <button className="btn btn-sm" disabled={deleting} onClick={() => setToDelete(null)}>
                                Cancel
                            </button>
                            <button className="btn btn-sm btn-error" disabled={deleting} onClick={confirmDelete}>
                                {deleting ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
