import * as React from 'react';
import {
  Calculator,
  Compass,
  FileBarChart2,
  FileSpreadsheet,
  Info,
  LayoutDashboard,
  LogOut,
  Moon,
  RotateCcw,
  Settings,
  Share2,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { AboutDialog } from '@/src/components/AboutDialog';
import { BrandMark } from '@/src/components/BrandMark';
import { DemoWalkthrough } from '@/src/components/DemoWalkthrough';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { APP_VERSION, PUBLIC_URL } from '@/src/lib/constants';
import { RouteId } from '@/src/lib/types';
import { cn } from '@/src/lib/utils';

interface PrimaryNavItem {
  id: 'overview' | 'results' | 'calculate' | 'plan';
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: PrimaryNavItem[] = [
  { id: 'overview', label: 'Overview', mobileLabel: 'Overview', icon: LayoutDashboard },
  { id: 'results', label: 'Results', mobileLabel: 'Results', icon: FileSpreadsheet },
  { id: 'calculate', label: 'Calculate', mobileLabel: 'Calculate', icon: Calculator },
  { id: 'plan', label: 'Plan ahead', mobileLabel: 'Plan', icon: TrendingUp },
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
  const [aboutOpen, setAboutOpen] = React.useState(false);

  const toggleQuickTheme = () => {
    updateSettings({ theme: isDarkActive ? 'light' : 'dark' });
  };

  const handleShare = async () => {
    const shareData = {
      title: 'GradeLab — Intelligent Academic Planner',
      text: 'Upload your result, understand your academic performance, simulate what-if grades, and plan your graduation CGPA — privately in your browser.',
      url: PUBLIC_URL,
    };
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(PUBLIC_URL);
        pushToast({ text: 'Copied GradeLab link.', tone: 'positive' });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    pushToast({ text: `Share URL: ${PUBLIC_URL}`, tone: 'neutral' });
  };

  const handleNavClick = (id: RouteId) => {
    navigate(id);
  };

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop Slim 4-Destination Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-[224px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-line bg-surface">
        <div className="h-14 flex items-center justify-between px-4">
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md"
          >
            <BrandMark />
          </button>
          <span className="font-mono text-[10px] text-ink-muted tabular-nums">
            {APP_VERSION}
          </span>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto" aria-label="Main navigation">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 text-[13.5px] font-medium rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:text-ink hover:bg-elevated'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-accent' : 'text-ink-muted')} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-line/80 space-y-0.5">
            <button
              type="button"
              onClick={() => handleNavClick('report')}
              aria-current={activeRoute === 'report' ? 'page' : undefined}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-1.5 text-[13px] rounded-lg transition-colors cursor-pointer whitespace-nowrap',
                activeRoute === 'report'
                  ? 'bg-elevated text-ink font-medium'
                  : 'text-ink-muted hover:text-ink hover:bg-elevated'
              )}
            >
              <FileBarChart2 className="h-3.5 w-3.5 shrink-0" />
              <span>Academic report</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              aria-current={activeRoute === 'settings' ? 'page' : undefined}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-1.5 text-[13px] rounded-lg transition-colors cursor-pointer whitespace-nowrap',
                activeRoute === 'settings'
                  ? 'bg-elevated text-ink font-medium'
                  : 'text-ink-muted hover:text-ink hover:bg-elevated'
              )}
            >
              <Settings className="h-3.5 w-3.5 shrink-0" />
              <span>Settings</span>
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-line space-y-2.5">
          <div className="flex items-center justify-between gap-1 px-1">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" />
              About
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full shrink-0',
                  isDemoMode ? 'bg-accent' : 'bg-positive'
                )}
                aria-hidden="true"
              />
              {isDemoMode ? 'Demo isolated' : 'Browser only'}
            </span>
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              title={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-elevated text-ink-secondary hover:text-ink hover:border-line-strong transition-colors cursor-pointer"
            >
              {isDarkActive ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Header */}
        <header className="no-print lg:hidden sticky top-0 z-30 h-13 flex items-center justify-between gap-2 px-4 border-b border-line bg-surface">
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            aria-label="GradeLab Home"
            className="flex items-center cursor-pointer"
          >
            <BrandMark />
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('report')}
              aria-label="Academic report"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover:bg-elevated cursor-pointer"
            >
              <FileBarChart2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              aria-label="Settings"
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-md cursor-pointer',
                activeRoute === 'settings'
                  ? 'bg-accent-soft text-accent'
                  : 'text-ink-secondary hover:bg-elevated'
              )}
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover:bg-elevated cursor-pointer"
            >
              {isDarkActive ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Refined Demo Mode Banner */}
        {isDemoMode && (
          <div
            role="status"
            aria-label="Demo mode indicator"
            className="no-print border-b border-accent/20 bg-accent-soft px-4 sm:px-6 lg:px-8 py-2"
          >
            <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-ink shrink-0">
                  Demo
                </span>
                <span className="text-ink-secondary truncate sm:whitespace-normal">
                  Fictional engineering student · isolated from your records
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
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => exitDemoMode('overview')}
                  className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Exit
                </button>
                <button
                  type="button"
                  onClick={() => navigate('results', 'import')}
                  className="font-semibold text-accent hover:underline cursor-pointer whitespace-nowrap"
                >
                  Try sample import
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Storage Recovery Notice */}
        {storageWarning && (
          <div className="no-print px-4 sm:px-6 lg:px-8 pt-3">
            <div className="max-w-[1160px] mx-auto flex items-start justify-between gap-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-2.5 text-xs text-ink">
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

        {/* Viewport Content (bottom padding on mobile clears 4-tab bar) */}
        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-7 pb-24 lg:pb-8">
          {children}
        </main>

        {/* Quiet Desktop Footer */}
        <footer className="no-print hidden lg:block mt-auto border-t border-line px-8 py-3.5">
          <div className="max-w-[1160px] mx-auto flex items-center justify-between gap-3 text-xs text-ink-muted">
            <div className="flex items-center gap-4">
              <span>GradeLab v{APP_VERSION}</span>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="hover:text-ink transition-colors cursor-pointer"
              >
                About & Privacy
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="hover:text-ink transition-colors cursor-pointer"
              >
                Share
              </button>
            </div>
            <span>Everything stays in your browser.</span>
          </div>
        </footer>
      </div>

      {/* Mobile 4-Destination Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm safe-bottom"
      >
        <div className="grid grid-cols-4 h-[60px]">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer min-h-[48px]',
                  active ? 'text-accent' : 'text-ink-muted hover:text-ink'
                )}
              >
                <Icon className={cn('h-[19px] w-[19px]', active ? 'text-accent' : 'text-ink-muted')} />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Optional Walkthrough Popover */}
      <DemoWalkthrough />

      {/* About & Privacy Modal */}
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Subtle Toast Stack */}
      {toasts.length > 0 && (
        <div
          className={cn(
            'no-print fixed z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm w-[calc(100vw-2rem)]',
            isDemoMode && walkthroughOpen
              ? 'top-16 right-4'
              : 'bottom-20 lg:bottom-5 right-4'
          )}
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={cn(
                'flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs shadow-lg bg-surface text-ink',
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
