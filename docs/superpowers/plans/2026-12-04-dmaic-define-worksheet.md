# Lembar Kerja Define DMAIC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build one offline HTML worksheet for defining a single DMAIC problem, saving and restoring each case as JSON, and printing it to PDF.

**Architecture:** One standalone HTML file contains semantic form markup, inline CSS, and plain JavaScript. The page keeps data in the active form, computes the proposed rubric locally, and uses browser file APIs for JSON import/export and print. It does not use external assets, libraries, network calls, or automatic browser storage.

**Tech Stack:** HTML, CSS, and vanilla JavaScript in one local file.

**Spec:** `docs/superpowers/specs/2026-12-04-dmaic-define-worksheet-design.md`

## Global Constraints

- One problem per active worksheet; use JSON files to preserve cases between sessions.
- Keep the worksheet usable offline with no external dependencies or network requests.
- Use the proposed eight criteria, each scored 0–2; the 0–16 total is diagnostic and has no pass bands.
- Display four readiness gates separately from the rubric total.
- Print to A4 through the browser dialog; hide navigation and controls in print.
- Give each form control a visible label, semantic grouping, and visible keyboard focus.
- Keep Indonesian copy direct and formal; do not add slogans or process jargon to the user interface.

## Review Focus

- A malformed or unsupported JSON file must be rejected without replacing the active form.
- A blank case must export with the same versioned schema as a completed case.
- Adding or removing evidence and metric rows must preserve the values in other rows.
- Long text and repeated rows must remain readable in browser print and continue cleanly across pages.
- Keyboard users must be able to reach all controls and see the current focus.

---

### Task 1: Build the worksheet structure and print layout

**Files:**
- Create: `docs/research/dmaic-define-worksheet.html`

**Interfaces:**
- Produces: Semantic sections for problem identity, problem statement, evidence/data status, customer and process scope, candidate metrics, eight rubric criteria, four gates, open questions, and references.
- Produces: Inline CSS for responsive screen layout and A4 portrait print layout.

- [x] Create the page structure and Indonesian field labels from the approved spec.
- [x] Add navigation links that jump to sections without locking the user into a wizard.
- [x] Add responsive form styling, visible focus, and print rules that hide controls while retaining entered content.
- [ ] Manually inspect the local page at desktop and narrow viewport sizes.

### Task 2: Implement case editing, scoring, and JSON files

**Files:**
- Modify: `docs/research/dmaic-define-worksheet.html`

**Interfaces:**
- Consumes: The form controls and section identifiers created in Task 1.
- Produces: Versioned case data with `fields`, `evidenceStatus`, `evidenceRows[]`, `dataPlan`, `metricRows[]`, `rubric[]`, and `gates[]` fields.

- [x] Implement add/remove controls for evidence and candidate metric rows.
- [x] Implement the eight 0–2 criteria, evidence notes, profile display, and live total out of 16.
- [x] Implement four separate gate states: belum dinilai, memenuhi, and perlu dilengkapi.
- [x] Implement JSON export, validate-before-import, and a confirmation before clearing a populated worksheet.
- [x] Keep all data in the active form until the user exports JSON; do not add localStorage or cloud storage.

### Task 3: Manually verify the complete browser workflow

**Files:**
- Inspect: `docs/research/dmaic-define-worksheet.html`

**Status:** Belum dapat dijalankan. CUA menolak URL `file://` karena kebijakan peramban dan mengarahkan agar pemeriksaan tidak dialihkan ke jalur lain. Sumber telah ditinjau secara statis; empat kesalahan penugasan atribut data dan tampilan status bukti saat cetak ditemukan lalu diperbaiki. Sintaks JavaScript inline sudah diperiksa dengan parser Node.

- [ ] Open the local file and click each interactive control at least once.
- [ ] Enter one case, add and remove repeated rows, change every score and gate, then export and re-import the JSON.
- [ ] Confirm that the total tracks rubric scores only and that gate changes do not change the total.
- [ ] Use browser print preview to confirm A4 layout, retained case content, and hidden controls.
- [ ] Check the browser console for runtime errors during the workflow.
