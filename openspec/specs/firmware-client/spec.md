# firmware-client Specification

## Purpose
Define el comportamiento observable del cliente de firmware (scaffold nRF52/ESP32 emulado en host): cómo se da de alta una sesión, cómo se suscribe al stream de estado con un rol, cómo parsea eventos y cómo envía comandos con role-gate frente al backend corsim.

## Requirements

### Requirement: Alta de sesión
El cliente de firmware MUST poder dar de alta una sesión frente al backend antes de consumir el stream.

#### Scenario: Sesión creada
- **WHEN** el cliente arranca sin id de sesión configurado
- **THEN** solicita la creación de sesión y obtiene un id no vacío utilizable para suscribirse al stream y enviar comandos

#### Scenario: Sesión reutilizada
- **WHEN** el cliente arranca con un id de sesión configurado por entorno
- **THEN** usa ese id directamente sin solicitar creación de nueva sesión

### Requirement: Suscripción SSE con rol
El cliente MUST suscribirse al stream de estado indicando su rol (`monitor` o `instructor`) y MUST parsear los eventos nombrados (`state`, `wave`, `log`, `error`) a eventos estructurados.

#### Scenario: Evento de estado recibido
- **WHEN** el backend emite un evento `state`
- **THEN** el cliente lo deserializa al evento de estado del protocolo y lo pone a disposición del consumidor

#### Scenario: Evento desconocido
- **WHEN** el stream entrega un evento con nombre desconocido
- **THEN** el cliente lo ignora sin interrumpir la suscripción

### Requirement: Reconexión automática
La conexión SSE MUST restablecerse ante caída, con backoff exponencial y tope máximo de espera.

#### Scenario: Reconexión tras caída
- **WHEN** la conexión cae (parada del servidor o corte de red)
- **THEN** el cliente vuelve a suscribirse con el mismo rol y sesión, y continúa recibiendo eventos

#### Scenario: Tope de backoff
- **WHEN** se producen fallos consecutivos
- **THEN** la espera crece de forma exponencial hasta un tope (30 s) y no crece indefinidamente

### Requirement: Envío de comandos con role-gate
El cliente MUST poder encolar y enviar comandos (p. ej. SetEnergy, SetRhythm) y MUST aplicar el role-gate en cliente: `monitor` NO MUST poder enviar `SetRhythm`/`SetAccessory`; `instructor` SÍ MUST poder enviarlos.

#### Scenario: Comando de energía aceptado
- **WHEN** un cliente con rol `instructor` envía `SetEnergy` con un valor de la escalera de energía
- **THEN** el backend lo acepta y en el stream se observa un evento `state` con la nueva energía

#### Scenario: Denegación por rol en cliente
- **WHEN** un cliente con rol `monitor` intenta enviar `SetRhythm`
- **THEN** el cliente lo rechaza localmente y notifica el error sin llegar a red

#### Scenario: Denegación por rol en servidor
- **WHEN** un rol `monitor` consigue enviar un comando de instructor
- **THEN** el backend lo rechaza y se recibe un evento `error` en el stream

### Requirement: Binario mock de firmware
El crate MUST proveer un binario ejecutable que realiza el ciclo completo (alta, suscripción, envío de comandos) configurable por variables de entorno.

#### Scenario: Mock guiado por entorno
- **WHEN** se lanza el binario con `CORSIM_BASE_URL`, `CORSIM_ROLE` y un id de sesión (o sin él para crearlo)
- **THEN** se conecta, se suscribe según rol y registra los eventos recibidos y los comandos enviados
