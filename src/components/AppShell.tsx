import * as React from 'react';
import {
  Archive,
  Calculator,
  GitCompareArrows,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sigma,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { RouteId } from '@/src/lib/types';
import { cn } from '@/src/lib/utils';
import { BrandMark } from './BrandMark';

interface NavItem {
  id: RouteId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'sgpa', label: 'SGPA Calculator', shortLabel: 'SGPA', icon: Calculator },
  { id: 'cgpa', label: 'CGPA Calculator', shortLabel: 'CGPA', icon: Sigma },
  { id: 'target', label: 'Target Simulator', shortLabel: 'Target', icon: Target },
  { id: 'what-if', label: 'What-if Analysis', shortLabel: 'What-if', icon: GitCompareArrows },
  { id: 'records', label: 'Academic Records', shortLabel: 'Records', icon: Archive },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeRoute,
    navigate,
    state,
    updateSettings,
    storageWarning,
    dismissStorageWarning,
    clearSampleData,
    toasts,
    dismissToast,
  } = useGradeLab();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const isDarkActive =
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark');

  const toggleQuickTheme = () => {
    const nextTheme = state.settings.theme === 'dark' ? 'light' : state.settings.theme === 'light' ? 'dark' : isDarkActive ? 'light' : 'dark';
    updateSettings({ theme: nextTheme });
  };

  const currentItem = NAV_ITEMS.find((i) => i.id === activeRoute) ?? NAV_ITEMS[0];

  const handleNavClick = (id: RouteId) => {
    navigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-line bg-surface">
        <div className="h-14 flex items-center px-5 border-b border-line">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
          >
            <BrandMark />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 text-[13.5px] font-medium rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap',
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:text-ink hover:bg-subtle'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span>Stored locally</span>
          <button
            type="button"
            onClick={toggleQuickTheme}
            aria-label="Toggle color theme"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink-secondary hover:text-ink hover:border-line-strong transition-colors cursor-pointer"
          >
            {state.settings.theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full bg-surface border-r border-line flex flex-col">
            <div className="h-14 flex items-center justify-between px-4 border-b border-line">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer',
                      active
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-secondary hover:text-ink hover:bg-subtle'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-line flex items-center justify-between text-xs text-ink-muted">
              <span>Local-only storage</span>
              <button
                type="button"
                onClick={toggleQuickTheme}
                aria-label="Toggle color theme"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink-secondary hover:text-ink cursor-pointer"
              >
                {state.settings.theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Bar (<= 56px, well under 15% mobile viewport cap) */}
        <header className="no-print lg:hidden sticky top-0 z-30 h-14 flex items-center justify-between gap-3 px-4 border-b border-line bg-surface">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-ink truncate">
              {currentItem.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            aria-label="GradeLab Home"
            className="shrink-0 cursor-pointer"
          >
            <BrandMark compact />
          </button>
        </header>

        {/* Optional Notices (Storage Recovery / Sample Data Notice) */}
        {storageWarning && (
          <div className="no-print px-4 sm:px-6 lg:px-8 pt-4">
            <div className="flex items-start justify-between gap-4 rounded-md border border-warning/30 bg-warning-soft px-4 py-2.5 text-sm text-ink">
              <span>{storageWarning}</span>
              <button
                type="button"
                onClick={dismissStorageWarning}
                className="text-xs font-medium text-warning hover:underline whitespace-nowrap cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {state.isSampleData && (
          <div className="no-print px-4 sm:px-6 lg:px-8 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-subtle px-4 py-2 text-xs text-ink-secondary">
              <span>
                Showing <strong className="font-semibold text-ink">sample curriculum data</strong> for exploration — not actual student records.
              </span>
              <button
                type="button"
                onClick={clearSampleData}
                className="font-medium text-accent hover:underline whitespace-nowrap cursor-pointer"
              >
                Clear sample data
              </button>
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>

        {/* Quiet Footer */}
        <footer className="no-print mt-auto border-t border-line px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-[1160px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted">
            <span>GradeLab — Academic Performance Planner</span>
            <span>All calculations and records stay in your browser.</span>
          </div>
        </footer>
      </div>

      {/* Subtle Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={cn(
                'flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-sm shadow-lg',
                toast.tone === 'positive'
                  ? 'border-positive/30 bg-surface text-ink'
                  : toast.tone === 'danger'
                  ? 'border-danger/30 bg-surface text-ink'
                  : 'border-line bg-surface text-ink'
              )}
            >
              <span className="leading-snug">{toast.text}</span>
              <div className="flex items-center gap-2 shrink-0">
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      dismissToast(toast.id);
                    }}
                    className="text-xs font-semibold text-accent hover:underline whitespace-nowrap cursor-pointer"
                  >
                    {toast.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
