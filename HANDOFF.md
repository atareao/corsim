# HANDOFF — corsim

## Estado

- **P4 — Accesorios físicos externos (palas + parches)** y **P5 — Fidelidad al manual D30**: ambas **completas y en `development`**. Backlog funcional de la épica #1 cerrado.
  - P4: PR #30 fusionado (squash) → `development` (`6840260`); issue #29 cerrada. Change OpenSpec `accessories` archivado; doc `docs/accessories.md`.
  - P5: PR #32 fusionado → `development` (`235f92f`); issue #31 cerrada. Change `manual-fidelity` archivado; doc `docs/manual-fidelity.md`.
- P0–P3 (fidelidad visual del chasis): PR #28 en `development`.

## Qué hay implementado

- **Chasis fiel** al BeneHeart D30 (marca, botonería física, status bar, modos DEA/Manual/Marcap, tokens de diseño).
- **Palas externas interactivas** (`ExternalPaddles`, izquierda=Apex / derecha=Esternón): semántica «ambos botones» (`Set` + pointer/keyboard); con `Palas`, el botón frontal `Shock` queda deshabilitado. Guía de parches (`PadPlacementGraphic`) reutilizada en DEA y dock.
- **Fidelidad de manual (P5)**: escalera de energía de 14 valores, energía por categoría/SYNC, marcapasos (Demanda, 30–210 ppm, 30 mA), 3 categorías de paciente (Adulto/Ped./Neon.), 8 prompts DEA, menú principal y registro de rescate.

## Verificación

- `just check` EXIT 0 (backend: clippy + 52 protocol / 30 server / 125 sim-core / 9 store; frontend: 47 archivos / 319 tests, typecheck/lint/build OK).
- CI de PR #30 y #32 en verde (jobs backend/frontend/package).

## Pendiente / siguientes pasos

- (Opcional) Fidelidad absoluta: iconografía/micro-tipografía fina y representación fotorrealista de palas/parches.

## Contexto útil

- Arnés: `just shots` (server `:3998`, `STATIC_DIR=frontend/dist`); PNG en `frontend/screenshots/` (gitignored): `08-palas`, `09-parches`, `12-menu-principal`, `13-registro-rescate`.
- Referencias visuales (criterio de aceptación): `docs/referencia/01..07-*.png`.
- Ejecutar: `just package` y `CORSIM_DB=<ruta> PORT=3333 ./backend/target/release/server` (SPA embebida).
- Operar palas: `/instructor?session=<id>` → accesorio **Palas** → cargar → pulsar **ambos** botones.
