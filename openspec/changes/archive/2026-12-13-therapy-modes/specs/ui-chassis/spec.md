# Spec Delta: ui-chassis

## ADDED Requirements

### Requirement: DEA panel functional
The `DEA` tab SHALL render a functional panel: pad placement graphic (apex/sternum), guided state display (Connect pads → Analyzing → Shock advised/No shock → Press Shock), energy and shock counter, and the RCP event bar (Adrenalina 1 mg, Amiodarona 300 mg, Atropina, Resumen de rescate, Volumen, Menú principal). All labels in Spanish matching device.

#### Scenario: DEA shows pad placement
- **WHEN** pestaña DEA activa
- **THEN** gráfico de parches (ápice/esternón) visible

#### Scenario: DEA state guided flow
- **WHEN** DEA en `Analyzing`
- **THEN** texto "Analizando..." mostrado; tras análisis, "Descarga aconsejada" o "No aconseja descarga"

#### Scenario: RCP event bar actions
- **WHEN** se pulsa `Adrenalina 1 mg`
- **THEN** comando `LogEvent { kind: "adrenaline" }` enviado

### Requirement: Manual panel functional
The `Manual` tab SHALL render: CPM gauge (arco 0–150, zona objetivo 100–120 verde), cycle timer 2:00 regresivo, energy selector synced with physical −/+/Charge, impedance display (e.g., 51 Ω), Sync toggle (marks R-waves on ECG when on), Charge button (ascending tone + Ready visual), Shock button (flashes orange when Armed). Front Shock button disabled when source == `Palas` (paddles rule).

#### Scenario: CPM gauge shows rate
- **WHEN** RCP en curso
- **THEN** gauge muestra cpm actual; zona 100–120 destacada

#### Scenario: Energy selector synced
- **WHEN** usuario pulsa físico `+`/`−`
- **THEN** energía en panel Manual actualiza y viceversa

#### Scenario: Sync marks R-waves
- **WHEN** `Sync == true` y ritmo Sinusal
- **THEN** trazado ECG muestra marcas R (picos verticales)

#### Scenario: Charge tone and Ready
- **WHEN** `Charge` pulsado y `chargeState == Charging`
- **THEN** tono ascendente audible; al llegar `Ready`, visual "LISTO"

#### Scenario: Shock armed flash
- **WHEN** `chargeState == Armed`
- **THEN** botón Shock parpadea naranja

#### Scenario: Paddles rule disables front Shock
- **WHEN** `accessory == "Palas"`
- **THEN** botón Shock frontal deshabilitado; solo botones de palas funcionan

### Requirement: Pacer panel functional
The `Marcap` tab SHALL render: Fixed/Demand toggle, Rate stepper (40–170 ppm), Output stepper (0–200 mA), ECG-electrodes warning banner when accessory ≠ `Elect`, pacing spikes overlay on ECG trace when active. `Bloq. pant.` and `Rest. alarma` buttons present.

#### Scenario: Pacer spikes on ECG
- **WHEN** Pacer activo, output > threshold
- **THEN** trazado ECG muestra spikes verticales estrechos a la rate programada

#### Scenario: Electrodes warning
- **WHEN** `accessory == "Parche"` y Pacer activo
- **THEN** banner "Electrodos ECG requeridos" visible

### Requirement: Real alarms from server
The status bar central alert area and per-channel vital indicators SHALL reflect alarms received from the server (`State.alarms` or `Alarm` events), not locally computed. Critical alarms red, warnings amber. Per-channel: HR/SpO2/Resp show alarm icon/color when that channel has active alarm.

#### Scenario: Critical HR alarm in banner
- **WHEN** `State.alarms` incluye `{ channel: "hr", severity: "critical" }`
- **THEN** banner central rojo con mensaje; indicador HR en rojo

#### Scenario: Alarm limits from protocol
- **WHEN** cliente recibe `AlarmLimits` del servidor
- **THEN** UI usa esos límites (no hardcoded) para validación local si aplica

## MODIFIED Requirements

### Requirement: Therapy mode tabs
The bottom therapy area SHALL present three tabs `DEA`, `Manual` and `Marcap`, selectable, and SHALL be closable via an `X` control that hides the therapy panel. **Extended**: each tab now renders its functional panel (not placeholder).

#### Scenario: Switch tab
- **WHEN** el usuario selecciona la pestaña `Manual`
- **THEN** `Manual` queda activa y las demás inactivas

#### Scenario: Close panel
- **WHEN** el usuario pulsa la `X` del panel de terapia
- **THEN** el panel de terapia se oculta y puede reabrirse con `Función Desfib/Marcap`

#### Scenario: DEA panel renders
- **WHEN** pestaña `DEA` seleccionada
- **THEN** `DeaPanel` montado con gráfico, estados, contador, barra RCP

### Requirement: Single design-token source
All chassis colors, typography, spacing and radii SHALL come from the single shared module `frontend/src/theme/tokens.ts`; components SHALL NOT hardcode palette values. **Extended**: new therapy panels also use tokens (no new literals).

#### Scenario: Tokens reused
- **WHEN** un componente del chasis necesita un color o un tamaño
- **THEN** lo toma de `tokens.ts` en lugar de literales sueltos

#### Scenario: Therapy panels use tokens
- **WHEN** `DeaPanel`/`ManualPanel`/`PacerPanel` necesitan color
- **THEN** importan de `tokens.ts`
