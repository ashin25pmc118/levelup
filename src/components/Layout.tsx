import React from 'react';
import { CalendarCheck2, Gamepad2, HelpCircle, Home, ShieldCheck } from 'lucide-react';

export type PageRoute = '/' | '/day' | '/try' | '/help' | '/privacy';

interface NavItem {
  route: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { route: '/', label: 'Home', icon: Home },
  { route: '/day', label: 'My Day', icon: CalendarCheck2 },
  { route: '/try', label: 'Try a task', icon: Gamepad2 },
  { route: '/help', label: 'Help', icon: HelpCircle },
  { route: '/privacy', label: 'Privacy', icon: ShieldCheck }
];

interface LayoutProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ currentRoute, onNavigate, children }) => {
  return (
    <div className="min-h-dvh bg-[#081226] text-white flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#081226]/95 backdrop-blur border-b border-[#1c2f59]">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="w-3 h-3 rounded-full bg-orange-500 shrink-0" aria-hidden="true" />
            <span className="font-bold text-lg tracking-tight text-white">WakeSharp</span>
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden sm:flex items-center gap-1">
            {NAV_ITEMS.map(item => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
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
      <main className="flex-1 w-full max-w-xl mx-auto px-4 pt-6 pb-24 sm:pb-12">
        {children}
      </main>

      {/* Phone-First Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0b1730]/95 backdrop-blur border-t border-[#1c2f59] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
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
