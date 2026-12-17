# Spec delta: manual (energy ladder)

## MODIFIED Requirement: energy ladder follows the D30 manual

The simulator SHALL use the complete external energy ladder from the D30 operator manual.

### Source of truth
Manual D30 (`/home/lorenzo/Descargas/doc/manual.txt`, sección A.7.1):
```
External defibrillation energy: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360 J
```

### Contracts
- `sim_core::ENERGY_LADDER: &[u16]` = los 23 valores anteriores (const, orden ascendente).
- `protocol::EnergyLadder.values: [u16; 23]` derivada const-indexed de `ENERGY_LADDER`.
- Frontend `ENERGY_STEPS: readonly number[]` = mismos 23 valores.

### Scenarios (BDD)
- **Given** el motor Manual, **when** se ajusta energía a 5 J, **then** `set_energy(5)` es OK y `state.energy_j == 5`.
- **Given** el motor Manual, **when** se ajusta energía a 11 J (fuera de escalera), **then** `set_energy(11)` falla con `EnergyOutOfRange`.
- **Given** el protocol, **when** se llama `EnergyLadder::standard()`, **then** `values` coincide con `sim_core::ENERGY_LADDER` (compila o falla).
- **Given** el frontend, **when** se renderiza el selector Manual, **then** muestra los 23 escalones.

## ADDED Requirement: impedance range per manual
Manual: impedancia externa 25–300 Ω. El backend ya modela impedancia; verificar rango.
