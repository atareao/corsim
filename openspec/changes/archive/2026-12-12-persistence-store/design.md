# Design: persistence-store

## Context

Fase 3. La capa `store` ya existe como esqueleto (`SqlitePool`, `migrations_dir()`). Aquí se le da el esquema real y la API. Decisiones globales en `plans/PLAN-001.md`.

## Goals / Non-Goals

**Goals**
- Esquema mínimo y estable para sesiones y eventos; migraciones versionadas.
- API tipada y testeable sin depender de un servidor de BD (SQLite embebido).

**Non-Goals**
- HTTP/WS, UI, formatos de export distintos de JSON.

## Decisions

- **Directorio de migraciones**: `backend/migrations/` (default de `sqlx`) con ficheros `NNNN_nombre.sql`. Se aplican con `sqlx::migrate!("./migrations")` al arrancar.
- **Esquema**:
  - `sessions(id TEXT PK, started_at TEXT, ended_at TEXT NULL, patient_profile TEXT NOT NULL)`.
  - `events(id INTEGER PK AUTOINCREMENT, session_id TEXT NOT NULL REFERENCES sessions(id), at TEXT NOT NULL, kind TEXT NOT NULL, payload_json TEXT NOT NULL)`. Índice por `(session_id, at)`.
- **Consultas en runtime (`sqlx::query`)**, no macros `query!`, para no depender de `SQLX_OFFLINE` ni de la BD en compilación. Se compensa con tests sobre SQLite real (en memoria/fichero temporal). `sqlx-cli`/`.sqlx` quedan como follow-up si se migra a macros.
- **Marca de tiempo**: ISO-8601 UTC. El orden del timeline es por `at` y, en empates, por `id`.
- **Exportación**: `export_session(id)` → estructura JSON ordenada con los eventos (encendido, fármacos, intubación, cada descarga con julios y modo). Es un dato derivado, no una tabla.
- **Tipos**: los eventos usan `kind: String` + `payload_json: String` (flexible para nuevas clases de evento sin migración). Se ofrecen helpers tipados para los eventos conocidos.

## Risks / Trade-offs

- **Sin macros `query!`**: menos verificación en compilación; se compensa con tests de integración sobre SQLite.
- **Timestamps como TEXT**: suficiente y ordenable en ISO-8601; un formato binario se valoraría si hubiera volumen.

## Migration Plan

Migración inicial (tablas vacías) sobre BD nueva. Sin datos previos. Flujo SDD+TDD: este change → apply (Red-Green-Refactor) → archivar.

## Open Questions

- Formato definitivo del resumen exportado (JSON ahora; ¿CSV/PDF después?) se cierra en su fase.
