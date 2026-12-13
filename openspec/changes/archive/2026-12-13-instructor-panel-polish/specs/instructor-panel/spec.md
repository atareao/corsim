# Spec Delta: instructor-panel

## ADDED Requirements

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
