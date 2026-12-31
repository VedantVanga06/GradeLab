# GradeLab — Academic Performance Planner

**GradeLab** is a fast, local-first academic performance planner for college students on a configurable credit-based grading system. All calculations run in pure TypeScript with full floating-point precision, and your academic records stay exclusively inside your browser.

- **Live App:** https://grade-lab-three.vercel.app
- **Repository:** https://github.com/VedantVanga06/GradeLab
- **Version:** `1.1.0`

## Key Features

- **10-Second Onboarding:** Clean empty dashboard guiding first-time visitors to **Calculate SGPA**, **Track CGPA** (with quick current-CGPA baseline entry), or **Try Interactive Demo** — no account required.
- **Isolated Interactive Demo & Guided Tour:** Explore a fictional B.Tech student profile (5 completed semesters, 3 upcoming semesters) with an optional, dismissible 5-step walkthrough. Demo data lives strictly in `sessionStorage` and never overwrites your real `localStorage` records.
  - Completed demo terms: `20 @ 9.20`, `22 @ 9.40`, `21 @ 9.10`, `21 @ 9.30`, `20 @ 8.60` (`104` credits, dynamic CGPA **`9.13`**)
  - Upcoming credits: `20`, `20`, `16` (`56` remaining credits) targeting **`9.30`** (requires **`9.62`** average SGPA)
- **Academic Overview (Dashboard):** Displays current CGPA, latest SGPA, completed vs remaining credits, target status & required average SGPA, interactive semester performance chart (lazy-loaded Recharts), degree progress, and clear exact vs. estimated indicators.
- **SGPA Calculator:** Add, edit, duplicate, and remove subjects with course codes, credit weights, letter grade or numeric grade point input modes, subject type policies (Regular, Audit, Non-credit, Excluded), real-time weighted points, Undo/Reset, and Save-as-Semester flow.
- **CGPA Calculator:** Quick baseline start from an existing cumulative CGPA + completed credits, or mix detailed subject-level semesters with manual summary SGPAs. Automatically prevents double-counting duplicate semester numbers and highlights credit-weighted vs. simple unweighted averages.
- **Target CGPA Simulator:** Calculates exact required average SGPA across remaining credits, detects mathematically impossible targets, shows maximum achievable CGPA, handles already-achieved targets and completed degrees (`0` remaining credits), displays adjustable **Conservative / Balanced / Ambitious** mathematical scenarios, and plots actual vs. projected CGPA trajectory.
- **What-if Grade Analysis:** Test hypothetical grade improvements on any semester or draft with exact leave-one-out credit-weighted SGPA and CGPA deltas, credit-share weighting, high-credit subject badges, and highest-leverage highlighting. Actual records are never changed until you explicitly apply them.
- **Academic Records:** Expandable semester cards, search/filter, edit/delete with confirmation, RFC-4180 CSV export, versioned JSON backup export, schema-validated JSON import (backward compatible with V1.0), and print-friendly academic summary.
- **Settings & Branding:** Editable generic grading scale templates (not officially certified for any specific university), failed/audit/non-credit/excluded subject policies, Light/Dark/System appearance, decimal precision (2–4 digits), Share GradeLab link action, About & Privacy modal, and confirmed reset.

## Mathematical Formulas

All intermediate calculations keep full floating-point precision; rounding applies strictly to display formatting.

- **SGPA:** `Σ(subject credits × grade point) / Σ(applicable subject credits)`
- **CGPA:** `Σ(weighted grade points across semesters) / Σ(applicable credits)`
- **Required Future Average SGPA:** `(Target CGPA × Final total credits − Current weighted grade points) / Remaining credits`
- **Maximum Achievable CGPA:** `(Current weighted grade points + Remaining credits × Max grade point) / Final total credits`

> **Note:** Built-in grading templates are editable starting points only and are not officially verified for any specific university. Verify official grade points, repeat/backlog rules, and rounding policies against your institution's academic handbook.

## Local Development

```bash
npm ci
npm run dev
```

## Verification Commands

```bash
npm run lint     # TypeScript type-check (tsc --noEmit)
npm test         # Run automated unit & regression tests (calculations, demo isolation, storage)
npm run build    # Create optimized production bundle in dist/
npm run preview  # Preview the production build locally
```

## Tech Stack

- **Framework:** React 19 + TypeScript + Vite 8
- **Styling:** Tailwind CSS v4 (light & dark themes)
- **Charts:** Recharts (lazy-loaded on demand)
- **Icons:** Lucide React
- **Hosting:** Vercel (static SPA with `vercel.json` rewrites)

## Privacy & Data Storage

GradeLab runs entirely in your browser with no mandatory login, no backend, no paid APIs, and no external transmission of academic records. Data is saved in `localStorage` under `gradelab_state_v1` (with isolated demo state in `sessionStorage` under `gradelab_demo_session_v1`). Clearing browser data will remove stored records, so export JSON backups regularly. Cross-device sync is not provided.

## Deploying to Vercel

1. Push updates to the `main` branch on GitHub.
2. Vercel builds automatically using `vercel.json` (`npm run build` → `dist`).
3. No environment variables, databases, or API keys are required.
