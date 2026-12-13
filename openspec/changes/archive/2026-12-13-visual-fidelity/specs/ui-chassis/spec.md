# Spec Delta: ui-chassis

## MODIFIED Requirements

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

### Requirement: Top status bar
La barra de estado SHALL replicar la del equipo: perfil de paciente, **temporizador de reanimación** destacado, **banner central** (alerta crítica en rojo cuando proceda, con icono de silencio) y batería/reloj a la derecha.

#### Scenario: Status bar always visible
- **WHEN** el equipo está encendido
- **THEN** la barra superior muestra perfil, temporizador, banner central y batería/reloj

#### Scenario: Critical alert
- **WHEN** hay una alerta crítica activa
- **THEN** el banner central se muestra en rojo con el icono de silencio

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
