# HANDOFF — corsim (BeneHeart D30 simulator)

_Actualizado: 2026-12-12_

## Estado
Fases 1–4 completadas y mergeadas en `development`. Fase 5 (UI chasis) **implementada en `feature/ui-chassis`** (PR abierto a `development`). CI verde.
- Fase 1 scaffold (PR #2/#3) · Fase 2 sim-core (PR #4/#5) · Fase 3 store (PR #6/#7) · Fase 4 server SSE (PR #8/#9) · Fase 5 UI chasis (issue #11, change archivado `2026-12-12-ui-chassis`).

## Specs vivas (openspec/specs/)
- `scaffolding-toolchain` (6 reqs) · `simulation-core` (9) · `persistence-store` (6) · `realtime-server` (11) · `ui-chassis` (18).

## Arquitectura
- `backend/` workspace Rust: `sim-core` (puro, determinista), `protocol` (serde+ts-rs → `frontend/src/generated/`), `store` (sqlx/SQLite), `server` (axum; SSE + POST; `RoomActor` por sala, tick 40 ms).
- `frontend/` Vite+React 19+antd 6+TS 5.9.3 (rutas `/` y `/instructor`, tokens en `src/theme/tokens.ts`). **Chasis UI implementado** (Fase 5): composición 75/25, barra de estado, botonería física, pestañas DEA/Manual/Marcap, acciones rápidas, contenedores `<canvas>`, capa SSE (`RoomProvider`/`useRoomStream`). Trazados reales y modos clínicos: pendientes.
- `just check` verde; CI en `.github/workflows/ci.yml`. Detalle de la Fase 5 en `docs/ui-chassis.md`.

## Comandos
- Backend (desde `backend/`): `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- Raíz: `just check`, `just --list`.

## Tarea pendiente — Fase 6 (trazados + vitales)
Implementar los **trazados reales** sobre los contenedores ya montados:
- Dibujar ECG/SpO2(Plet)/Resp en `<canvas>` con **uPlot** (nunca SVG), consumiendo el buffer de ondas ya expuesto por `useWaves()`/`getWaves()` (`frontend/src/hooks/useRoom.ts`), con ventana `MAX_WAVE_SAMPLES`.
- Numéricos clínicos (HR ppm con límites 120/50; SpO2 90–100%; Resp rpm 30/8) y etiquetas/gain.
- Flujo: issue propio → `openspec new change` → gate spec → TDD → PR a `development`.

## Convenciones (no negociables)
- SDD (OpenSpec) + TDD estricto con **evidencia RED** por requisito.
- Gitflow + gitmoji; nunca commit directo a `main`/`development` (PR siempre).
- El coordinador NO escribe código: delega en subagentes (`rust-writer`, `frontend-dev`, etc.).
- Fotos de `docs/referencia/` = criterio de aceptación visual.

## Trampas conocidas
- Frontend en **TS 5.9.3** (no 7) por incompatibilidad de `typescript-eslint@8.75` con TS 7.
- ts-rs v12: sin feature `export`; `TS::export` con `Config::from_env()`; `export_to` relativo a `TS_RS_EXPORT_DIR` (`backend/.cargo/config.toml`).
- `store` usa consultas en runtime (`sqlx::query`), sin macros `query!` → no hace falta `SQLX_OFFLINE`.
- `sim-core` sin tokio/axum/sqlx (verificado con `cargo tree`).
- Frontend tests: `setup.ts` NO hace auto-cleanup de RTL → `afterEach(cleanup)` explícito. `EventSource` no existe en jsdom → se inyecta (`frontend/src/test/fakeEventSource.ts`).
