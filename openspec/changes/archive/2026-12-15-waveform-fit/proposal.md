# Proposal

## Why

Issue #34: En la vista de monitorización, las formas de onda (ECG/Plet/Resp) **terminan antes del borde derecho** de su fila. El `<canvas>` de uPlot se crea con **ancho fijo 800 px** y nunca se mide ni redimensiona al cambiar el tamaño del contenedor (rotación, resize de ventana). Esto rompe la fidelidad visual del equipo BeneHeart D30 donde las trazas deben ocupar todo el ancho disponible del área táctil.

## What Changes

- **useUplot.ts**: Añadir método `setSize` a `UPlotInstanceLike` y exponerlo desde la instancia real; eliminar la dependencia de `width` en la creación del plot para evitar recreación en cada resize (el ancho se pasa luego vía `setSize`).
- **WaveformCanvas.tsx** (`RealWaveformCanvas`): Usar `ResizeObserver` (factory inyectable `resizeObserverFactory`, igual que `TherapyWaveformCanvas`) para medir el contenedor y llamar `plot.setSize({width, height})` en cada cambio. El alto por canal proviene de `rowHeightFor(channel)` (ya existe, usa tokens de `theme/tokens.ts`).
- **MonitorPage.tsx**: Asegurar que las filas ECG/Plet/Resp no pasan `width` fijo (ya no lo necesitan) y que el contenedor del plot tenga `width: 100%`.

## Capabilities

### Modified Capabilities

- `ui-chassis`: Los trazados de monitorización se ajustan al ancho real de su contenedor y se redimensionan sin recrear el plot (streaming continuo por `setData`).

## Impact

- `frontend/src/hooks/useUplot.ts`
- `frontend/src/components/WaveformCanvas/WaveformCanvas.tsx`
- `frontend/src/components/WaveformCanvas/waveformUtils.ts` (si hace falta exportar tipos)
- Tests existentes en `WaveformCanvas.test.tsx` y `useUplot.test.tsx` deben seguir pasando.

## Non-Goals

- Cambios en el backend o en el protocolo de streaming.
- Cambios en `TherapyWaveformCanvas` (ya funciona correctamente).
- Cambios en la lógica clínica o en los buffers de ondas.
