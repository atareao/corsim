# Fidelidad visual del chasis D30

## Qué es

El simulador debe ser una **réplica fiel** del monitor Mindray BeneHeart D30 (criterio de aceptación del épico [#1](https://github.com/atareao/corsim/issues/1)). Esta feature (issue [#27](https://github.com/atareao/corsim/issues/27), change OpenSpec `visual-fidelity`, `plans/PLAN-007.md`) corrige las desviaciones detectadas comparando el **build real renderizado** contra las fotos del equipo en `docs/referencia/`.

## Método de verificación: arnés de capturas

La fidelidad se verifica comparando capturas reales contra las fotos, no leyendo código.

- **Script**: `frontend/tools/screenshots.mjs` (Node ESM) usa `playwright-core` (devDependency) con un Chrome headless; auto-detecta el ejecutable (variable `CHROME_PATH` → caché de Playwright → Chrome del sistema) y recorre los estados `01-apagado → 03-monitorizacion → 04-dea → 05-manual → 06-marcap`, guardando un PNG por estado en `frontend/screenshots/` (gitignored).
- **Receta**: `just shots` (construye la SPA si falta `frontend/dist`, arranca el server en `:3998` con `STATIC_DIR` si no responde, ejecuta el arnés y lista los PNG). Es una **herramienta de desarrollo local**, no un gate de CI (evita `playwright install` en red).
- **Comparación manual**: cada PNG se contrasta con `docs/referencia/0X-*.png`.

## Qué cambió (P0–P3)

- **P0 — Panel de terapia visible (bug de layout)**: `therapy-area`/`tabpanel` colapsaban a altura 0 y el panel DEA/Manual/Marcap era invisible. Se corrigió el reparto flex para que, con el panel abierto, ocupe la franja inferior y las trazas cedan espacio.
- **P1 — Carcasa, bisel y marca**: cuerpo gris claro (`colors.bodyLight`) con bisel oscuro alrededor de la pantalla; la marca `mindray` / `BeneHeart D30` pasa a renderizarse **sobre el bisel**; el **modo réplica** oculta las afordancias de app que no existen en el equipo real (pill de instructor, botón de pantalla completa).
- **P2 — Monitorización base**: fondo casi negro (`colors.screenBackground = #05080d`, unificado con `theme-color` del PWA), columna de etiquetas con `Plet` y `Resp Autom II`, numéricos ppm/%/rpm, **barras de límites de alarma** a la derecha de cada traza y **banner central de alerta** (con mute) en la barra de estado.
- **P3 — Paneles de terapia**: franja del panel al ~46 % sin recortes; DEA (diagrama torso/parches + prompt + energía/desc + barra de fármacos), Manual (gauge CPM 100-120 + «Inic. temp.» + energía −/+/Carga + impedancia + «Activar sinc.»), Marcap (Modo Fijo/Demand + Frec ppm −/+ + Salida mA −/+).

## Ficheros implicados

- Tokens: `frontend/src/theme/tokens.ts` (geometría `layout`/`responsive`, colores del cuerpo/bisel/fondo).
- Estructura: `frontend/src/components/Chassis/Chassis.tsx`.
- Monitorización: `frontend/src/components/WaveformCanvas/`, `frontend/src/components/StatusBar/`, `frontend/src/components/VitalNumber/`, `frontend/src/pages/MonitorPage.tsx`.
- Terapia: `frontend/src/components/TherapyArea/`, `frontend/src/components/TherapyTabs/`, `frontend/src/components/DeaPanel/`, `ManualPanel/`, `PacerPanel/`, `RcpEventBar/`.
- PWA: `frontend/index.html`, `frontend/public/manifest.webmanifest` (color de fondo/tema).
- Arnés: `frontend/tools/screenshots.mjs`, receta `shots` en `justfile`, `.gitignore`.

## Cómo funciona / cómo verificar visualmente

```bash
# 1) Construir la SPA y capturar los estados
just shots            # genera frontend/screenshots/*.png
# 2) Comparar cada PNG contra la foto de referencia correspondiente
#    docs/referencia/01-apagado-botoneria.png ... 06-modo-marcap.png
```

El server del arnés se puede arrancar aparte:
`CORSIM_DB=/tmp/corsim-shots.db PORT=3998 STATIC_DIR=frontend/dist ./backend/target/release/server`.

Si el navegador no se auto-detecta, exporta `CHROME_PATH=/ruta/al/chrome`.

## Decisiones

- **Fix de layout por flex, no reescritura con CSS grid**: menor riesgo de regresión; se validó con capturas.
- **Arnés como dev tool** (no gate de CI): las capturas en CI exigirían `playwright install` (red) y serían frágiles. Las dependencias de test del proyecto no se amplían.
- **Marcap por defecto `Fijo`** y aviso «Aplique electrodos ECG», alineado con la ref 06.
- **Sin cambios de contrato de API ni de lógica clínica.**

## Follow-ups

- **P4 (opcional)**: representación de accesorios físicos externos (palas `02-palas-manuales.png`, parches) — la UI solo modela el estado.
- Iconografía exacta y micro-tipografía (`Barlow Semi Condensed`) frente a las fotos, si se busca fidelidad absoluta.
- Posible extensión del arnés a capturas en orientación vertical.
