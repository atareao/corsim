# Design — accessories (P4)

## Contexto

- El **backend ya cumple la regla clínica**: `clinical-logic` → "Paddles dual-button rule enforced". `ClientCommand::Shock` ya acepta `{ source, front_button, left_paddle, right_paddle }` y el motor devuelve `ShockError::FrontButtonBlockedWithPaddles` / `PaddlesRequireBothButtons`. **No se toca el motor.**
- El frontend ya bloquea el botón frontal con fuente `Palas` (`MonitorPage.handleShock` corta si `accessory === 'Palas'`; `PhysicalPanel.shockDisabled`). **Ese comportamiento se conserva.**
- El hueco es de **UI**: no existe superficie para los botones de pala → con fuente `Palas` es imposible descargar desde la interfaz.
- El diagrama de parches es hoy una función local `PadPlacementGraphic` dentro de `DeaPanel.tsx` (no reutilizable).

## Objetivos

1. Representación fiel e **interactiva** de las palas externas (apex/esternón) con botón de descarga naranja en cada una (ref `02-palas-manuales.png`).
2. Que la **regla de doble botón** sea operable en la UI: pulsar **ambos** botones descarga; uno solo no.
3. **Guía de colocación de parches** reutilizable (ref `07-parches-europads.png`), visible con fuente `Parche` y en el panel DEA, desde **un único componente**.

## Decisiones

### D1. Componente nuevo `ExternalPaddles` (dock de palas)
- Se añade `frontend/src/components/ExternalPaddles/ExternalPaddles.tsx` que dibuja las **dos palas** (izquierda=apex, derecha=esternón) con su asa, marca `3` y triángulo, y un **botón naranja** por pala, siguiendo la composición de la ref 02 (palas acostadas en su cuna, botones hacia el centro).
- Se renderiza **solo cuando `accessory === 'Palas'`**, como un *dock* de accesorios dentro del `Chassis` (franja superior sobre la pantalla, coherente con el equipo real donde las palas descansan sobre la carcasa). En el resto de fuentes no ocupa espacio (no altera el layout validado en P0–P3).
- Colores/tamaños desde `theme/tokens.ts` (requisito `ui-chassis` → "Single design-token source"); se añaden los tokens que falten (p. ej. `paddleBody`, `paddleGrip`, `paddleButton`, geometría del dock).

### D2. Semántica de "ambos botones a la vez"
- El componente mantiene un conjunto de botones **pulsados** (`Set<'left'|'right'>`) gobernado por `pointerdown`/`pointerup`/`pointercancel`/`pointerleave`.
- Cuando el conjunto contiene **las dos** palas **y** el equipo está armado (`chargeState === 'Charged'`) **y** la fuente es `Palas` → se emite **una vez** el shock y se vacía el conjunto.
- Con **una sola** pala pulsada no se emite nada; se muestra la indicación textual «Pulse ambos botones para descargar».
- **Accesibilidad**: cada botón de pala es un `<button>` con `aria-label` («Botón de descarga pala izquierda/derecha»); además se admite teclado (`keydown` espacio/enter sobre el botón enfocado añade/retira del conjunto y aplica la misma regla). Se documenta la limitación de "simultáneo" con teclado.

### D3. Envío del comando (frontend)
- `MonitorPage` añade `handlePaddleShock` que llama a `sendCommand({ type:'shock', source:'Palas', frontButton:false, leftPaddle:true, rightPaddle:true })` con el mismo feedback sonoro/estado que `handleShock` (`playShockBeep` + `stopChargeTone`).
- El comando se pasa a `ExternalPaddles` por prop. **No hay cambios de contrato**: el `Shock` con palas ya existe en `protocol`.

### D4. Extraer `PadPlacementGraphic`
- Se mueve la función local `PadPlacementGraphic` de `DeaPanel.tsx` a `frontend/src/components/PadPlacementGraphic/PadPlacementGraphic.tsx` (export nombrado), conservando `data-testid="dea-pad-graphic"` y `aria-label="Colocación de parches"` para no romper tests existentes.
- `DeaPanel` lo importa (comportamiento idéntico). La nueva **guía de parches** (visible con `accessory === 'Parche'`) usa **el mismo componente** → un solo diagrama (cumple el escenario "Single pads graphic").

## Alternativas descartadas
- **Reutilizar el botón frontal para descargar en modo palas**: contradice la regla clínica (el frontal debe ignorarse).
- **Un único botón "Shock de palas"**: no refleja la fidelidad (dos palas con dos botones) ni permite probar la regla de doble botón.
- **Validar la regla de doble botón solo en cliente**: el motor ya la aplica; el cliente solo debe no emitir con una sola pala y mostrar el estado.

## Riesgos
- **Layout**: el dock de palas no debe alterar la franja de terapia validada en P0–P3. Se renderiza fuera del área de trazas/terapia y solo con fuente `Palas`; se verificará con capturas.
- **"Simultaneidad"**: en web no existe prensa simultánea real; el modelo de conjunto pulsado es una aproximación válida para entrenamiento (documentada).
- **Tests existentes**: extraer `PadPlacementGraphic` no debe cambiar `data-testid`/`aria-label` para no romper `DeaPanel.test.tsx`.

## Fuera de alcance
- Fotorrealismo/3D de palas o parches.
- Cambios en `sim-core`/protocolo.
- Monitorización vertical.
