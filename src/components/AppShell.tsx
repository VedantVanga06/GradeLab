import * as React from 'react';
import {
  Archive,
  Calculator,
  Compass,
  GitCompareArrows,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Settings,
  Share2,
  Sigma,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { AboutDialog } from '@/src/components/AboutDialog';
import { BrandMark } from '@/src/components/BrandMark';
import { DemoWalkthrough } from '@/src/components/DemoWalkthrough';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { APP_VERSION, PUBLIC_URL } from '@/src/lib/constants';
import { RouteId } from '@/src/lib/types';
import { cn } from '@/src/lib/utils';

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
    isDarkActive,
    updateSettings,
    storageWarning,
    dismissStorageWarning,
    isDemoMode,
    resetDemoMode,
    exitDemoMode,
    openWalkthrough,
    walkthroughOpen,
    toasts,
    dismissToast,
    pushToast,
  } = useGradeLab();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [aboutOpen, setAboutOpen] = React.useState(false);

  const toggleQuickTheme = () => {
    const nextTheme = isDarkActive ? 'light' : 'dark';
    updateSettings({ theme: nextTheme });
  };

  const handleShare = async () => {
    const shareData = {
      title: 'GradeLab — Academic Performance Planner',
      text: 'Calculate exact credit-weighted SGPA and CGPA, simulate graduation targets, and run what-if grade analyses locally in your browser.',
      url: PUBLIC_URL,
    };
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(PUBLIC_URL);
        pushToast({ text: 'Copied GradeLab link to clipboard.', tone: 'positive' });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    pushToast({ text: `Share URL: ${PUBLIC_URL}`, tone: 'neutral' });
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
        <div className="h-14 flex items-center justify-between px-5 border-b border-line">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
          >
            <BrandMark />
          </button>
          <span className="font-mono text-[10px] text-ink-muted">v{APP_VERSION}</span>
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

        <div className="p-3 border-t border-line space-y-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" />
              About
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 px-1 text-xs text-ink-muted">
            <span>{isDemoMode ? 'Demo isolated' : 'Stored locally'}</span>
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              title={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink-secondary hover:text-ink hover:border-line-strong transition-colors cursor-pointer"
            >
              {isDarkActive ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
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
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[84vw] h-full bg-surface border-r border-line flex flex-col">
            <div className="h-14 flex items-center justify-between px-4 border-b border-line">
              <div className="flex items-center gap-2">
                <BrandMark />
                <span className="font-mono text-[10px] text-ink-muted">v{APP_VERSION}</span>
              </div>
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
            <div className="p-3 border-t border-line space-y-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAboutOpen(true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle cursor-pointer"
                >
                  <Info className="h-3.5 w-3.5" />
                  About
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleShare();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
              <div className="flex items-center justify-between px-1 text-xs text-ink-muted">
                <span>{isDemoMode ? 'Demo Mode (isolated)' : 'Local-only storage'}</span>
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink-secondary hover:text-ink cursor-pointer"
                >
                  {isDarkActive ? (
                    <Sun className="h-3.5 w-3.5" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Bar */}
        <header className="no-print lg:hidden sticky top-0 z-30 h-14 flex items-center justify-between gap-2 px-3 sm:px-4 border-b border-line bg-surface">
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
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle cursor-pointer"
            >
              {isDarkActive ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              aria-label="GradeLab Home"
              className="shrink-0 cursor-pointer"
            >
              <BrandMark compact />
            </button>
          </div>
        </header>

        {/* Compact Demo Mode Indicator Bar */}
        {isDemoMode && (
          <div
            role="status"
            aria-label="Demo mode indicator"
            className="no-print border-b border-accent/25 bg-accent-soft px-4 sm:px-6 lg:px-8 py-2"
          >
            <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-ink shrink-0">
                  Demo Mode
                </span>
                <span className="text-ink-secondary truncate sm:whitespace-normal">
                  Fictional B.Tech student · edits stay isolated from your real records.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                {!walkthroughOpen && (
                  <button
                    type="button"
                    onClick={() => openWalkthrough(0)}
                    className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Guide
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetDemoMode}
                  className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo
                </button>
                <button
                  type="button"
                  onClick={() => exitDemoMode('dashboard')}
                  className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Exit Demo
                </button>
                <button
                  type="button"
                  onClick={() => exitDemoMode('sgpa')}
                  className="font-semibold text-accent hover:underline cursor-pointer whitespace-nowrap"
                >
                  Start My Own Records
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Storage Recovery Warning */}
        {storageWarning && (
          <div className="no-print px-4 sm:px-6 lg:px-8 pt-4">
            <div className="max-w-[1160px] mx-auto flex items-start justify-between gap-4 rounded-md border border-warning/30 bg-warning-soft px-4 py-2.5 text-sm text-ink">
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

        {/* Viewport Content */}
        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>

        {/* Quiet Footer */}
        <footer className="no-print mt-auto border-t border-line px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-[1160px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>GradeLab v{APP_VERSION} — Academic Performance Planner</span>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="hover:text-ink underline-offset-2 hover:underline cursor-pointer"
              >
                About & Privacy
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="hover:text-ink underline-offset-2 hover:underline cursor-pointer"
              >
                Share
              </button>
            </div>
            <span>Local-only storage. Export backups regularly.</span>
          </div>
        </footer>
      </div>

      {/* Optional Dismissible Walkthrough */}
      <DemoWalkthrough />

      {/* About & Privacy Modal */}
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Subtle Toast Stack */}
      {toasts.length > 0 && (
        <div
          className={cn(
            'no-print fixed z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]',
            isDemoMode && walkthroughOpen ? 'top-16 right-4' : 'bottom-4 right-4'
          )}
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
