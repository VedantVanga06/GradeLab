# GradeLab — Intelligent Academic Planner

**GradeLab** is a local-first academic planning platform built for college students. Upload your result to understand what it means, simulate what-if grades, calculate exact credit-weighted SGPA/CGPA, and plan your graduation roadmap — privately in your browser.

- **Live App (Production `main`):** https://grade-lab-three.vercel.app
- **Repository:** https://github.com/VedantVanga06/GradeLab
- **Version:** `1.3.0` (on `feature/v1.3-intelligent-academic-planner`)

## Navigation (4 Destinations)

1. **Overview** — 5-second onboarding (`Upload my result`, `Calculate my GPA`, `Explore interactive demo`), or returning-student executive summary with trend chart, latest result meaning, and recommended next step.
2. **Results** — Universal result import (PDF, scanned PDF OCR, JPG/PNG/WebP screenshots, XLSX/CSV, DOCX, pasted text, plus 3 real sample marksheets), verification & merge screen, saved semester records, intelligent academic analysis, and historical what-if analysis (with SGPA slider).
3. **Calculate** — Exact SGPA Calculator (keyboard-friendly table, mixed letter/numeric grades, audit/non-credit/failed policies) and CGPA Calculator (quick baseline or mixed exact/summary semesters).
4. **Plan ahead** — Next-semester targets (maintain, +0.05, +0.10, next milestone, placement threshold, custom target + outcome slider), Graduation Roadmap (unequal credits, Conservative/Balanced/Ambitious scenarios), and Subject-wise Grade Planner (deterministic optimizer with locked grades and compensation scenarios).

Secondary views: **Academic Report** (printable/PDF-exportable with optional personal-identifier omission), **Settings** (editable grading templates, policies, precision, theme), **About & Privacy**, and **Share**.

All legacy V1.0–V1.2 hash routes (`#/dashboard`, `#/sgpa`, `#/cgpa`, `#/target`, `#/what-if`, `#/records`, `#/settings`) remain supported.

## Privacy & Local-First Architecture

- All calculations and document parsing run **100% locally in your browser**.
- Heavy parsing libraries (`pdfjs-dist`, `tesseract.js`, `xlsx`, `mammoth`) and charts (`recharts`) are **strictly lazy-loaded** only when needed.
- Uploaded files are treated as untrusted data (sanitized, size-capped, never executed) and are never sent to external servers or stored permanently.
- Academic records persist in `localStorage` under `gradelab_state_v1`; Demo Mode is completely isolated in `sessionStorage` under `gradelab_demo_session_v1`.

## Sample Result Files

Included under `public/samples/` for testing the real extraction pipeline:

- `btech-sem5-result.csv` — Detailed CSV marksheet with cumulative CGPA (`8.60` SGPA, `9.13` CGPA, `104` total credits)
- `btech-sem5-result.txt` — Unstructured university portal text paste (triggers independent SGPA check + prior CGPA reconstruction)
- `btech-sem6-planned.csv` — Upcoming term sample (`20` credits, `9.45` SGPA)

## Development & Verification

```bash
npm ci
npm run dev      # Start local dev server
npm run lint     # TypeScript type-check (tsc --noEmit)
npm test         # Run all 26 unit & integration tests
npm run build    # Create optimized production bundle in dist/
npm run preview  # Preview production build locally
```

## Known Limitations

- Built-in grading scales are editable generic templates and are not officially certified for any specific university.
- OCR accuracy on blurry, skewed, or handwritten marksheets varies; always review extracted credits and grades before saving.
- Academic reports are unofficial planning summaries, not university transcripts.
- Cross-device sync is not provided; export JSON backups regularly.
