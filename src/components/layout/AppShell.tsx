import React, { useState } from 'react';
import {
  Gamepad2,
  Images,
  LogOut,
  Megaphone,
  Menu,
  Trophy,
  X,
} from 'lucide-react';
import { NavSectionId } from '../../types';

export interface NavItem {
  id: NavSectionId;
  label: string;
  shortLabel: string;
}

const NAV_META: Record<NavSectionId, { icon: React.ComponentType<{ className?: string }> }> = {
  addGame: { icon: Gamepad2 },
  matches: { icon: Trophy },
  notices: { icon: Megaphone },
  sliders: { icon: Images },
};

interface AppShellProps {
  navItems: NavItem[];
  activeSection: NavSectionId | null;
  onSelectSection: (id: NavSectionId) => void;
  pageTitle: string;
  staffEmail: string;
  onLogout: () => void;
  children: React.ReactNode;
}

export function AppShell({
  navItems,
  activeSection,
  onSelectSection,
  pageTitle,
  staffEmail,
  onLogout,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleNavClick = (id: NavSectionId) => {
    onSelectSection(id);
    setDrawerOpen(false);
  };

  const gridColsClass =
    navItems.length === 1
      ? 'grid-cols-1'
      : navItems.length === 2
      ? 'grid-cols-2'
      : navItems.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-4';

  return (
    <div className="flex min-h-dvh w-full bg-transparent text-ink">
      {/* Mobile Drawer Backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (fixed drawer on mobile, static rail on desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-plum-border bg-[#0f0524] transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-plum-border px-5">
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold tracking-wide text-gold whitespace-nowrap">
              ROYAL X11
            </div>
            <div className="text-[11px] font-medium text-ink-muted whitespace-nowrap">
              Staff Panel
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-white/5 hover:text-ink lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = NAV_META[item.id].icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-royal text-white shadow-md shadow-royal/25'
                    : 'text-ink-muted hover:bg-white/5 hover:text-ink'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-gold-soft' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
          {navItems.length === 0 && (
            <p className="px-3 py-4 text-xs text-ink-muted">No sections enabled for this account.</p>
          )}
        </nav>

        <div className="border-t border-plum-border p-3">
          <div className="mb-2 truncate px-3 text-xs text-ink-muted" title={staffEmail}>
            {staffEmail}
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10 hover:text-red-200"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (compact 52px mobile, 64px desktop) */}
        <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center justify-between gap-4 border-b border-plum-border bg-[#0f0524]/92 px-3.5 backdrop-blur-md lg:h-16 lg:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-white/5 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="truncate font-display text-base font-bold text-ink lg:text-xl">
              {pageTitle}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden max-w-[220px] truncate text-xs text-ink-muted sm:inline">
              {staffEmail}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum px-3 py-1.5 text-xs font-semibold text-red-300 transition-colors hover:border-red-500/40 hover:bg-red-500/10 lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 py-4 pb-24 sm:px-5 lg:px-7 lg:py-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (58px + safe area; total mobile sticky = 52 + 58 = 110px <= 15%) */}
      {navItems.length > 0 && (
        <nav
          aria-label="Mobile quick navigation"
          className="safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-plum-border bg-[#0f0524]/95 backdrop-blur-md lg:hidden"
        >
          <div className={`grid h-[58px] items-center ${gridColsClass}`}>
            {navItems.map((item) => {
              const Icon = NAV_META[item.id].icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    active ? 'text-gold' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="truncate whitespace-nowrap">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
