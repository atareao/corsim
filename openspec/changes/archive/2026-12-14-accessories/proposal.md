# Proposal

## Why

El backend ya implementa la regla clínica de las palas (`clinical-logic` → "Paddles dual-button rule enforced": fuente `Palas` exige **ambos** botones de pala; el botón frontal se ignora → `ShockError::FrontButtonBlockedWithPaddles` / `PaddlesRequireBothButtons`). Pero **la UI no ofrece botones de pala**: hoy el frontend nunca envía `left_paddle`/`right_paddle`, y con fuente `Palas` el único botón frontal queda deshabilitado → **es imposible descargar** en modo palas desde la interfaz. Además, los parches de terapia solo existen como diagrama parcial dentro del panel DEA.

Con esto, los accesorios físicos externos (`docs/referencia/02-palas-manuales.png`, `07-parches-europads.png`) son superficies interactivas y fieles, no solo estado.

## What Changes

- **Palas externas interactivas (apex/esternón)**: representación fiel de las dos palas con su botón de descarga naranja. Con fuente `Palas`, pulsar **ambos** botones descarga; pulsar uno solo no descarga (coherente con la regla del servidor) y se muestra la guía. El botón frontal `Shock` permanece **bloqueado** con fuente `Palas`.
- **Envío de comando de palas**: el frontend pasa a enviar `ClientCommand::Shock { source: 'Palas', front_button: false, left_paddle, right_paddle }` (el comando ya existe en el protocolo).
- **Colocación de parches**: guía/diagrama de colocación de parches EuroPads (torso), visible según la fuente (`Parche`) y en el panel DEA, reutilizando/unificando `PadPlacementGraphic`.

## Capabilities

### New Capabilities
_(ninguna)_

### Modified Capabilities
- `ui-chassis`: se añade la representación interactiva de las palas externas y la guía de colocación de parches, con la regla de doble botón reflejada en la UI.

## Impact

- `frontend/src/components/` — nuevo `AccessoryDock`/palas (o extensión de `Chassis`/`PhysicalPanel`), `ManualPanel`, `DeaPanel` (reutilizar `PadPlacementGraphic`), `StatusBar/SignalSource`.
- `frontend/src/pages/MonitorPage.tsx` — cableado del comando de shock con palas.
- `frontend/src/generated/` (si se regeneran tipos; el comando ya existe).
- `docs/accessories.md`.

## Non-Goals
- Cambios en el motor clínico (la regla ya está implementada y testeada en `sim-core`).
- Modelo 3D/fotorrealista de los accesorios.
- Cambios de contrato de API (el `Shock` con palas ya existe).
