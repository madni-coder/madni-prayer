"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Clock,
    Megaphone,
    Gift,
    X,
    School,
    Coins,
    LogOut,
    Gauge, Book, UsersRound,
    Briefcase,
    UserCheck,
    CalendarRange,
    Users2
} from "lucide-react";

export const navigationGroups = [
    {
        label: "Overview",
        items: [{ name: "Dashboard", href: "/admin", icon: Gauge }],
    },
    {
        label: "Masjid",
        items: [
            { name: "All Masjid", href: "/admin/all-masjids", icon: School },
            { name: "Jamat Times", href: "/admin/jamat", icon: Clock },
            { name: "Masjid Committee", href: "/admin/masjid-committee", icon: Users2 },
        ],
    },
    {
        label: "Content",
        items: [
            { name: "Aelaan Naama", href: "/admin/notice", icon: Megaphone },
            { name: "Events / Programs", href: "/admin/events", icon: CalendarRange },
            { name: "Durood Sharif", href: "/admin/durood-sharif", icon: Coins },
            { name: "Zikr Records", href: "/admin/zikrCounts", icon: Book },
        ],
    },
    {
        label: "Community",
        items: [
            { name: "Users", href: "/admin/users", icon: UsersRound },
            { name: "Local Store", href: "/admin/local-store", icon: Gift },
            { name: "Job Lists", href: "/admin/job-lists", icon: Briefcase },
            { name: "Job Seekers", href: "/admin/job-seekers", icon: UserCheck },
        ],
    },
];

export function isActiveHref(pathname, href) {
    return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

export default function AdminSidebar({ isOpen, onClose, onLogout }) {
    const pathname = usePathname() || "";

    return (
        <aside
            className={`admin-sidebar ${isOpen ? "is-open" : ""}`}
            aria-label="Admin navigation"
        >
            <div className="admin-sidebar-brand">
                <img src="/logo-sm.webp" alt="" className="admin-sidebar-logo" />
                <div className="min-w-0">
                    <div className="admin-sidebar-title">Raahe Hidayat</div>
                    <div className="admin-sidebar-sub">Admin Console</div>
                </div>
                <button
                    onClick={onClose}
                    className="admin-icon-btn lg:hidden ml-auto text-white/70"
                    aria-label="Close menu"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <nav className="admin-sidebar-nav">
                {navigationGroups.map((group) => (
                    <div key={group.label} className="admin-nav-group">
                        <div className="admin-nav-label">{group.label}</div>
                        {group.items.map((item) => {
                            const active = isActiveHref(pathname, item.href);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={onClose}
                                    className={`admin-nav-link ${active ? "is-active" : ""}`}
                                    aria-current={active ? "page" : undefined}
                                >
                                    <item.icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                                    <span className="truncate">{item.name}</span>
                                </Link>
                            );
                        })}
                    </div>
                ))}
            </nav>

            <div className="admin-sidebar-foot">
                <button
                    onClick={() => {
                        onClose();
                        onLogout();
                    }}
                    className="admin-nav-link admin-logout"
                >
                    <LogOut className="w-[18px] h-[18px] shrink-0" />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
}
