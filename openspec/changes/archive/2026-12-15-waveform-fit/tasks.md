# Tasks — waveform-fit

## 0. OpenSpec setup
- [x] 0.1 `openspec new change waveform-fit` ejecutado
- [x] 0.2 `proposal.md`, `specs/ui-chassis/spec.md`, `tasks.md` creados

## 1. RED — Tests que fallan
- [x] 1.1 `useUplot.test.tsx`: test que verifica que la instancia expone `setSize` y que se puede llamar sin recrear
- [x] 1.2 `WaveformCanvas.test.tsx`: test que verifica que `RealWaveformCanvas` usa `ResizeObserver` inyectado, llama `setSize` con el ancho del contenedor y NO recrea la factoría
- [x] 1.3 `WaveformCanvas.test.tsx`: test que verifica que el alto usado = `rowHeightFor(channel)` para cada canal
- [x] 1.4 Ejecutar `pnpm test` y confirmar que fallan por la razón esperada (no por error de compilación)

## 2. GREEN — Implementación mínima
- [x] 2.1 `useUplot.ts`: añadir `setSize?(size: {width:number; height:number}): void` a `UPlotInstanceLike`; implementarlo en `defaultUPlotFactory` (delegar a `uPlot.setSize`); **quitar `width` de las dependencias del efecto de creación** para evitar recrear en resize
- [x] 2.2 `WaveformCanvas.tsx` (`RealWaveformCanvas`): añadir `ResizeObserver` con factory inyectable (`resizeObserverFactory`); en callback, medir `containerRef.current` y llamar `plot.setSize({width, height: rowHeightFor(channel)})`; no pasar `width` fijo a `useUplot` (pasar solo `height` por canal)
- [x] 2.3 Mantener compatibilidad con props/factorías inyectables y tests existentes

## 3. Verificación GREEN
- [x] 3.1 Ejecutar `pnpm test` → todos los tests pasan (incluyendo los nuevos y los existentes)
- [x] 3.2 Ejecutar `pnpm typecheck` → sin errores
- [x] 3.3 Ejecutar `pnpm lint` → sin warnings nuevos

## 4. REFACTOR
- [x] 4.1 Limpieza de código, tipos, imports no usados
- [x] 4.2 Ejecutar `pnpm typecheck && pnpm lint && pnpm test` de nuevo

## 5. Puertas finales
- [x] 5.1 Desde `frontend/`: `pnpm typecheck && pnpm lint && pnpm test`
- [x] 5.2 Desde raíz: `just check` (exit code 0)

## 6. Cierre
- [ ] 6.1 `openspec archive waveform-fit`
- [ ] 6.2 PR a `development` (gitflow)
