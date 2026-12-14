# Spec Delta: ui-chassis

## ADDED Requirements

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
