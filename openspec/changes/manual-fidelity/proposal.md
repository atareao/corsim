# Proposal

## Why

El simulador debe ser una **réplica fiel** del monitor BeneHeart D30/D20 (criterio de aceptación del épico #1). Tras incorporar a `docs/` el **manual oficial** (`docs/manual.pdf`, *Operator's Manual* rev. 2.0) y **fotos de todos los menús reales** (`docs/imagenes-menu.pdf`), una auditoría contra el simulador (issue #31) reveló desviaciones en la escalera de energía, las energías por defecto, el marcapasos, las categorías de paciente, los prompts de voz del DEA y la composición de los menús.

## What Changes

- **Caso 1 — Escalera de energía**: adoptar `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}` J (máx 360 J); quitar 2,3,5,7.
- **Caso 2 — Energía por defecto**: por categoría/modo — Adulto 200 J, Pediátrico 100 J, SYNC Adulto 120 J, SYNC Ped 25 J.
- **Caso 3 — Modo marcap**: por defecto **Demanda** (hoy `Fijo`).
- **Caso 4 — Marcap**: rate 30–210 ppm, output 0–200 mA, paso 5 mA.
- **Caso 5 — Neonate**: añadir la tercera categoría de paciente.
- **Caso 6 — Prompts DEA**: adoptar los 8 mensajes del manual §5.7 (ES).
- **Caso 7 — Menús**: replicar el Menú principal y el Registro Rescate según fotos `menu-06`/`menu-05`.
- **Material de referencia**: el manual y las fotos tienen copyright de Mindray y **no se versionan** (`.gitignore`); los valores y etiquetas oficiales se transcriben a `docs/manual-fidelity.md`.

## Capabilities

### Modified Capabilities

- `simulation-core`: escalera de energía, energía por defecto por categoría, modo/rangos del marcapasos, prompts de voz del DEA y categoría Neonate.
- `ui-chassis`: selector de perfil con tres categorías, control de energía y panel del marcapasos alineados al manual, y los paneles de Menú principal y Registro Rescate.

## Impact

- `backend/crates/sim-core/src/lib.rs`, `backend/crates/protocol/src/lib.rs`.
- `frontend/src/components/PhysicalPanel/energySteps.ts`, `frontend/src/components/ManualPanel/ManualPanel.tsx`, `frontend/src/components/PacerPanel/PacerPanel.tsx`, `frontend/src/components/DeaPanel/DeaPanel.tsx`, `frontend/src/components/StatusBar/PatientProfile.tsx`, `frontend/src/components/QuickActions/QuickActions.tsx` (+ componentes de menú nuevos), `frontend/src/theme/tokens.ts`.
- `frontend/tools/screenshots.mjs` (capturas de menús), `docs/manual-fidelity.md`, `.gitignore`.

## Non-Goals

- Cambios de contrato de API (endpoints/DTO) más allá de añadir el modo del marcapasos y la categoría Neonate.
- Representación fotorrealista/3D de accesorios.
- Funciones del equipo no presentes en el simulador (12 derivaciones, NIBP, CO2, impresión real): sus ítems de menú quedan como UI no operativa.
- Empaquetado/instaladores.
