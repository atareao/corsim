# HANDOFF — corsim · feature/manual-fidelity (P5)

## Estado

Feature **P5 — Fidelidad al manual oficial D30** (issue **#31**), rama **`feature/manual-fidelity`** (base `development`).
Change OpenSpec **`manual-fidelity`** aprobado y validado. **Backend completado** (Casos 1–5). **Frontend pendiente** (Casos 1–7).

## Hecho (backend, commits da81589 / c7e3fb1)

- **Caso 1 — Escalera de energía**: `sim-core::ENERGY_LADDER` a 14 valores `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}`; `MIN_ENERGY_J=10`, `MAX_ENERGY_J=360`. `protocol::EnergyLadder.values: [u16;14]`.
- **Caso 2 — Energía por defecto por categoría/SYNC**: en `sim-core` (`PatientProfile::default_energy_j(sync)`): Adult 200/120, Ped 100/25, Neon 100/25. Se recalcula en `set_patient_profile()` y `set_manual_sync()`.
- **Caso 3 — Modo marcap**: ya por defecto **Demanda** (sin cambio backend).
- **Caso 4 — Rango marcap**: constantes `MIN/MAX_PACER_RATE_PPM=30/210`, `MIN/MAX_PACER_OUTPUT_MA=0/200`, `PACER_OUTPUT_STEP_MA=5`; validación en setters.
- **Caso 5 — Neonate**: `PatientProfile {Adult,Pediatric,Neonate}` en `sim-core` y `protocol` (label `Neon.`). Límites de alarma: mismo set (el manual no da valores neonatales en el material).
- **Perfil end-to-end**: `RoomState.patient_profile` + `ClientCommand::SetPatientProfile{profile}` (solo instructor); servidor aplica `engine.set_patient_profile` y recalcula energía.
- Bindings TS regenerados: `cd frontend && pnpm gen:types`.
- Puertas backend verdes: `cargo fmt` / `clippy -D warnings` / `cargo test --workspace` (sim-core 125, protocol 52, server 30, store 9).

## Pendiente (frontend — Casos 1–7)

> `cd frontend && pnpm typecheck` **hoy falla a propósito** (3 errores por tipos nuevos). Arreglar primero.

- **Fix tipos**: `src/components/StatusBar/PatientProfile.tsx` (falta `Neonate` en `Record<PatientProfile,string>`); mocks `RoomState` sin `patientProfile` en `src/hooks/useTherapy.test.ts` y `src/test/fakeEventSource.ts`.
- **Caso 1**: `src/components/PhysicalPanel/energySteps.ts` → `ENERGY_STEPS` de 14 valores (alinear con `generated/EnergyLadder`).
- **Caso 2**: mostrar la energía por defecto que envía el servidor al cambiar categoría/SYNC.
- **Caso 3**: `src/components/PacerPanel/PacerPanel.tsx` — fallback `?? 'Fijo'` → `'Demanda'`.
- **Caso 4**: `PacerPanel.tsx` — `PACER_RATE_MIN=30`, `PACER_RATE_MAX=210` (hoy 40/170); output 0–200 paso 5.
- **Caso 5**: selector `PatientProfile.tsx` con 3 categorías (`Adulto`/`Ped.`/`Neon.`) y **enviar** `sendCommand({ type:'setPatientProfile', profile })`.
- **Caso 6**: `src/components/DeaPanel/DeaPanel.tsx` — los 8 mensajes del manual §5.7 (hoy 'Conectar parches', 'Analizando...', 'Descarga aconsejada'…).
- **Caso 7**: Menú principal (`menu-06`) y modal Registro Rescate (`menu-05`) en `QuickActions` + componentes nuevos; tokens, textos ES; ítems fuera de alcance no operativos; capturas en `frontend/tools/screenshots.mjs`.
- **Puertas**: `pnpm typecheck` · `lint` (0 warnings) · `test` · `build` · `just check`.
- **Cierre**: `docs/manual-fidelity.md`; auditoría `@react-reviewer`; PR a `development` (squash); `openspec archive manual-fidelity`.

## Material de referencia (SOLO LOCAL, con copyright — no versionado)

`docs/manual.pdf` e `docs/imagenes-menu.pdf` (gitignored). Valores transcritos ya en el change y este HANDOFF. Fotos de menú renderizadas en `/tmp/opencode/corsim-docs/` (efímero).

## Contexto útil

- Comando de shock: `sendCommand`. Accesorio: `[data-testid="accessory-*"]`. Sesión instructor: `/instructor?session=<id>`.
- Arnés: `just shots` (server `:3998`, `STATIC_DIR=frontend/dist`).
- Regenerar tipos: `cd frontend && pnpm gen:types`.
