# Empaquetado en binario único (Fase 10)

Servir la SPA **embebida** en el propio binario del servidor: un único ejecutable que expone la UI + `/api` sin depender de ficheros externos.

- **Issue:** [#24](https://github.com/atareao/corsim/issues/24) · **Plan:** `plans/PLAN-006-ARCHIVED.md` · **Change OpenSpec:** `openspec/changes/packaging/` (archivado en `openspec/specs/packaging/`).

## Qué es

Hasta ahora el `server` servía el SPA desde un directorio en disco (`frontend/dist` o `STATIC_DIR`) usando `tower-http::ServeDir`, lo que exigía dos procesos (build del frontend + servidor) y el directorio presente en runtime. La Fase 10 introduce una **abstracción de assets** (`AssetSource`) con dos implementaciones —disco y **embebida** (vía `rust-embed`)— de modo que el binario release puede distribuirse **solo**, con la SPA dentro.

## Ficheros implicados

- `backend/crates/server/src/assets.rs` — `Asset { bytes, mime }`, trait `AssetSource` (`get`/`index`), `DiskAssets`, `MemoryAssets` (doble de test) y `EmbeddedAssets` (bajo `#[cfg(feature = "embed")]`); `resolve_assets()`.
- `backend/crates/server/src/lib.rs` — `app_with_assets(state, Arc<dyn AssetSource>)` (fallback SPA y MIME), `app_with_static` (wrapper de disco) y `app` (resolución runtime).
- `backend/crates/server/src/main.rs` — arranque con `server::app(state)`.
- `backend/Cargo.toml` / `backend/crates/server/Cargo.toml` — deps `rust-embed` + `mime_guess` y la feature `embed`.
- `justfile` — recetas `package` y `package-smoke`.
- `.github/workflows/ci.yml` — job `Package (single binary)` con smoke test.

## Cómo funciona

- **`AssetSource`** resuelve cada recurso: `get(path) -> Option<Asset>` y `index()` (el `index.html`).
  - `DiskAssets { root }` lee del disco; **rechaza traversal** (`..`, rutas absolutas) filtrando componentes de `Path`.
  - `MemoryAssets` sirve assets en memoria para tests.
  - `EmbeddedAssets` usa `rust-embed` sobre `frontend/dist` en compile-time.
- **Servido SPA** (`app_with_assets`): responde el recurso pedido si existe; para **rutas desconocidas** cae a `index.html` (fallback SPA) con `200` y `Content-Type: text/html`; MIME por `mime_guess`; `404` si no hay `index`.
- **Resolución runtime** (`resolve_assets()`), con esta precedencia:
  1. `STATIC_DIR` definido → `DiskAssets(STATIC_DIR)` (override de desarrollo/despliegue).
  2. si el binario se compiló con la feature **`embed`** → `EmbeddedAssets`.
  3. en otro caso → `DiskAssets("frontend/dist")`.

## Variables / configuración

- `PORT` — puerto de escucha (por defecto `3000`).
- `CORSIM_DB` — ruta del SQLite (por defecto `corsim.db`).
- `STATIC_DIR` — **opcional**; si está definido, el servidor sirve el SPA desde ese directorio (tiene prioridad sobre los assets embebidos).

## Cómo habilitar / desplegar

Dev (dos procesos):
```
cd frontend && pnpm install && pnpm build      # genera frontend/dist
cd backend  && cargo run -p server             # sirve frontend/dist por defecto
```

Binario único:
```
just package        # pnpm build + cargo build --release -p server --features embed
just package-smoke  # empaqueta y arranca el binario SIN STATIC_DIR, comprobando GET /
# o manualmente:
CORSIM_DB=/var/lib/corsim/corsim.db PORT=3000 ./backend/target/release/server
```
El binario resultante (`backend/target/release/server`) sirve la SPA **sin** `STATIC_DIR`.

## Decisiones

- **Embebido tras feature opcional `embed`**: `frontend/dist` está gitignored; embeberlo siempre rompería `cargo test`/`cargo build` en un clon limpio (rust-embed exige el directorio en compile-time). Con la feature, los builds por defecto no lo referencian y `just package`/el job de CI construyen el frontend **antes** del binario.
- **`AssetSource` testeable**: el servido se reescribe sobre el trait, lo que permite testear fallback y MIME con `MemoryAssets`/`tempdir` sin tocar el disco del build.
- **`STATIC_DIR` conservado** como override explícito (útil para servir un build alternativo sin recompilar).

## Follow-ups

- Instaladores multiplataforma / empaquetado `.deb`/imagen (fuera de alcance).
- Compresión de assets embebidos (`rust-embed` feature `compression`) si crece la SPA.
