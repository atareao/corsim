# corsim

Simulador web interactivo del **monitor/desfibrilador Mindray BeneHeart D30** para formación en **RCP** (táctil/pantalla). Incluye monotorización con trazados en vivo, modos de terapia (DEA/Manual/Marcap) y un **panel de instructor** que guía el escenario en tiempo real.

> ⚠️ **No es un producto sanitario.** Uso exclusivo para **entrenamiento**; no debe usarse en situaciones clínicas reales.

## Stack

- **Backend:** Rust + [Axum](https://github.com/tokio-rs/axum) (workspace: `sim-core`, `protocol`, `store`, `server`), SQLite (sqlx).
- **Frontend:** React + TypeScript + Ant Design (Vite), trazados con [uPlot](https://github.com/leeoniya/uPlot) sobre `<canvas>`.
- **Transporte:** SSE (`/api/session/{id}/stream`) + comandos por HTTP.

## Requisitos

- Rust estable (`cargo`, `rustfmt`, `clippy`).
- Node 24 + [pnpm](https://pnpm.io) 12.
- [`just`](https://github.com/casey/just) (runner de tareas).

## Desarrollo

Dos procesos (backend sirve el SPA desde `frontend/dist`):

```bash
# Terminal 1 — frontend (build del SPA)
cd frontend && pnpm install && pnpm build

# Terminal 2 — backend
cd backend && cargo run -p server
# -> http://127.0.0.1:3000
```

Para desarrollo con recarga del frontend: `cd frontend && pnpm dev` (Vite) y el backend en otro puerto.

### Variables de entorno

| Variable   | Por defecto    | Descripción                                        |
|------------|----------------|----------------------------------------------------|
| `PORT`     | `3000`         | Puerto de escucha del servidor                     |
| `CORSIM_DB`| `corsim.db`    | Ruta del fichero SQLite                            |
| `STATIC_DIR`| `frontend/dist`| Directorio del SPA (override; ver empaquetado)     |

## Binario único (empaquetado)

Un solo ejecutable que **embebe** el SPA (no requiere `STATIC_DIR` ni ficheros externos):

```bash
just package        # construye el frontend + el binario release con assets embebidos
just package-smoke  # empaqueta y verifica que el binario sirve la SPA sin STATIC_DIR

# Ejecución
CORSIM_DB=/ruta/corsim.db PORT=3000 ./backend/target/release/server
```

Detalle en [`docs/packaging.md`](docs/packaging.md).

## Tests y calidad

```bash
just check   # backend (clippy + test) + frontend (typecheck + lint + test)

# Por separado
cd backend  && cargo fmt --check && cargo clippy --workspace --all-targets -- -D warnings && cargo test --workspace
cd frontend && pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

CI: `.github/workflows/ci.yml` (jobs `backend`, `frontend`, `package`).

## Estructura

```
backend/    workspace Rust: sim-core · protocol · store · server
frontend/   app Vite + React + TS + antd
docs/       documentación por feature (docs/<feature>.md) y referencia visual
openspec/   specs y changes (SDD)
plans/      planes del proyecto (PLAN-NNN.md)
```

## Documentación

- [`docs/`](docs/) — una página por feature (chasis, trazados, therapy, instructor, responsive, empaquetado…).
- [`AGENTS.md`](AGENTS.md) — convenciones y comandos verificados.
- [`HANDOFF.md`](HANDOFF.md) — relevo de sesión / estado del proyecto.
