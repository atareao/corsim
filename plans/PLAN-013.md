# PLAN-013: Theme Integration & Firmware Connectivity

## Goal
Integrate the visual theme system (P4) throughout the UI, replace hardcoded design tokens with the ThemeProvider context, and prepare firmware backend connection scaffold.

## Milestones

### Milestone 1: ThemeProvider en App + Replace hardcoded tokens (P1)
- **Tasks**:
  - [ ] Wrap `App` with `ThemeProvider` context
  - [ ] Replace `colors/`typography` imports in `MonitorPage.tsx` with `useTheme()` hook values
  - [ ] Replace inline style color values in `MonitorPage.tsx` (Chassis, TherapyArea, StatusBar overlays) with theme-derived tokens
  - [ ] Replace `colors` imports in `main.tsx` with ThemeProvider values (or keep defaults)
  - [ ] Run `pnpm test` and `just check` to confirm no regressions
- **Expected**: Theme context flows through app; colors switch between default/high_contrast; 360 frontend tests pass

### Milestone 2: Fidelidad visual vs fotos referencia (P2)
- **Tasks**:
  - [ ] Comparar pantallas clave (`MonitorScreen`, `TherapyArea`, `Chassis`) contra `docs/referencia/*.png`
  - [ ] Identificar gaps de composición, proporciones, textos en español
  - [ ] Crear issues concretos por gap (no borrar plan, solo registrar follow-ups)
  - [ ] Verificar que `MainLayout` y `ThemeProvider` renderizan con tokens correctos
- **Expected**: Gaps documentados; UI se acerca a fotos del D30; ningún test roto

### Milestone 3: Scaffold firmware nRF52/ESP32 + conexión backend (P3)
- **Tasks**:
  - [ ] Revisar scaffold existente en repo corsim (cualquier archivo de configuración, scripts)
  - [ ] Crear issue de epic "Firmware integration" con requisitos de conexión TCP/SSE al backend
  - [ ] Asegurar que el binary `server` expone `GET /api/theme` y ws/SSE state (já hecho en P4)
  - [ ] Documentar variables de entorno y secretos necesarios (crypta + podman secrets)
- **Expected**: Issue creado; scaffold identificado; backend listo para recibir conexiones del firmware

## Dependencies
- PLAN-012-ARCHIVED.md (visual-fidelity-p4) - base implementada
- `docs/visual-fidelity-p4.md` - documentación técnica
- `openspec/changes/visual-fidelity-p4/` - change archivado

## Acceptance Criteria
1. `cargo test --workspace` → 233/233 backend tests pass
2. `pnpm test` → 360/360 frontend tests pass  
3. `just check` → lint + test pass
4. ThemeProvider flips colors between default/high_contrast in MonitorPage
5. Issue firmware creado con requisitos de conexión
6. Gaps de fidelidad documentados (o cero gaps si UI coincide con fotos)
