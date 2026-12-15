# HANDOFF — corsim

## Estado

- Épica #1 **sin issues abiertas**. Todo lo funcional (P0–P5) más el fix de trazados (#34) está en `development`.
- Fusionados en `development`: PR #28 (P0–P3 fidelidad chasis), #30 (P4 accesorios), #32 (P5 manual-fidelity), #33 (handoff), **#35 (fix trazados waveform-fit, #34)**.

## Último trabajo

- **Fix #34** (PR #35): los trazados uPlot (ECG/Plet/Resp) ahora miden el ancho real del contenedor y se redimensionan sin recrear el plot; alto por canal (`rowHeightFor`). Change OpenSpec `waveform-fit` archivado; doc `docs/waveform-fit.md`; plan `plans/PLAN-010-ARCHIVED.md`.
- Ciclo TDD + auditoría `@react-reviewer` (bloqueante de carrera del `ResizeObserver` detectado y cerrado).

## Verificación

- `just check` EXIT 0 (backend: clippy + 52 protocol / 30 server / 125 sim-core / 9 store; frontend: 47 archivos / 325 tests; typecheck/lint/build OK).

## Pendiente / siguientes pasos

- Nada bloqueante.
- (Opcional) Fidelidad absoluta: iconografía/micro-tipografía fina y representación fotorrealista de palas/parches.

## Contexto útil

- **Ejecutar la app**: `just package` y `CORSIM_DB=<ruta> PORT=3333 ./backend/target/release/server` (SPA embebida). El puerto **3000 está ocupado** en esta máquina.
- **Arnés de capturas**: `just shots` (server `:3998`, `STATIC_DIR=frontend/dist`); PNG en `frontend/screenshots/` (gitignored).
- **Docs de feature**: `docs/waveform-fit.md`, `docs/manual-fidelity.md`, `docs/accessories.md`.
- **OpenSpec**: changes cerrados en `openspec/changes/archive/`; specs vivos en `openspec/specs/`.
- **Plans**: `plans/PLAN-001..010` (los cerrados se renombran a `-ARCHIVED`).
- **Referencias visuales** (criterio de aceptación): `docs/referencia/01..07-*.png`.
## Último trabajo

- **Button-wiring (#37, PLAN-011)**: cableados QuickActions (Rest. alarma/Congelar/Imprimir), MainMenuPanel (7 funcionales, resto disabled real) y dial navegación (wheel/teclado/contextual, sin disparo de carga en terapia). Nuevos comandos backend `setFrozen` y `setAlarmLimits` (validación high>=low, join SSE con límites reales). `just check` EXIT 0 (355 tests frontend). Pendiente: PR a `development` (#37 queda abierto hasta merge).
