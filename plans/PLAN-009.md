# PLAN-009 — Fidelidad manual de los modos de terapia y energía
> Issue: [#31](https://github.com/atareao/corsim/issues/31) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Change OpenSpec: `openspec/changes/manual-fidelity/` · Rama: `feature/manual-fidelity` · Base: `development`
 
## Contexto
 
- El simulador debe ser una **réplica fiel** del monitor BeneHeart D30/D20 (criterio de aceptación del épico #1).
- El manual oficial (`docs/manual.pdf`) y las fotos de menús reales (`docs/imagenes-menu.pdf`) son la fuente autoritativa.
- Se han identificado 7 casos de desalineación entre el simulador y el manual (ej. pasos de energía, modo marcapasos por defecto, prompts de voz, etc.).
 
## Objetivo
 
- Implementar los cambios requeridos para que los modos DEA, Manual y Marcap reflejen fielmente los parámetros y flujos del Mindray BeneHeart D30/D20 (Manual §22.7.2.2, §22.7.2.3, §5.7).
- Asegurar la consistencia de la UI en todos los modos de terapia y la correcta gestión de la categoría Neonate.
- Alcance: energías, marcapasos, categorías de paciente, prompts DEA y menús (7 casos).
 
## Mapa arquitectónico
 
- **Caso 1 (Escalera de energía)**: Actualizar pasos de energía en `frontend/src/components/PhysicalPanel/energySteps.ts` y `backend/crates/sim-core/src/lib.rs` (quitar 2,3,5,7; añadir 15,25,120,170,300).
- **Caso 2 (Energía por defecto)**: Implementar lógica de energía por categoría (Adulto 200 J, Pediátrico 100 J; SYNC Adulto 120 J, Pediátrico 25 J) en `sim-core` y `protocol`.
- **Caso 3 (Modo marcap)**: Cambiar modo por defecto de `Fijo` a **Demanda** en `PacerPanel.tsx` y añadir el estado `PacerSettings` en `sim-core`.
- **Caso 4 (Rango/pasos marcap)**: Ajustar límites y pasos en `PacerPanel.tsx` (Rate: 30–210 ppm, Output: 0–200 mA, step 5 mA).
- **Caso 5 (Neonate)**: Añadir categoría `Neon.` en `PatientProfile` (`protocol/src/lib.rs`) y actualizar lógica de energía/límites.
- **Caso 6 (Prompts DEA)**: Adoptar los **8 prompts** del manual §5.7 en `DeaPanel.tsx` y flujo DEA en `sim-core`.
- **Caso 7 (Fidelidad de menús)**: Replicar fielmente la composición y contenido de menús (foto `menu-06`, `menu-05`) en `QuickActions.tsx` y componentes de menú.
 
## Tareas
 
Ver `openspec/changes/manual-fidelity/tasks.md` para el checklist TDD.
 
## Flujo SDD + TDD
 
1. Issue #31 (punto de entrada) — hecho.
2. Change OpenSpec `manual-fidelity` (proposal + delta `simulation-core` + `ui-chassis` + tasks) — redactado (validado).
3. TDD por tarea + **verificación por capturas** contra `docs/referencia/`.
4. Puertas: `pnpm typecheck/lint/test/build`; `just check`.
5. `docs/manual-fidelity.md`; PR a `development`; `openspec archive manual-fidelity`.
 
## Verificación y convenciones
 
- Frontend: `pnpm typecheck`, `pnpm lint` (0 warnings), `pnpm test`, `pnpm build`; `just check`.
- Gitflow + gitmoji; rama `feature/manual-fidelity`; PR vía `gh`; nunca commit directo a `main`/`development`.
- Coordinador no escribe código: delega en `backend-dev` y audita con `@rust-reviewer`.