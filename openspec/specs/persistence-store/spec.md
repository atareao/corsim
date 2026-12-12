# persistence-store Specification

## Purpose
TBD - created by archiving change persistence-store. Update Purpose after archive.

## Requirements

### Requirement: Schema and migrations
The store SHALL create the `sessions` and `events` tables through versioned SQL migrations applied at startup, and applying them twice SHALL be a no-op.

#### Scenario: Migrations create schema
- **WHEN** se aplican las migraciones sobre una base de datos vacía
- **THEN** existen las tablas `sessions` y `events` con sus columnas e índice

#### Scenario: Migrations are idempotent
- **WHEN** se aplican las migraciones dos veces seguidas
- **THEN** la segunda ejecución no falla ni altera el esquema

### Requirement: Create and close session
The store SHALL create a session with a unique id, a start timestamp and a patient profile, and SHALL be able to mark it as ended.

#### Scenario: Create session
- **WHEN** se crea una sesión con perfil `Adulto`
- **THEN** la sesión existe con `started_at` no vacío y `ended_at` nulo

#### Scenario: Close session
- **WHEN** se cierra una sesión existente
- **THEN** su `ended_at` queda informado

### Requirement: Append events
The store SHALL append timestamped events to a session, each with a kind and a JSON payload.

#### Scenario: Append event
- **WHEN** se añade un evento `Shock` con payload `{julios:200, modo:"Manual"}` a una sesión
- **THEN** el evento queda almacenado con su `at`, `kind` y `payload_json`

#### Scenario: Event requires existing session
- **WHEN** se intenta añadir un evento a una sesión inexistente
- **THEN** la operación falla (violación de integridad) y no deja datos huérfanos

### Requirement: List events in order
The store SHALL return the events of a session ordered by timestamp ascending, breaking ties by insertion order.

#### Scenario: Ordered listing
- **WHEN** se añaden varios eventos a una sesión en instantes conocidos
- **THEN** el listado los devuelve en orden cronológico ascendente

### Requirement: Export rescue summary
The store SHALL produce an ordered rescue summary for a session (JSON) including power-on, drugs, intubation and each shock with joules and mode.

#### Scenario: Summary reflects the timeline
- **WHEN** se exporta el resumen de una sesión con encendido, una adrenalina y una descarga de 200 J en Manual
- **THEN** el resumen contiene esos eventos en orden, con los julios y el modo de la descarga

### Requirement: Durable persistence
The store SHALL persist data to the SQLite file so that it remains readable after the connection pool is closed and reopened.

#### Scenario: Data survives reopen
- **WHEN** se crea una sesión y un evento y se cierra la conexión
- **THEN** al reabrir la misma base de datos la sesión y el evento siguen presentes
