# Tasks: button-wiring

## Workstream WS-1: QuickActions

- [x] **RED** `QuickActions.test.tsx` o nuevo test: `onResetAlarm`/`onFreeze`/`onPrint` llamados al click
- [x] **GREEN** Conectar `onResetAlarm={silenceAlarm}` en `MonitorScreen` → `TherapyArea` → `QuickActions`
- [x] **GREEN** `toggleFrozen` → `sendCommand({type: 'setFrozen', frozen: true})` + estado local optimista
- [x] **GREEN** `PrintModal` componente + test snapshot + `window.print()` simulado
- [x] **REFACTOR** Limpieza props drilling; verificar `just check` verde

## Workstream WS-2: MainMenuPanel

- [x] **RED** `MainMenuPanel.test.tsx`: items funcionales llaman `onItemSelect`; items deshabilitados no
- [x] **GREEN** Refactor `MainMenuPanel` para aceptar `onItemSelect` + `disabledItems: Set<string>`
- [x] **GREEN** En `MonitorScreen`: handler `handleMainMenuItem(group, item)` → switch abre modal/comando correspondiente
- [x] **GREEN** `AlarmLimitsModal` + `setAlarmLimits` command (backend + generated + regenerated types)
- [x] **GREEN** `UserTestModal` (simulado autotest) + callback handler
- [x] **GREEN** `VolumeSlider` (estado local + `logEvent {kind: 'Volume'}`) + test
- [x] **REFACTOR** Tokens para tooltips deshabilitados; `aria-disabled` → `disabled` real + `title` tooltip

## Workstream WS-3: Dial navegación

- [x] **RED** `PhysicalPanel.test.tsx`: `onWheel`/`onKeyDown` emiten `onDialRotate(delta)` / `onDialPress()`
- [x] **GREEN** Añadir props `onDialRotate?: (delta: number) => void`, `onDialPress?: () => void` a `PhysicalPanel`
- [x] **GREEN** Implementar listeners en `PhysicalPanel` (wheel event, keydown Enter/Space/Arrows)
- [x] **GREEN** En `MonitorScreen`: `handleDialRotate(delta)` / `handleDialPress()` con switch por `dialFocus`
- [x] **GREEN** Integración: `dialFocus` cambia al abrir/cerrar `MainMenuPanel`, `TherapyTabs`, `AlarmLimitsModal`
- [x] **REFACTOR** Accesibilidad: ARIA roving tabindex, `live region` anuncios, focus ring visible

## Puertas de calidad (todas obligatorias)
- [x] `pnpm typecheck` (0 errores) — especialmente types generados nuevos
- [x] `pnpm lint` (0 warnings)
- [x] `pnpm test` (325+ tests verdes + nuevos)
- [x] `pnpm build` OK
- [x] `just check` (backend + frontend + package) OK
- [x] `@react-reviewer` auditoría en PR — sin anti-patterns de cableado
- [x] `just shots` — comparar capturas contra `docs/referencia/` (sin regresión visual)

## Flujo esperado
1. `openspec new task` por cada ítem (o manual)
2. TDD Red-Green-Refactor por workstream (WS-1 → WS-2 → WS-3)
3. `openspec archive button-wiring` — mergea specs/tasks a `openspec/specs/`
4. PR a `development`; cerrar issue #37
