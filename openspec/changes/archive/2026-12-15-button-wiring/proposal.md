# Proposal: button-wiring — Conectar botones desconectados

## Description
Conectar todos los botones de la interfaz frontend a sus efectos reales (comandos al backend, apertura de modales, navegación, cambio de estado), priorizando tres workstreams independientes: QuickActions, MainMenuPanel y Dial navegación.

## Goal
- QuickActions: conectar `Rest. alarma` (silencio), `Congelar` (frozen), `Imprimir` (modal)
- MainMenuPanel: implementar 6-7 items funcionales (Límites, Arritmia, Bloq. pant., Volumen, Prueba usuario, Imprimir); resto `disabled` real con tooltip
- Dial navegación: listeners `onWheel`, `onKeyDown` (Enter/Space/Arrows) con contexto `dialFocus`

## Scope
- **Frontend**: `frontend/src/components/QuickActions`, `MainMenuPanel`, `PhysicalPanel` (dial), `MonitorScreen`, nuevos modales (`PrintModal`, `AlarmLimitsModal`, `VolumeSlider`, `UserTestModal`)
- **Backend**: nuevos `ClientCommand` `setFrozen` (boolean), `setAlarmLimits` (AlarmLimits); regenerate `frontend/src/generated/`
- **Sin cambios**: contrato de API `protocol`/`sim-core` existente; fidelidad visual (Fases 5–6) inalterada

## Contracts (tipos Rust/TS)

### Nuevos `ClientCommand`
```typescript
// generado por backend: setFrozen, setAlarmLimits
setFrozen: { frozen: boolean } | setAlarmLimits: { limits: AlarmLimits }
```

### `MainMenuPanel` props refactor
```typescript
onItemSelect: (group: string, item: string) => void
disabledItems: Set<string>  // items que muestran UI deshabilitada con tooltip
```

### `PhysicalPanel` dial props
```typescript
onDialRotate: (delta: number) => void
onDialPress: () => void
```

## Scenarios (BDD style)

### WS-1: QuickActions — Rest. alarma
- **Given**: monitor encendido, alarma audible activa
- **When**: usuario pulsa `Rest. alarma` button
- **Then**: `silenceAlarm` se ejecuta → banner crítico desaparece; `sendCommand({type: 'logEvent', kind: 'AlarmSilenced', payload: {}})` opcional

### WS-1: QuickActions — Congelar
- **Given**: monitor encendido, trazados activos
- **When**: usuario pulsa `Congelar` button
- **Then**: estado `frozen` toggle → `sendCommand({type: 'setFrozen', frozen: true})`; trazados se congelan visualmente; botón cambia a `Reanudar`

### WS-1: QuickActions — Imprimir
- **Given**: monitor encendido, sesión activa
- **When**: usuario pulsa `Imprimir` button
- **Then**: se abre `PrintModal` con opción `Imprimir trazados` → `window.print()` simulado; toast "Trazados impresos"

### WS-2: MainMenuPanel — Límites
- **Given**: menú principal abierto
- **When**: usuario pulsa `Límites` item
- **Then**: se abre `AlarmLimitsModal` con formularios HR/SpO2/Resp → `sendCommand({type: 'setAlarmLimits', limits})`; usuario confirma → alarma límite actualizada

### WS-2: MainMenuPanel — Arritmia
- **Given**: menú principal abierto, ritmo sinusal
- **When**: usuario pulsa `Arritmia` item
- **Then**: modal selección ritmos (VF, VT, PEA, Asystole) → `sendCommand({type: 'setRhythm', rhythm})`; ritmo cambia en tiempo real

### WS-2: MainMenuPanel — Volumen
- **Given**: tono de carga/shock audible
- **When**: usuario ajusta slider volumen
- **Then**: estado local `volumeLevel` (0-100) + `logEvent({kind: 'Volume', payload: {level}})`; tono cambia inmediatamente

### WS-3: Dial navegación — Giro
- **Given**: dial con foco `menu` (menú principal abierto)
- **When**: usuario rueda wheel o flechas ↑/↓
- **Then**: `onDialRotate(delta)` navega items del menú; `cursor: pointer` + focus ring visible

### WS-3: Dial navegación — Pulsación central
- **Given**: dial con foco `therapy` (pestañas DEA/Manual/Marcap visibles)
- **When**: usuario pulsa Enter/Space en dial
- **Then**: `onDialPress()` confirma selección tab actual o abre submenú contexto-dependiente

## Tasks (TDD checklist)
Crear `tasks.md` con la lista completa por workstream, listos para `openspec new task` o redacción manual.

## Design
Sin cambios de diseño visual; solo cableado y accesibilidad (toolips en items deshabilitados, ARIA live regions para dial focus).

## Fuera de alcance
- Modelado clínico nuevo (Gestión pacientes, Síntesis inteligente).
- Persistencia de preferencias entre sesiones.
- Cambios en `sim-core`/protocolo más allá de `setFrozen` + `setAlarmLimits`.
