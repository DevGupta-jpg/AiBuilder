"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Sparkles,
  Film,
  SlidersHorizontal,
  LayoutTemplate,
  Settings,
  User,
  Menu,
  X,
  Clock,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/create", label: "Create Video", icon: Sparkles },
  { href: "/videos", label: "My Videos", icon: Film },
  { href: "/editor", label: "Video Editor", icon: SlidersHorizontal },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-[#FAFAF9] text-[#171717] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#FFFFFF] border-r border-[#E5E7EB]">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[#E5E7EB]">
          <div className="w-9 h-9 rounded-xl bg-[#F97316] flex items-center justify-center text-white font-semibold text-sm">
            AI
          </div>
          <div>
            <p className="font-semibold text-sm leading-tight text-[#171717]">
              AI Video Studio
            </p>
            <p className="text-xs text-[#737373]">Short-Form Creator</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#F97316] text-white"
                    : "text-[#525252] hover:bg-[#FAFAF9] hover:text-[#171717]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E7EB]">
          <div className="rounded-xl bg-[#FAFAF9] border border-[#E5E7EB] p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#171717]">
              <Clock className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Duration Limit: 1s – 60s</span>
            </div>
            <p className="text-[11px] text-[#737373] mt-1">
              Optimized for Reels, Shorts &amp; fast rendering.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 h-14 bg-[#FFFFFF] border-b border-[#E5E7EB] px-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F97316] flex items-center justify-center text-white font-semibold text-xs">
            AI
          </div>
          <span className="font-semibold text-sm text-[#171717]">
            AI Video Studio
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium px-2 py-1 rounded-full bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]">
            Max 60s
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 rounded-lg border border-[#E5E7EB] text-[#171717] hover:bg-[#FAFAF9]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/30" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-72 max-w-[85vw] h-full bg-[#FFFFFF] border-r border-[#E5E7EB] p-4 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB]">
              <span className="font-semibold text-sm">Navigation</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAFAF9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="mt-3 space-y-1 flex-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#F97316] text-white"
                        : "text-[#525252] hover:bg-[#FAFAF9] hover:text-[#171717]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Quick Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF] border-t border-[#E5E7EB] grid grid-cols-4 h-16">
        {[
          NAV_ITEMS[0], // Dashboard
          NAV_ITEMS[1], // Create
          NAV_ITEMS[2], // My Videos
          NAV_ITEMS[6], // Profile
        ].map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-[#F97316]" : "text-[#737373]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label === "Create Video" ? "Create" : item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
