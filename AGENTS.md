# AGENTS.md — corsim (BeneHeart D30 simulator)

## What this repo is
- Interactive web simulator of the Mindray BeneHeart D30 defibrillator monitor for CPR training (tactile/screen). Not a medical device; training use only.
- **Proyecto completo**: backend (Rust workspace: sim-core, protocol, store, server) y frontend (Vite+React+antd); Fases 1–10 completadas. Runner de tareas (`just`), CI y documentación (`docs/`) hechos. Empaquetado en binario único (`just package`).
- GitHub: https://github.com/atareao/corsim (público). Gitflow: ramas base `main` y `development`; features desde `development`. Issue de la épica: #1.

## Comandos
- Backend (desde `backend/`): `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`, `cargo build`.
- Frontend (desde `frontend/`): `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- En la raíz: `just check` (todo), `just --list`.
- **Binario único** (raíz): `just package` (build SPA + binario release con assets embebidos), `just package-smoke` (empaqueta y verifica `GET /` sin `STATIC_DIR`). Ejecutar: `CORSIM_DB=<ruta> PORT=3000 ./backend/target/release/server`.
- Variables: `PORT` (3000), `CORSIM_DB` (`corsim.db`), `STATIC_DIR` (opcional; override de los assets embebidos).

Nota: `just` disponible; CI en `.github/workflows/ci.yml` (jobs `backend`, `frontend`, `package`).

## Source of truth (product requirements)
- `docs/ayuda de gemini ia DF.docx` — primary PRD (functional spec, Spanish). Read this before implementing any feature.
- `docs/APP Monitor DF.pptx` — screen/layout reference (9 slides: power-off hardware, paddles, ECG menu, DEA mode, patches, Manual mode, Pacer mode).
- If code and docs diverge later, trust executable code/config; update this file and `docs/` to match.

## Material externo reutilizable (fuera del repo)
Todo el material extendido vive en `/home/lorenzo/Descargas/doc/` (NO en el repo; no comitear):
- `manual.pdf` — manual completo del monitor (fuente para conectar todo: conectividad, comandos, protocolo).
- `manual.txt` — texto plano del manual (`pdftotext -layout`), 14581 líneas. Buscar con `rg` sobre este fichero en vez del PDF.
- `monitor.pptx` — presentación con más imágenes del monitor.
- `monitor_images/` — 7 imágenes (image1..7.png) extraídas del pptx (`ppt/media/*`).
Reutilizar estas imágenes/textos para QA visual (#42), spec de firmware (#40) y fidelidad.

## Intended stack (user-mandated, do not substitute)
- **Backend:** Rust + Axum (0.8.9). 
- **Frontend:** React + Ant Design (antd) (6.7.3). TypeScript (5.9.3).
- Use pinned stable versions of dependencies/tools at scaffold time; pin via lockfiles (`Cargo.lock`, package lock) once created.

## Domain model (from PRD — keep behavior consistent)
- **Layout:** left ~75% touchscreen (traces top, therapy/menu panels bottom); right ~25% fixed physical-button panel (always visible): Power, Energy −/+, Charge (yellow), Shock (orange, flashes when armed), AED, navigation dial. Optional external paddles (apex/sternum) with shock buttons.
- **Top status bar (always visible when on):** patient profile (Adult/Pediatric), resuscitation timer (starts on power-on), signal source/gain (`Elect`/`Parche`/`Palas`, `x2`), central alert banner (info or red critical, e.g. alarms silenced), battery/network/clock.
- **Base monitoring view:** real-time traces + numeric vitals — ECG (green, HR ppm, alarm limits 120/50), SpO2/pleth (cyan, 90–100%), Resp (yellow, rpm, limits 30/8). Bottom quick actions: Rest. alarma, Congelar, Registro Rescate, Imprimir, Menú princip, Función Desfib/Marcap.
- **Therapy modes (bottom panel tabs, closable with X):** `DEA` (AED) — pad placement graphic, guided voice/text states (connect pads → analyzing → shock advised/no shock → press shock), energy/shock counter, CPR event bar (Adrenalina 1mg, Amiodarona 300mg, Atropina, Resumen de rescate, volume, Menú principal). `Manual` — CPR feedback (cpm gauge, target 100–120, 2:00 cycle timer), energy selector synced with physical −/+ and Charge, impedance indicator (e.g. 51Ω), Sync cardioversion toggle (marks R waves). `Marcap` (pacer) — fixed/demand mode, ECG-electrodes warning, rate (ppm, default 70) and output (mA, default 30) with −/+, Bloq. pant., Rest. alarma.
- **Clinical logic constraints:** Manual shock via paddles requires both paddle buttons when therapy source is `Palas` (front Shock button blocked). Charge produces ascending tone and visual ready state; Shock flashes when armed. Sync mode annotates ECG R waves.
- **Instructor/simulation control (required):** hidden panel or separate control surface to change rhythm live (Sinusal, VF, VT, Asystole, PEA), simulate accessory connect/disconnect and bad impedance, and export a rescue summary timeline (power-on, drugs, intubation, each shock with joules+mode).

## Fidelidad visual (CRÍTICO)
- La UI debe ser una **réplica fiel** del monitor Mindray BeneHeart D30, no una interpretación. UX profesional. Cada pantalla se compara contra las fotos reales del equipo hasta coincidir (composición, proporciones, colores, tipografía, textos).
- Fotos de referencia persistidas en `docs/referencia/` (extraídas de `docs/APP Monitor DF.pptx`): `01-apagado-botoneria.png`, `02-palas-manuales.png`, `03-monitorizacion-base.png`, `04-modo-dea.png`, `05-modo-manual.png`, `06-modo-marcap.png`, `07-parches-europads.png`. Son el criterio de aceptación visual.
- Composición: pantalla táctil ~75% (izquierda) + botonería física ~25% (derecha, apilada: Power, −/+, Charge amarillo, Shock naranja ⚡, AED, dial). Marca `mindray` arriba-izq y `BeneHeart D30` arriba-der de la carcasa.
- Tokens de diseño (paleta/tipografía/espaciados) en un único módulo compartido. Etiquetas y textos en español idénticos a las fotos y al PRD. Trazados SIEMPRE en `<canvas>` (uPlot), nunca SVG.

## Repo conventions / expected layout (when scaffolding)
- Keep backend and frontend as clearly separated top-level units (e.g. `backend/` Rust crate/workspace, `frontend/` React app) unless a justified alternative is documented here.
- Prefer real-time-friendly API design for simulation state (rhythm changes, charge/shock events, vitals) — document the chosen transport (SSE/WebSocket/polling) in this file once decided.
- Medical/training UI labels are Spanish and must match the device terminology from the PRD (e.g. `Desfib/Marcap`, `Selecc energía`, `Frec marcap`).

## Working rules for this repo
- Read `docs/ayuda de gemini ia DF.docx` content (extract text) before changing clinical flows; the PPT is visual reference only.
- No existing OpenSpec changes/specs yet; follow the global SDD+TDD workflow from `~/.config/opencode/AGENTS.md` when creating features.
- Do not add generic boilerplate or invented commands to this file; update with verified commands once the project is scaffolded.
