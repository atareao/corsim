# PLAN-015 — Migración completa a useTheme() + tokens reactivos al tema

**Issue:** #43 · **Rama:** `feature/use-theme-migration` (desde `development`) · **Fecha:** 2026-12-17

## Objetivo
Todos los componentes consumen tokens desde el contexto `useTheme()` (ningún import estático de `theme/tokens` en componentes), y el cambio de tema (`default` ↔ `high_contrast`) se refleja en toda la UI.

## Situación actual
- `ThemeProvider` expone `useTheme()` con `{ theme, tokens, setTheme }` pero devuelve siempre los tokens base ("for now, just return base tokens").
- ~28 ficheros (.tsx, no test) siguen importando tokens estáticamente de `theme/tokens`.
- No existe switcher de tema en la UI; `setTheme` solo cambia estado local.

## Tareas
- [x] **T1 — Tokens reactivos al tema** (`theme/designTokens.ts`, `components/Theme/ThemeProvider.tsx`): variante `high_contrast` de los DesignTokens (fondos casi negros, trazados/foreground muy saturados y brillantes, máximo contraste) vía `getTokensForTheme(theme)`; ThemeProvider memoiza tokens según `theme` y los expone en el contexto. Mismo tipo `DesignTokens`, solo cambian valores. Tests: setTheme('high_contrast') cambia los tokens del contexto.
- [x] **T2 — Migración lote A** (StatusBar subcomponentes: AlertBanner, PatientProfile, ResuscitationTimer, SignalSource, StatusClock; Chassis, PhysicalPanel, PowerButton, QuickActions): importar tokens vía `useTheme()`. Además en Chassis: **switcher de tema** discreto (select "Tema: Default / Alto contraste") en el cromo de instructor, usando `setTheme` del contexto.
- [x] **T3 — Migración lote B** (TherapyArea, TherapyTabs, ManualPanel, DeaPanel, PacerPanel, RcpEventBar, PadPlacementGraphic, ExternalPaddles, ConnectionIndicator, FullscreenToggle).
- [x] **T4 — Migración lote C** (WaveformCanvas — colores de trazado desde contexto, con `tokens` en las deps del efecto de dibujo; modales: AlarmLimits, MainMenu, Print, RescueRecord, UserTest, Volume, RhythmPicker; RescueSummaryPanel; App.tsx; InstructorPage).
- [x] **T5 — Verificación de aceptación**: tests que cubran el cambio de tema reflejado; capturas navegador `default` vs `high_contrast` comparadas; `pnpm test` + `typecheck` + `lint` + `just check` verdes; sin regresiones ni cambios de lógica clínica; testids/aria intactos.

## No-objetivos
- `MainLayout` (legacy, no usado en el flujo actual).
- Persistencia del tema en servidor (no hay endpoint setter; `setTheme` local basta para #43 — posible follow-up).
- Lógica clínica, backend, `docs/referencia/`.

## Criterios de aceptación (del issue #43)
1. Cambio de tema (default/high_contrast) se refleja en toda la UI.
2. Sin regresiones en tests existentes.
3. Sin cambios en lógica clínica.