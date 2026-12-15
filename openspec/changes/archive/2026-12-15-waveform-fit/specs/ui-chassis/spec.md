# Spec Delta: ui-chassis

## ADDED Requirements

### Requirement: Waveform plot fits container
El gráfico uPlot de cada canal de monitorización (ECG, Plet, Resp) SHALL medir el **ancho real** de su contenedor y redimensionarse automáticamente al cambiar el tamaño (rotación, resize de ventana) **sin recrear** la instancia uPlot (el streaming sigue por `setData`). El **alto** del plot SHALL respetar la altura de la fila del canal según `rowHeightFor(channel)` (ECG=110, Plet=52, Resp=64, tokens en `theme/tokens.ts`).

#### Scenario: Plot receives container width on mount
- **GIVEN** un `RealWaveformCanvas` montado en un contenedor con ancho real (p. ej. 1200 px)
- **WHEN** se crea la instancia uPlot
- **THEN** el plot se inicializa con el ancho medido del contenedor (no 800 px fijo) y el alto correspondiente al canal

#### Scenario: Plot resizes without recreation on container resize
- **GIVEN** un `RealWaveformCanvas` con plot uPlot ya creado
- **WHEN** el contenedor cambia de tamaño (p. ej. rotación de 1200→800 px)
- **THEN** se llama `plot.setSize({width: 800, height: ...})` exactamente una vez por notificación del `ResizeObserver`
- **AND** la factoría de creación (`uPlotFactory`) **NO** se vuelve a invocar (sin recreación)

#### Scenario: Plot height follows channel row height
- **GIVEN** canales `ecg`, `pleth`, `resp`
- **WHEN** se crea/redimensiona el plot
- **THEN** el alto usado es `rowHeightFor('ecg')` = 110, `rowHeightFor('pleth')` = 52, `rowHeightFor('resp')` = 64 (tokens `layout.waveformRowHeight*`)

#### Scenario: ResizeObserver factory is injectable for tests
- **GIVEN** un test que inyecta `resizeObserverFactory` mock
- **WHEN** se monta el componente
- **THEN** el mock se usa para simular cambios de tamaño y se verifica `setSize` llamado con el tamaño correcto
