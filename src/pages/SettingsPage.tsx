import * as React from 'react';
import { ExternalLink, Monitor, Moon, Plus, ShieldCheck, Sun, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import { Input, Select, Switch } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { APP_VERSION, GITHUB_URL, POLICY_PRESETS } from '@/src/lib/constants';
import { GradeScaleEntry, ThemeMode } from '@/src/lib/types';
import { createId } from '@/src/lib/utils';

export function SettingsPage() {
  const { state, updateSettings, resetAllData, pushToast } = useGradeLab();
  const { settings } = state;
  const { policy } = settings;

  const [confirmReset, setConfirmReset] = React.useState(false);

  const updatePolicy = (patch: Partial<typeof policy>) => {
    updateSettings({
      policy: {
        ...policy,
        ...patch,
      },
    });
  };

  const applyPreset = (presetId: string) => {
    const found = POLICY_PRESETS.find((p) => p.presetId === presetId);
    if (!found) return;
    updateSettings({
      policy: structuredClone(found),
      targetCgpa: Math.min(settings.targetCgpa, found.maxGradePoint),
    });
    pushToast({
      text: `Applied template: ${found.name}. Customize values as needed.`,
      tone: 'neutral',
    });
  };

  const updateGradeRow = (id: string, patch: Partial<GradeScaleEntry>) => {
    updatePolicy({
      presetId: 'custom',
      scale: policy.scale.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    });
  };

  const addGradeRow = () => {
    updatePolicy({
      presetId: 'custom',
      scale: [
        ...policy.scale,
        {
          id: createId('g'),
          letter: 'G',
          points: Math.max(0, policy.maxGradePoint - 1),
          label: 'Custom',
          isPassing: true,
        },
      ],
    });
  };

  const removeGradeRow = (id: string) => {
    if (policy.scale.length <= 2) {
      pushToast({ text: 'At least two grade rows are required.', tone: 'danger' });
      return;
    }
    updatePolicy({
      presetId: 'custom',
      scale: policy.scale.filter((g) => g.id !== id),
    });
  };

  const themeOptions: { value: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="border-b border-line pb-3.5">
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">Settings</h1>
        <p className="mt-0.5 text-xs text-ink-muted">
          Configure grading scale, academic policy rules, appearance, and display precision.
        </p>
      </div>

      {/* Appearance & Display */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5 border-b border-line pb-6">
        <div className="md:col-span-4">
          <h2 className="text-sm font-semibold text-ink">Appearance & precision</h2>
          <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
            Display rounding affects only what you see. All intermediate math retains full floating-point precision.
          </p>
        </div>

        <div className="md:col-span-8 space-y-5">
          <div>
            <span className="block text-xs font-medium text-ink-secondary mb-2">Theme</span>
            <div className="inline-flex rounded-md border border-line bg-subtle p-1 gap-1">
              {themeOptions.map(({ value, label, icon: Icon }) => {
                const active = settings.theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => updateSettings({ theme: value })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-precision" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Decimal precision
              </label>
              <Select
                id="pref-precision"
                value={settings.decimalPrecision}
                onChange={(e) =>
                  updateSettings({ decimalPrecision: Number(e.target.value) as 2 | 3 | 4 })
                }
              >
                <option value={2}>2 decimals (9.12)</option>
                <option value={3}>3 decimals (9.125)</option>
                <option value={4}>4 decimals (9.1250)</option>
              </Select>
            </div>
            <div>
              <label htmlFor="pref-target" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Target CGPA
              </label>
              <Input
                id="pref-target"
                type="number"
                min={0}
                max={policy.maxGradePoint}
                step={0.05}
                value={settings.targetCgpa}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (!Number.isFinite(n)) return;
                  updateSettings({
                    targetCgpa: Math.min(policy.maxGradePoint, Math.max(0, n)),
                  });
                }}
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="pref-total-credits" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Total degree credits
              </label>
              <Input
                id="pref-total-credits"
                type="number"
                min={1}
                max={400}
                step={1}
                value={settings.totalProgramCredits}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (!Number.isFinite(n)) return;
                  updateSettings({
                    totalProgramCredits: Math.min(400, Math.max(1, n)),
                  });
                }}
                className="font-mono tabular-nums"
              />
            </div>
          </div>
        </div>
      </section>

      {/* University Policy Rules */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5 border-b border-line pb-6">
        <div className="md:col-span-4">
          <h2 className="text-sm font-semibold text-ink">Grading policy rules</h2>
          <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
            Templates below are editable starting points only — none are officially verified for any specific university. Verify rules with your institution’s academic handbook.
          </p>
        </div>

        <div className="md:col-span-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="policy-template" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Load starting template
              </label>
              <Select
                id="policy-template"
                value={policy.presetId}
                onChange={(e) => applyPreset(e.target.value)}
              >
                {POLICY_PRESETS.map((p) => (
                  <option key={p.presetId} value={p.presetId}>
                    {p.name}
                  </option>
                ))}
                {policy.presetId === 'custom' && (
                  <option value="custom">Custom configuration</option>
                )}
              </Select>
            </div>
            <div>
              <label htmlFor="policy-max-gp" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Maximum grade point
              </label>
              <Input
                id="policy-max-gp"
                type="number"
                min={1}
                max={20}
                step={0.5}
                value={policy.maxGradePoint}
                onChange={(e) => {
                  const nextMax = Math.max(1, Number(e.target.value));
                  updatePolicy({ presetId: 'custom', maxGradePoint: nextMax });
                }}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-lg border border-line bg-surface divide-y divide-line">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <div className="text-sm font-medium text-ink">Failed subjects in GPA</div>
                <div className="text-xs text-ink-muted">
                  Include credits with 0 points in denominator, or exclude failed courses
                </div>
              </div>
              <div className="w-44 shrink-0">
                <Select
                  aria-label="Failed subject policy"
                  value={policy.failedPolicy}
                  onChange={(e) =>
                    updatePolicy({
                      failedPolicy: e.target.value as 'include_zero' | 'exclude_from_gpa',
                    })
                  }
                  className="h-8 text-xs"
                >
                  <option value="include_zero">Include as 0 pts</option>
                  <option value="exclude_from_gpa">Exclude from GPA</option>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <div className="text-sm font-medium text-ink">Audit subjects</div>
                <div className="text-xs text-ink-muted">
                  Typically excluded from SGPA/CGPA calculations
                </div>
              </div>
              <Switch
                label="Include audit subjects in GPA"
                checked={policy.auditPolicy === 'include_in_gpa'}
                onCheckedChange={(checked) =>
                  updatePolicy({ auditPolicy: checked ? 'include_in_gpa' : 'exclude_from_gpa' })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <div className="text-sm font-medium text-ink">Non-credit subjects</div>
                <div className="text-xs text-ink-muted">
                  Include non-credit courses if they carry positive credit weight
                </div>
              </div>
              <Switch
                label="Include non-credit subjects in GPA"
                checked={policy.nonCreditPolicy === 'include_in_gpa'}
                onCheckedChange={(checked) =>
                  updatePolicy({
                    nonCreditPolicy: checked ? 'include_in_gpa' : 'exclude_from_gpa',
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <div className="text-sm font-medium text-ink">Excluded-tagged subjects</div>
                <div className="text-xs text-ink-muted">
                  Keep courses marked Excluded out of GPA unless turned on
                </div>
              </div>
              <Switch
                label="Include excluded-tagged subjects in GPA"
                checked={policy.excludedPolicy === 'include_in_gpa'}
                onCheckedChange={(checked) =>
                  updatePolicy({
                    excludedPolicy: checked ? 'include_in_gpa' : 'exclude_from_gpa',
                  })
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* Customizable Grade Scale Table */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5 border-b border-line pb-6">
        <div className="md:col-span-4">
          <h2 className="text-sm font-semibold text-ink">Grade scale mapping</h2>
          <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
            Edit letter grades, corresponding numeric grade points, descriptions, and pass/fail status.
          </p>
        </div>

        <div className="md:col-span-8 rounded-lg border border-line bg-surface overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <span className="text-xs font-medium text-ink-secondary">
              {policy.scale.length} grade entries
            </span>
            <Button variant="outline" size="sm" onClick={addGradeRow}>
              <Plus className="h-3.5 w-3.5" />
              Add grade
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-xs">
              <thead>
                <tr className="bg-subtle/60 border-b border-line text-left font-medium text-ink-muted">
                  <th className="py-2 pl-4 pr-2 w-[20%]">Letter</th>
                  <th className="py-2 px-2 w-[20%]">Points</th>
                  <th className="py-2 px-2 w-[32%]">Label</th>
                  <th className="py-2 px-2 w-[16%] text-center">Passing</th>
                  <th className="py-2 pl-2 pr-4 w-[12%] text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {policy.scale.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2 pl-4 pr-2">
                      <Input
                        aria-label="Grade letter"
                        value={entry.letter}
                        onChange={(e) =>
                          updateGradeRow(entry.id, { letter: e.target.value })
                        }
                        className="h-8 font-mono text-xs"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <Input
                        aria-label="Grade points"
                        type="number"
                        min={0}
                        max={policy.maxGradePoint}
                        step={0.5}
                        value={entry.points}
                        onChange={(e) =>
                          updateGradeRow(entry.id, { points: Number(e.target.value) })
                        }
                        className="h-8 font-mono text-right tabular-nums text-xs"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <Input
                        aria-label="Grade label"
                        value={entry.label}
                        onChange={(e) =>
                          updateGradeRow(entry.id, { label: e.target.value })
                        }
                        className="h-8 text-xs"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Grade ${entry.letter} is passing`}
                        checked={entry.isPassing}
                        onChange={(e) =>
                          updateGradeRow(entry.id, { isPassing: e.target.checked })
                        }
                        className="h-4 w-4 accent-accent cursor-pointer"
                      />
                    </td>
                    <td className="py-2 pl-2 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => removeGradeRow(entry.id)}
                        aria-label={`Remove grade ${entry.letter}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* About GradeLab & Privacy */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5 border-b border-line pb-6">
        <div className="md:col-span-4">
          <h2 className="text-sm font-semibold text-ink">About GradeLab</h2>
          <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
            Version {APP_VERSION} · Local-first academic performance planner.
          </p>
        </div>
        <div className="md:col-span-8 rounded-lg border border-line bg-surface p-4 sm:p-5 space-y-3 text-xs text-ink-secondary leading-relaxed">
          <div className="flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-positive shrink-0 mt-0.5" />
            <p>
              <strong className="font-medium text-ink">Privacy model:</strong> All academic records stay exclusively in this browser’s localStorage. There are no accounts, no analytics trackers, and no cross-device sync. Clearing browser data removes stored records — export JSON backups regularly from Academic Records.
            </p>
          </div>
          <p>
            <strong className="font-medium text-ink">Methodology & limitations:</strong> SGPA, CGPA, and target projections use standard credit-weighted formulas with full intermediate precision. Grading templates are editable generic starting points and are not officially verified for any specific university.
          </p>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
          >
            View source on GitHub
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-4">
          <h2 className="text-sm font-semibold text-danger">Reset local data</h2>
          <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
            Clears all saved semesters, draft subjects, and customized settings from this browser.
          </p>
        </div>
        <div className="md:col-span-8 flex items-center justify-between gap-4 rounded-lg border border-danger/30 bg-surface p-4">
          <div className="text-xs text-ink-secondary">
            This action cannot be undone. Export a JSON backup from Academic Records first if needed.
          </div>
          <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
            Reset all data
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all GradeLab data?"
        description="Every semester record, calculator draft, and custom grading policy stored in this browser will be permanently removed."
        confirmLabel="Yes, reset everything"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetAllData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
}
