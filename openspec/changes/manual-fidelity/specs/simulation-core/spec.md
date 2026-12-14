# Spec Delta: simulation-core

## ADDED Requirements

### Requirement: Manual defibrillation energy ladder
El motor SHALL exponer una única escalera de energía para la desfibrilación manual con los valores `{10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360}` J y un máximo de 360 J, idéntica a la del equipo (manual §6.x/§22.7.2.2). Cualquier valor fuera de rango SHALL rechazarse con `EnergyOutOfRange`.

#### Scenario: Escalera correcta
- **WHEN** se consultan los escalones de energía disponibles
- **THEN** son `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}` J (sin 2,3,5,7 y sin duplicar 200)

#### Scenario: Máximo 360 J
- **WHEN** se intenta seleccionar una energía mayor que 360 J
- **THEN** la operación se rechaza con `EnergyOutOfRange`

### Requirement: Category-based default energy
La energía por defecto de la desfibrilación manual SHALL depender de la categoría de paciente y del modo: Adulto 200 J, Pediátrico 100 J, Adulto en SYNC 120 J y Pediátrico en SYNC 25 J (manual §22.7.2.2). Al cambiar la categoría de paciente, la energía por defecto SHALL recalcularse.

#### Scenario: Adulto sin SYNC
- **WHEN** la categoría es Adulto y SYNC está inactivo
- **THEN** la energía por defecto es 200 J

#### Scenario: Pediátrico sin SYNC
- **WHEN** la categoría es Pediátrico y SYNC está inactivo
- **THEN** la energía por defecto es 100 J

#### Scenario: Adulto en SYNC
- **WHEN** la categoría es Adulto y SYNC está activo
- **THEN** la energía por defecto es 120 J

#### Scenario: Cambio de categoría
- **WHEN** cambia la categoría de paciente
- **THEN** la energía por defecto se actualiza al valor de la nueva categoría

### Requirement: Pacer default mode and ranges
El modo de marcapasos por defecto SHALL ser **Demanda** (manual §22.7.2.3). La frecuencia SHALL abarcar 30–210 ppm (defecto 70) y la salida 0–200 mA (defecto 30), con un paso de salida de 5 mA.

#### Scenario: Modo por defecto
- **WHEN** se accede al modo Marcap
- **THEN** el modo activo es Demanda

#### Scenario: Rango de frecuencia
- **WHEN** se ajusta la frecuencia del marcap
- **THEN** el rango permitido es 30–210 ppm y el defecto 70 ppm

#### Scenario: Rango y paso de salida
- **WHEN** se ajusta la salida del marcap
- **THEN** el rango es 0–200 mA, el defecto 30 mA y el paso 5 mA

### Requirement: DEA voice prompts
El flujo DEA SHALL emitir los ocho mensajes de voz del manual §5.7, en español y coherentes con la terminología del equipo: «Conecte cable eléctr.», «Aplique parches.», «Analizando. No toque al paciente.», «Descarga recomendada.», «Descarga no recomendada.», «No toque al paciente. Pulse «Shock».», «Descarga aplicada.» y «Carga anulada.».

#### Scenario: Prompt en cada transición
- **WHEN** el flujo DEA transita entre estados (conectar cable → aplicar parches → analizar → asesorar → cargar → descargar)
- **THEN** se emite el prompt correspondiente a esa transición según el manual §5.7

#### Scenario: Carga anulada
- **WHEN** se cancela la carga
- **THEN** se emite «Carga anulada.»

### Requirement: Patient category Neonate
Las categorías de paciente SHALL ser tres — `Adult`, `Pediatric` y `Neonate` — como en el equipo (manual §3.6.1). La categoría `Neonate` SHALL aplicar su propia energía por defecto y sus límites de alarma.

#### Scenario: Tres categorías disponibles
- **WHEN** se consultan las categorías de paciente
- **THEN** están disponibles Adult, Pediatric y Neonate

#### Scenario: Neonate aplica sus parámetros
- **WHEN** la categoría es Neonate
- **THEN** la energía por defecto y los límites de alarma corresponden a la configuración Neonate del equipo
