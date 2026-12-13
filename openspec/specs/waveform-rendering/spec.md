# waveform-rendering Specification

## Purpose
TBD - created by archiving change responsive-layout. Update Purpose after archive.

## Requirements

### Requirement: Responsive waveform resize
Las trazas SHALL adaptarse al tamaño de su contenedor: al cambiar el tamaño del viewport (redimensión de ventana o rotación del dispositivo) el gráfico uPlot y el canvas de overlay SHALL redimensionarse mediante `ResizeObserver` → `setSize()`, sin recrear el gráfico.

#### Scenario: Redimensión adapta el trazado
- **WHEN** cambia el tamaño del contenedor de una traza (p. ej. rotación)
- **THEN** el gráfico uPlot se redimensiona (`setSize`) sin recrearse y las muestras siguen dibujándose

#### Scenario: Canvas de overlay sincronizado
- **WHEN** el contenedor cambia de tamaño
- **THEN** el canvas de overlay (equivalente al `width/height` del dispositivo) se ajusta junto al gráfico
