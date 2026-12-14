# Accesorios físicos externos (palas y parches)

## Qué es

Representación **fiel e interactiva** de los accesorios físicos externos del BeneHeart D30: las **palas manuales** (apex/esternón) con sus botones de descarga, y la **guía de colocación de parches** (EuroPads). Cierra el issue [#29](https://github.com/atareao/corsim/issues/29) (change OpenSpec `accessories`, `plans/PLAN-008.md`).

Antes de esta feature los accesorios solo existían como estado (`Accessory`) y **no había superficie para los botones de pala** → con fuente `Palas` era imposible descargar desde la interfaz.

## Regla clínica (ya implementada en el backend)

El motor (`sim-core`/`protocol`) **ya cumple** la regla (`openspec/specs/clinical-logic` → *Paddles dual-button rule enforced*): con fuente `Palas`, la descarga exige **ambos** botones de pala y el botón frontal se ignora (`ShockError::FrontButtonBlockedWithPaddles` / `PaddlesRequireBothButtons`). Esta feature **no toca el motor**; solo expone la interacción en la UI.

## Qué cambió

- **`ExternalPaddles`** (`frontend/src/components/ExternalPaddles/`): dock con las dos palas (izquierda=**Apex**, derecha=**Esternón**), cada una con asa, marca `3`, triángulo y **botón de descarga naranja**, según `docs/referencia/02-palas-manuales.png`. Visible **solo con `accessory === 'Palas'`** && encendido.
  - Semántica «ambos botones»: conjunto de botones pulsados (`Set<'left'|'right'>`) gobernado por `pointerdown/up/cancel/leave` y teclado (Space/Enter). Con las **dos** pulsadas **y** `armed` emite `onPaddleShock` **una sola vez**; con una sola, muestra «Pulse ambos botones para descargar».
  - Limitación conocida (documentada en el componente): en web no existe «prensa simultánea real»; el modelo de conjunto es una aproximación de entrenamiento.
- **`PadPlacementGraphic`** (`frontend/src/components/PadPlacementGraphic/`): diagrama de colocación de parches **extraído** de `DeaPanel.tsx` (antes función local) a componente reutilizable. Lo usan tanto el panel **DEA** como el **dock de parches** (`accessory === 'Parche'`), sin copia divergente (mismo `data-testid="dea-pad-graphic"`).
- **`MonitorPage`**: `handlePaddleShock` envía `shock { source:'Palas', frontButton:false, leftPaddle:true, rightPaddle:true }` (comando ya existente). El botón frontal `Shock` permanece **deshabilitado** con fuente `Palas`.
- **`Chassis`**: renderiza el dock de palas y el de parches; ambos fuera del área de trazas/terapia (no alteran el layout de P0–P3).

## Ficheros implicados

- `frontend/src/components/ExternalPaddles/ExternalPaddles.tsx` (+ test).
- `frontend/src/components/PadPlacementGraphic/PadPlacementGraphic.tsx`.
- `frontend/src/components/Chassis/Chassis.tsx`, `frontend/src/components/DeaPanel/DeaPanel.tsx`.
- `frontend/src/pages/MonitorPage.tsx` (+ test de integración).
- `frontend/src/theme/tokens.ts` (tokens `paddle*`).
- `frontend/tools/screenshots.mjs` (estados `08-palas`, `09-parches`).

## Cómo verificarlo

```bash
just shots   # genera 7 PNG en frontend/screenshots/ (incluye 08-palas y 09-parches)
```

Comparar `08-palas.png` con `docs/referencia/02-palas-manuales.png` y `09-parches.png` con `docs/referencia/07-parches-europads.png`.

Para operar las palas en la app: abrir el panel de instructor (`/instructor?session=<id>`), elegir accesorio **Palas**, cargar energía y pulsar **ambos** botones de pala; el frontal debe estar deshabilitado.

## Decisiones

- **Dock de accesorios** en lugar de reutilizar el botón frontal: preserva la fidelidad (dos palas, dos botones) y permite probar la regla de doble botón.
- **Regla de doble botón solo reflejada en la UI**: el motor ya la aplica; el cliente no la revalida (solo evita emitir con una sola pala).
- **`PadPlacementGraphic` como componente único**: cumple el escenario «Single pads graphic» del spec.
- **Sin cambios de contrato de API ni de lógica clínica.**

## Follow-ups

- Representación **fotorrealista/3D** de palas y parches (hoy es una representación plana estilizada).
- Alternativa de accesibilidad para «prensa simultánea» en dispositivos táctiles (p. ej. un control único «descargar» accesible): hoy se documenta la limitación.
