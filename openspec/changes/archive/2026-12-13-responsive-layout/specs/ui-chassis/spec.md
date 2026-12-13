# Spec Delta: ui-chassis

## MODIFIED Requirements

### Requirement: Equipment composition
The UI SHALL fill the entire viewport by default, keeping the D30 composition (a touchscreen area and a physical-button area) without a fixed 4:3 letterboxed frame. In landscape orientation the touchscreen SHALL sit on the left and the button panel on the right; in portrait orientation the button panel SHALL dock to the bottom and the touchscreen above. Both areas SHALL scale with the viewport (relative units / `clamp`) with no fixed pixel sizes that overflow.

#### Scenario: Split layout
- **WHEN** se monta la ruta `/`
- **THEN** el chasis contiene un área de pantalla táctil y una columna de botonería física, con el cuerpo y el bezel alrededor (composición D30, ahora a pantalla completa)

#### Scenario: Llena la pantalla en apaisado
- **WHEN** el viewport es apaisado
- **THEN** el chasis ocupa todo el viewport con la pantalla táctil a la izquierda y la botonería a la derecha, sin letterboxing 4:3 ni scroll

#### Scenario: Llena la pantalla en vertical
- **WHEN** el viewport es vertical
- **THEN** el chasis ocupa todo el viewport con la botonería abajo y la pantalla táctil arriba, sin scroll

#### Scenario: Sin desbordes por tamaño fijo
- **WHEN** el viewport cambia de tamaño o se rota el dispositivo
- **THEN** los elementos se reescalan sin desbordar el viewport

## ADDED Requirements

### Requirement: Touch ergonomics
El chasis SHALL be usable on touch devices: interactive controls SHALL be at least 44×44 CSS px, the layout SHALL honor `env(safe-area-inset-*)`, and page scroll, double-tap zoom and text selection on controls SHALL be disabled (`overscroll-behavior: none`, `touch-action: manipulation`, `user-select: none`).

#### Scenario: Objectives táctiles suficientes
- **WHEN** el equipo se usa en una pantalla táctil
- **THEN** los botones operables (Power, −/+, Charge, Shock, AED, dial, acciones rápidas) tienen al menos 44×44 px

#### Scenario: Sin zoom/scroll accidental
- **WHEN** el usuario toca y desliza sobre la UI
- **THEN** no hay zoom por doble-tap, ni scroll de página, ni selección de texto no deseada

#### Scenario: Márgenes seguros (notch)
- **WHEN** el dispositivo tiene recortes/notch
- **THEN** el contenido respeta `safe-area-inset-*` y no queda oculto

### Requirement: Optional replica mode
The chassis SHALL offer an optional "replica" mode that restores the faithful centered 4:3 device frame; it SHALL be off by default (full-screen is the default).

#### Scenario: Réplica opcional
- **WHEN** el usuario activa el modo réplica
- **THEN** el chasis vuelve al encuadre 4:3 centrado y fiel, y puede desactivarlo para volver a full-screen
