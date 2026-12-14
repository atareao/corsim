# HANDOFF — corsim

## Estado

- **P4 — Accesorios físicos externos (palas + parches)**: implementada, auditada y en **PR #30** → `development` (rama `feature/accessories`, pendiente de merge).
- Issue **#29** cerrado por el PR. Change OpenSpec `accessories` **archivado** y delta aplicado a `openspec/specs/ui-chassis/`.
- (Previo) **PR #28 (P0–P3 fidelidad visual)**: ya **mergeado** a `development`.

## Qué se hizo (P4)

- **Palas externas interactivas** (`ExternalPaddles`): dos palas (Apex/Esternón) con botón naranja; semántica «ambos botones» (`Set` + pointer/keyboard) → descarga con ambos; con una, hint «Pulse ambos botones…». Dock visible solo con `accessory === 'Palas'`; el botón frontal queda deshabilitado con `Palas`.
- **Guía de parches**: `PadPlacementGraphic` extraído a componente reutilizable (DEA + dock con `accessory === 'Parche'`).
- **Sin cambios de backend/motor** (la regla clínica ya estaba implementada).
- **Arnés**: `just shots` captura 7 PNG (incluye `08-palas`, `09-parches`).
- **Auditoría React**: corregidos timer, literales→tokens, `position:relative`, dedupe, tests. Falso positivo de hooks descartado.

## Verificación

- `just check` verde (backend clippy+tests + frontend). Frontend: **284 tests**, typecheck/lint 0 warnings.

## Pendiente / siguientes pasos

1. Mergear **PR #30** (squash) a `development` tras CI verde.
2. **Fidelidad absoluta** (opcional): iconografía/micro-tipografía y representación fotorrealista de palas/parches.

## Contexto útil

- Arnés: `just shots` (server `:3998`, `STATIC_DIR=frontend/dist`); PNG en `frontend/screenshots/` (gitignored).
- Referencias: `docs/referencia/01..07-*.png` (criterio de aceptación). Doc de P4: `docs/accessories.md`.
- Operar palas en la app: `/instructor?session=<id>` → accesorio **Palas** → cargar → pulsar **ambos** botones de pala.
