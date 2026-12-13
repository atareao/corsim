# Proposal

## Why

El simulador se usará en **tablets y otros equipos**. Hoy el chasis reproduce el encuadre **4:3 centrado con letterboxing**, que desaprovecha pantalla y **encoge los objetivos táctiles**, justo lo contrario de lo que se necesita en formación con pantalla táctil. La fidelidad que importa es de **lenguaje visual** (composición, proporciones relativas, colores, tipografía y textos), no el marco rígido.

## What Changes

- **Layout responsive que ocupa todo el viewport** por defecto, manteniendo la composición D30 (pantalla táctil + botonería) pero soltando el encuadre 4:3 fijo.
- **Apaisado**: pantalla táctil a la izquierda, botonería a la derecha (proporción con `min`/`max`, sin px fijos).
- **Vertical**: botonería **abajo** (alcance del pulgar) y pantalla táctil arriba.
- **Escalado por viewport** (`clamp`/unidades relativas) y **targets táctiles ≥ 44 px**.
- **Trazados** (`uPlot`): `ResizeObserver` → `plot.setSize()` (host y canvas de overlay) para adaptarse a rotación/redimensión.
- **Touch**: `touch-action: manipulation`, sin doble-tap zoom, `user-select: none` en controles y respeto de `safe-area-inset-*`.
- **Modo réplica** opcional (toggle) para recuperar el chasis 4:3 fiel; por defecto **full-screen**.

## Capabilities

### Modified Capabilities
- `ui-chassis`: el chasis deja de ser un bloque 4:3 fijo y pasa a layout responsive de pantalla completa (apaisado/vertical), con ergonomía táctil y modo réplica opcional.
- `waveform-rendering`: los trazados se redimensionan al cambiar el tamaño del contenedor (rotación/redimensión), no solo en la creación.

## Impact

- `frontend/src/components/Chassis/Chassis.tsx` — layout full-viewport + orientación + modo réplica.
- `frontend/src/components/PhysicalPanel/*` — botonería responsive (derecha/abajo), targets ≥ 44 px.
- `frontend/src/components/WaveformCanvas/WaveformCanvas.tsx` + `waveformUtils.ts` — `ResizeObserver`/`setSize`.
- `frontend/src/pages/MonitorPage.tsx`, `components/TherapyArea/*`, `QuickActions/*` — adaptación a orientación.
- `frontend/src/index.css`, `index.html` — viewport, `overscroll`, safe-area, sin scroll.
- Sin cambios de contrato ni de backend.

## Non-Goals
- Lógica clínica, contrato o backend.
- PWA/instalación (posible follow-up).
