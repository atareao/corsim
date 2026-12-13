# ui-chassis Specification

## Purpose
TBD - created by archiving change ui-chassis. Update Purpose after archive.

## Requirements

### Requirement: Equipment composition
The UI SHALL render the device as a chassis that splits its surface into a touchscreen area of roughly 75% width on the left and a physical-button column of roughly 25% width on the right, both inside a shared bezel and body.

#### Scenario: Split layout
- **WHEN** se monta la ruta `/`
- **THEN** el chasis contiene un área de pantalla táctil (~75%) y una columna de botonería física (~25%), con el cuerpo y el bezel alrededor

### Requirement: Device branding
The chassis SHALL show the `mindray` wordmark at the top-left and the `BeneHeart D30` label at the top-right.

#### Scenario: Branding visible
- **WHEN** el equipo está renderizado
- **THEN** son visibles el texto `mindray` (arriba-izquierda) y `BeneHeart D30` (arriba-derecha)

### Requirement: Power state
The monitor SHALL start powered off and SHALL toggle to a powered-on state, and back, when the physical Power button is pressed.

#### Scenario: Turn on
- **WHEN** se pulsa el botón Power con el equipo apagado
- **THEN** el equipo pasa a encendido y muestra la UI de monitorización

#### Scenario: Turn off
- **WHEN** se pulsa el botón Power con el equipo encendido
- **THEN** el equipo pasa a apagado y la pantalla táctil queda en negro sin la barra de estado

### Requirement: Top status bar
While the device is powered on, the chassis SHALL always display a top status bar containing the patient profile, the resuscitation timer, the signal source and gain, a central alert area, and the clock.

#### Scenario: Status bar always visible
- **WHEN** el equipo está encendido, en cualquier modo de terapia
- **THEN** la barra de estado superior está visible con perfil de paciente, temporizador, fuente de señal/gain, área de alerta y reloj

### Requirement: Resuscitation timer
The resuscitation timer SHALL start at `00:00` when the device is powered on and SHALL increment while the device stays on, in `mm:ss` format.

#### Scenario: Timer starts on power-on
- **WHEN** el equipo se enciende
- **THEN** el temporizador arranca en `00:00` y avanza

#### Scenario: Timer resets on power cycle
- **WHEN** el equipo se apaga y se vuelve a encender
- **THEN** el temporizador vuelve a `00:00`

### Requirement: Patient profile selector
The status bar SHALL display the active patient profile as `Adulto` or `Pediátrico`, and the profile SHALL be switchable.

#### Scenario: Default profile
- **WHEN** el equipo se enciende
- **THEN** el perfil mostrado es `Adulto`

### Requirement: Signal source and gain indicator
The status bar SHALL derive its source/gain label from the room state, showing `Elect`, `Parche` or `Palas` together with the `x2` gain.

#### Scenario: Source follows room state
- **WHEN** el estado de la sala indica un accesorio `Elect`/`Parche`/`Palas`
- **THEN** la barra de estado muestra la etiqueta correspondiente (`Elect`/`Parche`/`Palas`) junto a `x2`

### Requirement: Alert banner
The status bar SHALL render a central alert area that is neutral by default and SHALL display a critical alert, styled in red, when a critical alert message is active.

#### Scenario: Critical alert
- **WHEN** hay activa una alerta crítica (p. ej. `Alarm desac`)
- **THEN** el área central muestra el texto de la alerta con estilo crítico (rojo)

#### Scenario: Neutral by default
- **WHEN** no hay ninguna alerta activa
- **THEN** el área central muestra el estado informativo neutro del equipo

### Requirement: Physical button column
The chassis SHALL always show a fixed physical-button column containing, top to bottom, Power, Energy `−`/`+`, Charge (yellow), Shock (orange, with a ⚡ icon), AED, and a navigation dial.

#### Scenario: Buttons present when on
- **WHEN** el equipo está encendido
- **THEN** son visibles Power, `−`, `+`, `Charge`, `Shock`, `AED` y el dial

### Requirement: Energy control
The physical `−`/`+` buttons SHALL adjust the selected manual energy within the allowed range, and the energy SHALL be reflected in the therapy area.

#### Scenario: Increase energy
- **WHEN** se pulsa `+` estando por debajo del máximo
- **THEN** la energía seleccionada sube al siguiente valor permitido

#### Scenario: Clamp at bounds
- **WHEN** se pulsa `+` (o `−`) en el valor máximo (o mínimo)
- **THEN** la energía no cambia

### Requirement: Charge and shock visual states
The Charge button SHALL display a charging/ready state and the Shock button SHALL flash when the device is armed, based on the room charge state received from the server.

#### Scenario: Armed flashing
- **WHEN** el `chargeState` de la sala pasa a armado/listo
- **THEN** el botón Shock parpadea y el botón Charge muestra el estado de carga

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

### Requirement: Quick actions
The chassis SHALL show the bottom quick actions `Rest. alarma`, `Congelar`, `Registro Rescate`, `Imprimir`, `Menú princip` and `Función Desfib/Marcap`.

#### Scenario: Actions visible
- **WHEN** el equipo está encendido
- **THEN** las seis acciones rápidas son visibles y etiquetadas en español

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

### Requirement: Realtime subscription
The monitor SHALL subscribe to the room stream via `EventSource` at `GET /api/session/{id}/stream?role=monitor` and SHALL reduce the `state`, `wave`, `log` and `error` events into its UI state.

#### Scenario: State applied
- **WHEN** llega un evento `state` por SSE
- **THEN** la UI refleja el `RoomState` recibido (energía, accesorio, chargeState, ritmo)

#### Scenario: Wave buffered
- **WHEN** llegan eventos `wave` con muestras ECG
- **THEN** las muestras se acumulan en un buffer de onda consultable por el canvas

### Requirement: Command dispatch
The monitor SHALL send user commands to `POST /api/session/{id}/command` with the `role` and the `ClientCommand` body.

#### Scenario: Command posted
- **WHEN** el usuario cambia la energía seleccionada
- **THEN** la UI hace `POST /api/session/{id}/command` con `{ role: "monitor", command: { type: "setEnergy", joules: … } }`

### Requirement: Connection state handling
The client SHALL reflect the stream connection state (connecting/open/error) and SHALL recover automatically on reconnect without losing the chassis layout.

#### Scenario: Error surfaced
- **WHEN** la conexión SSE falla
- **THEN** la UI muestra un indicador de conexión degradada y `EventSource` reintenta según su comportamiento por defecto

### Requirement: Single design-token source
All chassis colors, typography, spacing and radii SHALL come from the single shared module `frontend/src/theme/tokens.ts`; components SHALL NOT hardcode palette values. **Extended**: new therapy panels also use tokens (no new literals).

#### Scenario: Tokens reused
- **WHEN** un componente del chasis necesita un color o un tamaño
- **THEN** lo toma de `tokens.ts` en lugar de literales sueltos

#### Scenario: Therapy panels use tokens
- **WHEN** `DeaPanel`/`ManualPanel`/`PacerPanel` necesitan color
- **THEN** importan de `tokens.ts`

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
