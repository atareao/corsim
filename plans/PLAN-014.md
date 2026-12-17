# PLAN-014 — Correcciones de fidelidad visual (QA visual vs fotos D30)

**Issue:** #42 · **Rama:** `feature/visual-fidelity-p4-integration` (PR #41) · **Fecha:** 2026-12-17

## Objetivo
Cerrar las 7 brechas de fidelidad de prioridad alta detectadas en el QA visual (capturas headless en `/tmp/opencode/corsim/qa/` vs fotos de `docs/referencia/01-07`). Criterio de aceptación: las fotos de referencia del D30 y el PRD.

## No-objetivos
- Ítems menores aplazados: layout del selector de energía (número grande arriba, −/+ debajo, Carga a la derecha, `Energía: 200 J | Desc: 0` + `51Ω` arriba del panel), etiquetas Marcap `Modo fijo`/`Modo deman.` y `Rest. alarma` resaltado, marcas 100/120 en el gauge de RCP, "Adulto" apilado (icono sobre texto), iconos de accesorio abajo-izq, ranura de altavoz en el bisel superior, color cian de la pestaña activa Marcap (posible reflejo de la foto).
- Backend: sin cambios (fixes solo frontend).
- La referencia 07 (`07-parches-europads.png`) es foto física de los electrodos EuroPads: sin comparación UI.

## Tareas (orden de prioridad)
- [x] **T1 — Bisel inferior de la carcasa** (`components/Chassis/Chassis.tsx` + tokens de diseño): franja gris clara con rejilla de altavoz (puntos) centrada, como las fotos 01/03/04/05/06.
- [x] **T2 — Banner de alerta vacío** (`components/StatusBar/`): colapsar (sin tira) cuando no hay alerta activa; banner rojo solo para info crítica.
- [x] **T3 — Límites de alarma como bloques de color** (`WaveformArea`): segmentos de color al final de cada trazado (ECG 120/50, SpO2 100/90, Resp 30/8) en vez de números subrayados.
- [x] **T4 — Barra de eventos RCP en Manual** (`components/ManualPanel/`): reutilizar la barra de eventos de DEA (Adrenalina 1 mg, Amiodarona 300 mg, Atropina, Intubación traqueal, Resumen de rescate, Menú principal) según la referencia 05.
- [x] **T5 — Aviso "Aplique electrodos ECG" en Marcap** (`components/MarcapPanel/`): mensaje destacado cuando no hay electrodos ECG conectados (lo pide el PRD; ver referencia 06).
- [x] **T6 — Gráfica de parches DEA** (`DeaPanel` / pad-placement dock): torso humano reconocible con colocación de electrodos (anti-lateral) y etiquetas Apex/Sternum.
- [x] **T7 — Cromo de instructor discreto** (`Chassis`): controles Instructor/Réplica/pantalla completa en tamaño bajo u opacidad reducida (ausentes en el equipo real).

## TDD
- Comportamientos testeables: T2 (colapso del banner), T4 (barra de eventos en Manual), T5 (aviso Marcap) → tests vitest RED→GREEN con `@testing-library/react`, colocados junto al componente.
- Ítems visuales (T1, T3, T6, T7): verificación con capturas headless (playwright-core + chromium en `~/.cache/ms-playwright`) comparadas contra `docs/referencia/`.

## Verificación
- `pnpm test`, `pnpm typecheck`, `pnpm lint` verdes; `just check` completo verde (backend sin cambios).
- Capturas nuevas: apagado, monitorización base, DEA, Manual, Marcap → comparación con referencias 01/03/04/05/06.
- Commits gitmoji (🎨/✨) en `feature/visual-fidelity-p4-integration`, push al PR #41.
- Actualizar `HANDOFF.md` al cerrar.