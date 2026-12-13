# Tasks — packaging

## 1. Backend: AssetSource + servido SPA (TDD)
- [x] 1.1 RED: tests de `DiskAssets` (`index()`, `get()` con MIME, ruta inexistente → `None`) sobre `tempdir`.
- [x] 1.2 GREEN: módulo `server::assets` con `Asset`, `AssetSource`, `DiskAssets`.
- [x] 1.3 RED: tests del servido SPA (`app_with_assets`) — recurso existente (200 + MIME) y fallback SPA (ruta desconocida → index, `text/html`).
- [x] 1.4 GREEN: reescribir el servido sobre `AssetSource`; conservar `app_with_static` como wrapper compatible.
- [x] 1.5 RED/GREEN: `MemoryAssets` (doble de test) si hace falta para cubrir el fallback sin disco.

## 2. Backend: EmbeddedAssets (feature `embed`)
- [x] 2.1 GREEN: `EmbeddedAssets` con `rust-embed` (`#[folder = "../../../frontend/dist"]`) tras `#[cfg(feature = "embed")]`; `get`/`index` con MIME.
- [x] 2.2 RED/GREEN: test de `EmbeddedAssets` bajo `--features embed` (requiere `frontend/dist`): `index()` no vacío.
- [x] 2.3 GREEN: resolución runtime `assets()` (STATIC_DIR → embed → dist) y `app()`.
- [x] 2.4 Puertas: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (sin feature y `--features embed`).

## 3. Empaquetado + CI
- [x] 3.1 `Cargo.toml` (workspace + server): `rust-embed`, `mime_guess`, feature `embed`.
- [x] 3.2 `justfile`: receta `package` (frontend build + cargo release embed) y `package-smoke`.
- [x] 3.3 CI: job `package` (install pnpm + build frontend + `cargo build --release -p server --features embed` + smoke del binario).

## 4. Documentación y cierre
- [x] 4.1 `README.md`: qué es, requisitos, build, run (dev y binario único), test.
- [x] 4.2 `docs/packaging.md`: feature doc (cómo funciona, cómo habilitar/desplegar, decisiones, follow-ups).
- [x] 4.3 `AGENTS.md`: comandos reales verificados (`just package`, ejecución del binario).
- [x] 4.4 Archivar `plans/PLAN-001.md` → `plans/PLAN-001-ARCHIVED.md`; archivar `plans/PLAN-006.md`; `openspec archive packaging`.
