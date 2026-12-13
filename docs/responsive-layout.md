# responsive-layout — Layout full-screen para tablet (BeneHeart D30)

> Issue [#17](https://github.com/atareao/corsim/issues/17) · Change `openspec/changes/archive/…-responsive-layout/`.

## Qué es

Sustituye el encuadre **4:3 centrado con letterboxing** del chasis por un **layout responsive que ocupa todo el viewport** por defecto (uso en tablet), manteniendo el lenguaje visual D30 (composición pantalla táctil + botonería, colores, textos).

## Ficheros implicados

- `frontend/index.html` — `viewport-fit=cover`.
- `frontend/src/index.css` — `height:100%`, `overflow:hidden`, `overscroll-behavior:none`, `touch-action:manipulation`.
- `frontend/src/theme/tokens.ts` — bloque `responsive` (`minTouchTarget:44`, `fullViewportHeight:'100dvh'`, `replicaAspectRatio:'4 / 3'`, bases `clamp(...)`, `safeArea*` con `env(safe-area-inset-*)`).
- `frontend/src/hooks/useOrientation.ts` — orientación vía `matchMedia('(orientation: portrait)')` con `useSyncExternalStore` (inyectable/mockeable).
- `frontend/src/components/Chassis/Chassis.tsx` — full-viewport, `data-orientation`, `data-replica`, toggle réplica, safe-area.
- `frontend/src/components/PhysicalPanel/*`, `PowerButton/*`, `QuickActions/*` — botonería responsive y mínimos táctiles.
- `frontend/src/components/WaveformCanvas/*` — `ResizeObserver` → `setSize` + sincronía del canvas overlay.

## Cómo funciona

- **Orientación**: apaisado → pantalla táctil izquierda (`clamp(60%,72%,78%)`) + botonería derecha (`clamp(22%,28%,40%)`); vertical → pantalla arriba (`flexGrow:1`) y **botonería abajo** en fila con `wrap`. Expuesto como `data-orientation` en el chasis.
- **Escalado**: proporciones/alturas en `clamp()`/`%/dvh` centralizadas en `tokens.responsive`.
- **Táctil**: controles ≥ 44×44 px, `touch-action:manipulation`, `user-select:none`, padding con `env(safe-area-inset-*)`.
- **Trazados**: `ResizeObserver` sobre el host → `plot.setSize({width,height})` y `canvas.width/height` del overlay, **sin recrear** el gráfico.
- **Modo réplica**: botón `aria-label="Modo réplica"` (arriba-derecha, **OFF por defecto**). ON → `aspect-ratio:4/3`, `maxWidth:1100px`, centrado (encuadre D30 fiel); OFF → full-screen.

## Cómo ejecutar / verificar

- Frontend (desde `frontend/`): `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- Visual: apaisado y vertical (rotar/redimensionar); toggle réplica on/off.

## Decisiones

- Orientación resuelta con hook `matchMedia` + atributos (estilos inline), no `@media` duplicadas en CSS.
- Réplica como **toggle opcional**, no por defecto.

## Ajustes de tamaño (iteración 2)

- **Botonería física al 75%**: columna derecha `clamp(22%,28%,40%)` → `clamp(16%,21%,30%)`; `shockButtonSize` 88→66, `dialSize` 96→72 (mínimos táctiles ≥44 preservados).
- **Vertical**: los trazados ceden altura (`waveforms-area` flexible, `minHeight:0`) para que el panel de terapia se vea **completo sin scroll interno** (cabecera + cuerpo + fármacos); red de seguridad `maxHeight: min(52dvh,420px)`.

## Follow-ups

- En vertical los tres trazados quedan muy comprimidos (las etiquetas `Plet`/`Resp` se aprietan). Candidato: colapsar/priorizar canales o permitir scroll de trazados en vertical.
- Instalación PWA / fullscreen real (siguiente).
