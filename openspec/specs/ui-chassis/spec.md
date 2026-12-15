# ui-chassis Specification

## Purpose
TBD - created by archiving change ui-chassis. Update Purpose after archive.

## Requirements

### Requirement: Equipment composition
La composición SHALL replicar el equipo real: **carcasa/bisel** alrededor de la pantalla táctil (~75 %) con la **columna de botonería física** (~25 %) a la derecha. La UI SHALL llenar todo el viewport sin letterboxing ni scroll. En apaisado, la pantalla táctil va a la izquierda y la botonería a la derecha; en vertical, la botonería se acopla abajo. Cuando el **panel de terapia** está abierto, SHALL ocupar la franja inferior (~40 % de la pantalla) y las trazas SHALL reducirse proporcionalmente (nunca a altura 0).

#### Scenario: Split layout
- **WHEN** se monta la ruta `/`
- **THEN** el chasis contiene un área de pantalla táctil (~75% en apaisado) y una columna de botonería física (~25%), con el cuerpo y el bezel alrededor (composición D30, a pantalla completa)

#### Scenario: Llena la pantalla en apaisado
- **WHEN** el viewport es apaisado
- **THEN** el chasis ocupa todo el viewport con la pantalla táctil a la izquierda y la botonería a la derecha, sin letterboxing 4:3 ni scroll

#### Scenario: Llena la pantalla en vertical
- **WHEN** el viewport es vertical
- **THEN** el chasis ocupa todo el viewport con la botonería abajo y la pantalla táctil arriba, sin scroll

#### Scenario: Panel de terapia ocupa su franja
- **WHEN** el usuario abre el panel de terapia (`Función Desfib/Marcap`)
- **THEN** el panel mide una altura > 0 (franja inferior ~40 %), con su contenido visible, y las trazas se reducen para ceder el espacio

#### Scenario: Sin desbordes por tamaño fijo
- **WHEN** el viewport cambia de tamaño o se rota el dispositivo
- **THEN** los elementos se reescalan sin desbordar el viewport

### Requirement: Device branding
La marca del equipo (`mindray` a la izquierda, `BeneHeart D30` a la derecha) SHALL mostrarse **sobre el bisel/carcasa**, no como barra dentro de la pantalla.

#### Scenario: Branding visible
- **WHEN** el chasis está montado
- **THEN** `mindray` (arriba-izquierda) y `BeneHeart D30` (arriba-derecha) aparecen sobre el bisel (marco) del dispositivo

### Requirement: Power state
The monitor SHALL start powered off and SHALL toggle to a powered-on state, and back, when the physical Power button is pressed.

#### Scenario: Turn on
- **WHEN** se pulsa el botón Power con el equipo apagado
- **THEN** el equipo pasa a encendido y muestra la UI de monitorización

#### Scenario: Turn off
- **WHEN** se pulsa el botón Power con el equipo encendido
- **THEN** el equipo pasa a apagado y la pantalla táctil queda en negro sin la barra de estado

### Requirement: Top status bar
La barra de estado SHALL replicar la del equipo: perfil de paciente, **temporizador de reanimación** destacado, **banner central** (alerta crítica en rojo cuando proceda, con icono de silencio) y batería/reloj a la derecha.

#### Scenario: Status bar always visible
- **WHEN** el equipo está encendido
- **THEN** la barra superior muestra perfil, temporizador, banner central y batería/reloj

#### Scenario: Critical alert
- **WHEN** hay una alerta crítica activa
- **THEN** el banner central se muestra en rojo con el icono de silencio

### Requirement: Resuscitation timer
The resuscitation timer SHALL start at `00:00` when the device is powered on and SHALL increment while the device stays on, in `mm:ss` format.

#### Scenario: Timer starts on power-on
- **WHEN** el equipo se enciende
- **THEN** el temporizador arranca en `00:00` y avanza

#### Scenario: Timer resets on power cycle
- **WHEN** el equipo se apaga y se vuelve a encender
- **THEN** el temporizador vuelve a `00:00`

### Requirement: Patient profile selector
The status bar SHALL display the active patient profile as `Adulto`, `Ped.` or `Neon.`, and the profile SHALL be switchable among the three categories (device `menu-02`).

#### Scenario: Default profile
- **WHEN** el equipo se enciende
- **THEN** el perfil mostrado es `Adulto`

#### Scenario: Three categories
- **WHEN** se abre el selector de perfil
- **THEN** se ofrecen `Adulto`, `Ped.` y `Neon.`

#### Scenario: Changing category updates default energy
- **WHEN** el usuario cambia la categoría de paciente
- **THEN** la energía por defecto se actualiza al valor de esa categoría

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
The physical `−`/`+` buttons SHALL adjust the selected manual energy by stepping through the manual ladder `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}` J, and the energy SHALL be reflected in the therapy area.

#### Scenario: Increase energy
- **WHEN** se pulsa `+` estando por debajo del máximo
- **THEN** la energía seleccionada sube al siguiente escalón del manual

#### Scenario: Clamp at bounds
- **WHEN** se pulsa `+` (o `−`) en el valor máximo (360 J) o mínimo (10 J)
- **THEN** la energía no cambia

### Requirement: Charge and shock visual states
The Charge button SHALL display a charging/ready state and the Shock button SHALL flash when the device is armed, based on the room charge state received from the server.

#### Scenario: Armed flashing
- **WHEN** el `chargeState` de la sala pasa a armado/listo
- **THEN** el botón Shock parpadea y el botón Charge muestra el estado de carga

### Requirement: Therapy mode tabs
El panel de terapia SHALL mostrar sus **pestañas** (DEA/Manual/Marcap, cerrables con `×`) y el **contenido fiel** del modo activo, sobre un panel azul inset con cabecera.

#### Scenario: Switch tab
- **WHEN** el usuario pulsa una pestaña
- **THEN** el contenido cambia al modo seleccionado

#### Scenario: Close panel
- **WHEN** el usuario pulsa `×`
- **THEN** el panel de terapia se oculta y las trazas recuperan su espacio

#### Scenario: DEA panel renders
- **WHEN** el modo es DEA
- **THEN** se muestran el diagrama de colocación de parches, el prompt guiado, el contador energía/desc y la barra de fármacos

#### Scenario: Manual panel renders
- **WHEN** el modo es Manual
- **THEN** se muestran el medidor de CPM, el ciclo RCP, el selector de energía con −/+, la impedancia y el toggle «Activar sinc.»

#### Scenario: Pacer panel renders
- **WHEN** el modo es Marcap
- **THEN** se muestran el selector Modo fijo/demanda, la frecuencia (ppm) y la salida (mA) con −/+

### Requirement: Quick actions
The chassis SHALL show the bottom quick actions `Rest. alarma`, `Congelar`, `Registro Rescate`, `Imprimir`, `Menú princip` and `Función Desfib/Marcap`.

#### Scenario: Actions visible
- **WHEN** el equipo está encendido
- **THEN** las seis acciones rápidas son visibles y etiquetadas en español

### Requirement: Waveform placeholders
The monitoring area SHALL render three labelled `<canvas>` regions — ECG, SpO2/Plet and Resp — that draw the real real-time traces from the room wave buffer and show their numeric vitals. La vista SHALL mostrar las trazas con **eje temporal común**, una **columna izquierda de etiquetas y numéricos** (fuente/ganancia, `ECG ppm`, `Plet %`, `Resp rpm`) y los **límites/barras de alarma** en el borde derecho, sobre fondo casi negro.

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
The `Marcap` tab SHALL render: Fixed/Demand toggle (default **Demanda**), Rate stepper (30–210 ppm), Output stepper (0–200 mA, step 5 mA), ECG-electrodes warning banner when accessory ≠ `Elect`, pacing spikes overlay on ECG trace when active. `Bloq. pant.` and `Rest. alarma` buttons present.

#### Scenario: Pacer spikes on ECG
- **WHEN** Pacer activo, output > threshold
- **THEN** trazado ECG muestra spikes verticales estrechos a la rate programada

#### Scenario: Electrodes warning
- **WHEN** `accessory == "Parche"` y Pacer activo
- **THEN** banner "Electrodos ECG requeridos" visible

#### Scenario: Default mode is Demand
- **WHEN** se abre el modo Marcap
- **THEN** el toggle muestra `Demanda` activo y la frecuencia/salida en 70 ppm / 30 mA

### Requirement: Real alarms from server
The status bar central alert area and per-channel vital indicators SHALL reflect alarms received from the server (`State.alarms` or `Alarm` events), not locally computed. Critical alarms red, warnings amber. Per-channel: HR/SpO2/Resp show alarm icon/color when that channel has active alarm.

#### Scenario: Critical HR alarm in banner
- **WHEN** `State.alarms` incluye `{ channel: "hr", severity: "critical" }`
- **THEN** banner central rojo con mensaje; indicador HR en rojo

#### Scenario: Alarm limits from protocol
- **WHEN** cliente recibe `AlarmLimits` del servidor
- **THEN** UI usa esos límites (no hardcoded) para validación local si aplica

### Requirement: Touch ergonomics
El chasis SHALL be usable on touch devices: interactive controls SHALL be at least 44×44 CSS px, the layout SHALL honor `env(safe-area-inset-*)`, and page scroll, double-tap zoom and text selection on controls SHALL be disabled (`overscroll-behavior: none`, `touch-action: manipulation`, `user-select: none`).

#### Scenario: Objectives táctiles suficientes
- **WHEN** el equipo se usa en una pantalla táctil
- **THEN** los botones operables (Power, −/+, Charge, Shock, AED, dial, acciones rápidas) tienen al menos 44×44 px

#### Scenario: Sin zoom/scroll accidental
- **WHEN** el usuario toca y desliza sobre la UI
- **THEN** no hay zoom por doble-tap, ni scroll de página, ni selección de texto no deseada

#### Scenario: Márgenes seguros (notch)
- **WHEN** el dispositivo tiene recortes/notch
- **THEN** el contenido respeta `safe-area-inset-*` y no queda oculto

### Requirement: Optional replica mode
The chassis SHALL offer an optional "replica" mode that restores the faithful centered device frame and hides the app affordances that do not exist on the real device (instructor link/pill, fullscreen control); it SHALL be off by default (full-screen is the default).

#### Scenario: Réplica opcional
- **WHEN** el usuario activa el modo réplica
- **THEN** el chasis vuelve al encuadre fiel y puede desactivarlo para volver a full-screen

#### Scenario: Replica hides app affordances
- **WHEN** el modo réplica está activado
- **THEN** no se muestran la pill de instructor ni el botón de pantalla completa, y la marca va sobre el bisel

#### Scenario: App affordances available outside replica
- **WHEN** el modo réplica está desactivado
- **THEN** las afordancias de app (instructor, fullscreen) vuelven a ser accesibles

### Requirement: Geometric tokens single source
Las dimensiones geométricas de los componentes del chasis y paneles SHALL provenir de `tokens.ts` (`layout`/`responsive`), sin literales absolutos (`maxWidth`/`minWidth`/`width`/`height`/`minHeight`) incrustados en el JSX.

#### Scenario: Chassis dimensions from tokens
- **WHEN** se renderizan `Chassis`, `StatusBar`, `DeaPanel`, `PacerPanel` e `InstructorPage`
- **THEN** sus dimensiones fijas proceden de `tokens.ts` (sin literales numéricos absolutos en los estilos)

### Requirement: External paddle defibrillation
La UI SHALL representar las **palas externas** (apex/esternón) con un **botón de descarga** en cada una, fieles a `docs/referencia/02-palas-manuales.png`. Cuando la fuente de terapia es `Palas`, SHALL ser posible descargar pulsando **ambos** botones de pala simultáneamente, y el **botón frontal `Shock` SHALL quedar deshabilitado** (la regla la aplica el servidor; la UI la refleja). Cuando la fuente es `Elect` o `Parche`, el botón frontal `Shock` funciona con normalidad.

#### Scenario: Paddles available with paddle source
- **WHEN** la fuente de terapia es `Palas` y el equipo está armado
- **THEN** se muestran las dos palas con sus botones de descarga habilitados, y el botón frontal `Shock` está deshabilitado

#### Scenario: Both paddle buttons required
- **WHEN** la fuente es `Palas` y se pulsa **un solo** botón de pala
- **THEN** no se entrega descarga y se muestra la indicación de pulsar ambos botones

#### Scenario: Both paddle buttons deliver
- **WHEN** la fuente es `Palas` y se pulsan **ambos** botones de pala (descarga entregada por el servidor)
- **THEN** la UI refleja la descarga (estado de carga reiniciado y feedback coherente)

#### Scenario: Front button blocked with paddles
- **WHEN** la fuente es `Palas`
- **THEN** el botón frontal `Shock` no dispara la descarga (deshabilitado)

#### Scenario: Front button works with non-paddle sources
- **WHEN** la fuente es `Elect` o `Parche`
- **THEN** el botón frontal `Shock` dispara la descarga con normalidad

### Requirement: Therapy pads placement
La UI SHALL mostrar una **guía de colocación de parches** (diagrama del torso con la posición de los electrodos de terapia), coherente con `docs/referencia/07-parches-europads.png`, visible cuando la fuente de terapia es `Parche` y en el panel DEA. El diagrama SHALL proceder de un único componente reutilizado (no duplicado) y dibujarse con la iconografía del equipo.

#### Scenario: Pads placement shown
- **WHEN** la fuente de terapia es `Parche` (o el panel DEA está abierto)
- **THEN** se muestra el diagrama de colocación de parches sobre el torso

#### Scenario: Single pads graphic
- **WHEN** se renderiza la guía de parches en distintos contextos
- **THEN** todos usan el mismo componente de diagrama (sin copias divergentes)

### Requirement: Main menu panel
La UI SHALL implementar el panel **Menú principal** con la composición y el contenido de la foto real `menu-06`: una rejilla de botones organizada en columnas (p. ej. `Contraste`, `Bloqueo pant.`, `Gestión paciente`, `Volumen`, `Imprimir`, `Tend. tabular`, `Tend. gráfica`, `Arritmia`, `Eventos`, `Envío energía`, `Ajust.`, `Estadísticas`, `ECG 12 deriv.`, `Contraste alto`, `Salir`), con textos en español y estilos tomados de `tokens.ts`. Los ítems que correspondan a funciones no presentes en el simulador SHALL mostrarse no operativos.

#### Scenario: Principal menu opens
- **WHEN** el usuario pulsa la acción rápida `Menú princip`
- **THEN** se muestra la rejilla de botones del Menú principal replicando la foto `menu-06`

#### Scenario: Non-functional items
- **WHEN** el usuario pulsa un ítem cuya función no está implementada en el simulador
- **THEN** el ítem no ejecuta ninguna acción y permanece visible

### Requirement: Resus record panel
La UI SHALL implementar el modal **Registro Rescate** con la composición de la foto real `menu-05`: parrilla de *Medicina habitual* (`Adrenalina 1 mg`, `Amiodarona 300 mg`, `Lidocaína 100 mg`, `Atropina 1 mg`, `Adenosina 6 mg`, `Dopamina 400 mg`, `Aminofilina 250 mg`, `Naloxona 0,4 mg`), *Medici. tratamiento* (`Inhalación de oxígeno`, `Ventilación`, `Intubación traqueal`, `Soporte para el cuello`, `Control de hemorragia`, `Vendaje`, `Inmovilización`), columna *Histo (hora)* y las acciones `Impresión`, `Registro de constantes vitales` y `Guardar`.

#### Scenario: Resus record opens
- **WHEN** el usuario pulsa la acción rápida `Registro Rescate`
- **THEN** se muestra el modal con la parrilla de fármacos/eventos replicando la foto `menu-05`

### Requirement: DEA voice prompts
El panel DEA SHALL mostrar el mensaje de voz correspondiente al estado del flujo (`DeaState`), según el manual §5.7, en español: «Conecte cable eléctr.» (sin cable), «Aplique parches.» (parches sin colocar), «Analizando. No toque al paciente.», «Descarga recomendada.», «Descarga no recomendada.», «No toque al paciente. Pulse «Shock».», «Descarga aplicada.» y «Carga anulada.».

#### Scenario: Prompt por estado
- **WHEN** el `DeaState` cambia (conectar → aplicar parches → analizar → asesorar → cargar → descargar)
- **THEN** el panel muestra el mensaje correspondiente según el manual §5.7

#### Scenario: Carga anulada
- **WHEN** se cancela la carga
- **THEN** el panel muestra «Carga anulada.»

### Requirement: Waveform plot fits container
El gráfico uPlot de cada canal de monitorización (ECG, Plet, Resp) SHALL medir el **ancho real** de su contenedor y redimensionarse automáticamente al cambiar el tamaño (rotación, resize de ventana) **sin recrear** la instancia uPlot (el streaming sigue por `setData`). El **alto** del plot SHALL respetar la altura de la fila del canal según `rowHeightFor(channel)` (ECG=110, Plet=52, Resp=64, tokens en `theme/tokens.ts`).

#### Scenario: Plot receives container width on mount
- **GIVEN** un `RealWaveformCanvas` montado en un contenedor con ancho real (p. ej. 1200 px)
- **WHEN** se crea la instancia uPlot
- **THEN** el plot se inicializa con el ancho medido del contenedor (no 800 px fijo) y el alto correspondiente al canal

#### Scenario: Plot resizes without recreation on container resize
- **GIVEN** un `RealWaveformCanvas` con plot uPlot ya creado
- **WHEN** el contenedor cambia de tamaño (p. ej. rotación de 1200→800 px)
- **THEN** se llama `plot.setSize({width: 800, height: ...})` exactamente una vez por notificación del `ResizeObserver`
- **AND** la factoría de creación (`uPlotFactory`) **NO** se vuelve a invocar (sin recreación)

#### Scenario: Plot height follows channel row height
- **GIVEN** canales `ecg`, `pleth`, `resp`
- **WHEN** se crea/redimensiona el plot
- **THEN** el alto usado es `rowHeightFor('ecg')` = 110, `rowHeightFor('pleth')` = 52, `rowHeightFor('resp')` = 64 (tokens `layout.waveformRowHeight*`)

#### Scenario: ResizeObserver factory is injectable for tests
- **GIVEN** un test que inyecta `resizeObserverFactory` mock
- **WHEN** se monta el componente
- **THEN** el mock se usa para simular cambios de tamaño y se verifica `setSize` llamado con el tamaño correcto
