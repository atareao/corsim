# scaffolding-toolchain Specification

## Purpose
TBD - created by archiving change scaffold-monorepo. Update Purpose after archive.

## Requirements

### Requirement: Monorepo structure
The project SHALL provide a monorepo layout with a Rust workspace under `backend/`, a web frontend under `frontend/`, and top-level `migrations/`, `openspec/`, `plans/` and `docs/` directories.

#### Scenario: Structure present
- **WHEN** se inspecciona la raíz del repositorio
- **THEN** existen los directorios `backend/`, `frontend/`, `migrations/`, `openspec/`, `plans/` y `docs/`

### Requirement: Backend workspace compiles empty
The Rust workspace SHALL contain the crates `sim-core`, `protocol`, `store` and `server`, and SHALL compile with no warnings and pass `cargo test` in an empty state.

#### Scenario: Backend builds and tests pass
- **WHEN** se ejecuta `cargo test` (y `cargo clippy -- -D warnings`) en `backend/`
- **THEN** la compilación termina sin errores ni warnings y la suite de tests pasa

#### Scenario: sim-core has no web/IO dependencies
- **WHEN** se inspeccionan las dependencias del crate `sim-core`
- **THEN** `sim-core` no depende de `tokio`, `axum` ni `sqlx`

### Requirement: Frontend builds empty
The frontend SHALL build and pass `vitest run` with type-checking clean in an empty state.

#### Scenario: Frontend build and tests pass
- **WHEN** se ejecutan `pnpm build` y `pnpm test` en `frontend/`
- **THEN** el build finaliza sin errores y `tsc --noEmit` y `vitest run` pasan

### Requirement: Pinned dependencies
All backend and frontend dependencies SHALL be pinned via committed lockfiles using the agreed latest-stable versions.

#### Scenario: Lockfiles committed
- **WHEN** se inspecciona el repositorio
- **THEN** existen `backend/Cargo.lock` y el lockfile de pnpm, y no hay rangos flotantes en los componentes clave

### Requirement: Design tokens module
The frontend SHALL expose a single shared module defining the design tokens (palette, typography, spacing) for reuse by every screen.

#### Scenario: Tokens available
- **WHEN** un componente importa los design tokens
- **THEN** resuelve a un único módulo compartido (no a constantes duplicadas por pantalla)

### Requirement: Continuous integration
The repository SHALL define a CI workflow that runs the backend and frontend checks and fails on any error.

#### Scenario: CI runs checks
- **WHEN** se hace push o pull request
- **THEN** la CI ejecuta `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, `tsc --noEmit`, `eslint` y `vitest run`, y falla si alguno falla
