# PLAN-010 — Ajuste de los trazados al ancho/alto reales del monitor

- Issue: #34 — «Los trazados no alcanzan el borde derecho del monitor (ancho fijo 800px)»
- Rama: `feature/waveform-fit` (base `development`)
- Feature doc (al cerrar): `docs/waveform-fit.md`
- Change OpenSpec: `openspec/changes/waveform-fit/`

## Objetivo
Que el `<canvas>` de uPlot de cada trazado (ECG/Plet/Resp) mida el **ancho real** de su contenedor y se ajuste al redimensionar/rotar, y que su **alto** corresponda a la fila de su canal. Sin recrear el plot por frame (el streaming sigue por `setData`).

## Causa raíz
- `frontend/src/components/WaveformCanvas/WaveformCanvas.tsx:449` → `width = 800` por defecto en `RealWaveformCanvas`.
- `frontend/src/pages/MonitorPage.tsx` no pasa `width` a las filas ECG/Plet/Resp.
- `frontend/src/hooks/useUplot.ts:62-89` crea la instancia una vez con ese ancho; sin `setSize` ni `ResizeObserver`.
- Contenedor fluido: `WaveformCanvas.tsx:354` (`width: '100%'`).
- Efecto secundario: `height = 120` fijo para las 3 filas (Plet=52, Resp=64).

## Alcance
- Medir el contenedor (`ResizeObserver`) en `RealWaveformCanvas` y pasar el ancho real.
- Exponer `setSize` en `useUplot` (`UPlotInstanceLike`) y redimensionar en el observer sin recrear.
- Pasar la altura por canal (`rowHeightFor(channel)`).
- Tests (TDD) que fijen: ancho del plot = ancho del contenedor; resize sin recrear; alto por canal.

## Fuera de alcance
- Backend/motor de simulación.
- Cambios de diseño visual (colores, tokens salvo reutilización).

## Tareas
- [ ] RED: tests que fallan (ancho/alto/redimensión).
- [ ] GREEN: implementación mínima (ResizeObserver + setSize + alto por canal).
- [ ] REFACTOR: limpieza; clippy/typecheck/lint/build.
- [ ] Auditoría `@react-reviewer`.
- [ ] Doc `docs/waveform-fit.md`; archivar change; cerrar issue #34.

## Verificación
- `pnpm typecheck && pnpm lint && pnpm test` (desde `frontend/`).
- `just check` (raíz) EXIT 0.
