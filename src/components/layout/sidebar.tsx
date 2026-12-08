"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { getRoleLabel } from "@/lib/utils";
import { useTheme } from "@/components/providers/theme-provider";
import { useRole } from "@/hooks/useRole";
import type { UserRole } from "@/lib/roles";

interface SidebarProps {
    role?: UserRole;
    isOpen?: boolean;
    onClose?: () => void;
}

const navigation = [
    {
        name: "Dashboard",
        href: "/",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
        ),
        roles: ["admin", "owner", "peternak"],
    },
    {
        name: "Sensor Data",
        href: "/sensor-data",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
        ),
        roles: ["admin", "owner", "peternak"],
    },
    {
        name: "Manajemen Kandang",
        href: "/manajemen-kandang",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21h18M4 21V9l8-5 8 5v12M9 21v-6h6v6M10 9h.01M14 9h.01" />
            </svg>
        ),
        roles: ["admin", "owner"],
    },
    {
        name: "Prediksi Machine Learning",
        href: "/predictions",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
        ),
        roles: ["admin", "owner"],
    },
    {
        name: "Catatan Harian",
        href: "/daily-logs",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
        ),
        roles: ["admin", "owner", "peternak"],
    },
    {
        name: "Notifikasi",
        href: "/notifications",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
        ),
        roles: ["admin", "owner", "peternak"],
    },
    {
        name: "Activity Logs",
        href: "/activity-logs",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
        ),
        roles: ["admin"],
    },
    {
        name: "Users",
        href: "/users",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
        ),
        roles: ["admin"],
    },
    {
        name: "Peternak",
        href: "/peternak",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
        ),
        roles: ["owner"],
    },
    {
        name: "Settings",
        href: "/settings",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
        ),
        roles: ["admin", "owner", "peternak"],
    },
];

export function Sidebar({ role, isOpen = false, onClose }: SidebarProps) {
    const pathname = usePathname();
    const { data: session } = useSession();
    const { theme } = useTheme();
    const { role: sessionRole } = useRole();

    const userRole: UserRole = role ?? sessionRole ?? "owner";

    const filteredNavigation = navigation.filter((item) =>
        item.roles.includes(userRole)
    );

    const activeClass =
        theme === "blue" ? "bg-blue-50 text-blue-600" :
        theme === "dark" ? "bg-slate-700 text-green-400" :
        "bg-green-50 text-green-600";

    const inactiveClass =
        theme === "dark"
            ? "text-slate-400 hover:bg-slate-700 hover:text-slate-100"
            : "text-gray-600 hover:bg-gray-100 hover:text-gray-900";

    const avatarClass =
        theme === "blue" ? "bg-blue-100 text-blue-700" :
        theme === "dark" ? "bg-slate-700 text-slate-200" :
        "bg-green-100 text-green-700";

    const titleClass = theme === "dark" ? "text-slate-100" : "text-gray-900";
    const subtitleClass = theme === "dark" ? "text-slate-400" : "text-gray-500";
    const logoutClass =
        theme === "dark"
            ? "text-slate-400 hover:text-slate-100 hover:bg-slate-700"
            : "text-gray-600 hover:text-gray-900 hover:bg-gray-100";

    return (
        <>
            {/* Mobile overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
                    onClick={onClose}
                />
            )}

            {/* Sidebar */}
            <aside
                className={cn(
                    "fixed left-0 top-0 z-50 h-screen w-64 max-w-[85vw] border-r theme-sidebar transition-transform duration-300 ease-in-out",
                    theme === "dark" ? "" : "bg-white border-gray-200",
                    // Mobile: hidden by default, shown when isOpen
                    isOpen ? "translate-x-0" : "-translate-x-full",
                    // Desktop: always visible
                    "lg:translate-x-0 lg:z-40"
                )}
            >
                {/* Logo */}
                <div className="flex items-center justify-between px-6 py-5">
                    <div className="flex items-center gap-3">
                        <Image
                            src="/smartfarmv2-logo.png"
                            alt="Broilabs Logo"
                            width={40}
                            height={40}
                            className="w-10 h-10 object-contain"
                        />
                        <div>
                            <h1 className={cn("text-lg font-bold", titleClass)}>Broilabs</h1>
                            <p className={cn("text-xs", subtitleClass)}>Monitoring System</p>
                        </div>
                    </div>
                    {/* Close button for mobile */}
                    <button
                        onClick={onClose}
                        className={cn(
                            "lg:hidden p-1.5 rounded-lg transition-colors",
                            theme === "dark"
                                ? "text-slate-400 hover:bg-slate-700"
                                : "text-gray-400 hover:bg-gray-100"
                        )}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Navigation */}
                <nav className="px-3 py-4 space-y-1 overflow-y-auto max-h-[calc(100dvh-200px)]">
                    {filteredNavigation.map((item) => {
                        const isActive = pathname === item.href ||
                            (item.href !== "/" && pathname.startsWith(item.href));

                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                onClick={onClose}
                                className={cn(
                                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                                    isActive ? activeClass : inactiveClass
                                )}
                            >
                                {item.icon}
                                {item.name}
                            </Link>
                        );
                    })}
                </nav>

                {/* User section */}
                <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex items-center gap-3 mb-3">
                        <div className={cn("w-10 h-10 rounded-full flex items-center justify-center", avatarClass)}>
                            <span className="text-sm font-medium">
                                {session?.user?.name?.charAt(0).toUpperCase() || "U"}
                            </span>
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className={cn("text-sm font-medium truncate", titleClass)}>
                                {session?.user?.name || "User"}
                            </p>
                            <p className={cn("text-xs", subtitleClass)}>
                                {getRoleLabel(userRole)}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => signOut({ callbackUrl: "/login" })}
                        className={cn("w-full flex items-center justify-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors", logoutClass)}
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        Logout
                    </button>
                </div>
            </aside>
        </>
    );
}
