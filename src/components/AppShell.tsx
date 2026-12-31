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
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'sgpa', label: 'SGPA Calculator', icon: Calculator },
  { id: 'cgpa', label: 'CGPA Calculator', icon: Sigma },
  { id: 'target', label: 'Target Simulator', icon: Target },
  { id: 'what-if', label: 'What-if Analysis', icon: GitCompareArrows },
  { id: 'records', label: 'Academic Records', icon: Archive },
  { id: 'settings', label: 'Settings', icon: Settings },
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
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-[228px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-line bg-surface">
        <div className="h-12 flex items-center justify-between px-4 border-b border-line">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
          >
            <BrandMark />
          </button>
          <span className="font-mono text-[10px] text-ink-muted tabular-nums">
            v{APP_VERSION}
          </span>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto" aria-label="Main navigation">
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
                  'w-full flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] font-medium rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  active
                    ? 'bg-accent-soft text-accent border-accent/20'
                    : 'text-ink-secondary border-transparent hover:text-ink hover:bg-subtle'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-accent' : 'text-ink-muted')} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-line space-y-2">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 h-7 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" />
              About
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center justify-center gap-1.5 h-7 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1.5 pt-1 border-t border-line/70">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full shrink-0',
                  isDemoMode ? 'bg-accent' : 'bg-positive'
                )}
                aria-hidden="true"
              />
              {isDemoMode ? 'Demo isolated' : 'Stored locally'}
            </span>
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              title={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-elevated text-ink-secondary hover:text-ink hover:border-line-strong transition-colors cursor-pointer"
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
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[84vw] h-full bg-surface border-r border-line flex flex-col">
            <div className="h-12 flex items-center justify-between px-4 border-b border-line">
              <div className="flex items-center gap-2">
                <BrandMark />
                <span className="font-mono text-[10px] text-ink-muted">v{APP_VERSION}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto" aria-label="Mobile navigation">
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
                      'w-full flex items-center gap-2.5 px-3 py-2 text-[13.5px] font-medium rounded-md border cursor-pointer',
                      active
                        ? 'bg-accent-soft text-accent border-accent/20'
                        : 'text-ink-secondary border-transparent hover:text-ink hover:bg-subtle'
                    )}
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-accent' : 'text-ink-muted')} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-line space-y-2">
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAboutOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle cursor-pointer"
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
                  className="inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-ink-secondary hover:text-ink hover:bg-subtle cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
              <div className="flex items-center justify-between px-1 pt-1 border-t border-line/70 text-[11px] text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isDemoMode ? 'bg-accent' : 'bg-positive'
                    )}
                    aria-hidden="true"
                  />
                  {isDemoMode ? 'Demo isolated' : 'Stored locally'}
                </span>
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-elevated text-ink-secondary hover:text-ink cursor-pointer"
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
        <header className="no-print lg:hidden sticky top-0 z-30 h-12 flex items-center justify-between gap-2 px-3 border-b border-line bg-surface">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-[13.5px] font-semibold text-ink truncate">
              {currentItem.label}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-md shrink-0 cursor-pointer"
            >
              <BrandMark compact />
            </button>
          </div>
        </header>

        {/* Refined Demo Mode Banner */}
        {isDemoMode && (
          <div
            role="status"
            aria-label="Demo mode indicator"
            className="no-print border-b border-accent/20 bg-accent-soft px-3 sm:px-6 lg:px-8 py-1.5"
          >
            <div className="max-w-[1220px] mx-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11.5px]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-ink shrink-0">
                  Demo
                </span>
                <span className="text-ink-secondary truncate sm:whitespace-normal">
                  Fictional B.Tech student · isolated from real records
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                {!walkthroughOpen && (
                  <button
                    type="button"
                    onClick={() => openWalkthrough(0)}
                    className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                  >
                    <Compass className="h-3 w-3" />
                    Guide
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetDemoMode}
                  className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => exitDemoMode('dashboard')}
                  className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="h-3 w-3" />
                  Exit
                </button>
                <button
                  type="button"
                  onClick={() => exitDemoMode('sgpa')}
                  className="font-semibold text-accent hover:underline cursor-pointer whitespace-nowrap"
                >
                  Start My Records
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Storage Recovery Warning */}
        {storageWarning && (
          <div className="no-print px-3 sm:px-6 lg:px-8 pt-3">
            <div className="max-w-[1220px] mx-auto flex items-start justify-between gap-4 rounded-md border border-warning/30 bg-warning-soft px-3.5 py-2 text-xs text-ink">
              <span>{storageWarning}</span>
              <button
                type="button"
                onClick={dismissStorageWarning}
                className="font-medium text-warning hover:underline whitespace-nowrap cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 w-full max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 lg:py-6">
          {children}
        </main>

        {/* Quiet Footer */}
        <footer className="no-print mt-auto border-t border-line px-3 sm:px-6 lg:px-8 py-3">
          <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11.5px] text-ink-muted">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>GradeLab v{APP_VERSION}</span>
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
            <span>Local-only storage · Export backups regularly</span>
          </div>
        </footer>
      </div>

      {/* Dismissible Walkthrough Popover */}
      <DemoWalkthrough />

      {/* About & Privacy Modal */}
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Subtle Toast Stack */}
      {toasts.length > 0 && (
        <div
          className={cn(
            'no-print fixed z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm w-[calc(100vw-1.5rem)]',
            isDemoMode && walkthroughOpen ? 'top-14 right-3 sm:right-5' : 'bottom-4 right-3 sm:right-5'
          )}
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={cn(
                'flex items-center justify-between gap-3 rounded-md border px-3.5 py-2 text-xs shadow-lg bg-surface text-ink',
                toast.tone === 'positive'
                  ? 'border-positive/35'
                  : toast.tone === 'danger'
                  ? 'border-danger/35'
                  : 'border-line-strong'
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
                    className="font-semibold text-accent hover:underline whitespace-nowrap cursor-pointer"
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
