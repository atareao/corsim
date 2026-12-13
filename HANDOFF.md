# HANDOFF — corsim

## Estado

- **Fidelidad visual del chasis D30 (P0–P3)**: implementada, auditada y en **PR #28** → `development` (rama `feature/visual-fidelity`, pendiente de merge).
- Issue #27 cerrado por el PR. Change OpenSpec `visual-fidelity` **archivado** y delta aplicado a `openspec/specs/ui-chassis/`.

## Qué se hizo (resumen)

- **P0 (bug)**: el panel de terapia (DEA/Manual/Marcap) colapsaba a altura 0 → corregido el reparto flex (franja inferior ~46%).
- **P1**: carcasa con bisel + marca sobre el bisel; modo réplica oculta afordancias de app.
- **P2**: monitorización con `Plet`/`Resp Autom II`, límites/barras de alarma (fuente única del servidor), fondo casi negro, banner central de alerta.
- **P3**: paneles DEA (diagrama parches + barra de fármacos), Manual (gauge CPM + energía −/+/Carga + Activar sinc.), Marcap (Modo Fijo/Demand + Frec/Salida).
- **Auditoría React**: hallazgos ALTA/MEDIA resueltos (fuente única de alarma, live region única, botón Menú principal, SSOT energía, touch targets, tokens).
- **Dev tool**: arnés `frontend/tools/screenshots.mjs` + `just shots` (render vs `docs/referencia/`). Doc: `docs/visual-fidelity.md`.

## Verificación

- `just check` verde (backend clippy+tests + frontend). Frontend: **269 tests**, typecheck/lint 0 warnings.

## Pendiente / siguientes pasos

1. Mergear **PR #28** (squash) a `development`.
2. **P4 (opcional, fuera de alcance)**: representación de accesorios físicos externos (palas `02-palas-manuales.png`, parches).
3. Fidelidad absoluta de iconografía/micro-tipografía si se desea.

## Contexto útil

- Arnés: `just shots` (server `:3998`, `STATIC_DIR=frontend/dist`); PNG en `frontend/screenshots/` (gitignored).
- Referencias: `docs/referencia/01..07-*.png` (criterio de aceptación).
