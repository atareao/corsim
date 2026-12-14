# Spec Delta: ui-chassis

## MODIFIED Requirements

### Requirement: Patient profile selector
The status bar SHALL display the active patient profile as `Adulto`, `Ped.` or `Neon.`, and the profile SHALL be switchable among the three categories (device `menu-02`).

#### Scenario: Default profile
- **WHEN** el equipo se enciende
- **THEN** el perfil mostrado es `Adulto`

#### Scenario: Three categories
- **WHEN** se abre el selector de perfil
- **THEN** se ofrecen `Adulto`, `Ped.` y `Neon.`

#### Scenario: Changing category updates default energy
- **WHEN** el usuario cambia la categoría de paciente
- **THEN** la energía por defecto se actualiza al valor de esa categoría

### Requirement: Energy control
The physical `−`/`+` buttons SHALL adjust the selected manual energy by stepping through the manual ladder `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}` J, and the energy SHALL be reflected in the therapy area.

#### Scenario: Increase energy
- **WHEN** se pulsa `+` estando por debajo del máximo
- **THEN** la energía seleccionada sube al siguiente escalón del manual

#### Scenario: Clamp at bounds
- **WHEN** se pulsa `+` (o `−`) en el valor máximo (360 J) o mínimo (10 J)
- **THEN** la energía no cambia

### Requirement: Pacer panel functional
The `Marcap` tab SHALL render: Fixed/Demand toggle (default **Demanda**), Rate stepper (30–210 ppm), Output stepper (0–200 mA, step 5 mA), ECG-electrodes warning banner when accessory ≠ `Elect`, pacing spikes overlay on ECG trace when active. `Bloq. pant.` and `Rest. alarma` buttons present.

#### Scenario: Pacer spikes on ECG
- **WHEN** Pacer activo, output > threshold
- **THEN** trazado ECG muestra spikes verticales estrechos a la rate programada

#### Scenario: Electrodes warning
- **WHEN** `accessory == "Parche"` y Pacer activo
- **THEN** banner "Electrodos ECG requeridos" visible

#### Scenario: Default mode is Demand
- **WHEN** se abre el modo Marcap
- **THEN** el toggle muestra `Demanda` activo y la frecuencia/salida en 70 ppm / 30 mA

## ADDED Requirements

### Requirement: Main menu panel
La UI SHALL implementar el panel **Menú principal** con la composición y el contenido de la foto real `menu-06`: una rejilla de botones organizada en columnas (p. ej. `Contraste`, `Bloqueo pant.`, `Gestión paciente`, `Volumen`, `Imprimir`, `Tend. tabular`, `Tend. gráfica`, `Arritmia`, `Eventos`, `Envío energía`, `Ajust.`, `Estadísticas`, `ECG 12 deriv.`, `Contraste alto`, `Salir`), con textos en español y estilos tomados de `tokens.ts`. Los ítems que correspondan a funciones no presentes en el simulador SHALL mostrarse no operativos.

#### Scenario: Principal menu opens
- **WHEN** el usuario pulsa la acción rápida `Menú princip`
- **THEN** se muestra la rejilla de botones del Menú principal replicando la foto `menu-06`

#### Scenario: Non-functional items
- **WHEN** el usuario pulsa un ítem cuya función no está implementada en el simulador
- **THEN** el ítem no ejecuta ninguna acción y permanece visible

### Requirement: Resus record panel
La UI SHALL implementar el modal **Registro Rescate** con la composición de la foto real `menu-05`: parrilla de *Medicina habitual* (`Adrenalina 1 mg`, `Amiodarona 300 mg`, `Lidocaína 100 mg`, `Atropina 1 mg`, `Adenosina 6 mg`, `Dopamina 400 mg`, `Aminofilina 250 mg`, `Naloxona 0,4 mg`), *Medici. tratamiento* (`Inhalación de oxígeno`, `Ventilación`, `Intubación traqueal`, `Soporte para el cuello`, `Control de hemorragia`, `Vendaje`, `Inmovilización`), columna *Histo (hora)* y las acciones `Impresión`, `Registro de constantes vitales` y `Guardar`.

#### Scenario: Resus record opens
- **WHEN** el usuario pulsa la acción rápida `Registro Rescate`
- **THEN** se muestra el modal con la parrilla de fármacos/eventos replicando la foto `menu-05`

### Requirement: DEA voice prompts
El panel DEA SHALL mostrar el mensaje de voz correspondiente al estado del flujo (`DeaState`), según el manual §5.7, en español: «Conecte cable eléctr.» (sin cable), «Aplique parches.» (parches sin colocar), «Analizando. No toque al paciente.», «Descarga recomendada.», «Descarga no recomendada.», «No toque al paciente. Pulse «Shock».», «Descarga aplicada.» y «Carga anulada.».

#### Scenario: Prompt por estado
- **WHEN** el `DeaState` cambia (conectar → aplicar parches → analizar → asesorar → cargar → descargar)
- **THEN** el panel muestra el mensaje correspondiente según el manual §5.7

#### Scenario: Carga anulada
- **WHEN** se cancela la carga
- **THEN** el panel muestra «Carga anulada.»
