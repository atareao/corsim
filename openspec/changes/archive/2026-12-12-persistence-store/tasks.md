# Tasks: persistence-store

TDD estricto: cada paso RED se ejecuta y se captura la **evidencia RED** (test que falla por la razón correcta) antes del GREEN.

## 1. Migraciones y esquema
- [x] 1.1 (RED) Test: aplicar migraciones sobre BD vacía crea `sessions` y `events`; aplicar dos veces no falla. Capturar evidencia del fallo inicial.
- [x] 1.2 (GREEN) Crear `backend/migrations/0001_init.sql` y `store::run_migrations(&pool)` con `sqlx::migrate!`.

## 2. Sesiones
- [x] 2.1 (RED) Test: crear sesión (perfil, `started_at` no vacío, `ended_at` nulo); cerrar sesión fija `ended_at`. Evidencia RED.
- [x] 2.2 (GREEN) Implementar `create_session` / `end_session`.

## 3. Eventos
- [x] 3.1 (RED) Test: añadir evento `Shock{julios,modo}` y leerlo con su `kind`/`payload_json`; evento sobre sesión inexistente falla. Evidencia RED.
- [x] 3.2 (GREEN) Implementar `append_event` con FK e integridad.

## 4. Listado y export
- [x] 4.1 (RED) Test: listado en orden cronológico ascendente (empates por `id`). Evidencia RED.
- [x] 4.2 (GREEN) Implementar `list_events`.
- [x] 4.3 (RED) Test: `export_session` incluye encendido, fármacos, intubación y descargas con julios/modo en orden. Evidencia RED.
- [x] 4.4 (GREEN) Implementar `export_session` (JSON).

## 5. Persistencia durable
- [x] 5.1 (RED) Test con fichero temporal: crear sesión+evento, cerrar pool, reabrir y comprobar que persisten. Evidencia RED.
- [x] 5.2 (GREEN) Asegurar apertura con fichero y `migrations` aplicadas.

## 6. Verificación y cierre
- [x] 6.1 `cargo test -p store`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check` verdes; `just check` verde; CI verde.
- [ ] 6.2 Crear `docs/persistence-store.md`; archivar el change.
