# Proposal: scaffold-monorepo

> Change de **andamiaje** (Fase 1 de `plans/PLAN-001.md`). No introduce comportamiento de producto.

## Why

El repositorio es greenfield: solo existen `docs/` y `plans/`. Para desarrollar el simulador BeneHeart D30 con el flujo estricto SDD+TDD necesitamos primero una base reproducible que compile, testee y pase CI en vacío. Sin este andamiaje, cada fase posterior arrancaría sin verificación automática ni fronteras de módulos claras.

## What Changes

- Estructura de monorepo: `backend/` (workspace Rust), `frontend/` (Vite+React+antd), `migrations/`, `openspec/`, `plans/`, `docs/`.
- Workspace Rust con **4 crates vacíos que compilan**: `sim-core`, `protocol`, `store`, `server`.
- Dependencias **pinneadas** a las últimas estables verificadas (`Cargo.lock`, lockfile de pnpm).
- Frontend arrancable con dos rutas vacías (`/`, `/instructor`) y un módulo de **design tokens** compartido.
- `justfile` con recetas de dev/build/test/lint y **CI mínima** en GitHub Actions.

## Capabilities

### New Capabilities
- `scaffolding-toolchain`: define el contrato verificable del andamiaje (estructura, compilación en vacío, versiones pinneadas, CI).

### Modified Capabilities
- (ninguna)

## Non-goals

- Nada de lógica clínica: sin ritmos, sin modos DEA/Manual/Marcap, sin motor de simulación funcional.
- Sin WebSocket, sin salas, sin esquema SQLite aplicado (solo la estructura de crate/migraciones).
- Sin UI de producto ni réplica visual: solo el esqueleto de rutas y los design tokens vacíos.
- Sin autenticación, sin exportación de resumen de rescate, sin empaquetado final.

## Impact

- Nuevo: `backend/` (workspace + 4 crates), `frontend/`, `migrations/`, `.github/workflows/`, `justfile`.
- Afecta a la raíz del repo. No rompe nada (no había código previo).
