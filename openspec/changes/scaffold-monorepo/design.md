# Design: scaffold-monorepo

## Context

Repositorio greenfield para el simulador BeneHeart D30. Este change establece la base del monorepo para permitir SDD+TDD en las fases posteriores. Arquitectura y decisiones completas: `plans/PLAN-001.md`. Este diseño se limita al andamiaje.

## Goals / Non-Goals

**Goals**
- Fronteras de módulos claras en el backend (4 crates) desde el día uno.
- Toolchain reproducible y verificado por CLI (fmt/clippy/test + tsc/lint/test).
- Código compartido de tipos Rust→TS y design tokens listos para reutilizar.

**Non-Goals**
- Comportamiento de producto (ritmos, modos, WS, SQLite aplicado, UI de producto).

## Decisions

- **Workspace Rust** con `backend/Cargo.toml` como workspace y crates en `backend/crates/`:
  - `sim-core`: motor puro. **Sin** `tokio`/`axum`/`sqlx`. Frontera que garantiza testabilidad de la lógica clínica.
  - `protocol`: tipos de dominio + `ts-rs`. Fuente única de verdad para backend y frontend.
  - `store`: persistencia `sqlx` (estructura y dependencias; el esquema real llega en su fase).
  - `server`: `axum`/`tokio`; orquesta y servirá el SPA. En esta fase solo el binario que compila.
  - Dependencias comunes en `[workspace.dependencies]` para evitar deriva de versiones.
- **Frontend**: Vite + React + TypeScript + antd. Dos rutas vacías (`/`, `/instructor`). `src/theme/tokens.ts` como módulo único de design tokens. Script `gen:types` que exporta los tipos de `protocol` (ts-rs) a `src/generated/`.
- **Versiones pinneadas** (últimas estables verificadas 2026-12-12): axum 0.8.9, tokio 1.54.2, tower-http 0.7.1, serde 1.0.230, serde_json 1.0.157, tracing 0.1.44, tracing-subscriber 0.3.23, uuid 1.29.3, thiserror 2.0.21, anyhow 1.0.105, dashmap 6.2.1, axum-extra 0.12.6, sqlx 0.9.1, ts-rs 12.0.1; React 19.3.1, antd 6.7.3, Vite 8.4.2, @vitejs/plugin-react 6.3.1, TypeScript 7.0.2, ESLint 10.17.0, zustand 5.1.0, @tanstack/react-query 5.108.7, uPlot 1.6.32.
- **Runner de tareas**: `justfile` en la raíz (envuelve cargo/pnpm) + scripts npm equivalentes.
- **CI**: GitHub Actions con jobs `backend` y `frontend`.

## Risks / Trade-offs

- **Versiones bleeding-edge** (TS 7, Vite 8, antd 6): si el toolchain da fricción (plugins, ESLint 10, salida de ts-rs), degradar a la estable madura más cercana y anotarlo en este change y en `AGENTS.md`.
- **sqlx offline**: `sqlx 0.9` puede requerir `sqlx-cli` para migraciones y `SQLX_OFFLINE`/cache `.sqlx` en CI. Confirmar durante la fase `store`.

## Migration Plan

Sin migración de datos. Flujo: Issue → PLAN-001 → este change → apply (TDD) → archivar.

## Open Questions

- Formato del Resumen de rescate (JSON/CSV/PDF): se decide en su fase, no aquí.
