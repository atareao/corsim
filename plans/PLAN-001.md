# PLAN-001 — Simulador BeneHeart D30 (corsim): arquitectura y roadmap
> Issue: [#1](https://github.com/atareao/corsim/issues/1) · Repo: https://github.com/atareao/corsim · Rama base: development

## Contexto

- Repo greenfield `/data/rust/corsim`: hoy solo existen `docs/` y `AGENTS.md`. Sin código, sin manifests, sin CI ni tests.
- Producto: simulador interactivo (táctil/pantalla) del monitor desfibrilador Mindray BeneHeart D30 para entrenamiento en RCP. Solo formación, no es dispositivo médico.
- Fuente de verdad del producto: `docs/ayuda de gemini ia DF.docx` (PRD funcional en español, primaria) y `docs/APP Monitor DF.pptx` (referencia visual, 9 slides: apagado/botonería, palas, menú ECG, DEA, parches, Manual, Marcapasos).
- No existen aún specs OpenSpec ni tests. Rige el flujo global SDD+TDD del `AGENTS.md` global de OpenCode (issue → plan en `plans/PLAN-NNN.md` → openspec change → TDD Red-Green-Refactor → archive), y la organización `plans/`/`docs/` de ese AGENTS.md global.
- Etiquetas de UI en español con terminología del dispositivo del PRD (p. ej. `Desfib/Marcap`, `Selecc energía`, `Frec marcap`, `Rest. alarma`, `Menú princip`).

## Decisiones cerradas por el usuario (2026-12-12)

1. **Versiones**: últimas absolutas estables verificadas en registries (no de memoria):
   - Rust/axum 0.8.9, tokio 1.54.2, tower-http 0.7.1, serde 1.0.230, serde_json 1.0.157, tracing 0.1.44, tracing-subscriber 0.3.23, uuid 1.29.3, thiserror 2.0.21, anyhow 1.0.105, dashmap 6.2.1, axum-extra 0.12.6, sqlx 0.9.1, ts-rs 12.0.1.
   - React 19.3.1, antd 6.7.3, Vite 8.4.2 (+ @vitejs/plugin-react 6.3.1), TypeScript 7.0.2, ESLint 10.17.0, zustand 5.1.0, @tanstack/react-query 5.108.7, uPlot 1.6.32.
   - Pinnear con lockfiles (`Cargo.lock`, package lock) en el scaffold. Fallback documentado: si TypeScript 7 / Vite 8 / antd 6 dan fricción con el toolchain (plugins, ESLint 10, ts-rs), bajar al estable maduro más cercano y anotar el cambio aquí y en `AGENTS.md`.
2. **Motor/transporte**: backend autoritativo + WebSocket. El servidor genera onda y estado; el cliente renderiza y envía comandos validados.
3. **Panel instructor**: ambos — mismo equipo (panel oculto) y dispositivo remoto (`/instructor` en otro PC/tablet, misma sala por red).
4. **Persistencia**: historial en SQLite (sqlx), no solo in-memory.
5. **Sesiones**: varias simultáneas (salas), cada grupo con su escenario e instructor.

## Arquitectura objetivo

```text
corsim/
├─ backend/                       # workspace Rust
│  ├─ crates/
│  │  ├─ sim-core/                # motor puro SIN tokio/axum/sqlx → TDD con #[test]
│  │  ├─ protocol/                # tipos de dominio compartidos + ts-rs → genera TS
│  │  ├─ store/                   # persistencia SQLite (sqlx), migraciones
│  │  └─ server/                  # axum: HTTP + WS + sirve SPA
├─ frontend/                      # Vite + React 19 + antd 6 + TS 7
│  ├─ src/
│  │  ├─ components/  hooks/  generated/  (tipos ts-rs)
├─ migrations/                    # SQL versionado de sqlx
├─ openspec/  plans/  docs/
└─ AGENTS.md
```

- `sim-core` puro: sin dependencias de web/IO. Toda la lógica clínica se testea ahí primero. Tick interno determinista (p. ej. 100 Hz); emisión de onda por WS a ~25–50 Hz en chunks.
- `protocol`: única fuente de verdad de tipos (`PatientProfile`, `Rhythm{Sinusal,VF,VT,Asistolia,PEA}`, `Accessory{Elect,Parche,Palas}`, `Energy`, `ChargeState`, `Pacer{rate,output,mode}`, `Sync`, eventos/comandos). Con `ts-rs 12` se exportan tipos TS a `frontend/src/generated/` (script `npm run gen:types`); no duplicar tipos a mano.
- `store`: aísla sqlx. Tablas `sessions(id, started_at, ended_at, patient_profile)` y `events(id, session_id, at, kind, payload_json)`. Migraciones en `migrations/`; flujo offline `SQLX_OFFLINE` + cache `.sqlx/` en CI.
- `server`: router axum, WS por sala, `tokio::sync::broadcast` por sala, registro de salas con `DashMap<SessionId, Room>` (o `RwLock<HashMap>`). Sirve el build estático del SPA (binario único al final).
- Frontend: rutas `/` (monitor) e `/instructor`. antd solo para chasis/paneles/botones/barras; trazados SIEMPRE en `<canvas>` con uPlot (no SVG). Estado UI con zustand; datos de servidor con TanStack Query cuando aplique.

### Tarea 1: Entrada — GitHub Issue

**Archivos:**
- Modificar: `AGENTS.md`
- Modificar: `plans/PLAN-001.md`

- [ ] **Paso 1:** Abrir GitHub Issue de la feature con `gh issue create`, asignado al usuario, describiendo el alcance.
- [ ] **Paso 2:** Referenciar el número del issue en este plan y en `AGENTS.md`.
- [ ] **Paso 3:** No empezar ninguna fase sin issue.

### Tarea 2: Scaffold

**Archivos:**
- Crear: `backend/crates/sim-core/`, `backend/crates/protocol/`, `backend/crates/store/`, `backend/crates/server/`
- Crear: `frontend/` (Vite + React + TypeScript + antd)
- Crear: `migrations/` (migraciones sqlx vacías)
- Crear: CI mínima

- [ ] **Paso 1:** Crear workspace `backend/` con 4 crates vacíos que compilan.
- [ ] **Paso 2:** Crear app Vite+React+TS+antd vacía, con versiones pinneadas vía lockfiles.
- [ ] **Paso 3:** Verificar `cargo test` y `vitest` verdes en vacío.
- [ ] **Paso 4:** Añadir CI mínima (fmt/clippy/test + tsc/lint/test). Solo estructura, sin features.

### Tarea 3: `protocol` + `sim-core`

**Archivos:**
- Modificar: `backend/crates/protocol/`
- Modificar: `backend/crates/sim-core/`
- Generar: `frontend/src/generated/` (vía `npm run gen:types`)

- [ ] **Paso 1:** Definir tipos de dominio compartidos en `protocol` y exportarlos a TS con ts-rs.
- [ ] **Paso 2:** Implementar generadores de onda por ritmo y transiciones por descarga en `sim-core` (TDD puro, `#[test]`, sin I/O).
- [ ] **Paso 3:** Verificar objetivo: ritmo sinusal estable, FV→descarga→sinusal según regla, asistolia plana, PEA con actividad sin pulso.

### Tarea 4: `store`

**Archivos:**
- Modificar: `backend/crates/store/`
- Crear: `migrations/`

- [ ] **Paso 1:** Definir esquema (`sessions`, `events`) y migraciones sqlx.
- [ ] **Paso 2:** Implementar append/listado/export de eventos (TDD con SQLite en memoria o temporal; `SQLX_OFFLINE` en CI).

### Tarea 5: `server`

**Archivos:**
- Modificar: `backend/crates/server/`

- [ ] **Paso 1:** Implementar router axum, creación de sala y WS por sala con broadcast.
- [ ] **Paso 2:** Validar rol (monitor/instructor) en el servidor.
- [ ] **Paso 3:** Servir el SPA estático.
- [ ] **Paso 4:** Verificar con test de integración WS (2 clientes monitor+instructor ven el mismo tick).

### Tarea 6: Chasis UI

**Archivos:**
- Modificar: `frontend/src/components/`

- [ ] **Paso 1:** Implementar status bar, botonería física (25%), pestañas de terapias y layout 75/25.
- [ ] **Paso 2:** Sin lógica clínica aún más allá de encendido/apagado.

### Tarea 7: Trazados + vitales

**Archivos:**
- Modificar: `frontend/src/components/`
- Modificar: `frontend/src/hooks/`

- [ ] **Paso 1:** Renderizar canvas uPlot (ECG/SpO2/Resp) con valores numéricos.
- [ ] **Paso 2:** Aplicar alarmas 120/50 y 30/8 y cronómetro desde el encendido.

### Tarea 8: Modos DEA/Manual/Marcap

**Archivos:**
- Modificar: `backend/crates/sim-core/`
- Modificar: `frontend/src/components/`

- [ ] **Paso 1:** Implementar lógica clínica completa en `sim-core`.
- [ ] **Paso 2:** Sincronizar controles (energía −/+ físicos y táctiles, Charge, Shock/flash, Sync con marcas R, palas = doble botón, marcap defaults 70/30).

### Tarea 9: Panel instructor

**Archivos:**
- Modificar: `frontend/src/components/`
- Crear: ruta `/instructor`

- [ ] **Paso 1:** Panel oculto en la misma pantalla.
- [ ] **Paso 2:** Ruta `/instructor` remota: cambio de ritmo en vivo, accesorios/impedancia.

### Tarea 10: Resumen de rescate + export

**Archivos:**
- Modificar: `backend/crates/store/`
- Modificar: `backend/crates/server/`
- Modificar: `frontend/src/components/`

- [ ] **Paso 1:** Generar timeline desde SQLite (encendido, fármacos, intubación, descargas con julios/modo).
- [ ] **Paso 2:** Exportar a JSON/CSV (y PDF si se decide).

### Tarea 11: Empaquetado y cierre

**Archivos:**
- Crear: `docs/<feature>.md`
- Modificar: `AGENTS.md`
- Renombrar: `plans/PLAN-001.md` → `plans/PLAN-001-ARCHIVED.md`

- [ ] **Paso 1:** Binario único sirviendo el SPA y README.
- [ ] **Paso 2:** Crear `docs/<feature>.md` y actualizar `AGENTS.md` con comandos reales verificados.
- [ ] **Paso 3:** Archivar este plan a `plans/PLAN-001-ARCHIVED.md` y archivar el change de OpenSpec.

## Protocolo WebSocket (JSON)

- Endpoint: `GET /ws/session/{id}?role=monitor|instructor` (SessionId = UUID corto, código de sala).
- `ServerEvent`: `State`, `WaveChunk`, `LogAppended`, `Alarm`.
- `ClientCommand`: `Power`, `SetEnergy`, `Charge`, `Shock`, `SetRhythm` (solo instructor), `SetAccessory`, `SetPacer`, `SyncToggle`, `LogEvent`, `Export`.
- Todos los comandos se validan en `sim-core` (p. ej. rol instructor para `SetRhythm`; regla palas = dos botones).

## Modelo de dominio e invariantes (del PRD)

- Layout: izquierda ~75% pantalla táctil (trazados arriba, panel terapia/menú abajo); derecha ~25% botonería física siempre visible: Power, Energía −/+, Charge (amarillo), Shock (naranja, parpadea cargado), AED, dial de navegación. Palas externas opcionales (Ápice/Esternón) con botones naranjas.
- Barra de estado superior siempre visible al encender: perfil (Adulto/Pediátrico), cronómetro RCP (arranca al encender), origen/ganancia (`Elect`/`Parche`/`Palas`, `x2`), banner central de alertas (blanco info / rojo crítico, p. ej. alarma silenciada), batería/red/reloj.
- Monitorización base: ECG verde (FC ppm, alarmas 120/50), SpO2/pleth cian (90–100%), Resp amarillo (rpm, 30/8). Acciones rápidas: Rest. alarma, Congelar, Registro Rescate, Imprimir, Menú princip, Función Desfib/Marcap.
- Modos (pestañas inferiores cerrables con X):
  - DEA: gráfico parches, estados guiados voz/texto (conectar → analizando → descarga recomendada/no → pulse naranja), Energía 200 J, contador Desc, barra eventos RCP (Adrenalina 1 mg, Amiodarona 300 mg, Atropina, Resumen de rescate, volumen, Menú principal).
  - Manual: feedback RCP (vel. cpm, óptimo 100–120, ciclo 2:00), Energía/Desc/impedancia (p. ej. 51 Ω), selector energía sincronizado con −/+ y Charge físicos, botón Activar sinc. (marca ondas R).
  - Marcap: fijo/demanda, aviso «Aplique electrodos ECG», frec default 70 ppm, salida default 30 mA, Bloq. pant., Rest. alarma.
- Reglas clínicas: con fuente `Palas`, la descarga manual exige ambos botones de palas (frontal bloqueado); Charge emite tono ascendente y estado listo; Shock parpadea cargado; Sync anota ondas R.
- Instructor: cambio de ritmo en vivo (Sinusal, FV, TV, Asistolia, PEA), conectar/desconectar accesorios y mala impedancia, exportar Resumen de rescate (encendido, fármacos, intubación, cada descarga con julios y modo).

## Fidelidad visual — CRÍTICO (réplica del original)

Requisito del usuario (2026-12-12): la UX debe ser PROFESIONAL y el simulador debe verse **IGUAL que el equipo original**. No es "inspirado en": es una réplica fiel de la interfaz del Mindray BeneHeart D30.

- **Fuente visual de verdad**: fotografías reales del equipo extraídas del `.pptx` y persistidas en `docs/referencia/`:
  - `docs/referencia/01-apagado-botoneria.png` — estado apagado: pantalla negra + botonería física derecha.
  - `docs/referencia/02-palas-manuales.png` — palas externas (ápice/esternón, botón naranja "3").
  - `docs/referencia/03-monitorizacion-base.png` — pantalla de monitorización base (ECG/Plet/Resp) y barras superior e inferior.
  - `docs/referencia/04-modo-dea.png` — modo DEA.
  - `docs/referencia/05-modo-manual.png` — modo Manual.
  - `docs/referencia/06-modo-marcap.png` — modo Marcapasos.
  - `docs/referencia/07-parches-europads.png` — parches (referencia de accesorio, no UI).
- **Obligación de las fases de UI**: cada pantalla se implementa comparando contra su foto de referencia hasta que coincida en composición, proporciones, colores, tipografía y textos. Las fotos son el criterio de aceptación visual.
- **Composición exacta** (de las fotos): pantalla táctil ~75% del ancho a la izquierda; columna de botonería física ~25% a la derecha, con botones redondeados apilados verticalmente (Power arriba, luego −/+, Charge amarillo, Shock naranja con icono ⚡, AED blanco con borde negro, y dial giratorio abajo del todo). Sobre la pantalla, marca `mindray` arriba-izquierda y `BeneHeart D30` arriba-derecha de la carcasa.
- **Paleta y estilo (tomados de las fotos)**: fondo de pantalla azul muy oscuro/casi negro; ECG verde, Plet/SpO2 cian, Resp amarillo, ECG/SpO2/Resp con etiquetas de color; zona de terapia inferior con fondo azul oscuro; pestañas con la activa rellena (DEA naranja-amarillo, Manual amarillo, Marcap verde-cian según foto); `Energía`/`Desc` en ambar/naranja; impedancia en verde; botones físicos con acabado plástico, bisel y sombra realistas; LED/retroiluminación donde el original la tiene.
- **Barra superior exacta**: silueta de paciente + perfil (`Adulto`), cronómetro grande (mm:ss) que arranca al encender, origen/ganancia (`Elect`/`Parche`/`Palas`, `x2`), etiqueta `Terapia`/`Monitor`, banner central de alertas (blanco con texto tipo `Mantenimiento preventivo ...`; rojo con campana tachada tipo `Alarm desac`), iconos de red/impresión/grabación, indicador de batería verde y fecha-hora (`DD-MM-AAAA HH:MM`).
- **Barra inferior de la vista base exacta**: `Rest. alarma` (amarillo), `Congelar`, `Registro Rescate`, `Imprimir`, `>>`, `Menú princip`, y `Función Desfib/Marcap` (naranja, destacado). Iconos pequeños verdes abajo-izquierda (red/impresora/grabación).
- **Textos y etiquetas**: en español, idénticos a las fotos y al PRD (`Conecte cable electr`, `Selecc energía: (J)`, `Cargar`/`Carga`, `Activar sinc.`, `Inic. temp.`, `Bloq. pant.`, `Rest. alarma`, `Frec marcap / ppm`, `Salida marcap / mA`, `Modo fijo`/`Modo deman.`, `Aplique electrodos ECG`, `Adrenalina 1 mg`, `Amiodarona 300 mg`, `Atropina`, `Intubación traqueal`, `Resumen de rescate`, `Menú principal`).
- **Estados visuales obligatorios**: apagado (pantalla negra, botonería visible), encendido, carga (botón Charge cambia a estado "cargado", tono ascendente, barra de progreso), Shock armado (botón naranja parpadeando), Sync activo (marcas de onda R sobre el ECG).
- **Tokens de diseño**: definir paleta/tipografía/espaciados en un único sitio (design tokens) para que todas las pantallas sean coherentes; usar una tipografía sans estrecha/condensada cercana a la del equipo.
- **Responsive/uso táctil**: layout pensado para pantalla táctil; áreas táctiles amplias y sin scroll en resoluciones de equipo; a la vez, escalable a tablet para el panel de instructor.
- **Aceptación visual**: cada pantalla de UI pasa revisión contra su foto de `docs/referencia/`; se documentan en `docs/` las capturas del resultado para comparación.

## Roadmap por fases (cada fase = issue GitHub → openspec change → TDD → verificación CLI)

0. **Entrada**: abrir GitHub Issue de la feature (asignado al usuario) y referenciar su número en este plan; actualizar `AGENTS.md` con el número y con los comandos reales cuando existan. Sin issue no se empieza.
1. **Scaffold**: workspace `backend/` (4 crates vacíos que compilan), app Vite+React+TS+antd vacía, versiones pinneadas, `cargo test`/`vitest` verdes en vacío, migraciones sqlx vacías, CI mínima (fmt/clippy/test + tsc/lint/test). Tocar solo estructura, sin features.
2. **`protocol` + `sim-core`**: tipos + generadores de onda por ritmo y transiciones por descarga (TDD puro, `#[test]`, sin I/O). Objetivo verificable: ritmo sinusal estable, FV→descarga→sinusal según regla, asistolia plana, PEA con actividad sin pulso.
3. **`store`**: esquema, migraciones, append/listado/export de eventos (TDD con SQLite en memoria o temporal; `SQLX_OFFLINE` en CI).
4. **`server`**: router, crear sala, WS por sala con broadcast, validación de rol, servido del SPA estático. Verificar con test de integración WS (2 clientes monitor+instructor ven el mismo tick).
5. **Chasis UI**: status bar, botonería física (25%), pestañas terapias, layout 75/25. Sin lógica clínica aún más allá de encendido/apagado.
6. **Trazados + vitales**: canvas uPlot (ECG/SpO2/Resp), valores numéricos y alarmas 120/50 y 30/8, cronómetro desde encendido.
7. **Modos DEA/Manual/Marcap**: lógica clínica completa en `sim-core` + controles sincronizados (energía −/+ físicos y táctiles, Charge, Shock/flash, Sync con marcas R, palas = doble botón, marcap defaults 70/30).
8. **Panel instructor**: oculto en misma pantalla + ruta `/instructor` remota; cambio de ritmo en vivo, accesorios/impedancia.
9. **Resumen de rescate + export**: timeline desde SQLite (encendido, fármacos, intubación, descargas con julios/modo) a JSON/CSV (y PDF si se decide).
10. **Empaquetado y cierre**: binario único sirviendo el SPA, README, `docs/<feature>.md`, actualizar `AGENTS.md` con comandos reales verificados, archivar este plan a `plans/PLAN-001-ARCHIVED.md` y archivar el change de OpenSpec.

## Verificación y convenciones

- Rust: `cargo test`, `cargo check`, `cargo clippy -- -D warnings` (cero warnings), `cargo fmt --check`. Tests unitarios junto al código; integración en `tests/`.
- Frontend: `npx vitest run`, `npx tsc --noEmit` (obligatorio), `npm run lint`. Tests colocated `Component.test.tsx` con `@testing-library/react` + `user-event`.
- Strict verification: nada se da por bueno sin salida CLI real. Una tarea por sesión; estado en ficheros, no solo en conversación.
- Git: gitflow + conventional commits con gitmoji según el `AGENTS.md` global; ramas `feature/*` desde `development`, PRs vía `gh`. Nunca commits directos a `main`/`development`.
- Riesgos a vigilar: TS 7 nativo con plugins/ESLint/`ts-rs`; antd 6 cambió tokens/API vs v5 (verificar cada componente en Context7 antes de usarlo); sqlx 0.9 puede requerir `sqlx-cli` (`cargo install sqlx-cli`) para migraciones/offline.

## Fuera de alcance (v1)

- Uso clínico real / certificación como dispositivo médico.
- Persistencia multi-servidor o HA; SQLite en un solo proceso basta para v1.
- Autenticación completa de usuarios (las salas por código basta para formación).

## Tareas abiertas antes de codificar

- [x] Issue GitHub de la épica: [#1](https://github.com/atareao/corsim/issues/1) (asignado a atareao).
- [ ] Confirmar fallback de versiones si el scaffold revela fricción (TS7/Vite8/antd6).
- [ ] Confirmar formato de salida del Resumen de rescate (JSON/CSV/PDF) en la fase 9.
- [ ] Definir los design tokens y la fuente tipográfica que mejor repliquen el original, guardándolos en un único módulo reutilizable por todas las pantallas.
