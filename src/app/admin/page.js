import { Users, CalendarDays, Calendar } from "lucide-react";
import prisma from "../../../lib/prisma";

function formatNumber(n) {
    return Intl.NumberFormat("en-US").format(n);
}

export default async function AdminDashboard() {
    const now = new Date();

    // Use UTC-based period starts to avoid local timezone drift when comparing
    // against `createdAt` (which may be stored in UTC in the DB).
    // Start of ISO week (Monday) in UTC
    const utcDay = now.getUTCDay(); // 0 (Sun) - 6 (Sat)
    const diffToMonday = (utcDay + 6) % 7; // days since Monday
    const startOfWeek = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    startOfWeek.setUTCDate(startOfWeek.getUTCDate() - diffToMonday);
    startOfWeek.setUTCHours(0, 0, 0, 0);

    // Start of month in UTC
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const [totalUsers, weekUsers, monthUsers] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { createdAt: { gte: startOfWeek } } }),
        prisma.user.count({ where: { createdAt: { gte: startOfMonth } } }),
    ]);

    const stats = [
        { label: "Total Users", value: totalUsers, icon: Users, tone: "bg-emerald-50 text-emerald-700 ring-emerald-100" },
        { label: "Registered This Week", value: weekUsers, icon: CalendarDays, tone: "bg-amber-50 text-amber-700 ring-amber-100" },
        { label: "Registered This Month", value: monthUsers, icon: Calendar, tone: "bg-slate-50 text-slate-700 ring-slate-200" },
    ];

    return (
        <div className="space-y-6 max-w-6xl">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold">Dashboard</h1>
                <p className="mt-1 text-sm md:text-base text-gray-600">Overview of user registrations.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                {stats.map(({ label, value, icon: Icon, tone }) => (
                    <div key={label} className="relative overflow-hidden bg-white rounded-2xl shadow-sm p-5 md:p-6 transition-transform duration-200 hover:-translate-y-0.5">
                        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-700 via-amber-400 to-emerald-700" />
                        <div className="flex items-center gap-4">
                            <div className={`p-3 rounded-xl ring-1 ${tone}`}>
                                <Icon className="w-7 h-7" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</p>
                                <p className="mt-1 text-3xl font-bold text-gray-900 tabular-nums">{formatNumber(value)}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
