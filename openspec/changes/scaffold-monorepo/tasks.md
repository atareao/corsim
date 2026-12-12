# Tasks: scaffold-monorepo

## 1. Backend workspace
- [ ] 1.1 Crear `backend/Cargo.toml` (workspace, `resolver`, `[workspace.dependencies]` pinneadas) y los 4 crates en `backend/crates/` (`sim-core`, `protocol`, `store`, `server`), cada uno con `Cargo.toml` + `src/lib.rs` (o `main.rs` en `server`) mínimo.
- [ ] 1.2 Verificar: `cargo build` y `cargo test` compilan/pasan en vacío; `cargo clippy -- -D warnings` sin warnings.
- [ ] 1.3 Añadir un smoke test trivial en `sim-core` (p. ej. `#[test] fn it_compiles()`) y comprobar que `sim-core` no depende de tokio/axum/sqlx.

## 2. Frontend app
- [ ] 2.1 Crear `frontend/` (Vite + React + TS + antd) con `packageManager`/lockfile de pnpm y versiones pinneadas.
- [ ] 2.2 Añadir router con rutas vacías `/` y `/instructor`.
- [ ] 2.3 Crear `frontend/src/theme/tokens.ts` (design tokens: paleta, tipografía, espaciados) como módulo único compartido.
- [ ] 2.4 Configurar eslint + vitest + `tsc --noEmit`; smoke test trivial de render.
- [ ] 2.5 Verificar: `pnpm build`, `pnpm lint`, `pnpm test` y `tsc --noEmit` pasan.

## 3. Shared types
- [ ] 3.1 Configurar `ts-rs` en el crate `protocol` y el script `gen:types` que exporta a `frontend/src/generated/`.
- [ ] 3.2 Verificar: `pnpm gen:types` regenera los tipos sin errores y quedan versionados.

## 4. Runner + CI
- [ ] 4.1 Crear `justfile` con recetas `fmt`, `lint`, `test`, `build`, `dev` (backend y frontend).
- [ ] 4.2 Crear `.github/workflows/ci.yml` con jobs `backend` (fmt/clippy/test) y `frontend` (tsc/eslint/vitest).
- [ ] 4.3 Verificar: la CI pasa en vacío (o ejecutar localmente las recetas `just lint test`).

## 5. Documentation + closure
- [ ] 5.1 Crear `docs/scaffold.md` describiendo estructura, comandos y decisiones.
- [ ] 5.2 Actualizar `AGENTS.md` con los comandos reales verificados (dev/build/test/lint) y el árbol de directorios.
- [ ] 5.3 Verificación final end-to-end (todas las recetas verde) y archivar el change.
