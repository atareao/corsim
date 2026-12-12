# HANDOFF — corsim (BeneHeart D30 simulator)

_Actualizado: 2026-12-12_

## Estado
Fases 1–4 del roadmap completadas y mergeadas en `development`. CI verde.
- Fase 1 scaffold (PR #2/#3) · Fase 2 sim-core (PR #4/#5) · Fase 3 store (PR #6/#7) · Fase 4 server SSE (PR #8/#9).

## Specs vivas (openspec/specs/)
- `scaffolding-toolchain` (6 reqs) · `simulation-core` (9) · `persistence-store` (6) · `realtime-server` (11).

## Arquitectura
- `backend/` workspace Rust: `sim-core` (puro, determinista), `protocol` (serde+ts-rs → `frontend/src/generated/`), `store` (sqlx/SQLite, consultas runtime), `server` (axum; SSE + POST; `RoomActor` por sala, tick 40 ms).
- `frontend/` Vite+React 19+antd 6+TS 5.9.3 (rutas `/` y `/instructor`, tokens en `src/theme/tokens.ts`). **UI de producto aún NO implementada.**
- `just check` verde; CI en `.github/workflows/ci.yml`.

## Comandos
- Backend (desde `backend/`): `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- Raíz: `just check`, `just --list`.

## Tarea pendiente — Fase 5 (UI)
Implementar la **UI de producto** con fidelidad CRÍTICA al equipo real:
- Monitor view (composición ~75% pantalla táctil + ~25% botonería física) replicando las fotos de `docs/referencia/`.
- Trazados ECG/SpO2/Resp en `<canvas>` (uPlot), tokens de `frontend/src/theme/tokens.ts`.
- Modos DEA/Manual/Marcap (pestañas inferiores), barra de estado superior.
- Panel de instructor (mismo equipo oculto + ruta `/instructor`) consumiendo la API SSE + POST ya existente.
- Flujo: issue (o reusar #1) → `openspec new change` → gate spec → TDD → PR a `development`.

## Convenciones (no negociables)
- SDD (OpenSpec) + TDD estricto con **evidencia RED** por requisito.
- Gitflow + gitmoji; nunca commit directo a `main`/`development` (PR siempre).
- El coordinador NO escribe código: delega en subagentes (`rust-writer`, `frontend-dev`, etc.).
- Fotos de `docs/referencia/` = criterio de aceptación visual. No pasar imágenes a subagentes cuyo modelo no las soporta.

## Trampas conocidas
- Frontend en **TS 5.9.3** (no 7) por incompatibilidad de `typescript-eslint@8.75` con TS 7.
- ts-rs v12: sin feature `export`; `TS::export` con `Config::from_env()`; `export_to` relativo a `TS_RS_EXPORT_DIR` (`backend/.cargo/config.toml`).
- `store` usa consultas en runtime (`sqlx::query`), sin macros `query!` → no hace falta `SQLX_OFFLINE`.
- `sim-core` sin tokio/axum/sqlx (verificado con `cargo tree`).
