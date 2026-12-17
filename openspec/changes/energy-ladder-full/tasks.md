# Tasks: energy-ladder-full

- [x] RED: actualizar tests sim-core `energy_ladder_*` a 23 elementos (1..10 + escalera actual).
- [x] RED: actualizar test protocol `energy_ladder_matches_sim_core_single_source` (array 23).
- [x] GREEN: `ENERGY_LADDER` = 23 valores en sim-core/src/therapy/manual.rs.
- [x] GREEN: `EnergyLadder.values: [u16; 23]` + `standard()` const-indexed en protocol.
- [x] GREEN: regenerar bindings TS (`frontend/src/generated/`).
- [x] GREEN: `energySteps.ts` `ENERGY_STEPS` = 23 valores.
- [x] REFACTOR: docs (`docs/firmware-integration.md` cierra GAP; AGENTS.md si procede).
- [x] Verificar: `cargo test --workspace`, `pnpm test`, `just check`.
- [x] Archive: `openspec archive energy-ladder-full`.
