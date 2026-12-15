# Delta: button-wiring — Nuevos ClientCommand en sim-core

## Contexto
Change `button-wiring` — conectar botones desconectados. Se añaden dos nuevos comandos que el backend debe aceptar y el frontend dispatchar.

## Nuevo comando: `setFrozen`
- **Type**: `setFrozen`
- **Payload**: `{ frozen: boolean }`
- **Validación en room actor**: aceptar `true` / `false`; si `true`, el estado `state.frozen` se pone `true`, lo cual hace que el frontend congele trazados (hold) y el botón `Congelar` en QuickActions cambie a `Reanudar`.
- **Comportamiento**: idempotente; no afecta ritmo, energía, acceso. Solo flag visual/funcional de congelado.

## Nuevo comando: `setAlarmLimits`
- **Type**: `setAlarmLimits`
- **Payload**: `{ limits: AlarmLimits }` donde `AlarmLimits` es el tipo ya generado en `frontend/src/generated/AlarmLimits` (canales hr, spo2, resp con valores high/low).
- **Validación en room actor**: validar que `high >= low` para cada canal; si inválido, devolver error y no actualizar state.
- **Comportamiento**: actualiza `state.alarmLimits`; el banner de alarmas y los indicadores numéricos reflejan los nuevos límites inmediatamente. Si un valor vital excede nuevo límite, se dispara severidad correspondiente (warning/critical).

## Regla de negocio existente (no tocar)
- `setRhythm` — ya existe; usar como patrón para `setFrozen`/`setAlarmLimits`.
- `logEvent` — ya existe; `setFrozen` y `setAlarmLimits` pueden opcionalmente también emitir `logEvent` pero no es obligatorio en primer MVP.

## Contratos generados (TypeScript)
En `frontend/src/generated/ClientCommand.ts` añadir:
```typescript
| { "type": "setFrozen", frozen: boolean }
| { "type": "setAlarmLimits", limits: AlarmLimits }
```

## Tareas de implementación backend (resumen)
1. En `sim-core` / `server`: handler POST `/api/session/{id}/command` para `type: "setFrozen"` → `state.frozen = payload.frozen`
2. Handler POST `/api/session/{id}/command` para `type: "setAlarmLimits"` → validar `limits` y `state.alarmLimits = payload.limits`
3. Añadir a `ClientCommand` typeScript types (ya se hace al regenerate tras cambiar protocol/sim-core)
4. Probar que `just check` y `cargo test --workspace` siguen verdes

## Fuera de alcance
- Nuevas rutas API más allá de `/api/session/{id}/command` existente.
- Persistencia de `frozen`/`alarmLimits` entre sesiones (se reinician al cerrar sesión).
- Cambios en lógica clínica DEA/Manual/Marcap (fuera de alcance de esta feature).
