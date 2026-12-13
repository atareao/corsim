# Design — packaging

## Enfoque
- **`AssetSource` (testeable)**: trait con `get`/`index`. El servido SPA se reescribe sobre él (sustituye el `ServeDir` directo), lo que permite testear fallback y MIME con un doble en memoria (`MemoryAssets`) y con `DiskAssets` sobre un `tempdir`.
- **EmbeddedAssets tras feature `embed`**: `rust-embed` lee `frontend/dist` en compile-time. `frontend/dist` está gitignored → por eso el embebido va tras una **feature opcional**: los builds/tests por defecto (sin `embed`) no referencian el directorio y no fallan en clon limpio.
- **Resolución runtime** (`static_dir()` → `assets()`):
  1. `STATIC_DIR` presente → `DiskAssets(STATIC_DIR)`.
  2. else `cfg(feature="embed")` → `EmbeddedAssets`.
  3. else → `DiskAssets(frontend/dist)`.
- **MIME**: `mime_guess::from_path`.
- **Binario único**: `just package` = `pnpm build` + `cargo build --release -p server --features embed`. El Cargo de `server` añade `rust-embed` y `mime_guess`; `embed` es una feature que activa `rust-embed`.

## Alternativas descartadas
- **Embeber siempre (sin feature)**: rompe `cargo test`/`cargo build` en clon limpio si `frontend/dist` no existe (rust-embed exige el directorio en compile-time).
- **`include_dir!`**: mismo problema del directorio; sin ventaja frente a rust-embed.
- **Dejar solo el modo disco**: no cumple "binario único".

## Riesgos
- Directorio embebido inexistente al compilar con `embed` → documentar que `just package` construye el frontend **antes** del binario; el job de CI lo garantiza.
- Tamaño del binario (assets embebidos): aceptable para una SPA pequeña.
