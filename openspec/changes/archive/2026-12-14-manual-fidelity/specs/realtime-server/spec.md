# Spec Delta: realtime-server

## ADDED Requirements

### Requirement: Patient profile in room state
El servidor SHALL incluir el perfil de paciente activo (`Adult`|`Pediatric`|`Neonate`) en el `State` difundido y SHALL aceptar un comando para cambiarlo. Al cambiarlo, el motor SHALL recalcular la energía por defecto según la categoría y el estado SYNC vigente.

#### Scenario: Profile in broadcast state
- **WHEN** el cliente recibe un `State`
- **THEN** incluye el perfil de paciente activo (`Adult`/`Pediatric`/`Neonate`)

#### Scenario: Command changes profile
- **WHEN** el cliente envía el comando de cambio de perfil de paciente
- **THEN** el servidor lo aplica al motor, recalcula la energía por defecto de esa categoría y lo refleja en el `State`
