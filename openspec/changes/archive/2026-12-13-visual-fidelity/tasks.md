# Tasks — visual-fidelity

## 0. Arnés de capturas (dev tool)
- [x] 0.1 `frontend/tools/screenshots.mjs` (playwright-core; `CHROME_PATH`/auto-detección; recorre estados: apagado, monitorización, DEA, Manual, Marcap; salida por defecto `frontend/screenshots/`).
- [x] 0.2 `frontend/package.json`: devDependency `playwright-core` + script `shots`; `justfile`: receta `shots`; `.gitignore`: `frontend/screenshots/`.
- [x] 0.3 Verificar: `just shots` genera las capturas de los 5 estados.

## 1. P0 — Panel de terapia visible (bug)
- [x] 1.1 RED: test que comprueba que, con el panel abierto, el área de terapia tiene altura > 0 y el contenido del modo activo es visible.
- [x] 1.2 GREEN: corregir reparto flex (`Chassis`/`MonitorPage`/`TherapyArea`) para que el panel ocupe la franja inferior (~40 %) y las trazas cedan.
- [x] 1.3 Verificar con capturas: DEA/Manual/Marcap muestran su contenido.

## 2. P1 — Carcasa, marco y marca
- [x] 2.1 Bisel/marco del dispositivo (token de geometría) envolviendo la pantalla; marca sobre el bisel.
- [x] 2.2 Modo réplica oculta afordancias de app (pill instructor, fullscreen) y muestra la marca sobre el bisel.
- [x] 2.3 Tests + capturas.

## 3. P2 — Monitorización base
- [x] 3.1 Columna izquierda de etiquetas/numéricos; trazas con eje temporal común (ECG→Plet→Resp); límites/barras a la derecha; etiquetas `Plet`/`Resp Autom II`.
- [x] 3.2 Barra de estado: temporizador destacado + banner central de alerta + mute; fondo casi negro.
- [x] 3.3 Tests + capturas (comparar con `03-monitorizacion-base.png`).

## 4. P3 — Paneles DEA/Manual/Marcap
- [x] 4.1 DEA: diagrama torso/parches + prompt + energía/desc + barra de fármacos (panel azul inset).
- [x] 4.2 Manual: gauge CPM + ciclo 02:00 + energía (−/+/Carga) + impedancia + «Activar sinc.».
- [x] 4.3 Marcap: Modo fijo/demanda + Frec ppm (−/+) + Salida mA (−/+).
- [x] 4.4 Tests + capturas (comparar con `04/05/06`).

## 5. Cierre
- [x] 5.1 `docs/visual-fidelity.md`.
- [x] 5.2 Puertas: `pnpm typecheck/lint/test/build` + `just check`.
- [x] 5.3 PR a `development` (gitflow); `openspec archive visual-fidelity`.
