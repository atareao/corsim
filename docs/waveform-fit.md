# Fix de ajuste de trazados (issue #34)

## Qué es

Corrección del **issue #34**: en la vista de monitorización, los trazados uPlot (ECG, Plet/SpO₂, Resp) terminaban antes del borde derecho de su fila. El `<canvas>` se creaba con **ancho fijo 800 px** y nunca se medía ni redimensionaba al cambiar el tamaño del contenedor (rotación, resize de ventana). Ahora los trazados miden el **ancho real** del contenedor y se redimensionan **sin recrear** el plot (el streaming sigue por `setData`).

Change OpenSpec: `openspec/changes/waveform-fit/` (issue #34, plan `plans/PLAN-010.md`).

## Ficheros implicados

### Implementación
- `frontend/src/hooks/useUplot.ts` — superficie mínima `UPlotInstanceLike.setSize`, factoría por defecto que expone `setSize`, efecto de creación con `initialWidth`, efecto de resize con `sizeRef` guard.
- `frontend/src/components/WaveformCanvas/WaveformCanvas.tsx` — `RealWaveformCanvas`: `ResizeObserver` con `resizeObserverFactory` inyectable, dependencia de `plot` (closure), alto por canal vía `rowHeightFor` (tokens `layout.waveformRowHeight*`).

### Tests
- `frontend/src/components/WaveformCanvas/WaveformCanvas.test.tsx` — tests de RO síncrono en `observe()`, recreación por cambio de label, creación con tokens de alto.
- `frontend/src/hooks/useUplot.test.tsx` — test de `setSize` sin recrear, test anti-setSize-espurio en mount.
- `frontend/src/test/mockUPlot.ts` — `MockUPlotInstance.setSize` spy.

## Cómo funciona

1. **Superficie mínima `UPlotInstanceLike`**: la interfaz expone `setSize?(size)` opcional. La factoría por defecto `defaultUPlotFactory` envuelve la instancia real de uPlot y devuelve `{ setData, setSize, destroy }` — **no** la instancia cruda.
2. **Creación con ancho real**: en el efecto de creación de `useUplot`, se usa `initialWidth = target.clientWidth || width` (en jsdom `clientWidth=0` → fallback 800; en navegador → ancho real del layout). El plot nace ya con el ancho correcto.
3. **`sizeRef` como guard**: tras crear la instancia, `sizeRef.current = { width, height }` (props, **no** medido). El efecto de resize compara `prev` vs props actuales; solo si cambian llama a `instance.setSize?.({ width, height })` y **después** actualiza `sizeRef`. Así no hay `setSize` espurio en mount ni por discrepancia medido/prop.
4. **ResizeObserver en `RealWaveformCanvas`**: efecto con deps `[plot, resizeObserverFactory]`. Captura `plot` por **closure**; si `plot` cambia (recreación por `label`/`color`/`uPlotFactory`), el efecto se re-ejecuta, hace `observe()` fresco y el RO nativo dispara notificación inicial síncrona con la instancia **nueva** ya en el closure → `setSize` aplicado sin trigger manual.
5. **Alto por canal**: `rowHeightFor(channel)` lee tokens `layout.waveformRowHeightEcg` (110), `Pleth` (52), `Resp` (64). Se pasa como `height` a `useUplot` (el ancho no se pasa fijo; lo pone el RO vía `setSize`).
6. **Props limpias**: `width?` y `height?` eliminados de `WaveformCanvasProps` (ningún consumidor los usaba; `RealWaveformCanvas` los ignoraba).

## Variables/config

- Tokens `theme/tokens.ts`: `layout.waveformWidth` (800, fallback), `layout.waveformRowHeightEcg/Pleth/Resp`.
- `resizeObserverFactory` inyectable — solo tests; en producción usa `createNativeResizeObserver`.

## Cómo verificar

```bash
# Frontend
cd frontend && pnpm typecheck && pnpm lint && pnpm test

# Global (backend + frontend + package)
just check

# Capturas visuales (arranca server en :3998)
just shots
```

## Decisiones

| Decisión | Justificación |
|----------|---------------|
| **Eliminar `width`/`height` de `WaveformCanvasProps`** | Eran props muertas: `RealWaveformCanvas` no las usaba (ancho viene del RO, alto de tokens). Simplifica la interfaz y evita confusión. |
| **NO recrear plot en resize** | Recrear rompe el streaming (parpadeo, pérdida de estado de overlay, coste CPU). uPlot soporta `setSize` nativo; usarlo mantiene `setData` fluido. |
| **Dependencia del RO en `plot` (no `plotRef`)** | Evita race BLOCKER 1: callback inicial del RO antes de que `plotRef.current` esté seteado, y recreaciones sin notificación fresca. Closure + `observe()` fresco = garantía. |
| **`initialWidth = target.clientWidth \|\| width`** | En navegador el contenedor ya está en layout al montar (ancho real). En jsdom `clientWidth=0` → fallback 800 sin romper tests existentes. |
| **`sizeRef` inicializado con props** | Si se inicializara con el medido (ej. 1200) y el prop es 800, el efecto de resize dispara `setSize(800)` espurio al montar, encogiendo la traza hasta que el RO notifica. |

## Follow-ups

Ninguno conocido. La solución cubre el caso nominal (navegador), tests (jsdom sin RO nativo, mock síncrono), recreaciones y cambios de tamaño.