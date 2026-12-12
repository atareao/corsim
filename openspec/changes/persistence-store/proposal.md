# Proposal: persistence-store

> Change de **Fase 3** (`plans/PLAN-001.md`). Persistencia SQLite del historial de sesiones y eventos.

## Why

El motor ya simula, pero el **Resumen de rescate** (timeline del caso) y el historial de sesiones no se guardan. Necesitamos una capa de persistencia en SQLite para registrar y exportar todo lo que ocurre en un caso de entrenamiento.

## What Changes

- Esquema SQLite con migraciones versionadas: tablas `sessions` y `events`.
- API del crate `store`: crear/cerrar sesión, añadir eventos con marca de tiempo, listar eventos de una sesión y **exportar el resumen de rescate**.
- Aplicación de migraciones al arrancar.
- Tests con SQLite (en memoria para unidad, fichero temporal para persistencia real).

## Capabilities

### New Capabilities
- `persistence-store`: comportamiento verificable de la persistencia de sesiones y eventos y de la exportación del resumen.

### Modified Capabilities
- (ninguna)

## Non-goals

- Sin servidor ni endpoints HTTP (fase `server`).
- Sin streaming de eventos por WS.
- Sin UI de exportación ni formatos PDF (solo JSON estructurado).
- Sin autenticación ni multiusuario.

## Impact

- Modifica `backend/crates/store` y crea `backend/migrations/`.
- El `server` consumirá esta capa en la fase siguiente.
