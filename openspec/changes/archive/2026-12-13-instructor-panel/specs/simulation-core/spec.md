# Spec Delta: simulation-core

## ADDED Requirements

### Requirement: Configurable impedance
El motor Manual SHALL exponer la impedancia del paciente como un valor **configurable** (por defecto 51 Ω) dentro del rango válido 0..=300 Ω, y SHALL rechazar valores fuera de rango sin modificar el estado. El valor `0` representa circuito abierto (mal contacto).

#### Scenario: Set valid impedance
- **WHEN** se llama a `set_impedance(250)` en el motor Manual
- **THEN** el estado pasa a `impedance_ohm == 250`

#### Scenario: Reject out-of-range impedance
- **WHEN** se llama a `set_impedance(400)`
- **THEN** devuelve error y `impedance_ohm` conserva el valor anterior

#### Scenario: Default impedance
- **WHEN** se crea un motor Manual nuevo
- **THEN** `impedance_ohm == 51`
