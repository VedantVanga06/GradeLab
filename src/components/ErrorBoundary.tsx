import * as React from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';
import { readRawLocalBackup } from '@/src/lib/storage';
import { downloadTextFile } from '@/src/lib/utils';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('GradeLab runtime error:', error, info.componentStack);
  }

  handleExportEmergencyBackup = () => {
    const raw = readRawLocalBackup();
    if (!raw) return;
    downloadTextFile(
      `gradelab-emergency-backup-${new Date().toISOString().slice(0, 10)}.json`,
      raw,
      'application/json'
    );
  };

  handleReload = () => {
    window.location.hash = '';
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const hasBackup = Boolean(readRawLocalBackup());

    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg border border-line bg-surface p-6 space-y-4">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-danger-soft text-danger">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-ink">Something went wrong</h1>
            <p className="mt-1 text-sm text-ink-secondary leading-relaxed">
              GradeLab encountered an unexpected error while displaying this view. Your saved browser records have not been deleted.
            </p>
            <p className="mt-2 font-mono text-xs text-ink-muted break-words bg-subtle rounded-md px-3 py-2">
              {this.state.message}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-ink hover:bg-accent-hover cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reload GradeLab
            </button>
            {hasBackup && (
              <button
                type="button"
                onClick={this.handleExportEmergencyBackup}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Download backup
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
