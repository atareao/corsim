# HANDOFF — corsim (BeneHeart D30 simulator)

_Actualizado: 2026-12-13_

## Estado
Fases 1–7 en curso de integración en `development`: Fase 6 (waveforms-vitals, #13/#14) ya mergeada; Fase 7 (modos clínicos DEA/Manual/Marcap + alarmas reales, issue #15, PR #16 `feature/therapy-modes`) en **merge sobre `development`** (backend resuelto; frontend/docs en reconciliación). CI/`just check` verde en ambas ramas.
- Fase 1 scaffold (#2/#3) · Fase 2 sim-core (#4/#5) · Fase 3 store (#6/#7) · Fase 4 server SSE (#8/#9) · Fase 5 UI chasis (#11/#12) · Fase 6 waveforms-vitals (#13/#14) · Fase 7 therapy-modes (issue #15, PR #16).

## Specs vivas (openspec/specs/)
- `scaffolding-toolchain` (6) · `simulation-core` (18) · `persistence-store` (6) · `realtime-server` (16) · `ui-chassis` (22) · `waveform-rendering` (6) · `clinical-logic` (6).

## Arquitectura
- `backend/` workspace Rust: `sim-core` (puro/determinista; ECG+Plet+Resp+vitales; terapia `dea/manual/pacer/audio`), `protocol` (serde+ts-rs → `frontend/src/generated/`), `store` (sqlx/SQLite), `server` (axum; SSE + POST; `RoomActor` por sala, tick 40 ms / 4 muestras @100 Hz; alarmas y límites por protocolo).
- `frontend/` Vite+React 19+antd 6+TS 5.9.3. Chasis + trazados uPlot (`WaveformCanvas`/`useUplot`, `VitalNumber`) + paneles DEA/Manual/Pacer + alarmas reales. Rutas `/` y `/instructor` (placeholder).
- `just check` verde; CI en `.github/workflows/ci.yml`. Detalle: `docs/ui-chassis.md`, `docs/waveforms-vitals.md`, `docs/therapy-modes.md`.
- **Fidelidad visual D30** (iteración 2 tras revisión contra `docs/referencia/`) y **bootstrap de sesión** en el frontend (la vista `/` crea la sesión sola) ya aplicados en la misma rama/PR #16.

## Comandos
- Backend (desde `backend/`): `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- Raíz: `just check`, `just --list`.

## Tarea pendiente — Fase 8 (panel de instructor)
Panel de control remoto (separado o /instructor): cambiar ritmo en vivo (Sinusal, FV, TV, Asistolia, PEA), simular conexión/desconexión de accesorios e impedancia mala, y exportar resumen de rescate (timeline: power-on, fármacos, cada shock con julios+modo, marcapasos). Flujo: issue propio → `openspec new change` → gate spec → TDD → PR a `development`.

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
