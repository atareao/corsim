# PLAN-007 — Pulido de fidelidad visual del chasis D30

> Issue: [#27](https://github.com/atareao/corsim/issues/27) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Change OpenSpec: `openspec/changes/visual-fidelity/` · Rama: `feature/visual-fidelity` · Base: `development`

## Contexto

- Fases 1–10 completadas. Ahora: **fidelidad visual** contra las fotos reales en `docs/referencia/` (criterio de aceptación del épico).
- Auditoría render-vs-foto (issue #27) con capturas reales del build. Hallazgos priorizados P0–P4.
- **P0 (bug)**: el panel de terapia (DEA/Manual/Marcap) tiene **altura 0** (`therapy-area`/`tabpanel`) → contenido invisible.
- Método de verificación: **arnés de capturas** (`playwright-core` + `chrome-headless-shell`) que renderiza cada estado y se compara con la foto.

## Objetivo

Replicar el equipo hasta coincidir: carcasa/marco y marca, monitorización base (columna de etiquetas + trazas con eje común + límites), y paneles DEA/Manual/Marcap fieles. Sin cambios de contrato de API.

## Mapa arquitectónico

- **P0 layout**: `Chassis`/`MonitorPage` (contenedor flex; `waveforms-area` usa `display: contents` en apaisado) + `TherapyArea`. Dar a la terapia, cuando `open`, una franja inferior (~40 %, `minHeight`), y `flex: 1 1 0; minHeight: 0` a las trazas para ceder espacio. Conservar la orientación vertical.
- **P1 carcasa/marca/replica**: `Chassis` (bisel/marco con token geométrico), `StatusBar`, marca `mindray`/`BeneHeart D30` sobre el bisel; `replica-toggle` oculta afordancias de app (pill instructor, fullscreen).
- **P2 monitorización**: `WaveformCanvas` (label/numérico, `Plet`/`Resp Autom II`, límites/barras a la derecha), eje temporal común; `StatusBar` (temporizador + banner central + mute); tokens de color (fondo casi negro).
- **P3 paneles**: `TherapyTabs` (panel azul inset + cabecera), `DeaPanel` (torso/parches + prompt + energía/desc + fármacos), `ManualPanel` (gauge CPM + ciclo + energía −/+/Carga + impedancia + Activar sinc.), `PacerPanel` (Modo fijo/deman + Frec ppm + Salida mA).
- **Arnés**: `frontend/tools/screenshots.mjs` + dev dep `playwright-core`; receta `just shots`; salida `frontend/screenshots/` (gitignored).

## Tareas

Ver `openspec/changes/visual-fidelity/tasks.md`:
0. Arnés de capturas (dev tool).
1. P0 — panel de terapia visible (TDD).
2. P1 — carcasa/marco y marca + modo réplica.
3. P2 — monitorización base.
4. P3 — paneles DEA/Manual/Marcap.
5. Cierre (docs + `openspec archive`).

## Flujo SDD + TDD

1. Issue #27 (punto de entrada) — hecho.
2. Change OpenSpec `visual-fidelity` (proposal + delta `ui-chassis` + tasks) — hecho; aprobación del usuario (P0→P3 en un PR).
3. TDD por tarea + **verificación por capturas** contra `docs/referencia/`.
4. Puertas: `pnpm typecheck/lint/test/build`; `just check`.
5. `docs/visual-fidelity.md`; PR a `development`; `openspec archive visual-fidelity`.

## Verificación y convenciones

- Frontend: `pnpm typecheck`, `pnpm lint` (0 warnings), `pnpm test`, `pnpm build`; `just check`.
- Gitflow + gitmoji; rama `feature/visual-fidelity`; PR vía `gh`; nunca commit directo a `main`/`development`.
- Coordinador no escribe código: delega en `frontend-dev` y audita con `@react-reviewer`.
