# waveform-rendering Specification

## Purpose
TBD - created by archiving changes waveforms-vitals + responsive-layout. Update Purpose after archive.

## Requirements

### Requirement: Canvas trace rendering
The UI SHALL render the ECG, SpO2/Plet and Resp traces with uPlot inside `<canvas>` elements, never SVG, driven by the room wave buffer.

#### Scenario: Traces drawn on canvas
- **WHEN** llegan nuevas muestras de onda por el stream
- **THEN** los tres trazados se redibujan dentro de sus `<canvas>` con uPlot

### Requirement: Bounded scrolling window
The renderer SHALL display a fixed time window and SHALL NOT grow memory without limit as samples arrive (reuse the bounded wave buffer).

#### Scenario: Buffer bounded
- **WHEN** el stream lleva mucho tiempo activo
- **THEN** el número de muestras retenidas no supera la ventana configurada

### Requirement: Clinical numerics with alarm limits
The UI SHALL display numeric vitals — HR (ppm, alarm limits 120/50), SpO2 (%, range 90–100) and Resp (rpm, limits 30/8) — and SHALL mark out-of-range values according to their alarm limits.

#### Scenario: HR out of range flagged
- **WHEN** la frecuencia cardiaca supera 120 o baja de 50 ppm
- **THEN** el numérico de HR se muestra en estado de alarma

#### Scenario: Values within range are normal
- **WHEN** los vitales están dentro de sus límites
- **THEN** los numéricos se muestran en estado normal, sin marca de alarma

### Requirement: Trace labels units and gain
Each channel SHALL show its device label, unit and gain (`Elect`/`Parche`/`Palas`, `x2`, `1 mV`) matching the device terminology.

#### Scenario: Labels match device
- **WHEN** se muestra la vista base de monitorización
- **THEN** se ven las etiquetas `ECG`, `SpO2`/`Plet`, `Resp` con sus unidades y la ganancia `x2`/`1 mV`

### Requirement: Flat-line and no-signal handling
The renderer SHALL draw a flat baseline when the rhythm has no organized signal and SHALL indicate absence of measurement for SpO2 when there is no pulse.

#### Scenario: Asystole flat line
- **WHEN** el ritmo es Asistolia
- **THEN** los trazados ECG y Plet se dibujan como línea base plana

### Requirement: Pause on power off
Traces SHALL stop updating and clear when the device is powered off.

#### Scenario: Power off clears traces
- **WHEN** el equipo se apaga
- **THEN** los trazados dejan de actualizarse y la pantalla queda en negro

### Requirement: Responsive waveform resize
Las trazas SHALL adaptarse al tamaño de su contenedor: al cambiar el tamaño del viewport (redimensión de ventana o rotación del dispositivo) el gráfico uPlot y el canvas de overlay SHALL redimensionarse mediante `ResizeObserver` → `setSize()`, sin recrear el gráfico.

#### Scenario: Redimensión adapta el trazado
- **WHEN** cambia el tamaño del contenedor de una traza (p. ej. rotación)
- **THEN** el gráfico uPlot se redimensiona (`setSize`) sin recrearse y las muestras siguen dibujándose

#### Scenario: Canvas de overlay sincronizado
- **WHEN** el contenedor cambia de tamaño
- **THEN** el canvas de overlay (equivalente al `width/height` del dispositivo) se ajusta junto al gráfico
