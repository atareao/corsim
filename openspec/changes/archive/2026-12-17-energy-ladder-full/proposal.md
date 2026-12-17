# Proposal: energy-ladder-full

## Intent
Seguir siempre el manual del D30 como fuente de verdad. La escalera de energía externa
del manual es completa: `1,2,3,4,5,6,7,8,9,10,15,20,25,30,50,70,100,120,150,170,200,300,360 J`
(23 escalones). El backend actual tiene solo la escalera abreviada de 14 (falta 1–10 J).

## Scope
- `sim-core`: `ENERGY_LADDER` pasa de 14 a 23 elementos (añade 1–10).
- `protocol`: `EnergyLadder.values` pasa de `[u16; 14]` a `[u16; 23]`; regenerar bindings TS.
- `frontend`: `energySteps.ts` (`ENERGY_STEPS`) se alinea a los 23 escalones.
- Tests (backend + frontend) se actualizan a la nueva escalera.
- Documentación (`docs/firmware-integration.md` GAP se cierra; nota en AGENTS.md/PRD si aplica).

## Non-goals
- No cambia la lógica de carga/disparo, solo los valores válidos de la escalera.
- No toca其他 clinical logic (ritmos, terapia, alarmas).

## Impact
- El selector Manual y la botonería física mostrarán más escalones (1–10 J).
- `setEnergy`/`setManualEnergy` aceptan los nuevos valores.
- Impacto en tests existentes que asumen 14 escalones.

## Acceptance
- `ENERGY_LADDER.len() == 23` y contiene 1..10 más la escalera anterior.
- `EnergyLadder::standard()` derivada de sim-core (compile-time check).
- Bindings TS regenerados con 23 valores.
- Frontend `ENERGY_STEPS` = 23 valores idénticos.
- `cargo test --workspace` y `pnpm test` verdes.

## Decision log
- Usuario: "sigue siempre el manual" → manual es fuente de verdad permanente.
