# HANDOFF — corsim (BeneHeart D30 simulator)

_Actualizado: 2026-12-13_

## Estado
Fases 1–6 mergeadas en `development`. Fase 7 (modos clínicos DEA/Manual/Marcap + alarmas reales) en `feature/therapy-modes` (PR #16). Layout **responsive full-screen** en `feature/responsive-layout` (PR apilada, issue #17). Fase 8 (**panel de instructor**) implementada en `feature/instructor-panel` (issue #19, PR apilada sobre #18). CI/`just check` verde.
- Fase 1 scaffold (#2/#3) · Fase 2 sim-core (#4/#5) · Fase 3 store (#6/#7) · Fase 4 server SSE (#8/#9) · Fase 5 UI chasis (#11/#12) · Fase 6 waveforms-vitals (#13/#14) · Fase 7 therapy-modes (issue #15).

## Specs vivas (openspec/specs/)
- `scaffolding-toolchain` (6) · `simulation-core` (17) · `persistence-store` (6) · `realtime-server` (15) · `ui-chassis` (22) · `waveform-rendering` (6) · `clinical-logic` (6) · `instructor-panel` (6).

## Arquitectura
- `backend/` workspace Rust: `sim-core` (puro/determinista; ECG+Plet+Resp+vitales; terapia `dea/manual/pacer/audio`), `protocol` (serde+ts-rs → `frontend/src/generated/`), `store` (sqlx/SQLite), `server` (axum; SSE + POST; `RoomActor` por sala, tick 40 ms / 4 muestras @100 Hz; alarmas y límites por protocolo).
- `frontend/` Vite+React 19+antd 6+TS 5.9.3. Chasis + trazados uPlot + paneles DEA/Manual/Pacer + alarmas reales. Rutas `/` (monitor) y `/instructor` (panel de instructor).
- `just check` verde; CI en `.github/workflows/ci.yml`. Detalle: `docs/ui-chassis.md`, `docs/waveforms-vitals.md`, `docs/therapy-modes.md`.
- **Fidelidad visual D30** (iteración 2 tras revisión contra `docs/referencia/`) y **bootstrap de sesión** en el frontend (la vista `/` crea la sesión sola) ya aplicados en la rama/PR #16.
- **Responsive full-screen** (`docs/responsive-layout.md`): chasis full-viewport por defecto (apaisado botonería derecha / vertical abajo), targets ≥44px, safe-area, `ResizeObserver` en uPlot y modo réplica opcional (off). Botonera **centrada <100%** y **dock vertical en rejilla** (2 col, ~200px). Rama `feature/responsive-layout`.
- **Panel de instructor** (`docs/instructor-panel.md`): `/instructor?session=<id>` con rol `instructor` (misma sesión que el monitor). Ritmo/accesorio (`SetRhythm`/`SetAccessory`), impedancia (`SetImpedance`, instructor-only, 0..=300 Ω), eventos de rescate (`LogEvent`) y resumen + descarga **JSON/CSV**. Backend: `ManualEngine::set_impedance` + `ClientCommand::SetImpedance`. Rama `feature/instructor-panel` (issue #19).

## Comandos
- Backend (desde `backend/`): `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- Raíz: `just check`, `just --list`.

## Estado de tareas
Fases 1–8 completadas. Fase 8 (panel de instructor) en `feature/instructor-panel` (issue #19), PR a `development` (apilada sobre #18). Pendiente: mergear #16→#18→#19 y archivar el change (`openspec/changes/instructor-panel`).

## Próximos pasos / follow-ups
- Retargetear PRs #18 y #19 a `development` cuando se fusione la base.
- Menores: literales geométricos residuales; instalación PWA/fullscreen real.
- Follow-ups Fase 8 (#21) **resueltos**: contraste de botones, impedancia «(fijada)», limpieza backend (`instructor-panel-polish` archivado).
- **App shell / PWA** (issue #22, `docs/app-shell.md`): instalable (manifest + iconos PNG/SVG + theme-color), service worker offline (app-shell), fullscreen real (`useFullscreen`+`FullscreenToggle`) y tokenización geométrica. Change `app-shell` archivado.

## Convenciones (no negociables)
- SDD (OpenSpec) + TDD estricto con **evidencia RED** por requisito.
- Gitflow + gitmoji; nunca commit directo a `main`/`development` (PR siempre).
- El coordinador NO escribe código: delega en subagentes.
- Fotos de `docs/referencia/` = criterio de aceptación visual.

## Trampas conocidas
- Frontend en **TS 5.9.3** (no 7).
- ts-rs v12: sin feature `export`; `TS::export` con `Config::from_env()`; `export_to` relativo a `TS_RS_EXPORT_DIR` (`backend/.cargo/config.toml`). No usar overrides `#[ts(type="Nombre")]` para tipos nominales: rompe imports (regenera sin ellos).
- `store` usa consultas en runtime (`sqlx::query`); `sim-core` sin tokio/axum/sqlx.
- Frontend tests: `setup.ts` NO auto-cleanup → `afterEach(cleanup)`. `EventSource` y `uPlot` no en jsdom → fakes inyectables (`frontend/src/test/fakeEventSource.ts`, `mockUPlot.ts`).
- Perfusión clínica = `Rhythm::has_pulse()` (solo Sinusal): PEA/FV/TV/Asistolia → Plet/Resp planas y SpO₂/rpm 0.
- Sync cardioversión: entrega diferida en la siguiente R real (misma base temporal que ECG); no inmediata.
- Alarmas: límites y alarmas vienen del servidor (protocolo); lista vacía = limpieza.
