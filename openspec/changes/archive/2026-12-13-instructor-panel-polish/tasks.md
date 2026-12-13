# Tasks — instructor-panel-polish

## 1. Frontend: contraste de botones
- [x] 1.1 Token(s) de botón (fondo/borde/texto) en `tokens.ts` para fondo oscuro.
- [x] 1.2 Aplicar a los `Button` de `InstructorControls` (Ritmo/Accesorio/Impedancia/Eventos) + test que no introduce literales de color.

## 2. Frontend: realimentación de impedancia
- [x] 2.1 RED: test de que tras `setImpedance` sin `manualState` se muestra la impedancia fijada; y que con `manualState` se prefiere la lectura viva.
- [x] 2.2 GREEN: recordar último valor comandado + nota "fijada" cuando no hay lectura viva.

## 3. Backend: limpieza (reviewer)
- [x] 3.1 Quitar `ImpedanceOutOfRange::source()` redundante; simplificar cota de rango en `set_impedance`.
- [x] 3.2 Puertas backend verdes.

## 4. Cierre
- [x] 4.1 Puertas frontend verdes; verificación visual; archivar el change.
