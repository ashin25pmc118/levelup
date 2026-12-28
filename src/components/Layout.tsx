import React from 'react';
import { CalendarCheck2, Settings } from 'lucide-react';

export type PageRoute = '/today' | '/settings';

interface NavItem {
  route: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { route: '/today', label: 'Today', icon: CalendarCheck2 },
  { route: '/settings', label: 'Settings', icon: Settings }
];

interface LayoutProps {
  currentRoute: PageRoute;
  todayLabel: string;
  onNavigate: (route: PageRoute) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  currentRoute,
  todayLabel,
  onNavigate,
  children
}) => {
  return (
    <div className="min-h-dvh bg-[#081226] text-white flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#081226]/95 backdrop-blur border-b border-[#1c2f59]">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/today')}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="w-3 h-3 rounded-full bg-orange-500 shrink-0" aria-hidden="true" />
            <span className="font-bold text-lg tracking-tight text-white">WakeSharp</span>
          </button>

          <span className="sm:hidden text-xs font-medium text-slate-300">{todayLabel}</span>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden sm:flex items-center gap-1">
            {NAV_ITEMS.map(item => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#16284d] text-orange-400'
                      : 'text-slate-200 hover:bg-[#0f1d3a] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 pt-5 pb-28 sm:pb-12">
        {children}
      </main>

      {/* Phone-First Bottom Navigation (2 tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0b1730]/95 backdrop-blur border-t border-[#1c2f59] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-2 h-16">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                  active ? 'text-orange-400' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
