# Visual Fidelity Review (2026-12-17)

## Scope
Screen-by-screen comparison baseline against `docs/referencia/` (01-07 PNGs) and `docs/ayuda de gemini ia DF.docx`.

## Checklist (code-level audit)

| Area | Expected (PRD/Photos) | Status | Notes |
|------|------------------------|--------|-------|
| Layout | Touchscreen ~75% left + physical panel ~25% right | OK | `Chassis.tsx` uses `responsive.landscapeTouchscreenBasis` (75%) |
| Branding | `mindray` top-left, `BeneHeart D30` top-right on chassis | OK | Present in Chassis header |
| Status bar | Patient profile, resuscitation timer, signal source/gain, alert banner, battery/network/clock | OK (fixed) | SignalSource added to StatusBar (data-testid `status-signal-source`) |
| Traces | ECG/SpO2/Resp on canvas (uPlot), never SVG | OK | WaveformCanvas uses uPlot |
| Therapy modes | DEA/Manual/Marcap tabs, closable with X | OK | TherapyTabs/TherapyArea present |
| Manual mode | CPR feedback, energy selector synced with physical +/- and Charge, impedance, Sync | OK | ManualPanel wired |
| Pacer mode | Fixed/demand, rate/output, Bloq. pant., Rest. alarma | OK | PacerPanel wired |
| DEA mode | Pad placement, guided states, shock counter, CPR event bar | OK | DeaPanel wired |
| Physical panel | Power, Energy -/+, Charge (yellow), Shock (orange), AED, dial | OK | PhysicalPanel present |
| Spanish labels | Match device terminology (Desfib/Marcap, etc.) | OK | Labels in Spanish |
| Theme system | Shared design tokens + ThemeProvider + /api/theme | OK | P4 complete, integrated in main.tsx |

## Gaps / Follow-ups
1. **Photo-level pixel comparison pending**: Need manual visual QA against each PNG (01-07) for micro-typography, spacing, iconography, and exact color tones.
2. **Paddles/patches artwork**: External paddles and Europads visuals may need higher-fidelity SVG/asset treatment to match photos.
3. **Status bar density**: On small screens, status bar elements may crowd; verify responsive behavior.
4. **Instructor panel**: Exists functionally; verify it remains hidden/secondary per UX.

## Recommendation
Open small follow-up issues per concrete visual gap after manual photo QA (one issue per gap).
