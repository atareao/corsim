# Delta: button-wiring — Props y handlers nuevos para cableado de botones

## Contexto
Change `button-wiring` (openspec/changes/button-wiring/) — conectar botones desconectados de la UI a efectos reales.

## Cambios en `ui-chassis` specs

### PhysicalPanel props (nuevas)
- `onDialRotate?: (delta: number) => void` — callback cuando usuario rueda wheel/flechas
- `onDialPress?: () => void` — callback cuando usuario pulsa Enter/Space o click central

### PhysicalPanel comportamiento
- Cuando `onDialRotate(delta)` se dispara, el contexto `dialFocus` determina acción:
  - `dialFocus: 'menu'` → navega items menú principal (anterior/siguiente)
  - `dialFocus: 'therapy'` → cambia pestaña DEA/Manual/Marcap (o ajusta energía si terapia manual abierta)
  - `dialFocus: 'energy'` → ajusta energía ±1 paso (igual que botones ± en PhysicalPanel)
  - `dialFocus: 'pacer'` → cambia modo fijo/demanda o ±frecuencia/salida
  - `dialFocus: 'alarmLimits'` → ajusta límites HR/SpO2/Resp
- `onDialPress()` confirma la selección según foco actual (elige item, confirma valor, abre submenú)

### QuickActions props (ya existían, sin cambios de firma)
- `onResetAlarm?: () => void` — mantener (conectar a `silenceAlarm` en MonitorScreen)
- `onFreeze?: () => void` — **nuevo handler** a implementar en MonitorScreen
- `onPrint?: () => void` — **nuevo handler** a implementar en MonitorScreen (abre PrintModal)

### MainMenuPanel props refactor
- `onItemSelect?: (group: string, item: string) => void` — reemplaza/extiende `onClose` simple
- `disabledItems?: Set<string>` — items que deben verse deshabilitados con tooltip en lugar de `aria-disabled="true"` hardcoded

### MonitorScreen estado nuevo
- `frozen: boolean` — estado optimista + confirmación backend `setFrozen`
- `dialFocus: 'menu' | 'therapy' | 'energy' | 'pacer' | 'alarmLimits' | null` — contexto actual del dial
- `showPrint: boolean` — controla apertura de PrintModal
- `showAlarmLimits: boolean` — controla `AlarmLimitsModal`
- `showUserTest: boolean` — controla `UserTestModal` (autotest simulado)
- `volumeLevel: number` (0-100) — estado local de volumen + `logEvent {kind: 'Volume', payload: {level}}`

### Nuevos comandos `ClientCommand` (backend → generated)
- `setFrozen: { frozen: boolean }` — envía desde `sendCommand`; backend actualiza `state.frozen`
- `setAlarmLimits: { limits: AlarmLimits }` — envía límites actualizados; válida rangos clínicos

## Contratos (Contracts)
- Tipos generados `frontend/src/generated/ClientCommand.ts` actualizados con `setFrozen` + `setAlarmLimits`
- `MainMenuPanel` props actualizadas; consumidor (`MonitorScreen`) provee handlers
- `PhysicalPanel` props `onDialRotate`/`onDialPress` opcionales; consumidor provee handlers con `dialFocus` state
- `QuickActions` `onFreeze`/`onPrint` opcionales; MonitorScreen los implementa
