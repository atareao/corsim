# HANDOFF — corsim (BeneHeart D30 simulator)

_Actualizado: 2026-12-13_

## Estado
Fases 1–5 mergeadas en `development`. Fase 6 (trazados uPlot + vitales) **implementada en `feature/waveforms-vitals`** (PR a `development`). CI/`just check` verde.
- Fase 1 scaffold (#2/#3) · Fase 2 sim-core (#4/#5) · Fase 3 store (#6/#7) · Fase 4 server SSE (#8/#9) · Fase 5 UI chasis (#11/#12) · Fase 6 waveforms-vitals (issue #13, change `waveforms-vitals`).

## Specs vivas (openspec/specs/)
- `scaffolding-toolchain` (6) · `simulation-core` (9 + Plet/Resp/vitales) · `persistence-store` (6) · `realtime-server` (11 + señales/vitales) · `ui-chassis` (18, trazados reales) · `waveform-rendering` (nueva).

## Arquitectura
- `backend/` workspace Rust: `sim-core` (puro/determinista; ECG+Plet+Resp+vitales), `protocol` (serde+ts-rs → `frontend/src/generated/`), `store` (sqlx/SQLite), `server` (axum; SSE + POST; `RoomActor` por sala, tick 40 ms / 4 muestras @100 Hz).
- `frontend/` Vite+React 19+antd 6+TS 5.9.3. Chasis (Fase 5) + **trazados uPlot** y **numéricos clínicos** (Fase 6). Rutas `/` y `/instructor` (placeholder).
- `just check` verde; CI en `.github/workflows/ci.yml`. Detalle: `docs/ui-chassis.md`, `docs/waveforms-vitals.md`.

## Comandos
- Backend (desde `backend/`): `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- Raíz: `just check`, `just --list`.

## Tarea pendiente — Fase 7 (modos clínicos)
Implementar la lógica clínica de los modos de terapia sobre el chasis ya montado:
- **DEA**: gráfico de colocación de parches y estados guiados (conectar → analizando → descarga aconsejada/no → pulsar Shock), contador de energía/descargas, barra de eventos RCP (Adrenalina/Amiodarona/Atropina/Resumen/volumen).
- **Manual**: feedback RCP (cpm 100–120, ciclo 2:00), selector de energía sincronizado con −/+ y Charge, impedancia (p. ej. 51 Ω), sincronía de cardioversión (marca ondas R).
- **Marcap**: modo fijo/demanda, aviso de electrodos ECG, frecuencia (70 ppm) y salida (30 mA) con −/+.
- **Alarmas reales de servidor** y **audio de carga** (tono ascendente); exponer los **límites de alarma por protocolo** (hoy duplicados en frontend).
- Flujo: issue propio → `openspec new change` → gate spec → TDD → PR a `development`.

## Convenciones (no negociables)
- SDD (OpenSpec) + TDD estricto con **evidencia RED** por requisito.
- Gitflow + gitmoji; nunca commit directo a `main`/`development` (PR siempre).
- El coordinador NO escribe código: delega en subagentes (`rust-writer`, `frontend-dev`, etc.).
- Fotos de `docs/referencia/` = criterio de aceptación visual.

## Trampas conocidas
- Frontend en **TS 5.9.3** (no 7) por incompatibilidad de `typescript-eslint@8.75` con TS 7.
- ts-rs v12: sin feature `export`; `TS::export` con `Config::from_env()`; `export_to` relativo a `TS_RS_EXPORT_DIR` (`backend/.cargo/config.toml`).
- `store` usa consultas en runtime (`sqlx::query`); `sim-core` sin tokio/axum/sqlx.
- Frontend tests: `setup.ts` NO hace auto-cleanup → `afterEach(cleanup)`. `EventSource` no existe en jsdom → inyectar (`frontend/src/test/fakeEventSource.ts`). **uPlot tampoco funciona en jsdom** → inyectar `mockUPlot` (`frontend/src/test/mockUPlot.ts`).
- Perfusión clínica = `Rhythm::has_pulse()` (solo Sinusal): PEA/FV/TV/Asistolia → Plet/Resp planas y SpO₂/rpm 0.
