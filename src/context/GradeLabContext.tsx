import * as React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { calculateCgpa } from '@/src/lib/calculations';
import {
  createDemoState,
  createEmptyState,
  createInitialDraftSgpa,
  WALKTHROUGH_STEPS,
} from '@/src/lib/constants';
import {
  clearDemoStateFromSession,
  loadDemoStateFromSession,
  loadStateFromStorage,
  saveDemoStateToSession,
  saveStateToStorage,
} from '@/src/lib/storage';
import {
  AppSettings,
  CalculateTab,
  CgpaCalculationResult,
  DraftSgpaState,
  GradeLabState,
  PlanTab,
  ResultsTab,
  RouteId,
  SemesterRecord,
  Subject,
} from '@/src/lib/types';
import { createId } from '@/src/lib/utils';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'positive' | 'danger';
  actionLabel?: string;
  onAction?: () => void;
}

const ROUTE_TITLES: Record<'overview' | 'results' | 'calculate' | 'plan' | 'settings' | 'report', string> = {
  overview: 'GradeLab — Intelligent Academic Planner',
  results: 'Results & Analysis — GradeLab',
  calculate: 'Calculate SGPA & CGPA — GradeLab',
  plan: 'Plan Ahead — GradeLab',
  settings: 'Settings — GradeLab',
  report: 'Academic Report — GradeLab',
};

type CanonicalRoute = 'overview' | 'results' | 'calculate' | 'plan' | 'settings' | 'report';

function resolveRoute(raw: RouteId): {
  canonical: CanonicalRoute;
  resultsTab?: ResultsTab;
  calculateTab?: CalculateTab;
  planTab?: PlanTab;
} {
  switch (raw) {
    case 'results':
      return { canonical: 'results' };
    case 'records':
      return { canonical: 'results', resultsTab: 'semesters' };
    case 'what-if':
      return { canonical: 'results', resultsTab: 'what-if' };
    case 'calculate':
      return { canonical: 'calculate' };
    case 'sgpa':
      return { canonical: 'calculate', calculateTab: 'sgpa' };
    case 'cgpa':
      return { canonical: 'calculate', calculateTab: 'cgpa' };
    case 'plan':
      return { canonical: 'plan' };
    case 'target':
      return { canonical: 'plan', planTab: 'roadmap' };
    case 'settings':
      return { canonical: 'settings' };
    case 'report':
      return { canonical: 'report' };
    case 'dashboard':
    case 'overview':
    default:
      return { canonical: 'overview' };
  }
}

interface GradeLabContextValue {
  state: GradeLabState;
  cgpaSummary: CgpaCalculationResult;
  activeRoute: CanonicalRoute;
  resultsTab: ResultsTab;
  setResultsTab: (tab: ResultsTab) => void;
  calculateTab: CalculateTab;
  setCalculateTab: (tab: CalculateTab) => void;
  planTab: PlanTab;
  setPlanTab: (tab: PlanTab) => void;
  navigate: (route: RouteId, subTab?: string) => void;
  isDarkActive: boolean;
  storageWarning: string | null;
  dismissStorageWarning: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  // Demo mode isolation & walkthrough
  isDemoMode: boolean;
  startDemoMode: (openTour?: boolean) => void;
  resetDemoMode: () => void;
  exitDemoMode: (nextRoute?: RouteId) => void;
  walkthroughOpen: boolean;
  walkthroughStep: number;
  openWalkthrough: (stepIndex?: number) => void;
  closeWalkthrough: () => void;
  nextWalkthroughStep: () => void;
  prevWalkthroughStep: () => void;
  setWalkthroughStep: (stepIndex: number) => void;
  // Draft SGPA editor actions
  setDraftSgpa: (draft: DraftSgpaState) => void;
  saveDraftAsSemester: (overwriteSemesterId?: string) => SemesterRecord;
  loadSemesterIntoDraft: (semester: SemesterRecord) => void;
  // Semester CRUD
  upsertSemesterRecord: (record: SemesterRecord) => void;
  upsertSummarySemester: (
    semesterNumber: number,
    label: string,
    sgpa: number,
    credits: number,
    academicTerm?: string
  ) => void;
  saveCumulativeBaseline: (
    cgpa: number,
    credits: number,
    label?: string,
    replaceExisting?: boolean
  ) => void;
  updateSemesterSubjects: (semesterId: string, subjects: Subject[]) => void;
  updateSemesterMeta: (
    semesterId: string,
    patch: Partial<
      Pick<
        SemesterRecord,
        'label' | 'academicTerm' | 'manualSgpa' | 'manualCredits' | 'entryMode' | 'isCumulativeBaseline'
      >
    >
  ) => void;
  deleteSemester: (semesterId: string) => void;
  // Settings & lifecycle
  updateSettings: (patch: Partial<AppSettings>) => void;
  loadSampleData: () => void;
  clearSampleData: () => void;
  replaceAllState: (nextState: GradeLabState) => void;
  resetAllData: () => void;
  // Convenience
  editingSemesterId: string | null;
  setEditingSemesterId: (id: string | null) => void;
  userHasRecords: boolean;
}

const GradeLabContext = createContext<GradeLabContextValue | null>(null);

const VALID_ROUTES: RouteId[] = [
  'overview',
  'results',
  'calculate',
  'plan',
  'settings',
  'report',
  'dashboard',
  'sgpa',
  'cgpa',
  'target',
  'what-if',
  'records',
];

function readRouteFromHash(): RouteId {
  if (typeof window === 'undefined') return 'overview';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (VALID_ROUTES.includes(raw as RouteId)) return raw as RouteId;
  return 'overview';
}

export function GradeLabProvider({ children }: { children: React.ReactNode }) {
  const [userState, setUserState] = useState<GradeLabState>(() => createEmptyState());
  const [demoState, setDemoState] = useState<GradeLabState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<CanonicalRoute>('overview');
  const [resultsTab, setResultsTab] = useState<ResultsTab>('semesters');
  const [calculateTab, setCalculateTab] = useState<CalculateTab>('sgpa');
  const [planTab, setPlanTab] = useState<PlanTab>('next');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [editingSemesterId, setEditingSemesterId] = useState<string | null>(null);
  const [isDarkActive, setIsDarkActive] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [walkthroughStep, setWalkthroughStepState] = useState(0);

  const isDemoMode = demoState !== null;
  const activeState = demoState ?? userState;

  const applyRouteResolution = useCallback((route: RouteId, subTab?: string) => {
    const resolved = resolveRoute(route);
    setActiveRoute(resolved.canonical);
    if (resolved.resultsTab) setResultsTab(resolved.resultsTab);
    if (resolved.calculateTab) setCalculateTab(resolved.calculateTab);
    if (resolved.planTab) setPlanTab(resolved.planTab);
    if (subTab) {
      if (resolved.canonical === 'results') setResultsTab(subTab as ResultsTab);
      if (resolved.canonical === 'calculate') setCalculateTab(subTab as CalculateTab);
      if (resolved.canonical === 'plan') setPlanTab(subTab as PlanTab);
    }
    return resolved.canonical;
  }, []);

  // Hydrate real user records from localStorage & optional isolated demo session from sessionStorage
  useEffect(() => {
    const loaded = loadStateFromStorage();
    setUserState(loaded.state);
    if (loaded.warning) {
      setStorageWarning(loaded.warning);
    }
    const existingDemo = loadDemoStateFromSession();
    if (existingDemo) {
      setDemoState(existingDemo);
    }
    applyRouteResolution(readRouteFromHash());
    setHydrated(true);
  }, [applyRouteResolution]);

  // Sync hash navigation for shareable deep links & browser back/forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => applyRouteResolution(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [applyRouteResolution]);

  // Update browser document title dynamically per page
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseTitle = ROUTE_TITLES[activeRoute] ?? ROUTE_TITLES.overview;
    document.title = isDemoMode ? `[Demo] ${baseTitle}` : baseTitle;
  }, [activeRoute, isDemoMode]);

  const navigate = useCallback((route: RouteId, subTab?: string) => {
    const canonical = applyRouteResolution(route, subTab);
    if (typeof window !== 'undefined') {
      const targetHash = canonical === 'overview' ? '' : `#/${canonical}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(
          null,
          '',
          targetHash || window.location.pathname + window.location.search
        );
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [applyRouteResolution]);

  // Persist real user state ONLY to localStorage (never overwritten by demo mode)
  useEffect(() => {
    if (!hydrated) return;
    const res = saveStateToStorage(userState);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
    }
  }, [userState, hydrated]);

  // Persist isolated demo state ONLY to sessionStorage
  useEffect(() => {
    if (!hydrated) return;
    if (demoState) {
      saveDemoStateToSession(demoState);
    } else {
      clearDemoStateFromSession();
    }
  }, [demoState, hydrated]);

  // Apply light / dark / system theme to <html>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        activeState.settings.theme === 'dark' ||
        (activeState.settings.theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldBeDark);
      setIsDarkActive(shouldBeDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [activeState.settings.theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Update whichever state is currently active (isolated demo vs real user records)
  const applyStateUpdate = useCallback(
    (updater: (prev: GradeLabState) => GradeLabState) => {
      if (demoState !== null) {
        setDemoState((prev) => (prev ? { ...updater(prev), isSampleData: true } : prev));
      } else {
        setUserState(updater);
      }
    },
    [demoState]
  );

  const cgpaSummary = useMemo(
    () => calculateCgpa(activeState.semesters, activeState.settings.policy),
    [activeState.semesters, activeState.settings.policy]
  );

  const setDraftSgpa = useCallback(
    (draft: DraftSgpaState) => {
      applyStateUpdate((prev) => ({ ...prev, draftSgpa: draft }));
    },
    [applyStateUpdate]
  );

  const saveDraftAsSemester = useCallback(
    (overwriteSemesterId?: string): SemesterRecord => {
      const now = new Date().toISOString();
      const targetDraft = activeState.draftSgpa;
      const existingById = overwriteSemesterId
        ? activeState.semesters.find((s) => s.id === overwriteSemesterId)
        : undefined;
      const existingByNum = !existingById
        ? activeState.semesters.find((s) => s.semesterNumber === targetDraft.semesterNumber)
        : undefined;
      const target = existingById ?? existingByNum;

      const record: SemesterRecord = {
        id: target?.id ?? createId('sem'),
        semesterNumber: targetDraft.semesterNumber,
        label: targetDraft.label.trim() || `Semester ${targetDraft.semesterNumber}`,
        academicTerm: targetDraft.academicTerm.trim() || undefined,
        entryMode: 'detailed',
        subjects: structuredClone(targetDraft.subjects),
        updatedAt: now,
      };

      applyStateUpdate((prev) => {
        const filtered = prev.semesters.filter((s) => s.id !== record.id);
        const nextSemesters = [...filtered, record].sort(
          (a, b) => a.semesterNumber - b.semesterNumber
        );
        return {
          ...prev,
          semesters: nextSemesters,
          isSampleData: prev === demoState ? true : false,
          lastUpdated: now,
        };
      });

      setEditingSemesterId(record.id);
      return record;
    },
    [activeState.draftSgpa, activeState.semesters, applyStateUpdate, demoState]
  );

  const loadSemesterIntoDraft = useCallback(
    (semester: SemesterRecord) => {
      setEditingSemesterId(semester.id);
      applyStateUpdate((prev) => ({
        ...prev,
        draftSgpa: {
          semesterNumber: semester.semesterNumber,
          label: semester.label,
          academicTerm: semester.academicTerm ?? '',
          subjects:
            semester.subjects.length > 0
              ? structuredClone(semester.subjects)
              : createInitialDraftSgpa(semester.semesterNumber).subjects,
        },
      }));
      navigate('calculate', 'sgpa');
    },
    [applyStateUpdate, navigate]
  );

  const upsertSemesterRecord = useCallback(
    (record: SemesterRecord) => {
      const now = new Date().toISOString();
      applyStateUpdate((prev) => {
        const rest = prev.semesters.filter(
          (s) =>
            s.id !== record.id &&
            !(
              !s.isCumulativeBaseline &&
              !record.isCumulativeBaseline &&
              s.semesterNumber === record.semesterNumber
            )
        );
        return {
          ...prev,
          semesters: [...rest, { ...record, updatedAt: now }].sort(
            (a, b) => a.semesterNumber - b.semesterNumber
          ),
          isSampleData: prev === demoState ? true : false,
          lastUpdated: now,
        };
      });
    },
    [applyStateUpdate, demoState]
  );

  const upsertSummarySemester = useCallback(
    (
      semesterNumber: number,
      label: string,
      sgpa: number,
      credits: number,
      academicTerm?: string
    ) => {
      const now = new Date().toISOString();
      applyStateUpdate((prev) => {
        const existing = prev.semesters.find((s) => s.semesterNumber === semesterNumber);
        const next: SemesterRecord = existing
          ? {
              ...existing,
              label: label.trim() || existing.label,
              academicTerm: academicTerm?.trim() || existing.academicTerm,
              entryMode: 'summary',
              manualSgpa: sgpa,
              manualCredits: credits,
              updatedAt: now,
            }
          : {
              id: createId('sem'),
              semesterNumber,
              label: label.trim() || `Semester ${semesterNumber}`,
              academicTerm: academicTerm?.trim() || undefined,
              entryMode: 'summary',
              subjects: [],
              manualSgpa: sgpa,
              manualCredits: credits,
              updatedAt: now,
            };
        const rest = prev.semesters.filter((s) => s.id !== next.id);
        return {
          ...prev,
          semesters: [...rest, next].sort((a, b) => a.semesterNumber - b.semesterNumber),
          isSampleData: prev === demoState ? true : false,
          lastUpdated: now,
        };
      });
    },
    [applyStateUpdate, demoState]
  );

  const saveCumulativeBaseline = useCallback(
    (cgpa: number, credits: number, label = 'Prior Semesters (Baseline)', replaceExisting = false) => {
      const now = new Date().toISOString();
      applyStateUpdate((prev) => {
        const existing = prev.semesters.find((s) => s.isCumulativeBaseline);
        const baselineRecord: SemesterRecord = {
          id: existing?.id ?? 'baseline-prior',
          semesterNumber: 0,
          label: label.trim() || 'Prior Semesters (Baseline)',
          academicTerm: 'Cumulative summary',
          entryMode: 'summary',
          subjects: [],
          manualSgpa: cgpa,
          manualCredits: credits,
          isCumulativeBaseline: true,
          updatedAt: now,
        };
        const base = replaceExisting
          ? []
          : prev.semesters.filter((s) => !s.isCumulativeBaseline);
        return {
          ...prev,
          semesters: [baselineRecord, ...base].sort((a, b) => a.semesterNumber - b.semesterNumber),
          isSampleData: prev === demoState ? true : false,
          lastUpdated: now,
        };
      });
    },
    [applyStateUpdate, demoState]
  );

  const updateSemesterSubjects = useCallback(
    (semesterId: string, subjects: Subject[]) => {
      const now = new Date().toISOString();
      applyStateUpdate((prev) => ({
        ...prev,
        semesters: prev.semesters.map((s) =>
          s.id === semesterId
            ? { ...s, entryMode: 'detailed', subjects: structuredClone(subjects), updatedAt: now }
            : s
        ),
        isSampleData: prev === demoState ? true : false,
        lastUpdated: now,
      }));
    },
    [applyStateUpdate, demoState]
  );

  const updateSemesterMeta = useCallback(
    (
      semesterId: string,
      patch: Partial<
        Pick<
          SemesterRecord,
          'label' | 'academicTerm' | 'manualSgpa' | 'manualCredits' | 'entryMode' | 'isCumulativeBaseline'
        >
      >
    ) => {
      const now = new Date().toISOString();
      applyStateUpdate((prev) => ({
        ...prev,
        semesters: prev.semesters.map((s) =>
          s.id === semesterId ? { ...s, ...patch, updatedAt: now } : s
        ),
        isSampleData: prev === demoState ? true : false,
        lastUpdated: now,
      }));
    },
    [applyStateUpdate, demoState]
  );

  const deleteSemester = useCallback(
    (semesterId: string) => {
      applyStateUpdate((prev) => ({
        ...prev,
        semesters: prev.semesters.filter((s) => s.id !== semesterId),
        lastUpdated: new Date().toISOString(),
      }));
      setEditingSemesterId((prev) => (prev === semesterId ? null : prev));
    },
    [applyStateUpdate]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      applyStateUpdate((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        lastUpdated: new Date().toISOString(),
      }));
    },
    [applyStateUpdate]
  );

  // Walkthrough controls
  const setWalkthroughStep = useCallback(
    (stepIndex: number) => {
      const clamped = Math.min(WALKTHROUGH_STEPS.length - 1, Math.max(0, stepIndex));
      setWalkthroughStepState(clamped);
      navigate(WALKTHROUGH_STEPS[clamped].route);
    },
    [navigate]
  );

  const openWalkthrough = useCallback(
    (stepIndex = 0) => {
      setWalkthroughOpen(true);
      setWalkthroughStep(stepIndex);
    },
    [setWalkthroughStep]
  );

  const closeWalkthrough = useCallback(() => {
    setWalkthroughOpen(false);
  }, []);

  const nextWalkthroughStep = useCallback(() => {
    setWalkthroughStep(walkthroughStep + 1);
  }, [walkthroughStep, setWalkthroughStep]);

  const prevWalkthroughStep = useCallback(() => {
    setWalkthroughStep(walkthroughStep - 1);
  }, [walkthroughStep, setWalkthroughStep]);

  // Demo mode lifecycle — strictly isolated from userState/localStorage
  const startDemoMode = useCallback(
    (openTour = true) => {
      const freshDemo = createDemoState(userState.settings.theme);
      setDemoState(freshDemo);
      setEditingSemesterId(null);
      if (openTour) {
        setWalkthroughStepState(0);
        setWalkthroughOpen(true);
      } else {
        setWalkthroughOpen(false);
      }
      navigate('overview');
      pushToast({
        text: 'Entered Interactive Demo. Your real records remain untouched.',
        tone: 'neutral',
      });
    },
    [userState.settings.theme, navigate, pushToast]
  );

  const resetDemoMode = useCallback(() => {
    const theme = demoState?.settings.theme ?? userState.settings.theme;
    setDemoState(createDemoState(theme));
    setEditingSemesterId(null);
    pushToast({
      text: 'Demo reset to the original fictional B.Tech student records.',
      tone: 'neutral',
    });
  }, [demoState?.settings.theme, userState.settings.theme, pushToast]);

  const exitDemoMode = useCallback(
    (nextRoute?: RouteId) => {
      setDemoState(null);
      clearDemoStateFromSession();
      setWalkthroughOpen(false);
      setEditingSemesterId(null);
      if (nextRoute) {
        navigate(nextRoute);
      } else {
        navigate('overview');
      }
      pushToast({
        text: 'Exited Demo Mode. Your original records and settings are restored.',
        tone: 'neutral',
      });
    },
    [navigate, pushToast]
  );

  const replaceAllState = useCallback(
    (nextState: GradeLabState) => {
      if (demoState !== null) {
        setDemoState({ ...nextState, isSampleData: true });
      } else {
        setUserState(nextState);
      }
      setEditingSemesterId(null);
    },
    [demoState]
  );

  const resetAllData = useCallback(() => {
    if (demoState !== null) {
      setDemoState(createDemoState(userState.settings.theme));
      pushToast({ text: 'Demo workspace reset.', tone: 'neutral' });
    } else {
      setUserState(createEmptyState());
      pushToast({
        text: 'All local academic records and preferences have been reset.',
        tone: 'neutral',
      });
    }
    setEditingSemesterId(null);
  }, [demoState, userState.settings.theme, pushToast]);

  const userHasRecords = userState.semesters.length > 0;

  return (
    <GradeLabContext.Provider
      value={{
        state: activeState,
        cgpaSummary,
        activeRoute,
        resultsTab,
        setResultsTab,
        calculateTab,
        setCalculateTab,
        planTab,
        setPlanTab,
        navigate,
        isDarkActive,
        storageWarning,
        dismissStorageWarning: () => setStorageWarning(null),
        toasts,
        pushToast,
        dismissToast,
        isDemoMode,
        startDemoMode,
        resetDemoMode,
        exitDemoMode,
        walkthroughOpen,
        walkthroughStep,
        openWalkthrough,
        closeWalkthrough,
        nextWalkthroughStep,
        prevWalkthroughStep,
        setWalkthroughStep,
        setDraftSgpa,
        saveDraftAsSemester,
        loadSemesterIntoDraft,
        upsertSemesterRecord,
        upsertSummarySemester,
        saveCumulativeBaseline,
        updateSemesterSubjects,
        updateSemesterMeta,
        deleteSemester,
        updateSettings,
        loadSampleData: () => startDemoMode(true),
        clearSampleData: () => exitDemoMode('dashboard'),
        replaceAllState,
        resetAllData,
        editingSemesterId,
        setEditingSemesterId,
        userHasRecords,
      }}
    >
      {children}
    </GradeLabContext.Provider>
  );
}

export function useGradeLab() {
  const ctx = useContext(GradeLabContext);
  if (!ctx) throw new Error('useGradeLab must be used inside GradeLabProvider');
  return ctx;
}
