import { Calculator, Sigma } from 'lucide-react';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { CgpaCalculatorPage } from './CgpaCalculatorPage';
import { SgpaCalculatorPage } from './SgpaCalculatorPage';

export function CalculatePage() {
  const { calculateTab, setCalculateTab } = useGradeLab();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5 text-xs self-start">
          <button
            type="button"
            onClick={() => setCalculateTab('sgpa')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              calculateTab === 'sgpa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            SGPA calculator
          </button>
          <button
            type="button"
            onClick={() => setCalculateTab('cgpa')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              calculateTab === 'cgpa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Sigma className="h-3.5 w-3.5" />
            CGPA calculator
          </button>
        </div>
      </div>

      {calculateTab === 'sgpa' ? <SgpaCalculatorPage /> : <CgpaCalculatorPage />}
    </div>
  );
}
