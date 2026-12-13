# Tasks — responsive-layout

## 1. Base responsive (TDD)
- [x] 1.1 RED: tests de layout por orientación (apaisado → botonería derecha; vertical → botonería abajo) y de full-viewport (sin 4:3/letterbox).
- [x] 1.2 GREEN: `Chassis` a full-viewport + orientación; `index.css`/`index.html` (viewport, `overscroll-behavior:none`, altura 100%).
- [x] 1.3 REFACTOR: tokens de layout responsive (`clamp`, breakpoints/orientación) en `tokens.ts`.

## 2. Botonería responsive
- [x] 2.1 RED: test de targets ≥ 44 px y dock inferior en vertical.
- [x] 2.2 GREEN: `PhysicalPanel`/`PowerButton` adaptados (derecha/abajo).
- [x] 2.3 REFACTOR: limpieza de literales a tokens.

## 3. Trazados responsive
- [x] 3.1 RED: test con `ResizeObserver` mockeado → `setSize` invocado (sin recrear).
- [x] 3.2 GREEN: `ResizeObserver` en `WaveformCanvas` → `plot.setSize()` + canvas overlay.
- [x] 3.3 REFACTOR: helpers en `waveformUtils`.

## 4. Touch + safe-area
- [x] 4.1 `touch-action: manipulation`, `user-select: none`, sin doble-tap zoom, `env(safe-area-inset-*)`.
- [x] 4.2 Test/`aria` de ergonomía donde aplique.

## 5. Modo réplica opcional
- [x] 5.1 Toggle "réplica" (off por defecto) que restaura el chasis 4:3 centrado.
- [x] 5.2 Test del toggle (ida y vuelta).

## 6. Puertas y cierre
- [x] 6.1 `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 warnings).
- [x] 6.2 Verificación visual (capturas) apaisado/vertical.
- [x] 6.3 `docs/` + archivar change.
