import * as React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { calculateCgpa } from '@/src/lib/calculations';
import {
  createEmptyState,
  createInitialDraftSgpa,
  createSampleSemesters,
} from '@/src/lib/constants';
import { loadStateFromStorage, saveStateToStorage } from '@/src/lib/storage';
import {
  AppSettings,
  CgpaCalculationResult,
  DraftSgpaState,
  GradeLabState,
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

interface GradeLabContextValue {
  state: GradeLabState;
  cgpaSummary: CgpaCalculationResult;
  activeRoute: RouteId;
  navigate: (route: RouteId) => void;
  storageWarning: string | null;
  dismissStorageWarning: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  // Draft SGPA editor actions
  setDraftSgpa: (draft: DraftSgpaState) => void;
  saveDraftAsSemester: (overwriteSemesterId?: string) => SemesterRecord;
  loadSemesterIntoDraft: (semester: SemesterRecord) => void;
  // Semester CRUD
  upsertSummarySemester: (
    semesterNumber: number,
    label: string,
    sgpa: number,
    credits: number,
    academicTerm?: string
  ) => void;
  updateSemesterSubjects: (semesterId: string, subjects: Subject[]) => void;
  updateSemesterMeta: (
    semesterId: string,
    patch: Partial<Pick<SemesterRecord, 'label' | 'academicTerm' | 'manualSgpa' | 'manualCredits' | 'entryMode'>>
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
}

const GradeLabContext = createContext<GradeLabContextValue | null>(null);

const VALID_ROUTES: RouteId[] = [
  'dashboard',
  'sgpa',
  'cgpa',
  'target',
  'what-if',
  'records',
  'settings',
];

function readRouteFromHash(): RouteId {
  if (typeof window === 'undefined') return 'dashboard';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (VALID_ROUTES.includes(raw as RouteId)) return raw as RouteId;
  return 'dashboard';
}

export function GradeLabProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GradeLabState>(() => createEmptyState());
  const [hydrated, setHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<RouteId>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [editingSemesterId, setEditingSemesterId] = useState<string | null>(null);

  // Hydrate safely from localStorage on mount
  useEffect(() => {
    const loaded = loadStateFromStorage();
    setState(loaded.state);
    if (loaded.warning) {
      setStorageWarning(loaded.warning);
    }
    setActiveRoute(readRouteFromHash());
    setHydrated(true);
  }, []);

  // Sync hash navigation for shareable deep links & browser back/forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHashChange = () => setActiveRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((route: RouteId) => {
    setActiveRoute(route);
    if (typeof window !== 'undefined') {
      const targetHash = route === 'dashboard' ? '' : `#/${route}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash || window.location.pathname + window.location.search);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Persist to localStorage after hydration
  useEffect(() => {
    if (!hydrated) return;
    const res = saveStateToStorage(state);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
    }
  }, [state, hydrated]);

  // Apply light / dark / system theme to <html>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        state.settings.theme === 'dark' ||
        (state.settings.theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [state.settings.theme]);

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

  const cgpaSummary = useMemo(
    () => calculateCgpa(state.semesters, state.settings.policy),
    [state.semesters, state.settings.policy]
  );

  const setDraftSgpa = useCallback((draft: DraftSgpaState) => {
    setState((prev) => ({ ...prev, draftSgpa: draft }));
  }, []);

  const saveDraftAsSemester = useCallback(
    (overwriteSemesterId?: string): SemesterRecord => {
      const now = new Date().toISOString();
      const targetDraft = state.draftSgpa;
      const existingById = overwriteSemesterId
        ? state.semesters.find((s) => s.id === overwriteSemesterId)
        : undefined;
      const existingByNum = !existingById
        ? state.semesters.find((s) => s.semesterNumber === targetDraft.semesterNumber)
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

      setState((prev) => {
        const filtered = prev.semesters.filter((s) => s.id !== record.id);
        const nextSemesters = [...filtered, record].sort(
          (a, b) => a.semesterNumber - b.semesterNumber
        );
        return {
          ...prev,
          semesters: nextSemesters,
          isSampleData: false,
          lastUpdated: now,
        };
      });

      setEditingSemesterId(record.id);
      return record;
    },
    [state.draftSgpa, state.semesters]
  );

  const loadSemesterIntoDraft = useCallback(
    (semester: SemesterRecord) => {
      setEditingSemesterId(semester.id);
      setState((prev) => ({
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
      navigate('sgpa');
    },
    [navigate]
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
      setState((prev) => {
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
          isSampleData: false,
          lastUpdated: now,
        };
      });
    },
    []
  );

  const updateSemesterSubjects = useCallback((semesterId: string, subjects: Subject[]) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((s) =>
        s.id === semesterId
          ? { ...s, entryMode: 'detailed', subjects: structuredClone(subjects), updatedAt: now }
          : s
      ),
      isSampleData: false,
      lastUpdated: now,
    }));
  }, []);

  const updateSemesterMeta = useCallback(
    (
      semesterId: string,
      patch: Partial<
        Pick<SemesterRecord, 'label' | 'academicTerm' | 'manualSgpa' | 'manualCredits' | 'entryMode'>
      >
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        semesters: prev.semesters.map((s) =>
          s.id === semesterId ? { ...s, ...patch, updatedAt: now } : s
        ),
        isSampleData: false,
        lastUpdated: now,
      }));
    },
    []
  );

  const deleteSemester = useCallback((semesterId: string) => {
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.filter((s) => s.id !== semesterId),
      lastUpdated: new Date().toISOString(),
    }));
    setEditingSemesterId((prev) => (prev === semesterId ? null : prev));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      lastUpdated: new Date().toISOString(),
    }));
  }, []);

  const loadSampleData = useCallback(() => {
    const sampleSemesters = createSampleSemesters();
    setState((prev) => ({
      ...prev,
      semesters: sampleSemesters,
      isSampleData: true,
      settings: {
        ...prev.settings,
        targetCgpa: 9.0,
        totalProgramCredits: 160,
      },
      draftSgpa: {
        semesterNumber: 5,
        label: 'Semester 5',
        academicTerm: 'Monsoon',
        subjects: [
          { id: createId('sub'), name: 'Machine Learning', code: 'CS301', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
          { id: createId('sub'), name: 'Compiler Design', code: 'CS302', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
          { id: createId('sub'), name: 'Distributed Systems', code: 'CS303', credits: 3, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
          { id: createId('sub'), name: 'Information Security', code: 'CS304', credits: 3, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
          { id: createId('sub'), name: 'Elective I', code: 'CS321', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
          { id: createId('sub'), name: 'ML Laboratory', code: 'CS301L', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        ],
      },
      lastUpdated: new Date().toISOString(),
    }));
    setEditingSemesterId(null);
    pushToast({ text: 'Loaded clearly labeled sample records for 4 semesters.', tone: 'neutral' });
  }, [pushToast]);

  const clearSampleData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      semesters: [],
      draftSgpa: createInitialDraftSgpa(1),
      isSampleData: false,
      lastUpdated: new Date().toISOString(),
    }));
    setEditingSemesterId(null);
    pushToast({ text: 'Sample records cleared. Ready for your own grades.', tone: 'neutral' });
  }, [pushToast]);

  const replaceAllState = useCallback((nextState: GradeLabState) => {
    setState(nextState);
    setEditingSemesterId(null);
  }, []);

  const resetAllData = useCallback(() => {
    setState(createEmptyState());
    setEditingSemesterId(null);
    pushToast({ text: 'All local academic records and preferences have been reset.', tone: 'neutral' });
  }, [pushToast]);

  return (
    <GradeLabContext.Provider
      value={{
        state,
        cgpaSummary,
        activeRoute,
        navigate,
        storageWarning,
        dismissStorageWarning: () => setStorageWarning(null),
        toasts,
        pushToast,
        dismissToast,
        setDraftSgpa,
        saveDraftAsSemester,
        loadSemesterIntoDraft,
        upsertSummarySemester,
        updateSemesterSubjects,
        updateSemesterMeta,
        deleteSemester,
        updateSettings,
        loadSampleData,
        clearSampleData,
        replaceAllState,
        resetAllData,
        editingSemesterId,
        setEditingSemesterId,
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
