# PLAN-009 — Fidelidad manual de los modos de terapia y energía (ARCHIVED)
> Issue: [#31](https://github.com/atareao/corsim/issues/31) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Change OpenSpec: `openspec/changes/manual-fidelity/` · Rama: `feature/manual-fidelity` · Base: `development`

## Contexto
- El simulador es una réplica fiel del monitor BeneHeart D30/D20.
- La fuente autoritativa es el manual oficial y las fotos de menús reales.
- Se han implementado y verificado los 7 casos de desalineación identificados.

## Objetivo
- **COMPLETADO**: Implementar los cambios requeridos para que los modos DEA, Manual y Marcap reflejen fielmente los parámetros y flujos del Mindray BeneHeart D30/D20.
- **COMPLETADO**: Asegurar la consistencia de la UI en todos los modos de terapia y la correcta gestión de la categoría Neonate.
- **Alcance**: Casos 1-7 completados.

## Mapa arquitectónico
- **Caso 1 (Escalera de energía)**: Implementado.
- **Caso 2 (Energía por defecto)**: Implementado.
- **Caso 3 (Modo marcap)**: Implementado (Modo Demanda por defecto).
- **Caso 4 (Rango/pasos marcap)**: Implementado.
- **Caso 5 (Neonate)**: Implementado.
- **Caso 6 (Prompts DEA)**: Implementado (8 prompts ES).
- **Caso 7 (Fidelidad de menús)**: Implementado (Menú principal y Registro Rescate replicados fielmente).

## Tareas
- **COMPLETADO**: Casos 1-7 implementados y verificados.
- **COMPLETADO**: Backend (`sim-core`, `protocol`) y Frontend (`React/TS`) están completos y verificados.
- **COMPLETADO**: Auditoría `@react-reviewer` sin blockers pendientes.

## Flujo SDD + TDD
- El proceso SDD+TDD fue seguido: Issue #31 -> Change OpenSpec `manual-fidelity` -> TDD -> `openspec archive manual-fidelity`.
- **Verificación**: Puertas (`pnpm typecheck/lint/test/build` + `just check`) EXIT 0.
- **Cierre**: `openspec archive manual-fidelity` ejecutado.

## Verificación y convenciones
- Frontend: `pnpm typecheck`, `pnpm lint` (0 warnings), `pnpm test`, `pnpm build`; `just check` OK.
- Gitflow + gitmoji: Rama `feature/manual-fidelity` lista para PR a `development`.
- **Pendiente**: Fusionar el PR a `development` (squash) y borrar la rama.
