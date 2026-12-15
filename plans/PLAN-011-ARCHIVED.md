# PLAN-011 — Cableado de botones desconectados (QuickActions, MainMenuPanel, Dial navegación)

> **Issue**: [#37](https://github.com/atareao/corsim/issues/37) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Rama base: `development` · Change OpenSpec: `openspec/changes/button-wiring/`

## Contexto

- Auditoría completa en sesión actual: 26+ botones decorativos/sin handler de ~44 totales.
- Tres workstreams independientes identificados:
  1. **QuickActions**: 4/6 botones sin conectar (`Rest. alarma`, `Congelar`, `Imprimir`, `Función Desfib/Marcap` — este último solo togglea panel).
  2. **MainMenuPanel**: 23 items visuales, **cero función** (solo "X" cierra). `aria-disabled="true"` en todos.
  3. **Dial navegación** (PhysicalPanel): elemento prominente, **sin handlers** (ni click, wheel, teclado).
- Fidelidad visual (Fases 5–6) completada; cableado (Fase 7+) pendiente.
- Backend ya expone comandos relevantes: `setRhythm`, `setAccessory`, `logEvent`, `setAlarmLimits`, etc. (`ClientCommand.ts`).

## Objetivo

Conectar TODOS los botones de la interfaz a su efecto real (comando al backend, apertura de modal, navegación, cambio de estado), manteniendo fidelidad visual y pasando `just check`.

## Alcance por workstream

### WS-1: QuickActions restantes (4 handlers)

| Botón | Acción esperada (D30 real) | Comando/efecto |
|-------|----------------------------|----------------|
| **Rest. alarma** | Silencia alarma audible; banner persistente hasta resolver | `silenceAlarm` ya existe en `MonitorPage` → conectar `onResetAlarm` |
| **Congelar** | Congela trazados (hold) / reanuda | Nuevo estado `frozen` en sala → `setFrozen(true/false)` (nuevo `ClientCommand`) |
| **Imprimir** | Abre diálogo impresión (simulado) | Modal `PrintModal` (nuevo) o `window.print()` en área de trazados |
| **Función Desfib/Marcap** | **Ya funciona** (toggle panel terapia) | ✅ Conectado en `MonitorPage:388-389` |

### WS-2: MainMenuPanel (decidir + implementar items funcionales)

**Clasificación propuesta** (basada en D30 real y PRD `docs/ayuda de gemini ia DF.docx`):

| Grupo | Item | Funcional? | Acción / Comando |
|-------|------|------------|------------------|
| COMÚN | Prueba usuario | ✅ | Modal autotest (simulado) |
| COMÚN | Bloq. pant. | ✅ | `onPacerBlockScreen` ya existe en `PacerPanel` → extraer a global |
| COMÚN | Gestión pacientes | ❌ | Deshabilitado (fuera de alcance simulación) |
| COMÚN | Volumen | ✅ | Slider volumen (afecta tonos carga/shock/voz DEA) — estado local + `logEvent` |
| COMÚN | Imprimir | ✅ | Idem QuickActions → `PrintModal` |
| ALARMA | Límites | ✅ | Abre `AlarmLimitsModal` (nuevo) → `setAlarmLimits` |
| ALARMA | SI | ❌ | Deshabilitado (síntesis inteligente — no modelado) |
| ALARMA | Arritmia | ✅ | Modal selección arritmia → `setRhythm` |
| ALARMA | Ajust. | ✅ | Alias a "Límites" o submenú |
| REVISAR | *Todos (7 items)* | ❌ | Deshabilitados (revisión post-evento — fuera de alcance) |
| PANTALLA | Ajuste pantalla | ❌ | Deshabilitado (calibración hardware) |
| PANTALLA | Brillo | ❌ | Deshabilitado (hardware) |
| PANTALLA | Contraste alto | ❌ | Deshabilitado (accesibilidad OS) |

**Decisión**: solo 6–7 items funcionales; resto `disabled` real (no `aria-disabled` falso) con tooltip "No disponible en simulador".

### WS-3: Dial navegación (PhysicalPanel)

- **Comportamiento D30**: rueda rotativa + pulsación central. Navega menús, ajusta valores (energía, frecuencia, salida), confirma selecciones.
- **Implementación**: listeners `onWheel` (delta → navegación/ajuste), `onMouseDown`/`onKeyDown` (Enter/Space = pulsación central), `onKeyDown` (ArrowUp/Down = giro).
- **Contexto sensible**: efecto depende de foco/panel abierto (MainMenu, TherapyTabs, QuickActions, AlarmLimitsModal).
- **Estado**: `dialFocus: 'menu' | 'therapy' | 'energy' | 'pacer' | 'alarmLimits' | null` en `MonitorScreen`.

## Arquitectura / cambios de código

### Nuevos `ClientCommand` (backend + generated)
- `setFrozen` (boolean) — para Congelar
- `setAlarmLimits` (AlarmLimits) — para Límites
- `setFrozen` y `setAlarmLimits` requieren delta en `protocol`/`sim-core` + regenerate `frontend/src/generated/`.

### Nuevos modales/componentes
- `PrintModal` (reutilizable QuickActions + MainMenu)
- `AlarmLimitsModal` (formulario límites HR/SpO2/Resp → `setAlarmLimits`)
- `UserTestModal` (simulación autotest)
- `VolumeSlider` (estado local `volumeLevel` + `logEvent {kind: 'Volume', payload: {level}}`)

### Hooks/estado en `MonitorScreen`
- `frozen` (bool) — desde sala o optimista
- `dialFocus` (enum) — contexto dial
- `showMainMenu`, `showRescueRecord`, `showPrint`, `showAlarmLimits`, `showUserTest` (modales)

### `MainMenuPanel` refactor
- Props: `onItemSelect: (group: string, item: string) => void`, `disabledItems: Set<string>`
- Elimina `aria-disabled="true"` hardcoded; usa `disabled` real + tooltip.

## Tareas (TDD - Red/Green/Refactor por workstream)

### WS-1: QuickActions
- [x] **RED** Test `QuickActions`: `onResetAlarm`/`onFreeze`/`onPrint` llamados al click
- [x] **GREEN** Conectar `onResetAlarm={silenceAlarm}`, `onFreeze={toggleFrozen}`, `onPrint={openPrintModal}` en `MonitorPage` → `TherapyArea` → `QuickActions`
- [x] **GREEN** `toggleFrozen` → `sendCommand({type: 'setFrozen', value: true})` + estado local optimista
- [x] **GREEN** `PrintModal` componente + test snapshot
- [x] **REFACTOR** Limpieza props drilling; `useQuickActions` hook si procede

### WS-2: MainMenuPanel
- [x] **RED** Test `MainMenuPanel`: items funcionales llaman `onItemSelect`; items deshabilitados no
- [x] **GREEN** Refactor `MainMenuPanel` para aceptar `onItemSelect` + `disabledItems`
- [x] **GREEN** En `MonitorPage`: handler `handleMainMenuItem(group, item)` → switch abre modal/comando correspondiente
- [x] **GREEN** `AlarmLimitsModal` + `setAlarmLimits` command (backend + generated)
- [x] **GREEN** `UserTestModal` (simulado)
- [x] **GREEN** `VolumeSlider` (estado local + logEvent)
- [x] **REFACTOR** Tokens para tooltips deshabilitados; accesibilidad

### WS-3: Dial navegación
- [x] **RED** Test `PhysicalPanel`: `onWheel`/`onKeyDown` emiten `onDialRotate(delta)` / `onDialPress()`
- [x] **GREEN** Añadir props `onDialRotate?: (delta: number) => void`, `onDialPress?: () => void` a `PhysicalPanel`
- [x] **GREEN** Implementar listeners en `PhysicalPanel` (wheel, keydown Enter/Space/Arrows)
- [x] **GREEN** En `MonitorScreen`: `handleDialRotate(delta)` / `handleDialPress()` con switch por `dialFocus`
- [x] **GREEN** Integración: `dialFocus` cambia al abrir/cerrar `MainMenuPanel`, `TherapyTabs`, `AlarmLimitsModal`
- [x] **REFACTOR** Accesibilidad (ARIA roving tabindex, anuncios live region)

### Puertas de calidad (todas obligatorias)
- [x] `pnpm typecheck` (0 errores)
- [x] `pnpm lint` (0 warnings)
- [x] `pnpm test` (325+ tests verdes)
- [x] `pnpm build` OK
- [x] `just check` (backend + frontend + package) OK
- [x] `@react-reviewer` auditoría en PR
- [x] `just shots` — comparar capturas contra `docs/referencia/` (sin regresión visual)

## Flujo SDD + TDD

1. Crear issue GitHub (punto de entrada obligatorio) → asignar al usuario.
2. `openspec new change button-wiring` → proposal + spec deltas (`ui-chassis`, `clinical-logic` para `setFrozen`/`setAlarmLimits`) + tasks.md.
3. **Gate**: aprobación del usuario del spec.
4. TDD por workstream (WS-1 → WS-2 → WS-3 o paralelo).
5. `docs/button-wiring.md`; `openspec archive button-wiring`; PR a `development`.

## Fuera de alcance

- Modelado completo de "Gestión pacientes", "Revisar", "Pantalla" (hardware/clinical workflow post-evento).
- Síntesis inteligente (SI), ECG 12 derivaciones.
- Persistencia de preferencias (volumen, brillo) entre sesiones.

## Criterio de aceptación

- **QuickActions**: 6/6 botones funcionales (Rest. alarma silencia, Congelar congela/descongela trazados, Imprimir abre modal, Menú princip/Registro abren modales, Función Desfib/Marcap togglea terapia).
- **MainMenuPanel**: 6–7 items funcionales abren modal/ejecutan comando; resto visiblemente deshabilitados (opacity + cursor not-allowed + tooltip).
- **Dial**: gira → navega items / ajusta valor; pulsación central → confirma / abre submenú; funciona en menú principal, pestañas terapia, límites alarma.
- **Regresión cero**: `just check` verde; capturas `just shots` idénticas a refs visuales.