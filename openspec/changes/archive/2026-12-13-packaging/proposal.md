# Proposal

## Why

El simulador funciona hoy solo con dos procesos y un directorio en disco: el `server` sirve el SPA desde `STATIC_DIR` / `frontend/dist`. Para formación real se necesita **un único ejecutable distribuible** que sirva la UI + `/api` sin dependencias externas, además de **cerrar el plan maestro** (documentación y archivado).

## What Changes

- **`server` embebe el SPA**: nuevo `AssetSource` con dos implementaciones — `DiskAssets` (dev/override) y `EmbeddedAssets` (release, feature `embed` + `rust-embed`). El servidor elige en runtime: si hay `STATIC_DIR` → disco; si no y está compilado con `embed` → embebido; si no → `frontend/dist`.
- **SPA fallback** (unknown route → `index.html`) y **MIME** correctos en ambos modos.
- **`just package`** + job de CI `package`: construye el frontend (`pnpm build`) y el binario release con `--features embed`, y hace un **smoke test** del binario (arranca sin `STATIC_DIR` y comprueba `GET /`).
- **README.md** real; **`docs/packaging.md`**; **`AGENTS.md`** con comandos verificados.
- **Cierre**: archivar `plans/PLAN-001.md` → `PLAN-001-ARCHIVED.md`, plan de la fase archivado, y `openspec archive packaging`.

## Capabilities

### New Capabilities
- `packaging`: empaquetado en binario único que sirve el SPA (embebido o disco) con fallback SPA y MIME correctos, más el pipeline de empaquetado (`just package`, CI) y el cierre documental.

### Modified Capabilities
- `realtime-server`: el servido del SPA pasa a resolverse por `AssetSource` (disco por `STATIC_DIR`, o embebido), manteniendo el comportamiento externo (rutas `/api`, SPA fallback).

## Impact

- `backend/crates/server/src/` — nuevo módulo `assets` (`AssetSource`, `DiskAssets`, `EmbeddedAssets`), `app()`/`app_with_assets`, reexport.
- `backend/crates/server/Cargo.toml` — `rust-embed` (feature `embed`, opcional) + `mime_guess`.
- `backend/Cargo.toml` — dependencias de workspace.
- `justfile` — receta `package`.
- `.github/workflows/ci.yml` — job `package` (frontend build + release embed + smoke test).
- `README.md`, `docs/packaging.md`, `AGENTS.md` — documentación.
- `plans/PLAN-001.md` (archivado) y `plans/PLAN-006.md` (esta fase).

## Non-Goals
- Autenticación o multi-tenant (fuera de alcance; seguridad por tailnet).
- Empaquetado multiplataforma/instaladores (solo binario único del `server`).
- Cambios de contrato de la API.
