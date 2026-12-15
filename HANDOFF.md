# HANDOFF — corsim

## Estado

- **P5 — Fidelidad al manual D30** (energías, marcapasos, categorías de paciente, prompts DEA y menús): **completa y ya en `development`** (PR #32, squash, commit `235f92f`). Issue #31 cerrada. Change archivado; doc `docs/manual-fidelity.md`.
- **P4 — Accesorios físicos externos (palas + parches)**: implementada, auditada, y en **PR #30** → `development` (rama `feature/accessories`). Reintegrado `development` (con P5) para resolver el conflicto; pendiente el merge final.
- P0–P3 (fidelidad visual del chasis) ya en `development` (PR #28).

## Qué se hizo (P4)

- **Palas externas interactivas** (`ExternalPaddles`): dos palas (izq = **Apex**, der = **Esternón**) con botón naranja; semántica «ambos botones» (`Set` + `pointerdown/up/cancel/leave` + teclado) → descarga con ambos; con una, hint «Pulse ambos botones para descargar». Dock visible solo con `accessory === 'Palas'`; el botón frontal `Shock` queda **deshabilitado** con `Palas`.
- **Guía de parches**: `PadPlacementGraphic` extraído de `DeaPanel` a componente reutilizable (panel DEA + dock con `accessory === 'Parche'`), sin copia divergente.
- **Sin cambios de backend/motor** (la regla clínica ya estaba implementada).
- **Arnés**: `just shots` captura 7 PNG (incluye `08-palas`, `09-parches`).
- **Auditoría React**: corregidos cleanup de timer, literales→tokens, `position:relative` del dock, dedupe y tests.

## Verificación

- `just check` verde (backend clippy+tests + frontend) tras reintegrar `development`.

## Pendiente / siguientes pasos

1. Con CI verde, **mergear PR #30** (squash) a `development`; después borrar la rama `feature/accessories` y cerrar la issue #29.
2. (Opcional) Fidelidad absoluta: iconografía/micro-tipografía y representación fotorrealista de palas/parches.

## Contexto útil

- Arnés: `just shots` (server `:3998`, `STATIC_DIR=frontend/dist`); PNG en `frontend/screenshots/` (gitignored). Capturas: `08-palas`, `09-parches`, `12-menu-principal`, `13-registro-rescate`.
- Referencias: `docs/referencia/01..07-*.png` (criterio de aceptación).
- Docs: `docs/accessories.md` (P4), `docs/manual-fidelity.md` (P5).
- Operar palas: `/instructor?session=<id>` → accesorio **Palas** → cargar → pulsar **ambos** botones de pala.
