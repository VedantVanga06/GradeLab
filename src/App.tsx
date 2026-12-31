import { AppShell } from '@/src/components/AppShell';
import { GradeLabProvider, useGradeLab } from '@/src/context/GradeLabContext';
import { CgpaCalculatorPage } from '@/src/pages/CgpaCalculatorPage';
import { DashboardPage } from '@/src/pages/DashboardPage';
import { RecordsPage } from '@/src/pages/RecordsPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { SgpaCalculatorPage } from '@/src/pages/SgpaCalculatorPage';
import { TargetSimulatorPage } from '@/src/pages/TargetSimulatorPage';
import { WhatIfPage } from '@/src/pages/WhatIfPage';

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
    <GradeLabProvider>
      <AppShell>
        <GradeLabRouter />
      </AppShell>
    </GradeLabProvider>
  );
}
