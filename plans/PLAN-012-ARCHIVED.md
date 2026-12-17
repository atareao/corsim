# Mejora de fidelidad visual (P4) — Implementation Plan

## Objetivo

Elevar la fidelidad visual del simulador Mindray BeneHeart D30 a nivel de réplica fiel: iconografía, micro-tipografía, palas/parches realistas, tokens de color/espaciado compartidos y persistencia de tema visual.

## Arquitectura

- **Backend**: nuevo enum `VisualTheme` y endpoint `GET /api/theme` para servir configuración visual; persistencia en SQLite.
- **Frontend**: componentes/overlay Ant Design con props `theme`, integración con módulo compartido de tokens de diseño (colores, fuentes, espaciados), renderizado de trazas en `<canvas>` (uPlot).
- **Módulo compartido**: paquete `design-tokens` (o crate/carpeta común) consumido por backend (para validación) y frontend (para render).

## No-objetivos

- Cambios en lógica clínica, ritmos, protocolos DEA/Manual/Marcap.
- Nuevas pantallas o flujos de navegación.
- Refactor de arquitectura de estado global (Redux/Zustand/etc.).

## Hitos

| Hito | Descripción | Criterio de aceptación |
|------|-------------|------------------------|
| H1 | Issue GitHub + Plan aprobado | Issue #N creado, `PLAN-012.md` en `plans/` |
| H2 | OpenSpec change propuesto y aprobado | `openspec/changes/visual-fidelity-p4/` completo, usuario aprueba |
| H3 | TDD RED – Tests fallantes | `cargo test` / `pnpm test` fallan en nuevos endpoints y componentes |
| H4 | TDD GREEN – Implementación mínima | Tests pasan, `cargo clippy -D warnings` y `pnpm lint` limpios |
| H5 | TDD REFACTOR – Tokens y lint | Tokens centralizados, sin duplicados, build `just package` OK |
| H6 | Documentación y archivo | `docs/visual-fidelity-p4.md` publicada, plan renombrado a `PLAN-012-ARCHIVED.md` |

## Tareas

### Tarea 1: Issue y Plan

**Archivos:**
- Crear: `plans/PLAN-012.md`

- [ ] **Paso 1.1:** Crear issue GitHub "Next increment: visual fidelity improvements (P4)" y anotar número.
      `gh issue create --title "Next increment: visual fidelity improvements (P4)" --body "..." --assignee @me`
- [ ] **Paso 1.2:** Escribir este plan en `plans/PLAN-012.md`.
      (Hecho al crear el archivo)

### Tarea 2: OpenSpec Change Proposal

**Archivos:**
- Crear: `openspec/changes/visual-fidelity-p4/proposal.md`
- Crear: `openspec/changes/visual-fidelity-p4/specs/backend/theme.md`
- Crear: `openspec/changes/visual-fidelity-p4/specs/frontend/theme.md`
- Crear: `openspec/changes/visual-fidelity-p4/tasks.md`

- [ ] **Paso 2.1:** Ejecutar `openspec new change visual-fidelity-p4`.
- [ ] **Paso 2.2:** Rellenar `proposal.md` con intención, alcance, impacto (backend + frontend + shared tokens).
- [ ] **Paso 2.3:** Escribir spec delta backend: enum `VisualTheme`, endpoint `GET /api/theme`, migración SQLite.
- [ ] **Paso 2.4:** Escribir spec delta frontend: prop `theme` en layout principal, componentes overlay, integración tokens.
- [ ] **Paso 2.5:** Rellenar `tasks.md` con checklist TDD (escenarios BDD Given/When/Then).
- [ ] **Paso 2.6:** Presentar al usuario y **esperar aprobación** antes de continuar.

### Tarea 3: TDD RED – Tests fallantes

**Archivos:**
- Modificar: `backend/sim-core/src/theme.rs` (nuevo)
- Modificar: `backend/server/src/routes/theme.rs` (nuevo)
- Modificar: `frontend/src/components/Layout/MainLayout.tsx`
- Modificar: `frontend/src/components/Theme/ThemeProvider.tsx` (nuevo)
- Modificar: `frontend/src/design-tokens/` (nuevo módulo)

- [ ] **Paso 3.1:** Test backend: `GET /api/theme` devuelve `VisualTheme` por defecto (Rust `#[test]`).
      `cargo test -p server theme::get_theme`
- [ ] **Paso 3.2:** Test backend: persistencia de tema en SQLite (migración + upsert).
      `cargo test -p store theme::persist`
- [ ] **Paso 3.3:** Test frontend: `ThemeProvider` expone tokens y `useTheme` hook (vitest + RTL).
      `pnpm test ThemeProvider`
- [ ] **Paso 3.4:** Test frontend: `MainLayout` recibe prop `theme` y aplica tokens a contenedores.
      `pnpm test MainLayout`
- [ ] **Paso 3.5:** Ejecutar suites y confirmar **RED** (nuevos tests fallan, legacy GREEN).

### Tarea 4: TDD GREEN – Implementación mínima

**Archivos:**
- Crear: `backend/sim-core/src/theme.rs`
- Crear: `backend/server/src/routes/theme.rs`
- Crear: `backend/store/src/theme.rs`
- Crear: `frontend/src/design-tokens/index.ts`
- Crear: `frontend/src/components/Theme/ThemeProvider.tsx`
- Crear: `frontend/src/components/Theme/useTheme.ts`
- Modificar: `frontend/src/components/Layout/MainLayout.tsx`
- Modificar: `frontend/src/App.tsx` (wrap con ThemeProvider)

- [ ] **Paso 4.1:** Backend: implementar `VisualTheme` enum, ruta `GET /api/theme`, handler, registro en router.
- [ ] **Paso 4.2:** Backend: migración SQLite `visual_theme` tabla, repositorio `ThemeRepo::get/set`.
- [ ] **Paso 4.3:** Frontend: módulo `design-tokens` (colores, tipografía, espaciado, breakpoints) exportado como objeto único.
- [ ] **Paso 4.4:** Frontend: `ThemeProvider` (React Context) + hook `useTheme` que lee `/api/theme` al montar.
- [ ] **Paso 4.5:** Frontend: `MainLayout` consume `useTheme` y aplica tokens via `style`/`className` a paneles principales.
- [ ] **Paso 4.6:** Ejecutar `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `pnpm test`, `pnpm typecheck`, `pnpm lint`. Confirmar **GREEN**.

### Tarea 5: TDD REFACTOR – Consolidación y tokens

**Archivos:**
- Modificar: `frontend/src/design-tokens/index.ts`
- Modificar: `frontend/src/components/**/*.tsx` (aplicar tokens)
- Modificar: `backend/sim-core/src/theme.rs` (validaciones compartidas)
- Modificar: `docs/visual-fidelity-p4.md` (crear)

- [ ] **Paso 5.1:** Unificar duplicados de color/tipografía en `design-tokens`; eliminar literales hardcodeados en componentes.
- [ ] **Paso 5.2:** Añadir tokens para palas/parches (SVG/data-URI), iconografía, micro-tipografía (tamaños, pesos, line-height).
- [ ] **Paso 5.3:** Validar que `just check` (backend + frontend + package) pasa sin warnings.
- [ ] **Paso 5.4:** Escribir `docs/visual-fidelity-p4.md` con: qué cambió, cómo configurar tema (`CORSIM_THEME` / DB), decisiones de diseño, follow-ups (modo alto contraste, temas de instructor).
- [ ] **Paso 5.5:** Ejecutar `openspec archive visual-fidelity-p4` para fusionar delta en `openspec/specs/`.

### Tarea 6: Cierre y archivo

- [ ] **Paso 6.1:** Marcar todas las tareas completadas en `openspec/changes/visual-fidelity-p4/tasks.md`.
- [ ] **Paso 6.2:** Renombrar plan: `mv plans/PLAN-012.md plans/PLAN-012-ARCHIVED.md`.
- [ ] **Paso 6.3:** Commit final con gitmoji: `🎨 feat(visual-fidelity): implement P4 visual fidelity improvements`.

## Riesgos y preguntas abiertas

| Riesgo | Mitigación |
|--------|------------|
| Tokens duplicados entre backend/frontend | Single source of truth en `design-tokens`; backend solo valida esquema. |
| Rendimiento de `<canvas>` con nuevos overlays | Profilear con `requestAnimationFrame` batch; mantener 60 fps en traces. |
| Migración SQLite en entornos existentes | Migración idempotente `IF NOT EXISTS`; default seguro. |

## Referencias

- Issue GitHub: #<número-a-rellenar>
- PRD visual: `docs/referencia/01-apagado-botoneria.png` … `07-parches-europads.png`
- OpenSpec change: `openspec/changes/visual-fidelity-p4/`
- Documentación final: `docs/visual-fidelity-p4.md`