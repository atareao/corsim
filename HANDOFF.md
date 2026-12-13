# HANDOFF — corsim (BeneHeart D30 simulator)

_Actualizado: 2026-12-13_

## Estado
Fases 1–7 integradas en `development` (Fase 6 waveforms-vitals #13/#14, Fase 7 therapy-modes issue #15/PR #16) + layout **responsive (#18, issue #17)**. Fase 8 (**panel de instructor**, issue #19/PR #20) implementada en `feature/instructor-panel` y **app-shell/PWA** (issue #22): unión semántica de las features en curso (waveforms + therapy/responsive + instructor). CI/`just check` verde.
- Fase 1 scaffold (#2/#3) · Fase 2 sim-core (#4/#5) · Fase 3 store (#6/#7) · Fase 4 server SSE (#8/#9) · Fase 5 UI chasis (#11/#12) · Fase 6 waveforms-vitals (#13/#14) · Fase 7 therapy-modes (issue #15, PR #16) · Responsive (issue #17, PR #18) · Fase 8 instructor (issue #19, PR #20) · App-shell/PWA (issue #22).

## Specs vivas (openspec/specs/)
- `scaffolding-toolchain` (6) · `simulation-core` (19) · `persistence-store` (6) · `realtime-server` (17) · `ui-chassis` (25) · `waveform-rendering` (7) · `clinical-logic` (6) · `instructor-panel` (9) · `app-shell` (3).

## Arquitectura
- `backend/` workspace Rust: `sim-core` (puro/determinista; ECG+Plet+Resp+vitales; terapia `dea/manual/pacer/audio`), `protocol` (serde+ts-rs → `frontend/src/generated/`), `store` (sqlx/SQLite), `server` (axum; SSE + POST; `RoomActor` por sala, tick 40 ms / 4 muestras @100 Hz; alarmas y límites por protocolo).
- `frontend/` Vite+React 19+antd 6+TS 5.9.3. Chasis responsive + trazados uPlot (`WaveformCanvas`/`useUplot`, `VitalNumber`) + paneles DEA/Manual/Pacer + alarmas reales. Rutas `/` (monitor) y `/instructor` (panel de instructor); app-shell PWA instalable + `FullscreenToggle`.
- `just check` verde; CI en `.github/workflows/ci.yml`. Detalle: `docs/ui-chassis.md`, `docs/waveforms-vitals.md`, `docs/therapy-modes.md`, `docs/responsive-layout.md`, `docs/instructor-panel.md`, `docs/app-shell.md`.
- **Fidelidad visual D30** (iteración 2 tras revisión contra `docs/referencia/`), **bootstrap de sesión** en el frontend (la vista `/` crea la sesión sola) y **responsive full-screen** (`docs/responsive-layout.md`): chasis full-viewport por defecto (apaisado botonería derecha / vertical abajo), targets ≥44px, safe-area, `ResizeObserver` en uPlot y modo réplica opcional (off). Botonera **centrada <100%** (Power 50%, −/+ 68%, Charge/AED 58%, dial 70%) y **dock vertical en rejilla** (2 col, ~200px) con trazados legibles.
- **Panel de instructor** (`docs/instructor-panel.md`): `/instructor?session=<id>` con rol `instructor` (misma sesión que el monitor). Ritmo en vivo (Sinusal, FV, TV, Asistolia, PEA) y accesorio (`SetRhythm`/`SetAccessory`), impedancia (`SetImpedance`, instructor-only, 0..=300 Ω), eventos de rescate (`LogEvent`) y resumen + descarga **JSON/CSV**. Backend: `ManualEngine::set_impedance` + `ClientCommand::SetImpedance`. Rama `feature/instructor-panel` (issue #19, PR #20).

## Comandos
- Backend (desde `backend/`): `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- Raíz: `just check`, `just --list`.

## Estado de tareas
Fases 1–8 completadas. Fase 8 (panel de instructor, issue #19/PR #20) en `feature/instructor-panel`, integrada con waveforms (#14), therapy (#16) y responsive (#18) en esta unión. Pendiente: completar el merge en `development` y archivar el change (`openspec/changes/instructor-panel`) si falta.

## Próximos pasos / follow-ups
- Completar el merge de la unión en `development`.
- Menores: literales geométricos residuales; instalación PWA/fullscreen real.
- Follow-ups Fase 8 (#21) **resueltos**: contraste de botones, impedancia «(fijada)», limpieza backend (`instructor-panel-polish` archivado).
- **App shell / PWA** (issue #22, `docs/app-shell.md`): instalable (manifest + iconos PNG/SVG + theme-color), service worker offline (app-shell), fullscreen real (`useFullscreen`+`FullscreenToggle`) y tokenización geométrica. Change `app-shell` archivado.

## Convenciones (no negociables)
- SDD (OpenSpec) + TDD estricto con **evidencia RED** por requisito.
- Gitflow + gitmoji; nunca commit directo a `main`/`development` (PR siempre).
- El coordinador NO escribe código: delega en subagentes.
- Fotos de `docs/referencia/` = criterio de aceptación visual.

## Trampas conocidas
- Frontend en **TS 5.9.3** (no 7) por incompatibilidad de `typescript-eslint@8.75` con TS 7.
- ts-rs v12: sin feature `export`; `TS::export` con `Config::from_env()`; `export_to` relativo a `TS_RS_EXPORT_DIR` (`backend/.cargo/config.toml`). No usar overrides `#[ts(type="Nombre")]` para tipos nominales: rompe imports (regenera sin ellos).
- `store` usa consultas en runtime (`sqlx::query`); `sim-core` sin tokio/axum/sqlx.
- Frontend tests: `setup.ts` NO hace auto-cleanup de RTL → `afterEach(cleanup)` explícito. `EventSource` y **uPlot tampoco funcionan en jsdom** → fakes inyectables (`frontend/src/test/fakeEventSource.ts`, `mockUPlot.ts`).
- Perfusión clínica = `Rhythm::has_pulse()` (solo Sinusal): PEA/FV/TV/Asistolia → Plet/Resp planas y SpO₂/rpm 0.
- Sync cardioversión: entrega diferida en la siguiente R real (misma base temporal que ECG); no inmediata.
- Alarmas: límites y alarmas vienen del servidor (protocolo); lista vacía = limpieza.
