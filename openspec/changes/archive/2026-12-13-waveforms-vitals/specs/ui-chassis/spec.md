# Spec Delta: ui-chassis

## MODIFIED Requirements

### Requirement: Waveform placeholders
The monitoring area SHALL render three labelled `<canvas>` regions — ECG, SpO2/Plet and Resp — that draw the real real-time traces from the room wave buffer and show their numeric vitals.

#### Scenario: Canvases reserved
- **WHEN** el equipo está encendido en la vista base
- **THEN** hay tres elementos `<canvas>` etiquetados `ECG`, `Plet`/`SpO2` y `Resp`

#### Scenario: Canvases render traces
- **WHEN** el equipo está encendido en la vista base y llegan muestras de onda por el stream
- **THEN** los tres `<canvas>` de `ECG`, `Plet`/`SpO2` y `Resp` dibujan sus trazados en tiempo real (sin SVG)

#### Scenario: Numeric vitals shown
- **WHEN** el equipo está encendido
- **THEN** cada canal muestra su numérico clínico junto a la etiqueta y la unidad
