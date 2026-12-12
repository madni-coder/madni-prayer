"use client";
import React from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
    FaHome,
    FaPeopleArrows,
    FaQuran,
    FaClock,
    FaRegCompass,
    FaGift,
    FaMicrophone,
    FaRegIdBadge,
    FaUser,
    FaStore,
    FaBriefcase,
    FaUsers,
    FaStarAndCrescent,
    FaFileAlt,
    FaMosque,
    FaPuzzlePiece

} from "react-icons/fa";
import { FaUserGroup } from "react-icons/fa6";
import { CgProfile } from "react-icons/cg";
import { CalendarRange, Sun, Moon, LayoutGrid, X } from "lucide-react";

// Tailwind needs literal class names, so map breakpoint → classes.
const INLINE_AT = { lg: "lg:block", xl: "hidden xl:block", "2xl": "hidden 2xl:block" };
import TasbihSvgIcon from "../components/TasbihSvgIcon";

const navLinks = [
    { name: "Home", inline: "lg", href: "/", icon: <FaHome className="text-lg text-white light:text-slate-700" /> },
    {
        name: "Jama'at Times", inline: "lg",
        href: "/jamat-times",
        icon: <FaPeopleArrows className="text-lg text-pink-500" />,
    },
    {
        name: "Events & Programs", inline: "lg",
        href: "/events",
        icon: <CalendarRange className="text-lg text-rose-500" />,
    },
    {
        name: "Prayer Times", inline: "lg",
        href: "/prayer-times",
        icon: <FaClock className="text-lg text-yellow-500" />,
    },
    {
        name: "Qibla", inline: "lg",
        href: "/qibla",
        icon: <FaRegCompass className="text-lg text-blue-400" />,
    },
    { name: "Quran", inline: "lg", href: "/quran", icon: <FaQuran className="text-lg text-green-400" /> },
    {
        name: "Tasbih", inline: "xl",
        href: "/tasbih",
        icon: <TasbihSvgIcon className="w-6 h-6" />,
    },
    { name: "Zikr", inline: "xl", href: "/zikr", icon: <img src="/iconZikr.png" alt="Zikr" className="w-6 h-6 object-contain bg-white rounded-full p-0.5" /> },
    { name: "Games", inline: "2xl", href: "/games", icon: <FaPuzzlePiece className="text-lg text-yellow-400" /> },
    { name: "Rewards", inline: "2xl", href: "/rewards", icon: <FaGift className="text-lg text-red-400" /> },
    {
        name: "Aelaan Naama",
        href: "/notice",
        icon: <FaMicrophone className="text-lg text-sky-400" />,
    },
    {
        name: "Raahe Tijarat",
        href: "/local-stores",
        icon: <FaStore className="text-lg text-emerald-400" />,
    },
    { name: "Job Portal", href: "/jobPortal/jobLists", icon: <FaBriefcase className="text-lg text-purple-400" /> },
    {
        name: "Masjid Committee",
        href: "/committee",
        icon: <FaUserGroup className="text-lg text-indigo-400" />,
    },
    {
        name: "All Masjids",
        href: "/masjidLists",
        icon: <FaMosque className="text-lg text-teal-400" />,
    },
    {
        name: "Contact Us",
        href: "/contactUs",
        icon: <FaRegIdBadge className="text-lg text-amber-400" />,
    },
    {
        name: "Privacy Policy",
        href: "/privacy",
        icon: <FaFileAlt className="text-lg text-slate-400" />,
    },
    {
        name: "My Profile",
        href: "/myProfile",
        icon: <FaUser className="text-lg text-cyan-500" />,
    },
];


export default function TopNav() {
    const pathname = usePathname() || "";
    const [forceHidden, setForceHidden] = React.useState(false);
    const navRef = React.useRef(null);
    const [navH, setNavH] = React.useState(88);
    // Hide on scroll down, show on scroll up (and always near the top).
    const [navHidden, setNavHidden] = React.useState(false);
    React.useEffect(() => {
        const last = new WeakMap();
        // capture:true also catches scrolling inside inner containers, not just window
        const onScroll = (e) => {
            const t = e.target;
            const y = t === document ? window.scrollY : t.scrollTop;
            if (!last.has(t)) { last.set(t, y); return; }
            const prev = last.get(t);
            if (Math.abs(y - prev) < 6) return;
            setNavHidden(y > prev && y > 60);
            last.set(t, y);
        };
        window.addEventListener("scroll", onScroll, { passive: true, capture: true });
        return () => window.removeEventListener("scroll", onScroll, true);
    }, []);
    React.useEffect(() => {
        const el = navRef.current;
        if (!el) return;
        const measure = () => setNavH(el.offsetHeight);
        // border-box: on iOS cold launch the safe-area padding can arrive after first layout,
        // and a padding-only change doesn't fire a content-box observer (header covered the page top).
        const ro = new ResizeObserver(measure);
        ro.observe(el, { box: "border-box" });
        window.addEventListener("resize", measure);
        measure();
        return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
    }, [forceHidden, pathname]);

    // Hide nav when the Quran reader modal marks the body
    React.useEffect(() => {
        if (typeof document === "undefined") return;
        const update = () =>
            setForceHidden(
                document.body?.classList?.contains("bottom-nav-hidden")
            );
        update();
        const observer = new MutationObserver(update);
        observer.observe(document.body, {
            attributes: true,
            attributeFilter: ["class"],
        });
        return () => observer.disconnect();
    }, []);

    // Tablet/desktop "Menu" dropdown with every link
    const [menuOpen, setMenuOpen] = React.useState(false);

    React.useEffect(() => setMenuOpen(false), [pathname]);

    React.useEffect(() => {
        if (!menuOpen) return;
        const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [menuOpen]);

    // Light mode applies to every user page; the web-only admin panel and
    // login stay forest (dark). Keep in sync with the inline script in layout.js.
    const isLightPage = !/^\/(admin|login)(\/|$)/.test(pathname);
    const [homeLight, setHomeLight] = React.useState(false);
    React.useEffect(() => {
        try { setHomeLight(localStorage.getItem("rh_home_theme") === "light"); } catch { }
    }, []);
    React.useEffect(() => {
        document.documentElement.dataset.theme = isLightPage && homeLight ? "rh-light" : "forest";
    }, [isLightPage, homeLight]);
    // Theme switch animation: a circle grows out of the toggle button revealing
    // the new theme (View Transitions API: Chrome/Android WebView 111+, iOS 18+).
    // Older WebViews fall back to a quick colour cross-fade.
    const toggleHomeTheme = (e) => {
        const next = !homeLight;
        try { localStorage.setItem("rh_home_theme", next ? "light" : "dark"); } catch { }
        const root = document.documentElement;
        const apply = () => {
            root.dataset.theme = next ? "rh-light" : "forest";
            flushSync(() => setHomeLight(next));
        };
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

        if (!document.startViewTransition || reduced) {
            if (!reduced) {
                root.classList.add("rh-theme-fade");
                setTimeout(() => root.classList.remove("rh-theme-fade"), 500);
            }
            apply();
            return;
        }

        const r = e.currentTarget.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        const t = document.startViewTransition(apply);
        t.ready.then(() => {
            root.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
                { duration: 650, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }
            );
        }).catch(() => { });
    };
    // Other screens (e.g. the Quran reader) toggle via
    // window.dispatchEvent(new CustomEvent("rh-toggle-theme", { detail: buttonEl }))
    // so the saved choice, this icon and the animation stay in one place.
    React.useEffect(() => {
        const onToggle = (ev) => toggleHomeTheme({ currentTarget: ev.detail || document.body });
        window.addEventListener("rh-toggle-theme", onToggle);
        return () => window.removeEventListener("rh-toggle-theme", onToggle);
    });

    // Hide only on admin pages and login page
    const isAdmin = pathname.startsWith("/admin");
    const isLogin = pathname === "/login" || pathname.startsWith("/login/");
    const isPdfViewer = pathname.startsWith("/pdf-viewer");
    if (isAdmin || isLogin || isPdfViewer || forceHidden) return null;

    // position:fixed + spacer (sticky kept breaking under html/body overflow rules).
    return (
        <>
        <div aria-hidden style={{ height: navH }} />
        <motion.nav
            ref={navRef}
            initial={false}
            // flap: hinges on the top edge, folds up out of view and drops back down
            style={{ transformOrigin: "top center", transformPerspective: 800 }}
            animate={{ rotateX: navHidden ? -90 : 0, opacity: navHidden ? 0 : 1 }}
            transition={{ type: "spring", stiffness: 180, damping: 14, mass: 0.8 }}
            data-app-top-nav
            className="fixed top-0 inset-x-0 z-50 bg-base-100/55 light:bg-white/55 backdrop-blur-xl backdrop-saturate-150 rounded-b-3xl border-x border-b border-white/10 light:border-white/70 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.7),inset_0_-1px_0_rgba(255,255,255,0.06)] light:shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
        >
            {/* spans, not divs: globals.css styles every `nav > div` on iOS */}
            <span aria-hidden className="pointer-events-none absolute inset-0 rounded-b-3xl bg-[radial-gradient(ellipse_at_top,rgba(30,184,84,0.12),transparent_70%)]" />
            {/* glass sheen: light catching the top half */}
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.07] to-transparent light:from-white/60" />
            <span aria-hidden className="pointer-events-none absolute bottom-0 inset-x-6 h-px bg-gradient-to-r from-transparent via-rh-gold/60 to-transparent light:via-secondary/50" />
            <span aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 w-1.5 h-1.5 -translate-x-1/2 translate-y-1/2 rotate-45 bg-rh-gold light:bg-secondary" />
            <div className="relative w-full px-4 lg:px-8 py-2 mt-6 flex items-center justify-between gap-3">
                <Link href="/" className="flex items-center gap-2 flex-shrink-0">
                    <img
                        src="/logo-sm.webp"
                        alt="Raahe Hidayat Logo"
                        className="w-24 h-auto md:w-10 md:h-10 object-contain light:hidden"
                    />
                    <img
                        src="/logo-light-sm.webp"
                        alt="Raahe Hidayat Logo"
                        className="hidden light:block w-24 h-auto md:w-10 md:h-10 object-contain"
                    />
                    <span className="hidden xl:inline text-sm font-semibold tracking-wide text-base-content whitespace-nowrap">
                        Raahe Hidayat
                    </span>
                </Link>

                {/* Inline links: more of them appear as the screen gets wider */}
                <ul className="hidden lg:flex items-center gap-1.5 flex-1 min-w-0 py-1">
                    {navLinks.filter((l) => l.inline).map((link) => {
                        const isActive = pathname === link.href;
                        return (
                            <li key={link.name} className={`${INLINE_AT[link.inline]} list-none flex-shrink-0`}>
                                <Link
                                    href={link.href}
                                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors duration-200
                                        ${isActive
                                            ? "bg-primary text-primary-content border-primary shadow-md"
                                            : "bg-base-200/60 text-base-content border-base-300 hover:bg-primary hover:text-primary-content hover:border-primary"
                                        }`}
                                >
                                    <span className={`flex items-center justify-center w-6 h-6 rounded-full flex-shrink-0 ${isActive ? "bg-primary-content/20" : "bg-base-100"}`}>
                                        {link.icon}
                                    </span>
                                    <span>{link.name}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                {/* Tablet/desktop: all links in a dropdown */}
                <button
                    type="button"
                    aria-expanded={menuOpen}
                    aria-controls="nav-menu-panel"
                    onClick={() => setMenuOpen((s) => !s)}
                    className="hidden md:flex items-center gap-2 ml-auto lg:ml-0 h-10 px-4 rounded-full flex-shrink-0 border border-base-300 bg-base-200/60 text-sm font-medium text-base-content hover:bg-primary hover:text-primary-content hover:border-primary transition-colors"
                >
                    {menuOpen ? <X className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
                    <span>{menuOpen ? "Close" : "Menu"}</span>
                </button>

                {isLightPage && (
                    <button
                        type="button"
                        onClick={toggleHomeTheme}
                        aria-label={homeLight ? "Switch to dark mode" : "Switch to light mode"}
                        className="ml-auto md:ml-0 btn btn-circle btn-ghost flex-shrink-0 border border-rh-gold/35 light:border-secondary/40 bg-white/5 light:bg-white/60 backdrop-blur shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    >
                        <span key={homeLight ? "moon" : "sun"} className="rh-theme-icon flex">
                            {homeLight ? <Moon className="w-5 h-5 text-slate-700" /> : <Sun className="w-5 h-5 text-yellow-400" />}
                        </span>
                    </button>
                )}

                <Link
                    href="/myProfile"
                    aria-label="My Profile"
                    className="md:hidden btn btn-circle btn-ghost hover:bg-primary hover:text-primary-content"
                >
                    <CgProfile className="text-3xl" />
                </Link>
            </div>

            {menuOpen && (
                <>
                    <div className="hidden md:block fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                    <div
                        id="nav-menu-panel"
                        className="hidden md:grid absolute right-4 lg:right-8 top-full mt-2 z-50 w-[min(calc(100vw-2rem),44rem)] max-h-[75vh] overflow-y-auto grid-cols-3 lg:grid-cols-4 gap-2 p-3 rounded-2xl border border-base-300 bg-base-100 shadow-2xl"
                    >
                        {navLinks.map((link) => {
                            const isActive = pathname === link.href;
                            return (
                                <Link
                                    key={link.name}
                                    href={link.href}
                                    onClick={() => setMenuOpen(false)}
                                    className={`flex flex-col items-center justify-center gap-2 min-h-[5.5rem] p-3 rounded-xl text-center text-sm font-medium transition-colors ${isActive ? "bg-primary text-primary-content" : "text-base-content hover:bg-base-200"}`}
                                >
                                    <span className="flex items-center justify-center w-9 h-9 rounded-full bg-base-200">{link.icon}</span>
                                    <span className="leading-tight">{link.name}</span>
                                </Link>
                            );
                        })}
                    </div>
                </>
            )}
        </motion.nav>
        </>
    );
}
