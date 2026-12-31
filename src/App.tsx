import * as React from 'react';
import { AppShell } from '@/src/components/AppShell';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { GradeLabProvider, useGradeLab } from '@/src/context/GradeLabContext';
import { DashboardPage } from '@/src/pages/DashboardPage';

const SgpaCalculatorPage = React.lazy(() =>
  import('@/src/pages/SgpaCalculatorPage').then((m) => ({ default: m.SgpaCalculatorPage }))
);
const CgpaCalculatorPage = React.lazy(() =>
  import('@/src/pages/CgpaCalculatorPage').then((m) => ({ default: m.CgpaCalculatorPage }))
);
const TargetSimulatorPage = React.lazy(() =>
  import('@/src/pages/TargetSimulatorPage').then((m) => ({ default: m.TargetSimulatorPage }))
);
const WhatIfPage = React.lazy(() =>
  import('@/src/pages/WhatIfPage').then((m) => ({ default: m.WhatIfPage }))
);
const RecordsPage = React.lazy(() =>
  import('@/src/pages/RecordsPage').then((m) => ({ default: m.RecordsPage }))
);
const SettingsPage = React.lazy(() =>
  import('@/src/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function PageFallback() {
  return (
    <div className="py-12 flex items-center justify-center text-sm text-ink-muted" role="status">
      Loading view…
    </div>
  );
}

function GradeLabRouter() {
  const { activeRoute } = useGradeLab();

  switch (activeRoute) {
    case 'sgpa':
      return <SgpaCalculatorPage />;
    case 'cgpa':
      return <CgpaCalculatorPage />;
    case 'target':
      return <TargetSimulatorPage />;
    case 'what-if':
      return <WhatIfPage />;
    case 'records':
      return <RecordsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'dashboard':
    default:
      return <DashboardPage />;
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
