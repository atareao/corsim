# PLAN-006 — Fase 10: Empaquetado en binario único + cierre

> Issue: [#24](https://github.com/atareao/corsim/issues/24) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Change OpenSpec: `openspec/changes/packaging/` · Rama: `feature/packaging` · Base: `development`

## Contexto

- Fases 1–9 completadas e integradas en `development` (PRs #14 waveforms, #16 therapy, #18 responsive, #20 instructor; cierre #23). Solo queda el punto 10 del plan maestro `plans/PLAN-001.md`.
- Hoy el `server` sirve el SPA desde `frontend/dist` vía `tower-http::ServeDir` (`STATIC_DIR` / ruta por defecto) — requiere dos procesos y el directorio en disco.
- `frontend/dist` está en `.gitignore` (artefacto de build del frontend).

## Objetivo

Producir un **binario único** (`server`) que sirva el SPA embebido + `/api`, sin dependencias de ficheros externos, y **cerrar** el proyecto: README real, `docs/packaging.md`, `AGENTS.md` con comandos verificados y archivado del plan maestro.

## Mapa arquitectónico

- **`server` (nuevo módulo `assets`)**: trait `AssetSource` (`get(path) -> Option<Asset{bytes,mime}>`, `index()`), `DiskAssets` (raíz en disco) y `EmbeddedAssets` (`rust-embed` sobre `frontend/dist`, tras feature `embed`). Resolución runtime: `STATIC_DIR` → `DiskAssets`; si no y `cfg(feature="embed")` → `EmbeddedAssets`; si no → `frontend/dist`.
- **Servido SPA**: reescribir sobre `AssetSource` (fallback SPA a `index.html`, MIME con `mime_guess`); conservar `app_with_static` como wrapper compatible y los tests existentes.
- **Empaquetado**: `just package` = `cd frontend && pnpm build` + `cd backend && cargo build --release -p server --features embed`; receta `package-smoke`. Job de CI `package` con smoke test del binario sin `STATIC_DIR`.
- **Dependencias**: `rust-embed` + `mime_guess` en `server`; feature `embed` (activa `rust-embed`). Sin `embed`, el build por defecto NO referencia `frontend/dist` (evita fallos en clon limpio / CI).
- **Documentación y cierre**: `README.md`, `docs/packaging.md`, `AGENTS.md`; archivar `PLAN-001.md` → `PLAN-001-ARCHIVED.md` y `openspec archive packaging`.

## Tareas

Ver `openspec/changes/packaging/tasks.md`:

1. Backend: `AssetSource` + `DiskAssets` + servido SPA (TDD: fallback y MIME).
2. Backend: `EmbeddedAssets` (feature `embed`) + resolución runtime + puertas (sin feature y con `--features embed`).
3. Empaquetado: `Cargo.toml`, `just package`, job de CI `package` con smoke test.
4. Documentación y cierre: README, `docs/packaging.md`, `AGENTS.md`, archivado de planes y del change.

## Flujo SDD + TDD

1. Issue #24 (punto de entrada) — hecho.
2. Change OpenSpec `packaging` (proposal + deltas + tasks) — hecho; **gate de aprobación del usuario**.
3. TDD por tarea (evidencia RED→GREEN→REFACTOR).
4. Verificación: `cargo test --workspace` y `cargo test -p server --features embed`; `cargo clippy --all-targets -- -D warnings`; `cargo fmt --check`; `pnpm test/typecheck/lint/build`; `just package` + smoke.
5. `docs/packaging.md`; PR a `development`; archivar `packaging` en `openspec/specs/`.

## Verificación y convenciones

- Rust: `cargo test`, `cargo clippy --all-targets -- -D warnings` (cero warnings), `cargo fmt --check`.
- Frontend: `pnpm typecheck`, `pnpm lint` (0 warnings), `pnpm test`, `pnpm build`.
- Gitflow + gitmoji; rama `feature/packaging` desde `development`; PR vía `gh`; nunca commit directo a `main`/`development`.
- El coordinador no escribe código: delega en subagentes (`rust-writer`, `frontend-dev`, `docker-expert`), y `@rust-reviewer`/`@react-reviewer` auditan.
