# packaging Specification

## Purpose
TBD - created by archiving change packaging. Update Purpose after archive.

## Requirements

### Requirement: Asset source abstraction
El servidor SHALL resolver el servido del SPA a través de un `AssetSource` con, al menos, dos implementaciones: `DiskAssets` (raíz en disco) y `EmbeddedAssets` (recursos embebidos en el binario, tras la feature `embed`). Ambas SHALL exponer `get(path) -> Option<Asset>` (con `Asset { bytes, mime }`) y `index()` (el `index.html`).

#### Scenario: Disk asset read
- **WHEN** `DiskAssets` apunta a un directorio con `index.html` y `assets/app.js`
- **THEN** `index()` devuelve el contenido de `index.html` y `get("assets/app.js")` devuelve sus bytes con MIME `text/javascript`

#### Scenario: Missing asset
- **WHEN** se pide a un `AssetSource` una ruta que no existe
- **THEN** `get` devuelve `None`

### Requirement: SPA serving with fallback
El servidor SHALL servir el SPA desde el `AssetSource` activo: responde el recurso pedido si existe, y para **rutas desconocidas** responde `index.html` (fallback SPA) con `200` y `Content-Type: text/html`.

#### Scenario: Serve existing asset
- **WHEN** se hace `GET /assets/app.js` de un recurso existente
- **THEN** responde `200` con los bytes del recurso y su MIME

#### Scenario: SPA fallback for unknown route
- **WHEN** se hace `GET /instructor` (ruta de cliente, no presente como fichero)
- **THEN** responde `200` con el `index.html` y `Content-Type: text/html`

### Requirement: Runtime asset resolution
El servidor SHALL elegir el `AssetSource` en runtime con esta precedencia: (1) si `STATIC_DIR` está definido → `DiskAssets(STATIC_DIR)`; (2) si el binario se compiló con la feature `embed` → `EmbeddedAssets`; (3) en otro caso → `DiskAssets("frontend/dist")`.

#### Scenario: STATIC_DIR overrides embedded
- **WHEN** `STATIC_DIR=/data/public` está definido en un binario con `embed`
- **THEN** el servidor sirve desde `/data/public` (no desde los recursos embebidos)

#### Scenario: Embedded is used when no STATIC_DIR
- **WHEN** el binario se compiló con `embed` y no hay `STATIC_DIR`
- **THEN** el servidor sirve el SPA desde los recursos embebidos

### Requirement: Single-binary packaging task
SHALL existir una tarea `just package` que construya el frontend (`pnpm build`) y el binario release del `server` con la feature `embed`; el binario resultante SHALL servir el SPA sin `STATIC_DIR`.

#### Scenario: Package produces runnable binary
- **WHEN** se ejecuta `just package`
- **THEN** se genera `frontend/dist` y el binario release con recursos embebidos

#### Scenario: Smoke test passes
- **WHEN** se arranca el binario empaquetado sin `STATIC_DIR` y se pide `GET /`
- **THEN** responde `200` con HTML del SPA

### Requirement: Closure documentation
El cierre de la fase SHALL incluir `README.md` (build/run/test), `docs/packaging.md` (feature doc), `AGENTS.md` con los comandos verificados, y el archivado del plan maestro (`PLAN-001-ARCHIVED.md`).

#### Scenario: Documentation present
- **WHEN** se revisa el cierre
- **THEN** existen `README.md` con comandos reales, `docs/packaging.md` y `AGENTS.md` actualizado, y `plans/PLAN-001-ARCHIVED.md`
