# instructor-panel Specification

## Purpose
TBD - created by archiving change instructor-panel. Update Purpose after archive.

## Requirements

### Requirement: Instructor control surface
El sistema SHALL ofrecer una superficie de control del instructor en la ruta `/instructor`, que se une a la **misma sesión** que el monitor mediante el parámetro `?session=<id>` y opera con rol `instructor`. Si falta el id de sesión, la página SHALL mostrar un estado que permita introducirlo; si la sesión no existe, SHALL mostrar un error sin bloquear la app.

#### Scenario: Instructor joins by URL
- **WHEN** se abre `/instructor?session=<id>` de una sesión existente
- **THEN** la página se suscribe al stream con rol `instructor` y muestra el estado en vivo de esa sesión

#### Scenario: Missing session id
- **WHEN** se abre `/instructor` sin `?session=`
- **THEN** la página muestra un campo/estado para introducir el id (no falla ni queda en blanco)

#### Scenario: Unknown session
- **WHEN** el id de sesión no existe
- **THEN** la página indica el error de conexión sin romperse

### Requirement: Rhythm control
El panel SHALL permitir fijar el ritmo en vivo entre `Sinusal`, `FV`, `TV`, `Asistolia` y `PEA` enviando `SetRhythm` con rol `instructor`, reflejando el ritmo activo del estado recibido.

#### Scenario: Change rhythm
- **WHEN** el instructor selecciona `FV`
- **THEN** se envía `SetRhythm { rhythm: "Fv" }` y, al llegar el `State`, `FV` aparece como ritmo activo

#### Scenario: Active rhythm highlighted
- **WHEN** llega un `State` con un ritmo distinto
- **THEN** la opción correspondiente queda marcada como activa en el panel

### Requirement: Accessory control
El panel SHALL permitir conectar/desconectar la fuente de accesorio entre `Elect`, `Parche` y `Palas` enviando `SetAccessory` con rol `instructor`.

#### Scenario: Change accessory
- **WHEN** el instructor selecciona `Palas`
- **THEN** se envía `SetAccessory { accessory: "Palas" }` y el `State` refleja la nueva fuente

### Requirement: Impedance control
El panel SHALL permitir fijar la **impedancia del paciente** (0..=300 Ω) mediante `SetImpedance` con rol `instructor`, para simular mal contacto/mala impedancia, reflejando el valor en el estado.

#### Scenario: Set bad impedance
- **WHEN** el instructor fija una impedancia fuera del rango normal (p. ej. 250 Ω o 0 Ω = circuito abierto)
- **THEN** se envía `SetImpedance { ohm }` y el estado (`manualState.impedanceOhm`) refleja el valor

#### Scenario: Impedance out of range
- **WHEN** se intenta un valor fuera de 0..=300 Ω
- **THEN** el comando se rechaza y la impedancia no cambia

### Requirement: Rescue event logging
El panel SHALL permitir registrar eventos de rescate (`Adrenalina 1 mg`, `Amiodarona 300 mg`, `Atropina`, `Intubación`) mediante `LogEvent`, y SHALL mostrar el registro de eventos recibido (`LogAppended`).

#### Scenario: Log a drug
- **WHEN** el instructor pulsa `Adrenalina`
- **THEN** se envía `LogEvent { kind: "Adrenalina" }` y el evento aparece en el registro del panel

#### Scenario: Log intubation
- **WHEN** el instructor pulsa `Intubación`
- **THEN** se envía `LogEvent { kind: "Intubacion" }` y se muestra en el registro

### Requirement: Rescue summary export
El panel SHALL mostrar el **resumen de rescate** de la sesión (línea temporal ordenada: encendido, fármacos, intubación y cada descarga con julios y modo) obtenido de `GET /api/sessions/{id}/summary`, y SHALL permitir **descargarlo en JSON y en CSV**.

#### Scenario: Summary shown
- **WHEN** el instructor pide el resumen de una sesión con eventos
- **THEN** el panel muestra la lista de eventos en orden cronológico (con julios/modo en las descargas)

#### Scenario: Download JSON
- **WHEN** el instructor pulsa «Descargar JSON»
- **THEN** se genera un fichero `.json` con el `RescueSummary` completo

#### Scenario: Download CSV
- **WHEN** el instructor pulsa «Descargar CSV»
- **THEN** se genera un fichero `.csv` con una fila por evento (columnas: hora, tipo, detalle)

### Requirement: Shared session link on monitor
El monitor SHALL exponer el id de su sesión y un enlace a `/instructor?session=<id>` para abrir el panel del instructor en la misma sesión.

#### Scenario: Monitor exposes session link
- **WHEN** el monitor tiene una sesión activa
- **THEN** ofrece un enlace (o acción) hacia `/instructor?session=<id>` con el id de esa sesión

### Requirement: Impedance feedback
El panel SHALL mostrar la impedancia fijada por el instructor aunque el estado recibido no incluya `manualState` (monitor fuera del modo Manual), conservando el último valor comandado y señalando que procede de la selección del instructor cuando no hay lectura viva.

#### Scenario: Impedance shown after set outside Manual
- **WHEN** el instructor fija `SetImpedance { ohm: 250 }` y el `State` no incluye `manualState`
- **THEN** el panel muestra `250 Ω` como impedancia fijada

#### Scenario: Live impedance preferred
- **WHEN** llega un `State` con `manualState.impedanceOhm`
- **THEN** el panel muestra ese valor como lectura viva

### Requirement: Accessible control contrast
Los botones del panel SHALL usar estilos derivados de `tokens.ts` con contraste legible sobre el fondo oscuro, sin literales de color fuera de los tokens.

#### Scenario: Controls styled from tokens
- **WHEN** se renderizan los botones de Ritmo/Accesorio/Impedancia/Eventos
- **THEN** sus colores de fondo/texto provienen de `tokens.ts` (sin literales hex/rgb/hsl en el componente)
