# Spec Delta: ui-chassis

## ADDED Requirements

### Requirement: Geometric tokens single source
Las dimensiones geométricas de los componentes del chasis y paneles SHALL provenir de `tokens.ts` (`layout`/`responsive`), sin literales absolutos (`maxWidth`/`minWidth`/`width`/`height`/`minHeight`) incrustados en el JSX.

#### Scenario: Chassis dimensions from tokens
- **WHEN** se renderizan `Chassis`, `StatusBar`, `DeaPanel`, `PacerPanel` e `InstructorPage`
- **THEN** sus dimensiones fijas proceden de `tokens.ts` (sin literales numéricos absolutos en los estilos)
