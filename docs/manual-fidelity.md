# Fidelidad al Manual Oficial BeneHeart D30/D20

## 1. Qué es
Este documento detalla la implementación de la feature **P5 — Fidelidad al manual oficial del BeneHeart D30** (Issue #31), cuyo objetivo es que el simulador sea una **réplica fiel** del monitor Mindray BeneHeart D30/D20. La fuente autoritativa son el manual oficial (`docs/manual.pdf`) y las fotos de menús reales (`docs/imagenes-menu.pdf`). La feature aborda 7 casos de desalineación identificados entre el simulador y el manual, alineando parámetros críticos como la escalera de energía, energías por defecto, modo marcapasos, rangos, categorías de paciente (incluyendo Neonate) y la composición visual de los menús. Este trabajo está formalizado en el cambio OpenSpec `openspec/changes/manual-fidelity/`.

## 2. Alcance de los 7 casos
| Caso | Descripción | Backend | Frontend |
| :--- | :--- | :--- | :--- |
| **1** | Escalera de energía: 14 valores exactos `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}` J. | `sim-core` | `PhysicalPanel/energySteps.ts` |
| **2** | Energía por defecto por categoría/SYNC: Adulto 200 J, Ped 100 J, SYNC Adulto 120 J, SYNC Ped 25 J. | `sim-core`, `protocol` | `PatientProfile.tsx` |
| **3** | Modo marcap por defecto: **Demanda** (en lugar de Fijo). | `sim-core`, `protocol` | `PacerPanel.tsx` |
| **4** | Rango marcap: rate 30–210 ppm (def 70), output 0–200 mA (def 30, paso 5 mA). | `sim-core` | `PacerPanel.tsx` |
| **5** | Tercera categoría de paciente: **Neonate** (`Adulto`/`Ped.`/`Neon.`). | `protocol`, `sim-core` | `PatientProfile.tsx` |
| **6** | Prompts de voz DEA: Implementación de los 8 prompts específicos del manual §5.7 (ES). | `sim-core` | `DeaPanel.tsx` |
| **7** | Fidelidad de menús: Replicación fiel del Menú principal (`menu-06`) y modal Registro Rescate (`menu-05`) según fotos de referencia. | `sim-core` | `QuickActions.tsx` (y componentes de menú) |

## 3. Ficheros implicados
Los archivos modificados incluyen:
*   `frontend/src/components/Chassis/Chassis.tsx`
*   `frontend/src/components/DeaPanel/DeaPanel.tsx` y `.test.tsx`
*   `frontend/src/components/ManualPanel/ManualPanel.tsx` y `energyLadder.ts`
*   `frontend/src/components/PacerPanel/PacerPanel.tsx` y `.test.tsx`
*   `frontend/src/components/PhysicalPanel/PhysicalPanel.tsx` y `energySteps.ts`
*   `frontend/src/components/StatusBar/PatientProfile.tsx` y `.test.tsx`
*   `frontend/src/components/StatusBar/StatusBar.test.tsx`
*   `frontend/src/components/TherapyArea/TherapyArea.test.tsx`
*   `frontend/src/hooks/useTherapy.test.ts`
*   `frontend/src/pages/MonitorPage.tsx` y `.test.tsx`
*   `frontend/src/test/fakeEventSource.ts`
*   `frontend/tools/screenshots.mjs`

## 4. Cómo funciona
El flujo de perfil de paciente es end-to-end, gestionado por `protocol` y `sim-core`. El selector de perfil (Escape/click fuera) actualiza el estado en el backend, que a su vez alimenta la UI. Los overlays del menú se implementan en `Chassis.overlay` para asegurar la fidelidad visual. La energía es una fuente única compartida entre `sim-core` y el frontend, garantizando la coherencia de la escalera de energía.

## 5. Variables/config
Los PDFs del manual (`docs/manual.pdf`, `docs/imagenes-menu.pdf`) están **gitignored** debido a restricciones de copyright de Mindray y solo se conservan localmente. Los valores y etiquetas oficiales se han transcrito a este documento.

## 6. Cómo verificar
*   **Backend:** `cargo test --workspace`
*   **Frontend:** `cd frontend && pnpm typecheck && pnpm lint && pnpm test`
*   **Global:** `just check`
*   **Capturas:** `just shots` (Verificar estados en `12-menu-principal` y `13-registro-rescate` contra las fotos de referencia).

## 7. Decisiones
(a) **Fidelidad Visual > Spec:** Los literales del modal `menu-05` siguen la **FOTO/etiquetas** del dispositivo («Detener la hemorragia / Vendado / Inmovilizado», cabecera «Hist. clínica»), priorizando la fidelidad visual sobre la redacción de la spec.
(b) **Menús no operativos:** Los ítems del Menú principal sin función implementada se muestran como no operativos (`aria-disabled`).
(c) **Escalera de energía:** Es una fuente única compartida entre backend y frontend.

## 8. Follow-ups
*   Implementación de ítems de menú no cubiertos en el manual (ej. funciones no presentes en el simulador).
*   Refinar la cobertura de pruebas para todos los 8 prompts de voz del DEA.
*   Documentar formalmente las funciones futuras no cubiertas por el alcance actual.