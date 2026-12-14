# PLAN-008 — P4: Accesorios físicos externos (palas interactivas + colocación de parches)

- **Issue**: #29 (épico #1)
- **Change OpenSpec**: `accessories` (delta sobre la capability `ui-chassis`)
- **Rama**: `feature/accessories` (desde `development`)
- **Estado**: planificado, pendiente de aprobación de la spec

## Objetivo

Representar de forma **fiel e interactiva** los accesorios físicos externos del BeneHeart D30: las **palas manuales** (apex/esternón) con sus botones de descarga naranja y la **guía de colocación de parches** (EuroPads). Hoy solo se modelan como estado (`Accessory`), sin superficie de UI.

## Contexto técnico (recon)

- El **backend ya implementa la regla clínica** («Paddles dual-button rule enforced» en `specs/clinical-logic`): `ClientCommand::Shock { source, front_button, left_paddle, right_paddle }` existe; el motor devuelve `ShockError::FrontButtonBlockedWithPaddles` / `PaddlesRequireBothButtons`. **No se toca el motor.**
- El frontend **ya bloquea el botón frontal** con fuente `Palas` (`MonitorPage.handleShock` corta si `accessory === 'Palas'`; `PhysicalPanel.shockDisabled`). Se conserva.
- Hueco real: **no hay UI de botones de pala** → con `Palas` es imposible descargar desde la interfaz.
- `PadPlacementGraphic` es hoy una función local dentro de `frontend/src/components/DeaPanel/DeaPanel.tsx` (línea ~138), no reutilizable.

## Alcance

### 1. Palas externas interactivas
- Nuevo componente `frontend/src/components/ExternalPaddles/ExternalPaddles.tsx`: dos palas (izquierda=apex, derecha=esternón) con asa, marca `3`, triángulo y **botón naranja** por pala, fieles a `docs/referencia/02-palas-manuales.png`.
- Visible **solo cuando `accessory === 'Palas'`**, como dock en el `Chassis`, sin alterar el layout de terapia validado (P0–P3).
- Al pulsar **ambos** botones (equipo armado) se emite **una vez** `shock { source:'Palas', frontButton:false, leftPaddle:true, rightPaddle:true }`; con **una sola** pala no se emite y se muestra «Pulse ambos botones para descargar».

### 2. Guía de colocación de parches
- Extraer `PadPlacementGraphic` a `frontend/src/components/PadPlacementGraphic/PadPlacementGraphic.tsx` (conservando `data-testid="dea-pad-graphic"` y `aria-label`).
- `DeaPanel` lo importa (sin cambio de comportamiento) y la **guía con fuente `Parche`** usa el **mismo** componente (un solo diagrama, ref `docs/referencia/07-parches-europads.png`).

## Tareas (TDD)

1. **Palas** — RED: test una sola pala no emite / ambas emiten una vez → GREEN: `ExternalPaddles` + `handlePaddleShock` en `MonitorPage` + dock solo con `Palas` → integración (frontal deshabilitado con `Palas`) → tokens de las palas en `theme/tokens.ts`.
2. **Parches** — RED: guía visible con `Parche` y `DeaPanel` intacto → GREEN: extraer y reutilizar `PadPlacementGraphic` → test de componente único.
3. **Verificación visual** — `just shots` con `Palas` y `Parche`; comparar contra las refs 02 y 07.
4. **Cierre** — puertas verdes (`just check`, `pnpm typecheck/lint/test/build`), auditoría `@react-reviewer`, `docs/accessories.md`, marcar tareas, `openspec archive accessories`, PR a `development` (cierra #29).

## Fuera de alcance

- Modelo 3D/fotorrealista de palas/parches.
- Cambios en `sim-core`/protocolo (el `Shock` con palas ya existe).
- Orientación vertical de la UI.

## Criterio de aceptación

- Fotos `docs/referencia/02-palas-manuales.png` y `07-parches-europads.png`.
- Con `Palas`: un solo botón de pala **no** descarga; ambos **sí**; botón frontal deshabilitado. Con `Elect`/`Parche`: el frontal funciona.
- Puertas verdes sin regresiones.
