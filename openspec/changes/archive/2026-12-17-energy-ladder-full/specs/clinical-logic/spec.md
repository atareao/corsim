# clinical-logic — delta: energy-ladder-full

## MODIFIED Requirements

### Requirement: Manual defibrillation with sync
The engine SHALL support manual defibrillation with selectable energy (complete D30 manual ladder: 1,2,3,4,5,6,7,8,9,10,15,20,25,30,50,70,100,120,150,170,200,300,360 J — 23 steps per operator manual section A.7), charge state machine (`Idle` → `Charging` → `Charged` → `Armed` → `Idle` post-shock), simulated impedance (default 51 Ω, external range 25–300 Ω), and a `Sync` boolean. When `Sync` is true, the engine SHALL mark R-waves on the ECG buffer and a shock SHALL only discharge on the next R-wave (cardioversion); when false, shock discharges immediately (defibrillation).

#### Scenario: Manual energy selection within ladder
- **WHEN** se fija energía manual a un valor de la escalera D30 completa (1–360 J, 23 escalones)
- **THEN** el motor la acepta y queda como energía seleccionada

#### Scenario: Energy off ladder rejected
- **WHEN** se fija energía manual a un valor fuera de la escalera (p. ej. 0, 11, 16, 400)
- **THEN** el motor la rechaza con `EnergyOutOfRange`

#### Scenario: Sync mode marks R-waves
- **WHEN** `Sync == true` y ritmo es Sinusal
- **THEN** el buffer ECG incluye marcas de onda R en las posiciones correspondientes

#### Scenario: Synced shock waits for R-wave
- **WHEN** `Sync == true`, energía cargada (`Charged`/`Armed`) y se ordena shock
- **THEN** la descarga se ejecuta en la siguiente onda R (no inmediata)

#### Scenario: Unsynced shock immediate
- **WHEN** `Sync == false`, energía cargada y se ordena shock
- **THEN** la descarga se ejecuta inmediatamente
