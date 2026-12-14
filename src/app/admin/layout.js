"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import AdminSidebar, { navigationGroups, isActiveHref } from "./components/AdminSidebar";
import { Menu, LogOut } from "lucide-react";
import AppProviders from "../../context/AppProviders";
import "./admin.css";

const allItems = navigationGroups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));

export default function AdminLayout({ children }) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [today, setToday] = useState("");
    const router = useRouter();
    const pathname = usePathname() || "";

    // Section shown in the top bar (longest matching nav href)
    const current = allItems
        .filter((i) => isActiveHref(pathname, i.href))
        .sort((a, b) => b.href.length - a.href.length)[0];

    useEffect(() => {
        setToday(new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }));
    }, []);

    // Page-close animation: fade the current page out when an internal admin link is tapped.
    // Cleared when the route changes (the new page then animates in via template.js).
    useEffect(() => {
        setLeaving(false);
    }, [pathname]);

    useEffect(() => {
        const onClick = (e) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const a = e.target.closest?.("a[href]");
            if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
            const url = new URL(a.href, location.href);
            if (url.origin !== location.origin || !url.pathname.startsWith("/admin")) return;
            if (url.pathname + url.search === location.pathname + location.search) return;
            setLeaving(true);
        };
        document.addEventListener("click", onClick);
        return () => document.removeEventListener("click", onClick);
    }, []);

    // Safety: never leave the page faded if navigation didn't happen.
    useEffect(() => {
        if (!leaving) return;
        const t = setTimeout(() => setLeaving(false), 4000);
        return () => clearTimeout(t);
    }, [leaving]);

    // Mobile drawer: Escape closes, body doesn't scroll behind it.
    useEffect(() => {
        if (!sidebarOpen) return;
        const onKey = (e) => e.key === "Escape" && setSidebarOpen(false);
        document.addEventListener("keydown", onKey);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = "";
        };
    }, [sidebarOpen]);

    const handleLogout = () => {
        // Clear authentication from localStorage
        localStorage.removeItem("isAuthenticated");
        localStorage.removeItem("adminEmail");

        // Clear authentication cookie
        document.cookie =
            "isAuthenticated=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";

        // Redirect to login page
        router.push("/login");
    };

    return (
        <div className="admin-shell" data-theme="rh-light">
            {/* Top progress line while a page is closing / the next one loads */}
            <div className={`admin-progress ${leaving ? "is-active" : ""}`} aria-hidden="true" />

            {/* Mobile drawer overlay */}
            <div
                className={`admin-overlay lg:hidden ${sidebarOpen ? "is-open" : ""}`}
                onClick={() => setSidebarOpen(false)}
                aria-hidden="true"
            />

            <AdminSidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                onLogout={handleLogout}
            />

            <div className="admin-body">
                <header className="admin-topbar">
                    <button
                        onClick={() => setSidebarOpen(true)}
                        className="admin-icon-btn lg:hidden"
                        aria-label="Open menu"
                    >
                        <Menu className="w-5 h-5" />
                    </button>
                    <div className="min-w-0 flex-1">
                        <div className="admin-crumb">
                            Admin{current ? <> <span>/</span> {current.group}</> : null}
                        </div>
                        <div className="admin-topbar-title truncate">{current?.name || "Admin"}</div>
                    </div>
                    <div className="admin-date hidden sm:block">{today}</div>
                    <button onClick={handleLogout} className="admin-icon-btn hidden lg:inline-flex" title="Logout" aria-label="Logout">
                        <LogOut className="w-[18px] h-[18px]" />
                    </button>
                </header>

                <main className={`admin-main ${leaving ? "is-leaving" : ""}`}>
                    {children}
                </main>
            </div>

            {/* Hide TopNav only within admin pages (style is scoped to admin layout render) */}
            <style jsx global>{`
                nav.sticky {
                    display: none !important;
                }
            `}</style>
        </div>
    );
}
