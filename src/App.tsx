import * as React from 'react';
import { AppShell } from '@/src/components/AppShell';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { GradeLabProvider, useGradeLab } from '@/src/context/GradeLabContext';
import { OverviewPage } from '@/src/pages/OverviewPage';

const ResultsPage = React.lazy(() =>
  import('@/src/pages/ResultsPage').then((m) => ({ default: m.ResultsPage }))
);
const CalculatePage = React.lazy(() =>
  import('@/src/pages/CalculatePage').then((m) => ({ default: m.CalculatePage }))
);
const PlanAheadPage = React.lazy(() =>
  import('@/src/pages/PlanAheadPage').then((m) => ({ default: m.PlanAheadPage }))
);
const ReportPage = React.lazy(() =>
  import('@/src/pages/ReportPage').then((m) => ({ default: m.ReportPage }))
);
const SettingsPage = React.lazy(() =>
  import('@/src/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function PageFallback() {
  return (
    <div className="py-16 flex items-center justify-center text-xs text-ink-muted" role="status">
      Loading…
    </div>
  );
}

function GradeLabRouter() {
  const { activeRoute } = useGradeLab();

  switch (activeRoute) {
    case 'results':
      return <ResultsPage />;
    case 'calculate':
      return <CalculatePage />;
    case 'plan':
      return <PlanAheadPage />;
    case 'report':
      return <ReportPage />;
    case 'settings':
      return <SettingsPage />;
    case 'overview':
    default:
      return <OverviewPage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <GradeLabProvider>
        <AppShell>
          <React.Suspense fallback={<PageFallback />}>
            <GradeLabRouter />
          </React.Suspense>
        </AppShell>
      </GradeLabProvider>
    </ErrorBoundary>
  );
}
