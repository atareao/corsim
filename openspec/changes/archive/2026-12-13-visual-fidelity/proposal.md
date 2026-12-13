# Proposal

## Why

El simulador debe ser una **réplica fiel** del monitor BeneHeart D30 (criterio de aceptación del épico #1). La auditoría render-vs-foto (issue #27) encontró una **regresión grave de layout** —el panel de terapia (DEA/Manual/Marcap) queda con **altura 0** y es invisible— además de desviaciones en la carcasa/marco, la monitorización base y los propios paneles de terapia.

## What Changes

- **P0 — Panel de terapia visible**: el área de terapia ocupa la proporción del equipo (~40 % inferior) cuando está abierta; hoy `therapy-area`/`tabpanel` miden 0 px. Corregir el reparto flex entre trazas y terapia.
- **P1 — Carcasa y marco**: cuerpo/bisel del dispositivo (gris claro) y marca (`mindray` / `BeneHeart D30`) **sobre el bisel**; en **modo réplica** se ocultan las afordancias de app (pill de instructor, `Réplica`, fullscreen) que no existen en el equipo.
- **P2 — Monitorización base**: columna izquierda de etiquetas + numéricos, trazas con eje temporal común, límites/barras de alarma a la derecha, etiquetas `Plet` / `Resp Autom II`, barra de estado con banner central de alerta + mute, fondo casi negro.
- **P3 — Paneles de terapia**: panel azul inset con cabecera/pestañas y contenido fiel — DEA (diagrama torso/parches + prompt + energía/desc), Manual (gauge CPM + ciclo 02:00 + impedancia + «Activar sinc.» + energía + Carga), Marcap (Modo fijo/deman + Frec ppm + Salida mA).
- **Arnés de capturas** (dev tool): script `playwright-core` que renderiza los estados y los guarda para comparar contra `docs/referencia/`, más receta `just shots`.

## Capabilities

### New Capabilities
_(ninguna)_

### Modified Capabilities
- `ui-chassis`: composición del equipo, marca, monitorización base, paneles de terapia y modo réplica se ajustan a las fotos de referencia.

## Impact

- `frontend/src/components/Chassis/`, `StatusBar/`, `WaveformCanvas/`, `TherapyArea/`, `TherapyTabs/`, `DeaPanel/`, `ManualPanel/`, `PacerPanel/`, `QuickActions/`, `PhysicalPanel/`.
- `frontend/src/pages/MonitorPage.tsx`, `frontend/src/theme/tokens.ts`.
- `frontend/tools/`, `frontend/package.json` (dev dep `playwright-core`), `justfile`.
- `docs/visual-fidelity.md`.

## Non-Goals
- Cambios de contrato de API o de lógica clínica.
- Representación 3D de accesorios físicos (palas/parches) — solo si el diseño lo pide.
- Empaquetado/instaladores.
