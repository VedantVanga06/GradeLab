# GradeLab — Academic Performance Planner

GradeLab is a fast, local-first academic performance planner built for engineering students on a credit-based 10-point grading system. All calculations run strictly in pure TypeScript with full intermediate precision, and all academic records stay exclusively inside your browser's `localStorage`.

> **Note on runtime stack:** This workspace builds on Vite + React 19 + TypeScript + Tailwind CSS v4 (with client-side hash routing for deep links) rather than Next.js App Router, so it runs smoothly in the live preview environment and deploys directly as a zero-config static site on Vercel Hobby with no server or API dependencies.

## Key Features

- **Academic Overview (Dashboard):** Displays current CGPA, latest SGPA, completed credits, target CGPA, semester-wise performance chart (Recharts), degree progress bar, and an honest empty state for first-time users (with an optional clearly labeled sample dataset).
- **SGPA Calculator:** Add, edit, duplicate, and remove subjects with optional course codes, credit weights, letter grade or numerical grade point input modes, subject type policies (Regular, Audit, Non-credit, Excluded), real-time weighted points, Undo/Reset, and Save-as-Semester flow.
- **CGPA Calculator:** Configurable semester count (default 8, adjustable 1–12), manual semester SGPA entry alongside linked detailed subject-wise records, automatic preference for exact subject-level points, clear approximation warnings when manual rounded SGPAs are used, and unweighted vs credit-weighted comparison.
- **Target CGPA Simulator:** Calculates exact required average SGPA across remaining credits, detects mathematically impossible targets, shows maximum achievable CGPA, provides Realistic/Optimistic/Maximum scenario presets, supports per-semester sliders, and plots Actual vs Projected CGPA.
  - **Built-in Worked Example:** 100 completed credits at `9.12` CGPA with 60 remaining credits targeting `9.30` requires **`9.60`** average SGPA.
- **What-if Grade Analysis:** Hypothetically tweak grades for any semester or draft without altering actual records, highlight the highest credit-weighted leverage subject, compare before/after SGPA and CGPA, and apply changes only after explicit confirmation.
- **Academic Records:** Expandable semester-wise table, search/filter, edit/delete with confirmation, RFC-4180 CSV export, versioned JSON backup export, validated JSON backup import, and print-friendly academic summary (`@media print`).
- **Settings:** Customizable grading scale and max grade point, editable starting policy templates (not officially verified for any specific university), configurable failed/audit/non-credit/excluded subject policies, Light/Dark/System appearance, decimal precision (2–4 digits), and confirmed full data reset.

## Mathematical Formulas

- **SGPA:** `Σ(subject credits × grade point) / Σ(applicable subject credits)`
- **CGPA:** `Σ(exact weighted grade points across semesters) / Σ(applicable credits)`
- **Target Simulator:** `Required avg. SGPA = (Target CGPA × Total projected credits − Existing weighted grade points) / Remaining credits`

Intermediate calculations are never prematurely rounded; decimal precision applies strictly to display formatting.

## Local Development

```bash
npm install
npm run dev
```

## Verification Commands

```bash
npm run lint     # TypeScript type-check (tsc --noEmit)
npm test         # Run automated unit tests (calculations, validation, storage)
npm run build    # Create production bundle in dist/
npm run preview  # Preview the production build locally
```

## Deploying to Vercel

1. Push this repository to GitHub (or GitLab / Bitbucket).
2. Sign in to [Vercel](https://vercel.com) and click **Add New → Project**.
3. Select your GradeLab repository.
4. Vercel automatically detects the included `vercel.json` (Vite framework, build command `npm run build`, output directory `dist`).
5. No environment variables, databases, or API keys are required. Click **Deploy**.

## Privacy

GradeLab does not collect personal information, run analytics trackers, or transmit academic records to any server. Everything is persisted locally in your browser under `gradelab_state_v1` with safe corruption recovery.
