# Design — visual-fidelity

## Enfoque
- **P0 (layout del panel de terapia)**: el contenedor del `Chassis` en apaisado usa `display: contents` en `waveforms-area`, de modo que las trazas y `TherapyArea` compiten en el mismo flex column. Hoy las trazas consumen todo el alto y `TherapyArea` cae a **0 px**. Fix: dar a `TherapyArea` (cuando `open`) un **`flex-basis`/`flex-grow` explícito** (p. ej. franja inferior ~40 % con `minHeight`), y hacer que las trazas usen `flex: 1 1 0` con `minHeight: 0` para ceder espacio. Verificar con el arnés de capturas que `therapy-area`/`tabpanel` > 0 y el `DeaPanel`/`ManualPanel`/`PacerPanel` visibles.
- **P1 (carcasa/marca/replica)**: `Chassis` gana un **marco/bisel** (token de geometría) que envuelve la pantalla; la marca se mueve del header in-app al bisel. El **modo réplica** (ya existe `replica-toggle`) pasa a controlar la visibilidad de las afordancias de app (pill de instructor, fullscreen) además de su función actual.
- **P2 (monitorización)**: reorganizar la vista para acercarla a la foto: columna izquierda de etiquetas/numéricos y trazas con eje temporal común (uPlot ya comparte escala por muestreo; asegurar alineación y orden ECG→Plet→Resp), límites/barras a la derecha, banner central de alerta con mute. Tokens de color: fondo casi negro neutro.
- **P3 (paneles)**: `DeaPanel`/`ManualPanel`/`PacerPanel` se ajustan a la composición de las fotos (contenido ya existe en su mayoría; se reordenan/estilizan y se añade el diagrama torso/parches en DEA). Panel azul inset.
- **Arnés**: `frontend/tools/screenshots.mjs` con `playwright-core`; `executablePath` configurable por `CHROME_PATH` o auto-detección (Playwright cache / Chrome del sistema); navega el chasis (encender, abrir terapia, cambiar pestañas), espera a uPlot y **captura** cada estado en un directorio (por defecto `frontend/screenshots/`, gitignored). Receta `just shots`.

## Alternativas descartadas
- **Reescribir la vista con CSS grid**: más limpio pero mayor riesgo de regresión; se prefiere ajustar el flex actual y validar con capturas.
- **Capturas en CI**: requiere `playwright install` (red) y es frágil; el arnés queda como dev tool local, no como gate de CI.

## Riesgos
- Tocar layout puede romper la **orientación vertical** y los tests existentes → revalidar con `pnpm test` y capturas en apaisado y vertical.
- Muchos componentes a la vez en un PR → iterar por commits y verificar capturas entre pasos.
