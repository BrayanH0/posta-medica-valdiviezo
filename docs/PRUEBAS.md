# Batería oficial de pruebas (auditoría)

> **Regla:** Cada cambio se compara con la línea base anterior. En los cambios correctivos (RFC) los resultados pueden cambiar a propósito. En la reorganización y en las refactorizaciones (LB-4 a LB-8) el resultado debe ser IGUAL al de la línea base anterior.
>
> Una refactorización no cambia el comportamiento externo: si en LB-4 a LB-8 un resultado cambia, ese cambio introdujo un error. Esto incluye las pruebas que hoy FALLAN por hallazgos correctivos sin RFC (por ejemplo P13, doble reserva, H-012): deben seguir fallando igual.

> **Regresión:** correr la batería completa (todas las pruebas, P01 en adelante) en cada línea base nueva es la **prueba de regresión** del proyecto. Su objetivo es comprobar que un cambio no rompió nada de lo que ya funcionaba y que lo que fallaba sigue fallando igual, salvo lo que el cambio corrige a propósito.
>
> **Pruebas unitarias en la regresión (desde 2026-10-21, tarea 9):** cada línea base nueva corre también las pruebas unitarias del frontend (U01–U32) y del backend (U33–U62 más las 3 clases de prueba que ya tenía el proyecto), con los comandos de la sección "Pruebas unitarias". Deben dar el **mismo resultado** que en la línea base anterior. En la reorganización y en las refactorizaciones (LB-4 a LB-8) eso significa que todas siguen pasando sin modificarlas, incluidas las que caracterizan errores conocidos. Si un RFC correctivo corrige a propósito un error caracterizado (por ejemplo H-022, H-029, H-031 o H-032), la prueba de ese error fallará: el RFC debe nombrarla y el usuario decide cómo se cambia.

**Tipos de prueba** (línea "Tipo:" en cada prueba):
- **Integración (API + base de datos):** se llama al backend con `curl` y se comprueba la respuesta contra los datos de la BD, sin navegador.
- **Sistema/E2E (navegador de punta a punta):** se usa la aplicación en el navegador como un usuario (frontend → backend → BD).
- **Aceptación:** prueba de punta a punta que verifica un criterio del usuario o de una RFC (por ejemplo, "registrar una cita", "cerrar sesión borra la sesión").
- **Unitaria:** prueba de una clase aislada (componente, servicio o controlador) con dobles de prueba (mocks) en lugar de `HttpClient`, `Router`, `AuthService` o los repositorios. No usa el backend real ni la base de datos. Ver la sección "Pruebas unitarias".

**Orden de ejecución:** las pruebas se corren en el orden del documento. P14–P16 dependen de P12 y P13 (que agregan 2 citas): en LB-0 se midieron con 23 citas en la BD.

**Entorno de la línea base (LB-0):** backend en `http://localhost:8080`, frontend en `http://localhost:4200`, base `posta_medica_valdiviezo` recién cargada con `BDPostaMedica.sql`.
Las pruebas de navegador se hacen con Playwright, **una pestaña nueva por caso**, escribiendo en el formulario.

**Credenciales de prueba:** paciente `12345678` / `123456` · médico `10000001` / `123456` · admin `87654321` / `123456`.

**Nota sobre "esperado":** el resultado esperado describe el comportamiento correcto. Si en la línea base lo obtenido no coincide, la prueba queda como FALLA y se enlaza el hallazgo. En cada línea base se compara contra lo **obtenido** en la línea base anterior.

---

### P01 — Endpoints GET de catálogos y listados
- Tipo: Integración (API + base de datos)
- Qué se hace: `curl` a `/api/cie`, `/api/cita`, `/api/disponibilidad_medico`, `/api/especialidad`, `/api/estado_cita`, `/api/estado_paciente`, `/api/evolucion_clinica`, `/api/historia_clinica`, `/api/medico`, `/api/medico/conEspecialidad`, `/api/medico/especialidad/1`, `/api/paciente`, `/api/ubigeo`, `/usuarios`.
- Esperado: HTTP 200 con datos en todos.
- Obtenido: 200 en los 14. Tamaños: cie 291 B, cita 2811 B, disponibilidad_medico 8632 B, especialidad 554 B, estado_cita 458 B, estado_paciente 461 B, evolucion_clinica 1443 B, historia_clinica 746 B, medico 2003 B, medico/conEspecialidad 2492 B, medico/especialidad/1 407 B, paciente 2949 B, ubigeo 311 B, usuarios 99 B.
- Resultado: **PASA**

### P02 — Endpoints de reportes y consultas agregadas
- Tipo: Integración (API + base de datos)
- Qué se hace: `curl` a `/api/reportes/dashboard`, `/api/reportes/resumen`, `/api/reportes/ingresosMensuales`, `/api/cita/porEstado`, `/api/cita/porEspecialidad`, `/api/citas/medico/1/fecha/2023-07-01`.
- Esperado: HTTP 200 con datos.
- Obtenido: 200 en los 6. Ejemplos: `porEstado` → `[{"estadoCita":"Pendiente","cantCita":2},{"estadoCita":"Confirmada","cantCita":1},{"estadoCita":"Cancelada","cantCita":1},{"estadoCita":"Atendida","cantCita":17…`; `citas/medico/1/fecha/2023-07-01` → `[{"idCita":1,"id_paciente":1,"id_medico":1,"fecha_cita":"2023-07-01","hora_cita":"09:00:00","motivo":"Chequeo general","estado_cita":4}]`.
- Resultado: **PASA**

### P03 — Endpoints por ID
- Tipo: Integración (API + base de datos)
- Qué se hace: `curl` a `/api/cita/1`, `/api/medico/codigo/1`, `/api/paciente/codigo/1`, `/api/cie/1`, `/api/especialidad/1`, `/api/historia_clinica/1`, `/api/evolucion_clinica/1`, `/api/ubigeo/1`, `/api/estado_cita/1`, `/api/disponibilidad_medico/1`, `/api/disponibilidad_medico/medico/1`.
- Esperado: HTTP 200 con el registro pedido.
- Obtenido: 200 en los 11. Ejemplo: `/api/paciente/codigo/1` → `{"idPaciente":1,"nombres":"Juan","apellidos":"Perez Gomez","dni":"12345678","clave":"123456",…}`. La respuesta incluye la contraseña (ver H-007).
- Resultado: **PASA** (con hallazgo H-007)

### P04 — Endpoint resumen de médicos
- Tipo: Integración (API + base de datos)
- Qué se hace: `curl http://localhost:8080/api/medico/resumenMedico`
- Esperado: HTTP 200 con la cantidad de médicos por especialidad.
- Obtenido: `500 {"message":"Cannot instantiate query result type 'com.centro_valdiviezo.backend.dto.ResumenMedico' due to: Result class must have a single constructor with exac…`
- Resultado: **FALLA** → H-005

- **Actualización RFC-020 (2026-11-26, H-005):** con el cambio de RFC-020 el endpoint responde `200` con la cantidad de médicos por especialidad (`[{"id_especialidad":1,"cantidad_medicos":3},{"id_especialidad":2,"cantidad_medicos":3},…]`, 5 filas). Resultado: **PASA**. Lo anterior (500, FALLA) se conserva como el registro de las líneas base LB-3 a LB-11. Cubierta además por U108 y U109.

### P05 — Login por formulario: paciente
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: abrir `/login-paciente`, escribir `12345678` / `123456`, pulsar "Iniciar Sesión".
- Esperado: redirige a la pantalla del paciente y guarda la sesión.
- Obtenido: red `200 POST /login`; URL final `/welcome`; localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}`. "Mis Citas" muestra datos reales: `2023-07-01 - 09:00:00 Atendida Médico: Jorge Santos Ruiz … 2023-07-06 - 09:00:00 Pendiente Médico: […]` (nombre real ocultado el 2026-12-02, tarea 38).
- Resultado: **PASA**

### P06 — Login por formulario: médico
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: abrir `/login-medico`, escribir `10000001` / `123456`, pulsar "Iniciar Sesión".
- Esperado: redirige al panel médico y guarda la sesión con las mismas claves que los otros roles.
- Obtenido: red `200 POST /login`; URL final `/medico-dashboard`; localStorage `{"userId":"1","userName":"Jorge Santos Ruiz","userType":"medico"}`.
- Resultado: **PASA** (claves iguales a paciente; distintas de admin → H-002)

### P07 — Login por formulario: administrador
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: abrir `/login-admin`, escribir `87654321` / `123456`, pulsar "Iniciar Sesión".
- Esperado: redirige al panel admin y guarda la sesión con las mismas claves que los otros roles.
- Obtenido: red `200 POST /login`; URL final `/admin/inicio`; localStorage `{"userApellidos":"Principal","userDni":"87654321","userId":"1","userNombre":"Admin","userRol":"ADMIN","userTipo":"administrador"}`.
- Resultado: **FALLA** (claves distintas) → H-002

### P08 — Login con contraseña incorrecta (3 roles)
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: en cada login, DNI correcto y clave `malaclave`.
- Esperado: no entra, localStorage vacío, mismo mensaje de error en los 3 roles.
- Obtenido:
  - paciente: `401 POST /login`, se queda en `/login-paciente`, localStorage `{}`, mensaje "Credenciales inválidas".
  - médico: `401 POST /login`, se queda en `/login-medico`, localStorage `{}`, mensaje "Credenciales inválidas".
  - admin: `401 POST /login`, se queda en `/login-admin`, localStorage `{}`, mensaje "Error al iniciar sesión. Por favor intente nuevamente."
- Resultado: **PASA** en seguridad; **FALLA** en consistencia del mensaje → H-003

### P09 — Login directo a la API
- Tipo: Integración (API + base de datos)
- Qué se hace: `curl -X POST /login` con las credenciales de los 3 roles y con `00000000` / `x`.
- Esperado: 200 con los datos del rol; 401 con credenciales inválidas.
- Obtenido: paciente `200 {"tipo":"paciente","success":true,"id":1,…}`; médico `200 {"tipo":"medico","success":true,"cmp":"CMP12345","id":1,…}`; admin `200 {"tipo":"administrador","success":true,"rol":"ADMIN","id":1,…}`; inválido `401 {"error":"Credenciales inválidas"}`.
- Resultado: **PASA**

### P10 — Login de paciente con DNI inexistente y clave 123456
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: abrir `/login-paciente`, escribir `99999999` (no existe) / `123456`.
- Esperado: no entra; muestra "Credenciales inválidas".
- Obtenido: red `401 POST /login`; URL final `/welcome`; localStorage `{"userId":"1","userName":"Juan Perez (Mock)","userType":"paciente"}`. Entra como el paciente 1.
- Resultado: **FALLA** → H-001

### P11 — Módulo médico con el backend apagado
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: con sesión de médico, abrir Médico > Citas Pendientes con el backend corriendo; apagar el backend; recargar; comparar con `SELECT … FROM Cita WHERE estado_cita=1`.
- Esperado: con backend corriendo muestra las citas pendientes reales de la BD; con backend apagado muestra un error.
- Obtenido: en los dos casos muestra `101 Maria Lopez Quispe`, `102 Luis Torres Paz`, `103 Ana Diaz Ruiz`. No hace peticiones a `:8080`. Consola sin errores con el backend apagado. La BD tiene como pendientes `6 Juan Perez Gomez` y `8 Carlos Ruiz Diaz`; los IDs 101–103 no existen.
- Evidencia: `docs/evidencias/paso3b-medico-citas-pendientes-backend-apagado.png`
- Resultado: **FALLA** → H-004

### P12 — Registrar una cita nueva desde el formulario (paciente)
- Tipo: Aceptación
- Qué se hace: login por formulario `12345678` / `123456`; en "Registrar Cita" elegir Medicina General, Dr(a). Jorge Santos Ruiz, fecha `2026-10-26` (lunes), hora `10:00`, motivo "Prueba LB-0: control general"; pulsar "Confirmar Cita". Luego `SELECT * FROM Cita ORDER BY idCita DESC LIMIT 3;`
- Esperado: alerta de éxito, la cita queda guardada en la BD con estado Pendiente (1) y aparece en "Mis Citas".
- Obtenido: alerta "Cita registrada con éxito", redirige a `/welcome`. En la BD:
  ```
  | idCita | id_paciente | id_medico | fecha_cita | hora_cita | motivo                       | estado_cita |
  |     22 |           1 |         1 | 2026-10-26 | 10:00:00  | Prueba LB-0: control general |           1 |
  |     21 |          10 |         4 | 2023-12-24 | 11:00:00  | Alergia                      |           4 |
  |     20 |           9 |         3 | 2023-12-20 | 10:00:00  | Arritmia                     |           4 |
  ```
  `estado_cita = 1` (Pendiente). "Mis Citas" muestra `2026-10-26 - 10:00:00 Pendiente Médico: Jorge Santos Ruiz Especialidad: Medicina General Motivo: Prueba LB-0: control general`.
- Evidencia: `docs/evidencias/paso4a-registrar-cita-formulario-pestanaA.png`, `docs/evidencias/paso4-mis-citas-con-cita-nueva.png`
- Resultado: **PASA**
- Nota de método: en pestañas de Playwright que no están al frente, el clic en el botón de hora no actualiza el componente (`hora_cita` queda en `""`). Con la pestaña al frente funciona. Es una limitación de la herramienta de prueba, no de la aplicación.

### P13 — Doble reserva (mismo médico, fecha y hora)
- Tipo: Aceptación
- Qué se hace: con la cita 22 ya guardada, intentar otra cita con el mismo médico (1), fecha (`2026-10-26`) y hora (`10:00`).
  1. Pestaña B abierta **antes** de guardar la cita 22: la lista de horas sigue mostrando `10:00` como libre (`horariosDisponibles` = `["08:00",…,"09:40","10:00","10:20"]`).
  2. Pestaña nueva abierta **después**: la lista ya no incluye `10:00` (`contiene1000: false`).
  3. Se envía a la API el mismo POST que manda la pestaña B al confirmar (el cuerpo es el que arma `registrarCita()`): `POST /api/cita {"id_paciente":1,"id_medico":1,"fecha_cita":"2026-10-26","hora_cita":"10:00:00","motivo":"Prueba LB-0: doble reserva (pestana B)","estado_cita":1}`.
- Esperado: el sistema rechaza la segunda reserva.
- Obtenido: `HTTP 200` → `{"idCita":23,…}`. En la BD:
  ```
  | idCita | id_paciente | id_medico | fecha_cita | hora_cita | motivo                                 | estado_cita |
  |     23 |           1 |         1 | 2026-10-26 | 10:00:00  | Prueba LB-0: doble reserva (pestana B) |           1 |
  |     22 |           1 |         1 | 2026-10-26 | 10:00:00  | Prueba LB-0: control general           |           1 |

  | id_medico | fecha_cita | hora_cita | reservas |
  |         1 | 2026-10-26 | 10:00:00  |        2 |
  ```
- Evidencia: `docs/evidencias/paso4b-pestana-nueva-oculta-1000.png`, `docs/evidencias/paso4-mis-citas-con-cita-nueva.png` (muestra las dos citas a la misma hora)
- Resultado: **FALLA** → H-012
- Limitación: el paso 3 se hizo con `curl` porque la pestaña B dejó de responder a los clics (ver nota de P12). El cuerpo enviado es idéntico al que genera el formulario.

### P14 — Alcance de `/api/cita`
- Tipo: Integración (API + base de datos)
- Qué se hace: `curl http://localhost:8080/api/cita`; contar total y citas con `id_paciente = 1`. Comparar con `SELECT COUNT(*), SUM(id_paciente=1) FROM Cita`.
- Esperado: un paciente solo debería poder recibir sus propias citas.
- Ejecución desde la tarea 26 (RFC-011): el mismo GET con el token del paciente de prueba (paciente 1); ver "Cambios de la tarea 26". Lo que se cuenta no cambia.
- Obtenido: `total=23 paciente1=4 pacientes distintos=13`. BD: `total 23 | paciente1 4`. El endpoint no pide autenticación.
- Resultado: **FALLA** → H-013

### P15 — Alcance de `/api/historia_clinica`
- Tipo: Integración (API + base de datos)
- Qué se hace: `curl http://localhost:8080/api/historia_clinica`; contar total y historias con `id_paciente = 1`.
- Esperado: un paciente solo debería poder recibir su propia historia clínica.
- Ejecución desde la tarea 26 (RFC-011): el mismo GET con el token del paciente de prueba (paciente 1). Lo que se cuenta no cambia.
- Obtenido: `total=5 paciente1=1`. Ejemplo de dato ajeno recibido: `{"idhistoria_Clinica":2,"id_paciente":2,"fecha_creacion":"2023-02-14","observaciones":"Control anual","tipo_sangre":"A+","alergias":"Penicilina"}`. BD: `total 5 | paciente1 1`.
- Resultado: **FALLA** → H-013

### P16 — Registros que recibe el navegador en "Mis Citas"
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: con sesión de paciente 1 (login por formulario), abrir "Mis Citas" y revisar la respuesta de `GET /api/cita` en el registro de red.
- Esperado: la respuesta trae solo las citas del paciente 1.
- Obtenido: la respuesta trae **23** registros, de los cuales **4** son del paciente 1 y 19 de otros pacientes. La pantalla muestra 4 porque filtra en el navegador (`mis-citas.component.ts:36`). Peticiones de la pantalla: `GET /api/cita` ×1, `/api/medico/codigo/1` ×3, `/api/medico/codigo/6` ×1, `/api/especialidad/1` ×4 (todas 200).
- Evidencia: `docs/evidencias/paso5b-red-mis-citas-respuesta-api-cita.json` (cuerpo de la respuesta), `docs/evidencias/paso5b-red-mis-citas-peticiones.txt` (lista de peticiones). No se adjunta captura de la pestaña de red de DevTools porque Playwright no puede capturar DevTools; se exportó el registro de red del navegador.
- Resultado: **FALLA** → H-013 (y H-014 por peticiones repetidas)

### P17 — Cerrar sesión como paciente
- Tipo: Aceptación
- Qué se hace: login por formulario `12345678` / `123456`; revisar localStorage; pulsar "Cerrar Sesión" en el menú; revisar localStorage; abrir `/paciente/mis-citas`.
- Esperado: cerrar sesión borra los datos de sesión del navegador y las pantallas del paciente ya no muestran sus datos.
- Obtenido:
  - Tras login: URL `/welcome`, localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}`.
  - Tras "Cerrar Sesión": URL `/login-selection`, localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}` (sin cambios).
  - Al abrir `/paciente/mis-citas`: muestra "Mis Citas 2023-07-01 - 09:00:00 Atendida Médico: Jorge Santos Ruiz …" con localStorage intacto.
- Evidencia: `docs/evidencias/h002-paciente-tras-cerrar-sesion.png`, `docs/evidencias/h002-mis-citas-accesible-tras-cerrar-sesion.png`
- Resultado: **FALLA** → H-002
- Nota de método: el clic simulado de Playwright sobre el enlace no lo activaba; se activó con `element.click()` sobre el mismo enlace, que es el evento que produce un clic real. El enlace navegó a `/login-selection` como indica su `routerLink`.

### P18 — Login de paciente con el backend apagado y clave 123456
- Tipo: Aceptación
- Qué se hace: apagar el backend; abrir `/login-paciente`, escribir `12345678` / `123456` y pulsar "Iniciar Sesión".
- Esperado: no entra, muestra "No se pudo conectar con el servidor. Intente nuevamente." y no guarda nada en localStorage.
- Creada en: LB-1 (RFC-001). En LB-0 no se ejecutó; por el código de LB-0 (atajo de H-001) habría entrado como "Juan Perez (Mock)".
- Obtenido (LB-1): red `FALLIDA POST http://localhost:8080/login net::ERR_CONNECTION_REFUSED`; URL final `/login-paciente`; localStorage `{}`; mensaje "No se pudo conectar con el servidor. Intente nuevamente."
- Evidencia: `docs/evidencias/lb1-P18-paciente-backend-apagado-mensaje-conexion.png`
- Resultado (LB-1): **PASA**

---

## Resultados de LB-1 (RFC-001)

Ejecución del 2026-10-20, entre 20:46 y 20:57 *(hora corregida; antes decía "de 20:53 a 21:05", ver BITACORA.md)*, con la BD recargada (`DROP DATABASE` + `BDPostaMedica.sql`, 21 citas) y el frontend con los cambios de RFC-001. Objetivo: P07, P08, P10 y P17 deben pasar a PASA; el resto debe dar lo mismo que en LB-0.

| ID | Obtenido en LB-1 | ¿Igual a LB-0? |
|---|---|---|
| P01 | 200 en los 14; mismos tamaños (cie 291 B, cita 2811 B, …, usuarios 99 B) | Igual |
| P02 | 200 en los 6 | Igual |
| P03 | 200 en los 11; `/api/paciente/codigo/1` sigue devolviendo `"clave":"123456"` | Igual |
| P04 | `500 Cannot instantiate query result type …ResumenMedico…` | Igual |
| P05 | `200 POST /login` → `/welcome`; localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}` | Igual |
| P06 | `200 POST /login` → `/medico-dashboard`; localStorage `{"userId":"1","userName":"Jorge Santos Ruiz","userType":"medico"}` | Igual |
| P07 | `200 POST /login` → `/admin/inicio`; localStorage `{"userId":"1","userName":"Admin Principal","userType":"administrador"}` (mismas claves que paciente y médico) | **Cambió: FALLA → PASA** (objetivo) |
| P08 | Los 3 roles: `401 POST /login`, se quedan en su login, localStorage `{}`, mensaje " Credenciales inválidas " | **Cambió: mixta → PASA** (objetivo) |
| P09 | 200 ×3 con los datos del rol; `401 {"error":"Credenciales inválidas"}` | Igual |
| P10 | DNI `99999999` / `123456`: `401 POST /login`, URL `/login-paciente`, localStorage `{}`, mensaje "Credenciales inválidas" | **Cambió: FALLA → PASA** (objetivo) |
| P11 | Backend encendido: 0 peticiones a `:8080`, tabla `101 Maria Lopez Quispe, 102 Luis Torres Paz, 103 Ana Diaz Ruiz`. Backend apagado (pid 22740): la misma tabla, 0 errores de consola | Igual |
| P12 | Cita `idCita = 22`, médico 1, `2026-10-26 10:00:00`, `estado_cita = 1`; "Mis Citas" la muestra | Igual |
| P13 | Pestaña nueva: `10:00` no aparece (`tiene1000: false`). `POST /api/cita` duplicado → `HTTP 200`, `idCita = 23`; `COUNT(*) = 2` para médico 1, 2026-10-26, 10:00 | Igual |
| P14 | `/api/cita`: total 23, paciente 1: 4, 13 pacientes distintos | Igual |
| P15 | `/api/historia_clinica`: total 5, paciente 1: 1 | Igual |
| P16 | Navegador: respuesta de `/api/cita` con 23 registros, 4 del paciente 1; 9 peticiones (`/api/cita` ×1, `/api/medico/codigo/1` ×3, `/api/medico/codigo/6` ×1, `/api/especialidad/1` ×4) | Igual |
| P17 | Paciente: tras "Cerrar Sesión", URL `/login-selection`, localStorage `{}`; abrir `/paciente/mis-citas` redirige al login. Se extendió a los 3 roles: médico y admin también quedan en `/login-selection` con localStorage `{}` | **Cambió: FALLA → PASA** (objetivo) |
| P18 | Ver P18: no entra, mensaje de conexión, localStorage `{}` | Nueva |

**Evidencias LB-1:** `lb1-P08-paciente-mensaje-error.png`, `lb1-P08-medico-mensaje-error.png`, `lb1-P08-admin-mensaje-error.png`, `lb1-P10-paciente-mensaje-error.png`, `lb1-P18-paciente-backend-apagado-mensaje-conexion.png`, `lb1-paciente-localstorage-vacio-tras-cerrar-sesion.png`, `lb1-medico-localstorage-vacio-tras-cerrar-sesion.png`, `lb1-admin-localstorage-vacio-tras-cerrar-sesion.png`, `lb1-P12-registrar-cita-formulario.png`, `lb1-P12-mis-citas-con-cita-nueva.png`, `lb1-P13-pestana-nueva-oculta-1000.png` (todas en `docs/evidencias/`).

**Notas de método LB-1:**
- En las capturas de cierre de sesión, la franja negra inferior la agregó la prueba para mostrar el contenido de localStorage en la imagen (las DevTools no aparecen en una captura). No es parte de la aplicación.
- Igual que en LB-0, el clic simulado de Playwright no activó los botones de "Cerrar Sesión" ni el de "Confirmar Cita" después de una navegación interna; se activaron con `element.click()` sobre el mismo elemento. Una primera corrida con el clic simulado dejó el localStorage sin cambios en los 3 roles (incluido el médico, que ya borraba todo en LB-0): se descartó por ser un problema de la herramienta.
- P13: no se volvió a observar la pestaña abierta antes de guardar (el script se interrumpió por una alerta). Se repitieron la pestaña nueva y el POST duplicado, que son los pasos que determinan el resultado.
- P14 se midió primero antes de P12 (21 citas / 2 del paciente 1); para respetar el orden del documento se repitió después de P12 y P13, con el resultado de la tabla.

---

### P19 — Matriz de roles cruzados
- Tipo: Sistema/E2E (navegador de punta a punta) y Aceptación
- Qué se hace: en cada uno de los 3 logins, entrar por formulario con las credenciales de los otros 2 roles (6 combinaciones): login de paciente con médico `10000001` y con admin `87654321`; login de médico con paciente `12345678` y con admin `87654321`; login de admin con paciente `12345678` y con médico `10000001` (clave `123456` en todos).
- Esperado: en los 6 casos no entra, no guarda nada en localStorage y muestra "Este usuario no es un {paciente|médico|administrador}. Use el login que le corresponde." según el login usado.
- Creada en: LB-2 (RFC-002). En LB-1 no se ejecutó; el login de paciente con credenciales de médico entraba (H-028), y médico y admin mostraban mensajes distintos ("Error: El usuario no es un médico.", "Este usuario es un paciente, no un administrador. Use el login de pacientes." y "Credenciales incorrectas").
- Obtenido (LB-2): en los 6 casos el backend responde `200 POST /login` (las credenciales son válidas), el navegador se queda en el login usado y localStorage queda `{}`:

  | Login usado | Credenciales | URL final | localStorage | Mensaje |
  |---|---|---|---|---|
  | paciente | médico `10000001` | `/login-paciente` | `{}` | Este usuario no es un paciente. Use el login que le corresponde. |
  | paciente | admin `87654321` | `/login-paciente` | `{}` | Este usuario no es un paciente. Use el login que le corresponde. |
  | médico | paciente `12345678` | `/login-medico` | `{}` | Este usuario no es un médico. Use el login que le corresponde. |
  | médico | admin `87654321` | `/login-medico` | `{}` | Este usuario no es un médico. Use el login que le corresponde. |
  | admin | paciente `12345678` | `/login-admin` | `{}` | Este usuario no es un administrador. Use el login que le corresponde. |
  | admin | médico `10000001` | `/login-admin` | `{}` | Este usuario no es un administrador. Use el login que le corresponde. |
- Evidencia: `docs/evidencias/lb2-P19-login-paciente-con-medico.png`, `lb2-P19-login-paciente-con-admin.png`, `lb2-P19-login-medico-con-paciente.png`, `lb2-P19-login-medico-con-admin.png`, `lb2-P19-login-admin-con-paciente.png`, `lb2-P19-login-admin-con-medico.png`
- Resultado (LB-2): **PASA**

---

## Resultados de LB-2 (RFC-002)

Ejecución del 2026-10-21, entre 09:30 y 09:37 (hora real: `date` antes y después), con la BD recargada (`DROP DATABASE` + `BDPostaMedica.sql`, 21 citas) y el frontend con los cambios de RFC-002. Objetivo: P19 debe pasar; todas las demás deben dar lo mismo que en LB-1.

| ID | Obtenido en LB-2 | ¿Igual a LB-1? |
|---|---|---|
| P01 | 200 en los 14; mismos tamaños (cie 291 B, cita 2811 B, …, usuarios 99 B) | Igual |
| P02 | 200 en los 6 | Igual |
| P03 | 11/11 en 200; `/api/paciente/codigo/1` sigue devolviendo `"clave":"123456"` | Igual |
| P04 | `500 Cannot instantiate query result type …ResumenMedico…` | Igual |
| P05 | `200 POST /login` → `/welcome`; localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}` | Igual |
| P06 | `200 POST /login` → `/medico-dashboard`; localStorage `{"userId":"1","userName":"Jorge Santos Ruiz","userType":"medico"}` | Igual |
| P07 | `200 POST /login` → `/admin/inicio`; localStorage `{"userId":"1","userName":"Admin Principal","userType":"administrador"}` | Igual |
| P08 | Los 3 roles: `401 POST /login`, se quedan en su login, localStorage `{}`, mensaje "Credenciales inválidas" | Igual |
| P09 | 200 ×3 con los datos del rol; `401 {"error":"Credenciales inválidas"}` | Igual |
| P10 | DNI `99999999` / `123456`: `401 POST /login`, URL `/login-paciente`, localStorage `{}`, mensaje "Credenciales inválidas" | Igual |
| P11 | Backend encendido: 0 peticiones a `:8080`, tabla `101 Maria Lopez Quispe, 102 Luis Torres Paz, 103 Ana Diaz Ruiz`. Backend apagado (pid 26728, 09:37:16): la misma tabla, 0 errores de consola | Igual |
| P12 | `POST /api/cita` 200; cita `idCita = 22`, médico 1, `2026-10-26 10:00:00`, `estado_cita = 1`; "Mis Citas" la muestra | Igual |
| P13 | Pestaña nueva: `10:00` no aparece (`tiene1000: false`). `POST /api/cita` duplicado → `HTTP 200`, `idCita = 23`; `COUNT(*) = 2` para médico 1, 2026-10-26, 10:00 | Igual |
| P14 | `/api/cita`: total 23, paciente 1: 4, 13 pacientes distintos | Igual |
| P15 | `/api/historia_clinica`: total 5, paciente 1: 1 | Igual |
| P16 | Navegador: respuesta de `/api/cita` con 23 registros, 4 del paciente 1; 9 peticiones (`/api/cita` ×1, `/api/medico/codigo/1` ×3, `/api/medico/codigo/6` ×1, `/api/especialidad/1` ×4) | Igual |
| P17 | Los 3 roles: tras "Cerrar Sesión", URL `/login-selection`, localStorage `{}`; paciente: `/paciente/mis-citas` redirige al login | Igual |
| P18 | `ERR_CONNECTION_REFUSED`, URL `/login-paciente`, localStorage `{}`, mensaje "No se pudo conectar con el servidor. Intente nuevamente." | Igual |
| P19 | Ver P19: 6/6 combinaciones no entran, localStorage `{}`, mensaje unificado | **Nueva: PASA** (objetivo) |

**Evidencias LB-2:** `lb2-P19-*.png` (6 capturas), `lb2-P12-registrar-cita-formulario.png`, `lb2-P12-mis-citas-con-cita-nueva.png`, `lb2-P13-pestana-nueva-oculta-1000.png`, `lb2-P18-paciente-backend-apagado-mensaje-conexion.png` (todas en `docs/evidencias/`).

**Notas de método LB-2:** mismas que en LB-1 (pestaña nueva por caso; `element.click()` para "Cerrar Sesión", la hora de la cita y "Confirmar Cita"; P13 con pestaña nueva y POST duplicado). Antes de la batería se reiniciaron backend y frontend porque estaban caídos desde la sesión anterior.

---

### P20 — El médico 1 ve exactamente sus citas pendientes
- Tipo: Sistema/E2E (navegador de punta a punta)
- Qué se hace: después de P12 y P13 (que dejan las citas 22 y 23 pendientes para el médico 1), login por formulario como médico `10000001`; abrir "Citas Pendientes"; comparar las filas con `SELECT c.idCita, paciente, dni, fecha, hora, motivo FROM Cita c JOIN Paciente p … JOIN Estado_Cita e … WHERE c.id_medico=1 AND e.nombre_estado='Pendiente'`.
- Esperado: la pantalla muestra las mismas citas que el SELECT, con nombre y DNI del paciente, obtenidas del servidor.
- Creada en: LB-3 (RFC-003).
- Obtenido (LB-3): red `200 GET /api/citas/medico/1?estado=Pendiente`. Pantalla y SELECT, lado a lado:

  | Pantalla | SELECT |
  |---|---|
  | `22 \| Juan Perez Gomez \| 12345678 \| 2026-10-26 \| 10:00:00 \| Prueba LB-0: control general` | `22 \| Juan Perez Gomez \| 12345678 \| 2026-10-26 \| 10:00:00 \| Prueba LB-0: control general` |
  | `23 \| Juan Perez Gomez \| 12345678 \| 2026-10-26 \| 10:00:00 \| Prueba LB-0: doble reserva (pestana B)` | `23 \| Juan Perez Gomez \| 12345678 \| 2026-10-26 \| 10:00:00 \| Prueba LB-0: doble reserva (pestana B)` |
- Evidencia: `docs/evidencias/lb3-medico-citas-pendientes.png`
- Resultado (LB-3): **PASA**

### P21 — Confirmar una cita
- Tipo: Sistema/E2E (navegador de punta a punta) y Aceptación
- Qué se hace: en "Citas Pendientes" del médico 1, pulsar "Aceptar" en la cita 22 y confirmar; `SELECT` de la cita; abrir "Citas Confirmadas" y recargar la página.
- Esperado: la cita deja la lista de pendientes, queda en la base con el estado "Confirmada" y sigue en "Citas Confirmadas" después de recargar.
- Creada en: LB-3 (RFC-003).
- Obtenido (LB-3): modal "Aceptar Cita … Paciente: Juan Perez Gomez … Motivo: Prueba LB-0: control general"; red `200 PUT /api/citas/medico/1/22/estado {"estado":"Confirmada"}`; pendientes tras confirmar: solo la 23. Base: `22 | 1 | 2 | Confirmada | Prueba LB-0: control general`. "Citas Confirmadas" tras recargar: `22 | Juan Perez Gomez | 12345678 | 2026-10-26 | 10:00:00 | Prueba LB-0: control general | Confirmada`.
- Evidencia: `docs/evidencias/lb3-medico-citas-confirmadas.png`
- Resultado (LB-3): **PASA**

### P22 — Cancelar una cita
- Tipo: Sistema/E2E (navegador de punta a punta) y Aceptación
- Qué se hace (desde la tarea 25): al empezar P22, crear por la API una cita pendiente propia (`POST /api/cita` con paciente 1, médico 1, `2026-10-26`, `10:20:00`, motivo "Prueba P22: cita para cancelar", `estado_cita 1`); en "Citas Pendientes" del médico 1, pulsar "Cancelar" en **esa** cita (el `idCita` que devuelve el servidor) y confirmar; `SELECT` de la cita; abrir "Citas Canceladas" y recargar la página.
- Esperado: la cita deja la lista de pendientes, queda en la base con el estado "Cancelada" y sigue en "Citas Canceladas" después de recargar. *(No cambia.)*
- Creada en: LB-3 (RFC-003). Modificada en: tarea 25 (2026-11-11), por decisión del usuario (opción 1 de RFC-012).
- **Cambio de la tarea 25 (antes / después / por qué):**
  - Antes: "en 'Citas Pendientes' del médico 1, pulsar 'Cancelar' en la cita 23 y confirmar; …". La cita 23 era el duplicado que creaba P13.
  - Después: P22 crea su propia cita pendiente del médico 1 al empezar y cancela esa, con el id que devuelve el servidor (no se escribe un id a mano: en la corrida de la tarea 25 salió 24, porque el `INSERT` rechazado de P13 consume un valor de `AUTO_INCREMENT`).
  - Por qué: con RFC-012, P13 ya no crea la cita 23 (la segunda reserva responde 409), y P22 no se podía ejecutar como estaba escrita (tarea 24B). Lo que se verifica no cambia: estado "Cancelada" en la BD y en "Citas Canceladas" tras recargar. La hora `10:20` es distinta de la de P12 (`10:00`), de P26 y P27 (`2026-11-30`) y de las E2E (`2099-12-31`), así que no choca con la restricción.
  - Efecto en otras pruebas: P23 (médico 1, Cancelada) ve esta cita en lugar de la 23; P27 recibe ids una unidad mayores. P20 y P21 no cambian (P22 crea la cita después de ellas).
- Obtenido (LB-3): modal "Cancelar Cita … Motivo: Prueba LB-0: doble reserva (pestana B)"; red `200 PUT /api/citas/medico/1/23/estado {"estado":"Cancelada"}`; pendientes: "No hay citas pendientes.". Base: `23 | 1 | 3 | Cancelada | Prueba LB-0: doble reserva (pestana B)`. "Citas Canceladas" tras recargar: `23 | Juan Perez Gomez | 12345678 | 2026-10-26 | 10:00:00 | Prueba LB-0: doble reserva (pestana B) | Cancelada`.
- Evidencia: `docs/evidencias/lb3-medico-citas-canceladas.png`
- Resultado (LB-3): **PASA**

### P23 — El endpoint de citas del médico devuelve solo citas de ese médico
- Tipo: Integración (API + base de datos)
- Qué se hace: para los médicos 1, 2, 3, 6 y 10 y los estados Pendiente, Confirmada, Cancelada y Atendida, comparar `GET /api/citas/medico/{id}?estado={nombre}` (cantidad e IDs) con `SELECT COUNT(*), GROUP_CONCAT(idCita) … WHERE id_medico={id} AND nombre_estado='{nombre}'`. También `GET /api/citas/medico/1/pacientes` contra los pacientes con citas del médico 1.
- Esperado: misma cantidad y mismos IDs en los 20 casos; los pacientes coinciden.
- Creada en: LB-3 (RFC-003).
- Obtenido (LB-3), después de P21 y P22: 20/20 iguales. Ejemplos: médico 1 Confirmada: API 1 (22), BD 1 (22); médico 1 Cancelada: API 1 (23), BD 1 (23); médico 1 Atendida: API 4 (1, 9, 14, 18), BD 4 (1, 9, 14, 18); médico 6 Pendiente: API 1 (6), BD 1 (6); médico 10 Pendiente: API 1 (8), BD 1 (8). Pacientes del médico 1: API 7, 6, 1, 11 (orden por apellido); BD 1, 6, 7, 11.
- Resultado (LB-3): **PASA**

### P24 — La respuesta del endpoint del médico no incluye la contraseña
- Tipo: Integración (API + base de datos)
- Qué se hace: listar los campos de `GET /api/citas/medico/1?estado=Atendida` y `GET /api/citas/medico/1/pacientes`; buscar campos `clave`/`password`/`contraseña` y el valor `"123456"`.
- Esperado: ningún campo de contraseña.
- Creada en: LB-3 (RFC-003).
- Obtenido (LB-3): citas → `idCita, fecha, hora, motivo, estado, idPaciente, pacienteNombres, pacienteApellidos, pacienteDni`; pacientes → `idPaciente, nombres, apellidos, dni, fechaNacimiento, sexo, telefono, estadoPaciente, departamento, distrito`. "contiene clave: false" y "texto 123456 en respuesta: false" en ambos.
- Resultado (LB-3): **PASA**

---

## Resultados de LB-3 (RFC-003)

Ejecución del 2026-10-21, entre 10:04 y 10:13 (hora real: `date` antes y después), con la BD recargada a las 10:04:37 (21 citas) y backend y frontend con los cambios de RFC-003. Objetivo: P11 pasa a PASA; P20–P24 (nuevas) pasan; el resto igual que en LB-2.

| ID | Obtenido en LB-3 | ¿Igual a LB-2? |
|---|---|---|
| P01 | 200 en los 14; mismos tamaños (cie 291 B, cita 2811 B, …, usuarios 99 B) | Igual |
| P02 | 200 en los 6 | Igual |
| P03 | 11/11 en 200; `/api/paciente/codigo/1` sigue devolviendo `"clave":"123456"` | Igual |
| P04 | `500 Cannot instantiate query result type …ResumenMedico…` | Igual |
| P05 | `/welcome`; localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}` | Igual |
| P06 | `/medico-dashboard`; localStorage `{"userId":"1","userName":"Jorge Santos Ruiz","userType":"medico"}` | Igual |
| P07 | `/admin/inicio`; localStorage `{"userId":"1","userName":"Admin Principal","userType":"administrador"}` | Igual |
| P08 | Los 3 roles: 401, se quedan en su login, localStorage `{}`, "Credenciales inválidas" | Igual |
| P09 | 200 ×3 con los datos del rol; `401 {"error":"Credenciales inválidas"}` | Igual |
| P10 | DNI `99999999`: 401, `/login-paciente`, localStorage `{}`, "Credenciales inválidas" | Igual |
| P11 | Backend encendido: la pantalla pide `GET /api/citas/medico/1?estado=Pendiente` y muestra los datos de la base. Backend apagado (pid 18516, 10:12:14): "Citas Pendientes", "Citas Confirmadas", "Citas Canceladas" y "Pacientes" muestran "No se pudo conectar con el servidor. Intente nuevamente." con 0 filas y sin tabla | **Cambió: FALLA → PASA** (objetivo) |
| P12 | `POST /api/cita` 200; cita `idCita = 22`, `estado_cita = 1`; "Mis Citas" la muestra | Igual |
| P13 | Pestaña nueva: `10:00` no aparece. `POST` duplicado → `HTTP 200`, `idCita = 23`; `COUNT(*) = 2` | Igual |
| P14 | `/api/cita`: total 23, paciente 1: 4, 13 pacientes distintos | Igual |
| P15 | `/api/historia_clinica`: total 5, paciente 1: 1 | Igual |
| P16 | Navegador: 23 registros recibidos, 4 del paciente 1; 9 peticiones | Igual |
| P17 | Los 3 roles: tras "Cerrar Sesión", `/login-selection`, localStorage `{}`; paciente: `/paciente/mis-citas` redirige a `/login-paciente` | Igual |
| P18 | Backend apagado: `/login-paciente`, localStorage `{}`, mensaje de conexión | Igual |
| P19 | 6/6 combinaciones no entran, localStorage `{}`, mensaje unificado | Igual |
| P20 | Ver P20: pantalla = SELECT (citas 22 y 23) | **Nueva: PASA** |
| P21 | Ver P21: cita 22 Confirmada en la base y en pantalla tras recargar | **Nueva: PASA** |
| P22 | Ver P22: cita 23 Cancelada en la base y en pantalla tras recargar | **Nueva: PASA** |
| P23 | Ver P23: 20/20 combinaciones médico/estado iguales a la base | **Nueva: PASA** |
| P24 | Ver P24: sin campos de contraseña | **Nueva: PASA** |

**Pruebas de Playwright de `tests/`** (`npx playwright test tests/ --workers=1`, `@playwright/test` 1.64.1): primera corrida a las 10:02 con 5/6 (fallo de `admin-reportes.spec.ts` por tiempo de espera: el servidor de desarrollo mostraba el cartel de un error de compilación intermedio de mis ediciones, ya corregido); tras reiniciar el frontend, corrida de 10:03:55 a 10:04:03: **6/6 pasan** (`admin-reportes`, `medico-citas-pendientes`, `medico-dashboard`, `medico-flow`, `medico-pacientes-formatting`, `medico-pacientes`). Las pruebas que confirman o cancelan crean sus propias citas por la API y las borran al terminar; después de la corrida quedaban 0 citas con motivo "Playwright…".

**Evidencias LB-3:** `lb3-medico-citas-pendientes.png`, `lb3-medico-citas-confirmadas.png`, `lb3-medico-citas-canceladas.png`, `lb3-medico-pacientes.png`, `lb3-medico-pacientes-resumen.png`, `lb3-P11-medico-backend-apagado-error.png`, `lb3-P12-mis-citas-con-cita-nueva.png` (todas en `docs/evidencias/`).

**Notas de método LB-3:** mismas que en LB-2. En P21 y P22 los botones "Aceptar"/"Cancelar" y los de confirmación se activaron con `element.click()`. En el script de P11 quedó por error una navegación previa a una ruta inexistente del módulo; no afecta el resultado.

---

## Resultados de LB-4 (RFC-004, reorganización de carpetas)

Ejecución del 2026-10-21, entre 11:11 y 11:20 (hora real: `date` antes y después), con la BD recargada a las 11:11:51 desde `database/BDPostaMedica.sql` (21 citas), backend corriendo desde `backend/` y frontend desde `frontend/`. Es mantenimiento preventivo: **todas las pruebas deben dar igual que en LB-3**.

| ID | Obtenido en LB-4 | ¿Igual a LB-3? |
|---|---|---|
| P01 | 200 en los 14; mismos tamaños (cie 291 B, cita 2811 B, disponibilidad_medico 8632 B, especialidad 554 B, estado_cita 458 B, estado_paciente 461 B, evolucion_clinica 1443 B, historia_clinica 746 B, medico 2003 B, medico/conEspecialidad 2492 B, medico/especialidad/1 407 B, paciente 2949 B, ubigeo 311 B, usuarios 99 B) | Igual |
| P02 | 200 en los 6; `porEstado` → `[{"estadoCita":"Pendiente","cantCita":2},{"estadoCita":"Confirmada","cantCita":1},{"estadoCita":"Cancelada","cantCita":1…`; `citas/medico/1/fecha/2023-07-01` → la cita 1 | Igual |
| P03 | 11/11 en 200; `/api/paciente/codigo/1` sigue devolviendo `"clave":"123456"` | Igual |
| P04 | `500 {"message":"Cannot instantiate query result type 'com.centro_valdiviezo.backend.dto.ResumenMedico'…` | Igual |
| P05 | `200 POST /login` → `/welcome`; localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}`; "Mis Citas" muestra `2023-07-01 - 09:00:00` y `2023-07-06 - 09:00:00` | Igual |
| P06 | `200 POST /login` → `/medico-dashboard`; localStorage `{"userId":"1","userName":"Jorge Santos Ruiz","userType":"medico"}` | Igual |
| P07 | `200 POST /login` → `/admin/inicio`; localStorage `{"userId":"1","userName":"Admin Principal","userType":"administrador"}` | Igual |
| P08 | Los 3 roles: `401 POST /login`, se quedan en su login, localStorage `{}`, "Credenciales inválidas" | Igual |
| P09 | 200 ×3 con los datos del rol (`tipo` paciente, medico con `cmp CMP12345`, administrador); `00000000`/`x` → `401 {"error":"Credenciales inválidas"}` | Igual |
| P10 | DNI `99999999`: `401 POST /login`, `/login-paciente`, localStorage `{}`, "Credenciales inválidas" | Igual |
| P11 | Backend encendido: la pantalla pide `200 GET /api/citas/medico/1?estado=Pendiente` y muestra "No hay citas pendientes." (la BD recién cargada tiene 0 pendientes del médico 1, comprobado con SELECT). Backend apagado (pid 26492, 11:19:58): "Citas Pendientes", "Citas Confirmadas", "Citas Canceladas" y "Pacientes" muestran "No se pudo conectar con el servidor. Intente nuevamente.", 0 filas y sin tabla | Igual |
| P12 | `200 POST /api/cita`, alerta "Cita registrada con éxito", URL `/welcome`; BD: `22 \| 1 \| 1 \| 2026-10-26 \| 10:00:00 \| Prueba LB-0: control general \| 1`; "Mis Citas" la muestra como Pendiente | Igual |
| P13 | Pestaña abierta antes de guardar: ofrece `10:00`. Pestaña nueva después: `10:00` no aparece. `POST /api/cita` duplicado → respuesta `{"idCita":23,…}` (el código HTTP no quedó en la salida porque recorté la línea; la respuesta trae la cita creada); `COUNT(*) = 2` para médico 1, 2026-10-26, 10:00 | Igual |
| P14 | `/api/cita`: total 23, paciente 1: 4, 13 pacientes distintos; BD `23 \| 4` | Igual |
| P15 | `/api/historia_clinica`: total 5, paciente 1: 1 | Igual |
| P16 | Navegador: respuesta de `/api/cita` con 23 registros, 4 del paciente 1; 4 tarjetas; 9 peticiones (`/api/cita` ×1, `/api/medico/codigo/1` ×3, `/api/medico/codigo/6` ×1, `/api/especialidad/1` ×4) | Igual |
| P17 | Los 3 roles: tras "Cerrar Sesión", localStorage `{}`; médico y admin en `/login-selection`; paciente: abrir `/paciente/mis-citas` redirige a `/login-paciente` | Igual |
| P18 | `FALLIDA POST http://localhost:8080/login net::ERR_CONNECTION_REFUSED`, `/login-paciente`, localStorage `{}`, "No se pudo conectar con el servidor. Intente nuevamente." | Igual |
| P19 | 6/6 combinaciones: `200 POST /login`, se quedan en el login usado, localStorage `{}`, mensaje "Este usuario no es un {paciente\|médico\|administrador}. Use el login que le corresponde." | Igual |
| P20 | `200 GET /api/citas/medico/1?estado=Pendiente`; pantalla `22 \| Juan Perez Gomez \| 12345678 \| 2026-10-26 \| 10:00:00 \| Prueba LB-0: control general` y `23 \| … \| Prueba LB-0: doble reserva (pestana B)`, iguales al SELECT | Igual |
| P21 | Modal "Aceptar Cita … Paciente: Juan Perez Gomez … Motivo: Prueba LB-0: control general"; `200 PUT /api/citas/medico/1/22/estado {"estado":"Confirmada"}`; pendientes: solo la 23. BD: `22 \| 1 \| 2 \| Confirmada`. "Citas Confirmadas" tras recargar: la 22 con "Confirmada" | Igual |
| P22 | Modal "Cancelar Cita … Motivo: Prueba LB-0: doble reserva (pestana B)"; `200 PUT /api/citas/medico/1/23/estado {"estado":"Cancelada"}`; pendientes: "No hay citas pendientes.". BD: `23 \| 1 \| 3 \| Cancelada`. "Citas Canceladas" tras recargar: la 23 con "Cancelada" | Igual |
| P23 | 20/20 iguales. Médico 1: Pendiente 0, Confirmada 1 (22), Cancelada 1 (23), Atendida 4 (1, 9, 14, 18). Pacientes del médico 1: API 7, 6, 1, 11; BD 1, 6, 7, 11 | Igual |
| P24 | Citas → `idCita, fecha, hora, motivo, estado, idPaciente, pacienteNombres, pacienteApellidos, pacienteDni`; pacientes → `idPaciente, nombres, apellidos, dni, fechaNacimiento, sexo, telefono, estadoPaciente, departamento, distrito`; "contiene clave: false", "texto 123456: false" | Igual |

**Otras validaciones de LB-4** (detalle en `docs/BITACORA.md`):
- `ng build --configuration development` (el comando de las líneas base anteriores): sin errores y **sin advertencias**; en LB-3 daba las 2 NG8113 (H-011). `ng build` de producción: 2 advertencias que ya estaban en LB-3 (presupuesto inicial 808.66 kB, mismo tamaño; `jquery` no es ESM en `detalle-medico.ts`), comprobado compilando LB-3 en un worktree temporal.
- Unitarias del frontend: `Executed 32 of 32 SUCCESS` · `TOTAL: 32 SUCCESS` (11:07:24–11:07:31).
- `./mvnw test` en `backend/`: `Tests run: 37, Failures: 0, Errors: 0, Skipped: 0` · `BUILD SUCCESS` (11:07:55–11:08:14).
- Playwright desde `e2e/`: **6/6 pasan** (11:08:54–11:09:05), igual que en LB-3.

**Evidencias LB-4:** `lb4-P11-medico-backend-apagado-error.png`, `lb4-P12-registrar-cita-formulario.png`, `lb4-P12-mis-citas-con-cita-nueva.png`, `lb4-P13-pestana-nueva-oculta-1000.png`, `lb4-P18-paciente-backend-apagado-mensaje-conexion.png`, `lb4-medico-citas-pendientes.png`, `lb4-medico-citas-confirmadas.png`, `lb4-medico-citas-canceladas.png` (todas en `docs/evidencias/`).

**Notas de método LB-4:**
- La parte de navegador se ejecutó con dos scripts de Playwright (`chromium` de `e2e/node_modules`) guardados en el scratchpad de la sesión, fuera del repositorio: un contexto de navegador nuevo por caso, escritura en el formulario y `element.click()` en "Cerrar Sesión", la hora de la cita, "Confirmar Cita", "Aceptar"/"Cancelar" y los botones de confirmación (igual que en LB-1 a LB-3). Las pruebas de API, con `curl` y `mysql`.
- P11 con el backend apagado: como no se puede iniciar sesión sin backend, se cargaron en localStorage las 3 claves que deja el login de médico (`userId` 1, `userName` "Jorge Santos Ruiz", `userType` medico, las mismas de P06) y se abrieron las 4 pantallas.
- La primera corrida del script se detuvo en P07 por un error del script (buscaba `#dni` y el login de admin usa `#usuario`); se corrigió el script y se repitieron P05–P13 desde el principio. Esos logins no modifican la base.
- Antes de la batería se corrieron las pruebas de Playwright (crean y borran citas, lo que mueve el autoincremento); por eso la BD se recargó de nuevo a las 11:11:51, justo antes de P01.

---

### P25 — CORS: preflight desde el frontend aceptado, desde un origen ajeno rechazado
- Tipo: Integración (API + base de datos)
- Creada en: LB-5 (RFC-005), y ejecutada **antes** del cambio sobre LB-4, para comparar.
- Qué se hace: `curl -X OPTIONS` (preflight) con `Origin` y `Access-Control-Request-Method` a `POST /login`, `GET /api/especialidad`, `POST /api/cita`, `PUT /api/citas/medico/1/1/estado`, `DELETE /api/paciente/999` y `GET /usuarios`, desde `http://localhost:4200` y desde `http://otro-origen.example`; además un `GET /api/especialidad` normal con cada `Origin`. Se registran el código HTTP, las cabeceras `Access-Control-*` y `Vary` y el cuerpo. (El script está en el scratchpad de la sesión, `p25.sh`; las salidas completas en `docs/evidencias/lb4-P25-cors.txt` y `lb5-P25-cors.txt`.)
- Esperado: desde `http://localhost:4200`, 200 con `Access-Control-Allow-Origin: http://localhost:4200`; desde un origen ajeno, rechazo.
- Obtenido (LB-4, 14:53, antes del cambio): `localhost:4200` → **200** en los 6 preflight y en el GET, con `Access-Control-Allow-Origin: http://localhost:4200`, `Access-Control-Allow-Methods: GET,POST,PUT,DELETE,OPTIONS`, `Access-Control-Allow-Headers: content-type`, `Access-Control-Allow-Credentials: true`; `otro-origen.example` → **403** `Invalid CORS request` en los 7, sin cabeceras `Access-Control-Allow-*`. Rechaza el origen ajeno **también en los controladores anotados con `@CrossOrigin(origins = "*")`** y en `/usuarios`, que no tiene anotación: manda la configuración global de `WebSecurityConfig`.
- Resultado (LB-4): **PASA**

## Resultados de LB-5 (RFC-005, R1 DRY)

Ejecución del 2026-10-21, entre 15:05 y 15:08 (hora real: `date` en cada script), con la BD recargada a las 15:05:35 desde `database/BDPostaMedica.sql` (21 citas), backend reiniciado con el cambio (15:00:13) y frontend con recarga automática de `ng serve`. Es una refactorización: **todas las pruebas deben dar igual que en LB-4**.

| ID | Obtenido en LB-5 | ¿Igual a LB-4? |
|---|---|---|
| P01 | 200 en los 14; mismos tamaños (cie 291 B, cita 2811 B, disponibilidad_medico 8632 B, especialidad 554 B, estado_cita 458 B, estado_paciente 461 B, evolucion_clinica 1443 B, historia_clinica 746 B, medico 2003 B, medico/conEspecialidad 2492 B, medico/especialidad/1 407 B, paciente 2949 B, ubigeo 311 B, usuarios 99 B) | Igual |
| P02 | 200 en los 6; `porEstado` → `[{"estadoCita":"Pendiente","cantCita":2},{"estadoCita":"Confirmada","cantCita":1},{"estadoCita":"Cancelada","cantCita":1…`; `citas/medico/1/fecha/2023-07-01` → la cita 1 | Igual |
| P03 | 11/11 en 200; `/api/paciente/codigo/1` sigue devolviendo `"clave":"123456"` | Igual |
| P04 | `500 {"message":"Cannot instantiate query result type 'com.centro_valdiviezo.backend.dto.ResumenMedico'…` | Igual |
| P05 | `200 POST /login` → `/welcome`; localStorage `{"userId":"1","userName":"Juan Perez Gomez","userType":"paciente"}`; "Mis Citas" muestra `2023-07-01 - 09:00:00` y `2023-07-06 - 09:00:00` | Igual |
| P06 | `200 POST /login` → `/medico-dashboard`; localStorage `{"userId":"1","userName":"Jorge Santos Ruiz","userType":"medico"}` | Igual |
| P07 | `200 POST /login` → `/admin/inicio`; localStorage `{"userId":"1","userName":"Admin Principal","userType":"administrador"}` | Igual |
| P08 | Los 3 roles: `401 POST /login`, se quedan en su login, localStorage `{}`, "Credenciales inválidas" | Igual |
| P09 | 200 ×3 con los datos del rol (`tipo` paciente, medico con `cmp CMP12345`, administrador con `rol ADMIN`); `00000000`/`x` → `401 {"error":"Credenciales inválidas"}` | Igual |
| P10 | DNI `99999999`: `401 POST /login`, `/login-paciente`, localStorage `{}`, "Credenciales inválidas" | Igual |
| P11 | Backend encendido: `200 GET /api/citas/medico/1?estado=Pendiente`, "No hay citas pendientes.". Backend apagado (pid 18328, 15:07:32): las 4 pantallas muestran "No se pudo conectar con el servidor. Intente nuevamente.", 0 filas y sin tabla | Igual |
| P12 | `200 POST /api/cita`, alerta "Cita registrada con éxito", URL `/welcome`; BD: `22 \| 1 \| 1 \| 2026-10-26 \| 10:00:00 \| Prueba LB-0: control general \| 1`; "Mis Citas" la muestra como Pendiente | Igual |
| P13 | Pestaña abierta antes de guardar: ofrece `10:00`. Pestaña nueva después: `10:00` no aparece. `POST /api/cita` duplicado → `HTTP 200` `{"idCita":23,…}`; `COUNT(*) = 2` para médico 1, 2026-10-26, 10:00 | Igual |
| P14 | `/api/cita`: total 23, paciente 1: 4, 13 pacientes distintos; BD `23 \| 4` | Igual |
| P15 | `/api/historia_clinica`: total 5, paciente 1: 1; BD `5 \| 1` | Igual |
| P16 | Respuesta de `/api/cita` con 23 registros, 4 del paciente 1; 4 tarjetas; 9 peticiones (`/api/cita` ×1, `/api/medico/codigo/1` ×3, `/api/medico/codigo/6` ×1, `/api/especialidad/1` ×4) | Igual |
| P17 | Los 3 roles: tras "Cerrar Sesión", localStorage `{}`; médico y admin en `/login-selection`; paciente: abrir `/paciente/mis-citas` redirige a `/login-paciente` | Igual |
| P18 | `FALLIDA POST http://localhost:8080/login net::ERR_CONNECTION_REFUSED`, `/login-paciente`, localStorage `{}`, "No se pudo conectar con el servidor. Intente nuevamente." | Igual |
| P19 | 6/6 combinaciones: `200 POST /login`, se quedan en el login usado, localStorage `{}`, "Este usuario no es un {paciente\|médico\|administrador}. Use el login que le corresponde." | Igual |
| P20 | `200 GET /api/citas/medico/1?estado=Pendiente`; pantalla con las citas 22 y 23, iguales al SELECT | Igual |
| P21 | Modal "Aceptar Cita … Motivo: Prueba LB-0: control general"; `200 PUT /api/citas/medico/1/22/estado {"estado":"Confirmada"}`; pendientes: solo la 23; "Citas Confirmadas" tras recargar: la 22 | Igual |
| P22 | Modal "Cancelar Cita … Motivo: Prueba LB-0: doble reserva (pestana B)"; `200 PUT /api/citas/medico/1/23/estado {"estado":"Cancelada"}`; pendientes: "No hay citas pendientes."; "Citas Canceladas" tras recargar: la 23 | Igual |
| P23 | 20/20 iguales. Médico 1: Pendiente 0, Confirmada 1 (22), Cancelada 1 (23), Atendida 4 (1, 9, 14, 18). Pacientes del médico 1: API 7, 6, 1, 11; BD 1, 6, 7, 11 | Igual |
| P24 | Citas → `idCita, fecha, hora, motivo, estado, idPaciente, pacienteNombres, pacienteApellidos, pacienteDni`; pacientes → `idPaciente, nombres, apellidos, dni, fechaNacimiento, sexo, telefono, estadoPaciente, departamento, distrito`; "contiene clave: false", "texto 123456: false" | Igual |
| P25 | Sin las 13 `@CrossOrigin` (15:00:19–15:00:24): las 14 líneas de salida son **idénticas byte a byte** a las de LB-4 (`diff` sin diferencias): 200 con las mismas cabeceras desde `localhost:4200`, 403 `Invalid CORS request` desde el origen ajeno | Igual (a la medición de LB-4 antes del cambio) |

**Otras validaciones de LB-5** (detalle en `docs/BITACORA.md`):
- `ng build --configuration development` (14:58): sin errores y **sin advertencias**, igual que LB-4. `ng build` de producción: las mismas 2 advertencias de LB-4 (presupuesto inicial: 808.17 kB, antes 808.66 kB —baja 0.49 kB por quitar el código repetido—; `jquery` no ESM en `detalle-medico.ts`).
- Unitarias del frontend, comando de LB-4 (solo caracterización): `Executed 32 of 32 SUCCESS` · `TOTAL: 32 SUCCESS` (14:58:42–14:58:49). Con las nuevas (`tsconfig.unitarias.json`): `Executed 41 of 41 SUCCESS` (32 + U63–U71).
- `./mvnw test` en `backend/` (14:59:35–14:59:55): `Tests run: 37, Failures: 0, Errors: 0, Skipped: 0` · `BUILD SUCCESS`.
- Playwright desde `e2e/` (15:00:50–15:00:57): **6 passed**, igual que en LB-4.
- Capturas antes/después de las 3 pantallas de login en 5 estados cada una (15 pares): idénticas; las únicas diferencias (7–18 píxeles en el borde de la caja de admin) también aparecen entre dos corridas del mismo código. Detalle: `docs/evidencias/lb5-capturas-comparacion.txt`.

**Evidencias LB-5:** `lb4-P25-cors.txt`, `lb5-P25-cors.txt`, `lb5-capturas-comparacion.txt`, `lb5-antes-login-*.png` y `lb5-despues-login-*.png` (15 + 15), `lb5-P11-medico-backend-apagado-error.png`, `lb5-P12-registrar-cita-formulario.png`, `lb5-P12-mis-citas-con-cita-nueva.png`, `lb5-P13-pestana-nueva-oculta-1000.png`, `lb5-P18-paciente-backend-apagado-mensaje-conexion.png`, `lb5-medico-citas-pendientes.png`, `lb5-medico-citas-confirmadas.png`, `lb5-medico-citas-canceladas.png` (todas en `docs/evidencias/`).

**Notas de método LB-5:** los scripts de navegador son los de LB-4 copiados al scratchpad de esta sesión (`bateria-nav.js`, `bateria-nav-parte2.js`); solo cambió el prefijo de las capturas. La parte de API se ejecutó con un script nuevo, `bateria-api.sh`, que corre los mismos `curl` y `SELECT` descritos en cada prueba. P11 con el backend apagado: igual que en LB-4, se cargaron en localStorage las 3 claves que deja el login de médico.

## Resultados de LB-6 (RFC-006, R2 Responsabilidad Única)

Ejecución del 2026-10-21, entre 15:21 y 15:24 (hora real: `date` en cada script), con la BD recargada a las 15:21:42 desde `database/BDPostaMedica.sql` (21 citas). El backend no cambió en esta RFC. Es una refactorización: **todas las pruebas deben dar igual que en LB-5**.

Se corrieron los mismos scripts que en LB-5 y se compararon sus salidas con `diff` (sin las líneas de hora): **P01–P10, P12–P17 y P19–P24 dieron una salida textualmente idéntica a la de LB-5**; P11 y P18 con el backend apagado (pid 22736, detenido a las 15:24:06), también idénticas; P25 (15:19:11–15:19:16), idéntica byte a byte a la de LB-5.

| ID | Obtenido en LB-6 | ¿Igual a LB-5? |
|---|---|---|
| P01–P04 | 200 en los 14 con los mismos tamaños; 200 en los 6; 11/11 en 200 con `"clave":"123456"`; P04 `500` | Igual |
| P05–P10 | Mismas URL, localStorage, mensajes y respuestas de `/login` que en LB-5 | Igual |
| P11 | Encendido: "No hay citas pendientes."; apagado: las 4 pantallas con el mensaje de conexión, sin tabla | Igual |
| P12 | `200 POST /api/cita`, cita 22 guardada, visible en "Mis Citas" | Igual |
| P13 | Pestaña vieja ofrece `10:00`; pestaña nueva no; POST duplicado `HTTP 200` `{"idCita":23,…}`; `COUNT(*) = 2` | Igual |
| P14–P16 | 23 / 4 / 13 pacientes; 5 / 1; 23 recibidas, 4 tarjetas, 9 peticiones | Igual |
| P17–P19 | Cierre de sesión deja localStorage `{}`; sin backend, mensaje de conexión; 6/6 roles cruzados rechazados | Igual |
| P20–P24 | Citas 22 y 23 pendientes; 22 → Confirmada; 23 → Cancelada; 20/20 iguales al SELECT; sin contraseña | Igual |
| P25 | 200 desde `localhost:4200`, 403 desde el origen ajeno, mismas cabeceras | Igual |

**Otras validaciones de LB-6** (detalle en `docs/BITACORA.md`):
- `ng build --configuration development` (15:17:41–15:17:47): sin errores ni advertencias. Producción: las mismas 2 advertencias (808.17 kB; `jquery`).
- Unitarias del frontend, comando de LB-4: `Executed 32 of 32 SUCCESS` (15:17:56–15:18:03). Todas: `Executed 49 of 49 SUCCESS` (32 + U63–U71 + U72–U79) (15:18:03–15:18:10).
- `./mvnw test` (15:18:20–15:18:33): `Tests run: 37, Failures: 0, Errors: 0, Skipped: 0` · `BUILD SUCCESS`.
- Playwright desde `e2e/`: la **primera** corrida (15:18:33–15:19:11) dio **5 passed, 1 failed** (`admin-reportes.spec.ts`, tiempo de espera de 30 s). Causa comprobada: el aviso de error de `ng serve` de un estado intermedio de mi edición (`TS2304: Cannot find name 'diaDeLaSemana'`) seguía sobre la página y tapaba el botón "Iniciar Sesión"; se reprodujo a propósito a las 15:20 y el `error-context.md` de Playwright muestra ese aviso. No es un cambio de la aplicación. Corridas siguientes con el código final: **6 passed** (15:19:34, 15:19:41, 15:21:25). Detalle en la bitácora y en H-038.
- Capturas antes/después de "Registrar Cita" en 4 casos (con horario, sin horario, con horario y una hora ocupada, sin horario y una hora ocupada): **idénticas píxel a píxel** (mismo sha256). Detalle: `docs/evidencias/lb6-capturas-comparacion.txt`.

**Evidencias LB-6:** `lb6-capturas-comparacion.txt`, `lb6-antes-registrar-cita-*.png` y `lb6-despues-registrar-cita-*.png` (4 + 4), `lb6-P11-medico-backend-apagado-error.png`, `lb6-P12-registrar-cita-formulario.png`, `lb6-P12-mis-citas-con-cita-nueva.png`, `lb6-P13-pestana-nueva-oculta-1000.png`, `lb6-P18-paciente-backend-apagado-mensaje-conexion.png`, `lb6-medico-citas-pendientes.png`, `lb6-medico-citas-confirmadas.png`, `lb6-medico-citas-canceladas.png` (todas en `docs/evidencias/`).

## Resultados de LB-7 (RFC-007, R3 Abierto/Cerrado)

Ejecución del 2026-10-21 (hora real: `date` en cada script). Cambió solo el backend (`AuthController` y el paquete nuevo `autenticacion`). Es una refactorización: **todas las pruebas deben dar igual que en LB-6**. Validación en 5 pasos (backend, sin capturas):

1. `./mvnw -q compile` (16:03:32–16:03:41): sin errores.
2. Backend detenido (pid 12096, 16:03:46); BD recargada (16:03:53, 21 citas); `./mvnw test` (16:03:54–16:04:10): `Tests run: 39, Failures: 0, Errors: 0, Skipped: 0` · `BUILD SUCCESS` (37 de LB-6 + U80 + U81; `AuthControllerCaracterizacionTest` 9, `AuthControllerTest` 1, con la construcción adaptada según RFC-007, "Cambios en pruebas"). Unitarias del frontend (sin cambios en el frontend): `TOTAL: 32 SUCCESS` (16:08:03–16:08:09) y `TOTAL: 49 SUCCESS` (16:08:09–16:08:16).
3. Backend arrancado (16:04:26, pid 1348); P25 (16:04:28–16:04:33): `diff` con LB-6 sin diferencias.
4. Playwright desde `e2e/` (16:04:38–16:04:48): **6 passed**.
5. BD recargada (16:04:56); P01–P24 (16:04:57–16:06:32) con los scripts de LB-6 (copiados al scratchpad de esta sesión; las capturas que toman quedaron en el scratchpad, no en `docs/evidencias`); P11 y P18 con el backend apagado (pid 1348, 16:06:44; hasta 16:07:00). `diff` de cada salida contra la de LB-6 sin las líneas de hora: **idénticas**. La única línea distinta fue `P04 codigo: 500`, que en LB-6 se había agregado a mano; se consultó igual (`P04 codigo: 500`) y se agregó a la salida de LB-7.

| ID | Obtenido en LB-7 | ¿Igual a LB-6? |
|---|---|---|
| P01–P04 | 200 en los 14 con los mismos tamaños; 200 en los 6; 11/11 en 200 con `"clave":"123456"`; P04 `500` | Igual |
| P05–P10 | Mismas URL, localStorage, mensajes y respuestas de `/login` (P09: 200 ×3 con los campos de cada rol, `00000000`/`x` → 401) | Igual |
| P11 | Encendido: "No hay citas pendientes."; apagado: las 4 pantallas con el mensaje de conexión, sin tabla | Igual |
| P12–P16 | Cita 22; doble reserva (`COUNT(*) = 2`); 23 / 4 / 13; 5 / 1; 9 peticiones | Igual |
| P17–P19 | Cierre de sesión con localStorage `{}`; sin backend, mensaje de conexión; 6/6 roles cruzados rechazados | Igual |
| P20–P24 | 22 y 23 pendientes; 22 → Confirmada; 23 → Cancelada; 20/20 iguales al SELECT; sin contraseña | Igual |
| P25 | 200 desde `localhost:4200`, 403 desde el origen ajeno, mismas cabeceras | Igual |

**Evidencias LB-7:** salidas de los scripts en el scratchpad de la sesión (fuera del repositorio, como en LB-5 y LB-6); el diff de las pruebas modificadas y los resultados están en `docs/rfc/RFC-007.md`. Sin capturas: el cambio es solo de backend.

## Resultados de LB-8 (RFC-008, R4 Inversión de Control)

Ejecución del 2026-10-21 (hora real: `date` en cada script). Cambió solo el backend (interfaces de servicio, inyección por constructor, lógica de citas en `CitaService`). Es una refactorización: **todas las pruebas deben dar igual que en LB-7**. Validación en 5 pasos (backend, sin capturas):

1. `./mvnw -q compile` (16:14:54–16:15:02): sin errores. `grep -rn "@Autowired" backend/src/main` → sin resultados.
2. Backend detenido (pid 2624, 16:15:07); BD recargada (16:15:13); `./mvnw test` (16:15:14–16:15:30): `Tests run: 50, Failures: 0, Errors: 0, Skipped: 0` · `BUILD SUCCESS` (39 de LB-7 + U82 ×4, U83 ×4, U84 ×3; `CitaConsultaControllerCaracterizacionTest` 8 con la construcción adaptada según RFC-008; las 3 de servicios, sin cambios). Frontend (sin cambios): `TOTAL: 32 SUCCESS` (16:18:28–16:18:36), `TOTAL: 49 SUCCESS` (hasta 16:18:42).
3. Backend arrancado (16:15:49, pid 17596); P25 (16:15:50–16:15:55): `diff` con LB-7 sin diferencias.
4. Playwright (16:16:00–16:16:11): **6 passed**.
5. BD recargada (16:16:18); P01–P24 (16:16:19–16:17:54; la línea `P04 codigo` se consultó dentro de la misma corrida); P11 y P18 con el backend apagado (pid 17596, 16:18:02–16:18:18). `diff` de cada salida contra la de LB-7 sin las líneas de hora: **idénticas**, sin excepciones.

| ID | Obtenido en LB-8 | ¿Igual a LB-7? |
|---|---|---|
| P01–P04 | 200 en los 14 con los mismos tamaños; 200 en los 6 (incluye `/api/cita/porEstado`, `/porEspecialidad`, `/api/reportes/*` y `/api/citas/medico/1/fecha/2023-07-01`); 11/11 en 200; P04 `500` | Igual |
| P05–P10 | Mismas URL, localStorage, mensajes y respuestas de `/login` | Igual |
| P11 | Encendido: "No hay citas pendientes."; apagado: las 4 pantallas con el mensaje de conexión | Igual |
| P12–P16 | `POST /api/cita` 200, cita 22; doble reserva (`COUNT(*) = 2`); `/api/cita` 23 / 4 / 13; 5 / 1; 9 peticiones | Igual |
| P17–P19 | Cierre de sesión con localStorage `{}`; sin backend, mensaje de conexión; 6/6 roles cruzados rechazados | Igual |
| P20–P24 | `GET /api/citas/medico/1?estado=…`; `PUT …/estado` 22 → Confirmada, 23 → Cancelada; 20/20 iguales al SELECT; sin contraseña | Igual |
| P25 | 200 desde `localhost:4200`, 403 desde el origen ajeno | Igual |

**No cubierto por HTTP:** `PUT /api/cita/{id}`, `DELETE /api/cita/{id}` y `GET /api/cita/{id}` con ID inexistente no están en la batería; los cubre U83 (ver RFC-008, evaluación).

**Evidencias LB-8:** salidas de los scripts en el scratchpad de la sesión (fuera del repositorio); el diff de la prueba modificada y los resultados, en `docs/rfc/RFC-008.md`. Sin capturas: el cambio es solo de backend.

---

## Resultados de LB-9 (RFC-009, contraseña de MySQL en variable de entorno)

Ejecución del 2026-10-21. Cambió solo `application.properties` (`${DB_USER:root}`, `${DB_PASSWORD}`) y la documentación de instalación. Es un cambio correctivo de configuración que **no debe cambiar el comportamiento**: todas las pruebas deben dar igual que en LB-8. La clave nueva la definió el usuario como variable de usuario de Windows; cada comando la leyó de ahí sin mostrarla.

0. Sin la variable (20:03:50–20:04:00): el backend no arranca (`Access denied for user 'root'@'localhost' (using password: YES)`, código de salida 1, 8080 sin respuesta). Es lo esperado: no hay clave escrita en el código.
1. `./mvnw -q compile` (20:04:23): sin errores.
2. BD recargada (20:04:28, 21 citas); `./mvnw test` (20:04:29–20:04:44): `Tests run: 50, Failures: 0, Errors: 0, Skipped: 0` · `BUILD SUCCESS`, igual que LB-8 (incluye `contextLoads`, que se conecta a MySQL con la variable). Frontend: `TOTAL: 32 SUCCESS` (20:04:58–20:05:05) y `TOTAL: 49 SUCCESS` (hasta 20:05:12).
3. Backend arrancado con la variable (`Started CentroValdiviezoApplication` 20:05:01, pid 28520); P25 (20:05:22): `diff` con LB-8 vacío.
4. Playwright (20:05:28–20:05:39): **6 passed**.
5. BD recargada (20:05:50); P01–P24 (20:05:50–20:07:24) y P11/P18 con el backend apagado (pid 28520 detenido 20:07:45; 20:07:50–20:08:01). `diff` contra las salidas de LB-8 sin las líneas de hora: idénticas, salvo la línea `P04 codigo: 500`, que en LB-8 se agregó con una consulta aparte; aquí se consultó igual y dio `500` (el cuerpo de P04 es el mismo). Backend reiniciado con la variable después.

**Evidencias LB-9:** salidas de los scripts en el scratchpad de la sesión (fuera del repositorio). Los scripts de LB-8 se copiaron allí y se cambió con Edit solo la fuente de la clave (`DB_PASSWORD` en lugar de leer `application.properties`) y la carpeta de salida.

---

## Resultados del hotfix RFC-010 (tarea 19; propuesta LB-10, tag pendiente)

Ejecución del 2026-11-10 (hora real, `date`). Es un cambio **correctivo de emergencia**: los resultados pueden cambiar solo en lo que el usuario aprobó (P03, y los efectos menores en P01 que preveía el RFC). Las credenciales de prueba **no cambian** para el usuario: la semilla guarda el hash BCrypt de la misma clave.

**Método.** Los scripts de LB-8/LB-9 se perdieron con el scratchpad de esas sesiones. Se escribió de nuevo la batería P01–P25 completa (un script de Node + Playwright que lee las credenciales de este documento y nunca imprime una clave) y se ejecutó **el mismo script** primero en `master` (código de LB-9) y después en la rama hotfix. La comparación es el `diff` de las dos salidas sin las líneas de hora.

1. **Base, `master`** (19:48–19:54): BD recargada; `./mvnw test` 50/50; frontend 32/32 y 49/49; Playwright 6 passed; P01–P25 (19:52:06–19:53:27); P11/P18 apagado (19:54:00–19:54:19). Igual que LB-9.
2. **Hotfix** (20:10–20:15): BD recargada con la semilla nueva (20:10:06); `./mvnw test` **66/66** (20:10:07–20:10:29); frontend 32/32 y 49/49 (20:10:56–20:11:11); Playwright 6 passed (20:13:27–20:13:36); BD recargada (20:13:43); P01–P25 (20:13:44–20:15:07); P11/P18 apagado (20:15:23–20:15:42).

| ID | Obtenido en el hotfix | ¿Igual a la base (`master` = LB-9)? |
|---|---|---|
| P01 | 200 en los 14. `/api/medico` 1752 B, `/api/medico/especialidad/1` 360 B, `/api/paciente` 2694 B, `/usuarios` 82 B, **sin `clave`**; los otros 10, mismos tamaños | **Cambió (menor):** mismo resultado (PASA), pero 4 listados ya no traen `clave` (antes 2007, 411, 2949 y 99 B) |
| P02 | 200 en los 6, mismos cuerpos | Igual |
| P03 | 11/11 en 200; `/api/medico/codigo/1` → `id_medico,nombres,apellidos,cmp,dni,id_especialidad`; `/api/paciente/codigo/1` → sin `clave` | **Cambió (aprobado): ya no expone la clave (H-007)** |
| P04 | `500 Cannot instantiate query result type …ResumenMedico…` | Igual |
| P05–P07 | `200 POST /login`; `/welcome`, `/medico-dashboard`, `/admin/inicio`; mismo localStorage | Igual |
| P08 | 3 roles: `401`, se quedan en su login, `{}`, "Credenciales inválidas" | Igual |
| P09 | 200 ×3 con los mismos campos; `401 {"error":"Credenciales inválidas"}` | Igual |
| P10 | `401`, `/login-paciente`, `{}`, "Credenciales inválidas" | Igual |
| P11 | Apagado: 4 pantallas con el mensaje de conexión, 0 filas | Igual |
| P12–P16 | Cita 22; pestaña nueva sin `10:00`; duplicado 23 (`COUNT = 2`); 23 / 4 / 13; 5 / 1; 9 peticiones | Igual (P13–P16 siguen fallando) |
| P17–P19 | localStorage `{}` al cerrar sesión; sin backend, mensaje de conexión; 6/6 roles cruzados con el mensaje de rol | Igual |
| P20–P23 | Pendientes 22 y 23 = SELECT; 22 → Confirmada, 23 → Cancelada; 20/20 iguales | Igual |
| P24 | Sin campo de clave, sin el valor de clave | Igual (ver nota) |
| P25 | 200 desde `localhost:4200`, 403 desde el origen ajeno | Igual |

**Resumen hotfix RFC-010:** 20 PASA · 5 FALLA (P04, P13, P14, P15, P16), las mismas que en LB-9. Cambiaron solo P03 (aprobado) y los tamaños de 4 listados de P01. Backend 66/66 (50 + U85–U89); frontend 32/32 y 49/49; Playwright 6/6. Pruebas modificadas con la aprobación del usuario: U33–U41, `AuthControllerTest`, U49, U55, U80 y U81 (antes/después en `docs/rfc/RFC-010.md`).

**Notas de método:**
- **P24:** la primera versión del script nuevo buscaba el texto `123456` sin comillas y lo encontraba dentro del DNI `12345678`. Se corrigió para buscar el valor entre comillas, como LB-9; en `master` se comprobó con `curl … | grep -c` → 0.
- **P01:** con bytes crudos, los tamaños de `master` ya difieren de los anotados desde LB-0 (por ejemplo, cie 306 B vs 291 B), aunque el SQL no cambió. La causa no se investigó (sin registro). La comparación base/hotfix usa el mismo método.
- `ClavesIntegracionTest` (U89), igual que `contextLoads`, necesita MySQL con `database/BDPostaMedica.sql` cargada: comprueba que las claves de la BD están en hash.
- **Migración al arrancar** (prueba de sistema, fuera de P01–P25): BD con la semilla de LB-9 (texto plano) → el primer arranque convierte 15/15/1 antes de que Tomcat acepte peticiones, y el login funciona; el segundo arranque convierte 0. Evidencia en `docs/evidencias/t19-hotfix.txt`.

**Evidencias:** `docs/evidencias/t19-hotfix.txt`. Las salidas completas de la batería (base y hotfix) están en el scratchpad de la sesión, fuera del repositorio.

---

## Resultados de RFC-017 (tarea 24A, datos semilla ficticios y UTF-8; rama `feature/rfc-017-datos-semilla`)

Base: `develop` `d981f3b` (2026-11-11 18:49:58–18:53:25). Rama: 18:55:47–18:58:54. Mismo runner y mismo script de batería en las dos (scratchpad `t24/`), BD recargada antes de cada parte. El script de la tarea 24 agrega P26 y P27 (RFC-012) y líneas "X" de observación; se corrieron también en la base.

| ID | Obtenido en la rama | ¿Igual a la base? |
|---|---|---|
| P01 | 200 en los 14. Tamaños: cie 291 B, cita 2811 B, disponibilidad_medico 8632 B, especialidad 554 B, estado_cita 458 B, estado_paciente 461 B, evolucion_clinica 1443 B, historia_clinica 746 B (los mismos de LB-0); medico 1761 B, medico/conEspecialidad 2505 B, medico/especialidad/1 351 B, paciente 2743 B | Mismo resultado (PASA); cambian los tamaños, por la codificación y los nombres (esperado) |
| P02–P22 | Iguales | Igual |
| P23 | 20/20 iguales; pacientes del médico 1: API `7,1,6,11` (antes `7,6,1,11`), BD `1,6,7,11` | Mismo resultado; cambia el orden (la consulta ordena por apellidos) |
| P24–P27, P11/P18 apagado | Iguales | Igual |

**Resumen RFC-017:** sin cambios de resultado. Backend 69/69, frontend 32/32 y 49/49, Playwright 6/6. **Nota P01:** la diferencia de tamaños que la nota de método del hotfix RFC-010 dejó "sin investigar" (cie 306 B vs 291 B) era la codificación dañada al cargar el SQL con el cliente `mysql` en `cp850`; con `SET NAMES utf8mb4` en el script, los tamaños vuelven a los de LB-0. Evidencia: `docs/evidencias/t24-base.txt`, `docs/evidencias/t24-a-rfc017.txt`.

## Pruebas nuevas de RFC-012 (tarea 24B)

Se corren al final de la batería, después de P25, con el backend y el frontend encendidos. Las dos usan el médico 1 el `2026-11-30` (lunes) y dejan citas en la BD (la batería recarga la BD antes de cada corrida).

### P26 — 10 reservas simultáneas al mismo horario
- Tipo: Integración (API + base de datos)
- Creada en: tarea 24B (RFC-012). Ejecutada también sobre `develop` antes del cambio.
- Qué se hace: 10 `POST /api/cita` en paralelo (`Promise.all`) con `id_medico 1`, `fecha_cita 2026-11-30`, `hora_cita 11:00:00`, pacientes 1 a 5; se cuentan los códigos HTTP, se busca texto SQL (`sql`, `duplicate`, `constraint`, `insert into`, `jdbc`, `hibernate`) en las respuestas y se cuenta en la BD.
- Esperado: 1 respuesta 200 y 9 respuestas 409 con un mensaje propio, sin texto SQL; 1 fila en la BD.
- Obtenido (base `develop`, 2026-11-11 18:53): `{"200":10}`, 10 filas → FALLA (H-012).
- Obtenido (rama RFC-012, 19:09): `{"200":1,"409":9}`, `{"message":"Ese horario ya fue reservado. Elija otra hora.","status":"error"}`, sin texto SQL, 1 fila → **PASA**.

### P27 — Cancelar una cita libera el horario
- Tipo: Integración (API + base de datos) y Sistema/E2E
- Creada en: tarea 24B (RFC-012, opción B). Ejecutada también sobre `develop` antes del cambio.
- Qué se hace: `POST` de una cita (médico 1, `2026-11-30`, `11:40:00`); otro `POST` al mismo horario; `PUT /api/citas/medico/1/{id}/estado {"estado":"Cancelada"}`; login de paciente por formulario y "Registrar Cita" con Medicina General, Jorge Santos Ruiz y esa fecha (¿ofrece 11:40?); `POST` nuevo al mismo horario; estados de las citas de ese horario en la BD.
- Esperado: el segundo `POST` responde 409; tras cancelar, la pantalla ofrece 11:40 y el `POST` nuevo responde 200; quedan una cancelada y una activa.
- Obtenido (base): duplicado 200; tras cancelar la pantalla **no** ofrece 11:40; estados `3,1,1` → FALLA.
- Obtenido (rama RFC-012): duplicado 409; tras cancelar la pantalla ofrece 11:40; nueva reserva 200; estados `3,1` → **PASA**.

## Prueba nueva de RFC-011 (tarea 26)

### P28 — Matriz de autorización de la API
- Tipo: Integración (API + base de datos)
- Creada en: tarea 26 (RFC-011). Se corre al final de la batería, después de P27, con el backend encendido.
- Qué se hace: con `fetch` (como `curl`), 16 peticiones con el resultado esperado según la matriz aprobada de `docs/rfc/RFC-011.md`: sin token (`GET /api/cita`, `GET /api/historia_clinica`, `POST /usuarios/nuevo`) → 401; token inválido y token **vencido** (firmado con el mismo `JWT_SECRET` del backend, vencido hace 100 s) → 401; paciente → `/api/paciente`, `/usuarios`, `/api/reportes/dashboard` → 403; médico y admin → `/api/historia_clinica` → 403; IDOR: el paciente de prueba pide una cita y una historia de otro paciente, y el médico de prueba las citas de otro médico → 403; lo propio (`/api/paciente/codigo/{su id}`, `/api/citas/medico/{su id}`) → 200; `/api/especialidad` sin token → 200. Además, `/api/citas/medico/{m}/fecha/{f}` pedido por el paciente en un día con citas de otro paciente: los campos recibidos deben ser solo `estado_cita, hora_cita`. Los ids "de otro" salen de la BD, no se escriben a mano.
- Esperado: 17/17 como se espera.
- Script: `e2e/bateria/bateria.cjs` (EC-19), función `p28`.

## Cambios de la tarea 26 (RFC-011) en la ejecución de pruebas existentes

Con RFC-011 la API exige token. **Autorizado por el usuario (tarea 26):** adaptar las pruebas existentes **solo para que envíen el token**, sin cambiar lo que verifican. Cada llamada usa el token del rol que puede hacerla según la matriz aprobada (el que se obtiene con `POST /login` y las credenciales de prueba de este documento, salvo donde se indica).

| Prueba | Antes | Después | Por qué |
|---|---|---|---|
| P01 | 14 GET sin cabeceras | Los mismos 14 GET con token de admin, salvo `/api/historia_clinica` y `/api/evolucion_clinica` con token del paciente de prueba (solo el paciente puede pedirlos). Se agrega una línea informativa con el código **sin** token de cada uno | Sin token responden 401 |
| P02 | 6 GET sin cabeceras | Token de admin; `/api/citas/medico/1/fecha/2023-07-01` con token del médico 1 (el dueño, que recibe la respuesta completa) | Ídem |
| P03 | 11 GET sin cabeceras | Token de admin; `/api/historia_clinica/1` y `/api/evolucion_clinica/1` con token del paciente de prueba | Ídem |
| P04 | sin cabeceras | Token de admin | Ídem |
| P09 | Imprime el cuerpo de `/login` | Igual, con el `token` enmascarado, y además el contenido del token (`sub`, `rol`, duración) | El cuerpo ahora trae `token`; se muestra lo que contiene sin escribirlo |
| P13 (paso 3) | `POST /api/cita` duplicado sin cabeceras | El mismo cuerpo con token del paciente de prueba (paciente 1, el del cuerpo) | Solo el paciente reserva, y a su nombre |
| P14 | `curl /api/cita` sin cabeceras | El mismo GET con token del paciente de prueba | Ídem; lo que se cuenta no cambia |
| P15 | `curl /api/historia_clinica` sin cabeceras | El mismo GET con token del paciente de prueba; además se imprime el conteo de la BD | Ídem |
| P22 | `POST /api/cita` de la cita a cancelar sin cabeceras | Token del paciente de prueba | Ídem |
| P23 | `GET /api/citas/medico/{1,2,3,6,10}?estado=…` sin cabeceras | Cada médico con **su** token (DNI leído de la BD, clave de prueba); pacientes del médico 1 con token del médico 1 | El `{idMedico}` tiene que ser el del token |
| P24 | sin cabeceras | Token del médico 1 | Ídem |
| P26 | 10 `POST /api/cita` sin cabeceras (pacientes 1 a 5) | Cada POST con el token del paciente que reserva (DNI leído de la BD) | Solo el paciente reserva, y a su nombre |
| P27 | POST (paciente 2) y PUT de estado sin cabeceras | POST con token del paciente 2; PUT con token del médico 1 | Ídem |
| P25 | Preflight y `GET /api/especialidad` sin token | Igual (sin cambios) | El preflight no lleva token y `/api/especialidad` es público |
| P05–P08, P10–P12, P16–P21, P11/P18 apagado | Por pantalla | Igual (sin cambios): el token lo agrega el interceptor del frontend | — |
| U33–U41, `AuthControllerTest`, U80, U81 | `new AuthController(lista)` | `new AuthController(lista, TokensDePrueba.tokenUtils())` | El controlador recibe el servicio de tokens (decisión D1). Ninguna aserción cambió |
| U89 `losListadosNoDevuelvenLaClave` | 5 GET sin cabeceras | Los mismos 5 GET con un token de administrador generado con el bean `TokenUtils` | Sin token, 401 |
| U91 (`CitaDobleReservaIntegracionTest`) | POST y PUT sin cabeceras | Cada POST con el token del paciente que reserva; el PUT con el del médico 1 (bean `TokenUtils`) | Ídem |
| E2E `medico-citas-pendientes`, `medico-flow`, `medico-pacientes`, `medico-pacientes-formatting`, `registrar-cita-doble-reserva` | `request.get/post/put/delete` sin cabeceras | Las mismas llamadas con `headers: await conToken(request, rol)` (`e2e/tests/token.ts`, `POST /login`): paciente para crear citas, médico 1 para sus endpoints, admin para consultar o borrar citas y catálogos | Ídem |

Las pruebas que estaban en el script del scratchpad pasan al repositorio como EC-19 (`e2e/bateria/`).

## Resultados de RFC-012 (tarea 24B, doble reserva; rama `feature/rfc-012-doble-reserva`)

Base: `develop` `d981f3b` (2026-11-11 18:49:58–18:53:25). Rama: 19:07:07–19:09:55. Mismo runner y mismo script (scratchpad `t24/`).

| ID | Obtenido en la rama | ¿Igual a la base? |
|---|---|---|
| P01–P12 | Iguales | Igual |
| P13 | Pestaña abierta antes: ofrece 10:00; pestaña nueva: no; `POST` duplicado → **`HTTP 409`**; 1 reserva | **Cambia: FALLA → PASA** (corrección) |
| P14 | total 22, paciente 1: 3; BD `22 \| 3` | Cambia en 1 (P13 ya no agrega la cita 23; esperado en el RFC). Sigue FALLA (H-013) |
| P15 | total 5, paciente 1: 1 | Igual |
| P16 | 22 recibidas, 3 del paciente 1, 3 tarjetas, 7 peticiones | Cambia en 1 cita (esperado). Sigue FALLA (H-013/H-014) |
| P17–P19 | Iguales | Igual |
| P20 | Pantalla = SELECT, solo la cita 22 | Mismo resultado (PASA); falta la 23 |
| P21 | Confirma la 22; pendientes: "No hay citas pendientes." | Mismo resultado (PASA); falta la 23 |
| **P22** | **No ejecutable: la cita 23 no existe** | **Cambia. Decisión pendiente del usuario** (opciones en `docs/rfc/RFC-012.md`; la definición no se modificó) |
| P23 | 20/20 iguales (médico 1 Cancelada `[]`) | Mismo resultado (PASA) |
| P24, P25, P11/P18 apagado | Iguales | Igual |
| P26 | `{"200":1,"409":9}`, 1 fila, sin texto SQL | FALLA → PASA (prueba nueva) |
| P27 | Duplicado 409; tras cancelar se ofrece y se reserva | FALLA → PASA (prueba nueva) |

**Resumen RFC-012:** P13 pasa a PASA; P14 y P16 cambian en 1 cita (siguen FALLA por H-013); P20, P21 y P23 siguen PASA sin la cita 23; **P22 no se puede ejecutar como está definida**. Backend 75/75 (69 + U90 ×4 + U91 ×2); frontend 32/32 y 56/56 (49 + U92 ×7); Playwright 7/7 (6 + E01). Ninguna prueba existente se modificó. Evidencia: `docs/evidencias/t24-b-rfc012.txt`.

## Resultados de la integración RFC-017 + RFC-012 (tarea 25; rama `feature/rfc-012-doble-reserva` con `develop` combinado)

Merge de `develop` `d0beb4c` (ya incluye RFC-017) en la rama: commit `ce31018`. P22 con la definición nueva (opción 1, ver P22). Corrida 19:38:48–19:42:19 del 2026-11-11, `HEAD ce31018`, sin cambios pendientes; mismo runner y script de la tarea 24 (copiados al scratchpad `t25/`; solo cambia P22). Se compara con las dos corridas de la tarea 24: la rama RFC-012 sola y la rama RFC-017 sola.

| ID | Obtenido | Comparación |
|---|---|---|
| P01 | 200 en los 14; tamaños de RFC-017 (cie 291 B, … paciente 2743 B) | Igual a RFC-017; distinto de RFC-012 sola solo por RFC-017 |
| P02–P12 | Iguales | Igual |
| P13 | Duplicado `409`, 1 reserva → PASA | Igual a RFC-012 |
| P14, P16 | 22 \| 3; 22 recibidas, 3 tarjetas, 7 peticiones (siguen FALLA, H-013) | Igual a RFC-012 |
| P15, P17–P19 | Iguales | Igual |
| P20, P21 | Solo la cita 22; la 22 → Confirmada; "No hay citas pendientes." → PASA | Igual a RFC-012 |
| **P22** | Crea la cita **24** (Pendiente); `200 PUT /api/citas/medico/1/24/estado`; pendientes: "No hay citas pendientes."; BD `24 \| 1 \| 3 \| Cancelada`; "Citas Canceladas" tras recargar: la 24 → **PASA** | **Cambia: no ejecutable → PASA** (definición nueva) |
| P23 | 20/20 iguales; médico 1 Cancelada `[24]`; pacientes del médico 1 API `7,1,6,11` | Cancelada `[24]` por P22; el orden, por RFC-017 |
| P24, P25 | Iguales | Igual |
| P26 | `{"200":1,"409":9}`, 1 fila, sin texto SQL → PASA | Igual a RFC-012 |
| P27 | Duplicado 409; tras cancelar se ofrece 11:40 y se reserva (ids 35 y 37) → PASA | Igual a RFC-012 (ids +1 porque P22 crea una cita antes) |
| P11/P18 apagado | Iguales | Igual |

**Resumen tarea 25:** RFC-017 y RFC-012 juntas no se afectan entre sí: cada diferencia se explica por una de las dos o por la definición nueva de P22. **23 PASA · 4 FALLA** sobre P01–P27 (FALLA: P04 `500 Cannot instantiate … ResumenMedico`, P14, P15 y P16, las mismas del hotfix RFC-010 menos P13; P13, P22, P26 y P27 pasan). Backend 75/75; frontend 32/32 y 56/56; Playwright 7/7; `ng build` sin errores (las 2 advertencias de siempre). Evidencia: `docs/evidencias/t25-integracion.txt`.

---

## Resultados de RFC-011 (tarea 26, autenticación JWT y autorización; rama `feature/rfc-011-autenticacion-api`)

Base: `develop` `897bdbb` (2026-11-12 11:48:58–11:52:19, copia del script de la tarea 25). Rama: script del repositorio (EC-19), corrida A `1b6aa54` (12:39:32–12:42:40) y corrida B `4b473a5` (15:16:54–15:20:15) con salida idéntica en P01–P28 y P11/P18. Ejecución con token según "Cambios de la tarea 26".

| ID | Obtenido en la rama | ¿Igual a la base? |
|---|---|---|
| P01 | 200 en los 14 con token; `/api/cita` 2811 B (admin, igual); `/api/historia_clinica` 148 B y `/api/evolucion_clinica` 390 B (paciente 1: solo lo suyo; base 746 B y 1443 B). Sin token: 401 en 13 de 14 (`/api/especialidad`, público, 200) | Mismo resultado (PASA); cambian los tamaños de historia y evolución por H-013 (esperado) |
| P02–P04 | Iguales (P04 sigue `500 … ResumenMedico`, H-005) | Igual |
| P05–P07 | Igual + clave `token` en localStorage (`eyJhbGciOi…`) | Cambia solo por el token (esperado) |
| P08–P10, P12, P13, P19 | Iguales | Igual |
| P09 | Igual + `token`; contenido `sub` = id, `rol` = tipo, duración 7200 s en los 3 roles | Cambia solo por el token (esperado) |
| **P14** | `total=3 paciente1=3 distintos=1`; BD `22 \| 3` | **Cambia: FALLA → PASA** (H-013) |
| **P15** | `total=1 paciente1=1`; BD `5 \| 1` | **Cambia: FALLA → PASA** (H-013) |
| **P16** | `recibidas=3 delPaciente1=3 tarjetas=3 peticiones=7` | **Cambia: FALLA → PASA** (H-013; las 7 peticiones repetidas son H-014, aparte) |
| P17 | Igual (los 3 roles quedan con localStorage `{}`; `/paciente/mis-citas` → `/login-paciente`, ahora por la guarda) | Igual |
| P20–P27 | Iguales (P23 20/20 con el token de cada médico; P26 `{"200":1,"409":9}`; P27 `3,1`) | Igual |
| P28 | 17/17 como se esperaba | Nueva: PASA |
| P11/P18 apagado | Iguales | Igual |

**Resumen RFC-011:** base **23 PASA · 4 FALLA** (P04, P14, P15, P16) sobre P01–P27 → rama **27 PASA · 1 FALLA** (P04, H-005) sobre P01–P28. Backend 97/97 (75 + U93 ×7 + U94 ×15); frontend 32/32 y 73/73 (61 + U95 ×6 + U96 ×3 + U97 ×3); Playwright 11/11 (7 + E02 ×4); `ng build` sin errores (las 2 advertencias de siempre). Pruebas existentes cambiadas: solo para enviar o recibir el token (tabla "Cambios de la tarea 26", autorizadas por el usuario). Evidencia: `docs/evidencias/t26-rfc011.txt` (secciones 1, 3 y 4, con curl).

## Pruebas unitarias

**Qué son.** Son pruebas de **caracterización**: comprueban el comportamiento **actual** del código, aunque sea incorrecto. Su función es servir de red de seguridad para la reorganización y las refactorizaciones: si una refactorización cambia el comportamiento, una prueba falla. No dicen cómo *debería* funcionar el sistema (eso lo dicen el "Esperado" de P01–P24 y las RFC).

Cuando una prueba comprueba un comportamiento que es un error conocido, lo dice en su nombre o en un comentario con el ID del hallazgo, por ejemplo "sin horario ese día: ofrece 08:00 a 20:00 (comportamiento actual, H-022)". Esas pruebas **deben seguir pasando** en LB-4 a LB-8; solo un RFC correctivo puede hacerlas fallar a propósito.

**Dobles de prueba.** Frontend: las clases se crean con `new` y se les pasan objetos `jasmine.createSpyObj` en lugar de `HttpClient`, `Router` y `AuthService`; no se renderiza la plantilla ni se ejecuta `ngOnInit`. Backend: `@ExtendWith(MockitoExtension.class)` con `@Mock` de los repositorios. Ninguna prueba unitaria llama al backend real ni a la base de datos. (La prueba vieja `CentroValdiviezoApplicationTests.contextLoads` sí levanta el contexto de Spring y necesita MySQL: no es unitaria, pero `mvnw test` la ejecuta.)

**Datos.** Las pruebas usan DNIs, IDs y claves inventados (`11112222`, `clave-prueba`…), no los de la base, salvo `MedicoServiceCaracterizacionTest`, cuyo DNI de ejemplo se arma con `"1000000" + id`.

### Comandos exactos

Frontend (desde `frontend/`, en Git Bash; hasta LB-3 era `proyecto_valdiviezo/`). Usa el Chromium que ya está en la caché de Playwright, en modo headless, y solo los archivos `*.caracterizacion.spec.ts`:

```bash
cd frontend
export CHROME_BIN="$(cygpath -w ~/AppData/Local/ms-playwright/chromium-1217/chrome-win64/chrome.exe)"
npx ng test --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.caracterizacion.json --include='src/app/**/*.caracterizacion.spec.ts'
```

`--ts-config=tsconfig.caracterizacion.json` es necesario: el `tsconfig.spec.json` del proyecto compila **todos** los `.spec.ts`, y 4 de los specs viejos no compilan (ver "Estado de los specs viejos"); con ellos la compilación falla y no se ejecuta ninguna prueba, aunque `--include` filtre. En PowerShell: `$env:CHROME_BIN = "$env:LOCALAPPDATA\ms-playwright\chromium-1217\chrome-win64\chrome.exe"` y el mismo `npx ng test …`.

Desde LB-5 hay además pruebas unitarias de las funciones extraídas en las refactorizaciones (`*.unitaria.spec.ts`, U63 en adelante; en LB-6, 17: U63–U79). El comando de arriba **no cambia** (sigue corriendo solo las 32 de caracterización, para comparar con las líneas base anteriores). Para correr todas juntas:

```bash
npx ng test --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.unitarias.json --include='src/app/**/*.caracterizacion.spec.ts' --include='src/app/**/*.unitaria.spec.ts'
```

Backend (desde `backend/`; hasta LB-3 era `backend/backend/`; MySQL encendido por `contextLoads`):

```bash
cd backend
./mvnw test
```

Pruebas de Playwright (desde `e2e/`; hasta LB-3 se corrían desde la raíz con `npx playwright test tests/`). La primera vez, `npm install` en `e2e/`. Backend y frontend deben estar corriendo:

```bash
cd e2e
npx playwright test tests/ --workers=1
```

Script de la base de datos (desde LB-4): `database/BDPostaMedica.sql`.

### Lista

| ID | Archivo | Qué comprueba | Tipo | Hallazgo |
|---|---|---|---|---|
| U01 | `FE/features/auth/login-paciente/login-paciente.caracterizacion.spec.ts` | Login de paciente: guarda `userId`, `userName` ("nombres apellidos") y `userType`, navega a `/welcome` | Unitaria | — |
| U02 | ídem | Usuario de otro rol: no guarda nada, "Este usuario no es un paciente. Use el login que le corresponde." | Unitaria | — |
| U03 | ídem | Error 401: "Credenciales inválidas", no guarda nada | Unitaria | — |
| U04 | ídem | Error de conexión (status 0): "No se pudo conectar con el servidor. Intente nuevamente.", no guarda nada | Unitaria | — |
| U05 | ídem | Error 500: el mismo mensaje de conexión aunque el servidor respondió (comportamiento actual) | Unitaria | H-029 |
| U06 | ídem | DNI inválido (7 dígitos, 9, con letra, vacío): mensaje de DNI y no llama a `AuthService.login` | Unitaria | — |
| U07–U12 | `FE/features/auth/login-medico/login-medico.caracterizacion.spec.ts` | Los mismos 6 casos para el médico; navega a `/medico-dashboard`; mensaje "Este usuario no es un médico…". U11 = error 500 | Unitaria | U11: H-029 |
| U13–U18 | `FE/features/auth/login-admin/login-admin.caracterizacion.spec.ts` | Los mismos 6 casos para el administrador; navega a `/admin`; guarda exactamente 3 claves; mensaje "Este usuario no es un administrador…". U17 = error 500 | Unitaria | U17: H-029 |
| U19 | `FE/features/paciente/registrar-cita/registrar-cita.caracterizacion.spec.ts` | `generarSlots()` con horario del lunes 08:00–10:00: `08:00` a `09:40` cada 20 minutos | Unitaria | — |
| U20 | ídem | Descarta las horas ocupadas (`08:20:00`, `09:40:00`) | Unitaria | — |
| U21 | ídem | Sin horario ese día (sábado): 36 bloques de `08:00` a `19:40` (comportamiento actual) | Unitaria | H-022 |
| U22 | ídem | Sin horario: el horario por defecto también descarta las ocupadas (comportamiento actual) | Unitaria | H-022 |
| U23 | ídem | Con horario pero todo ocupado: cae al horario por defecto y ofrece `10:00` a `19:40` (comportamiento actual) | Unitaria | H-022 |
| U24 | `FE/features/paciente/welcome/cerrar-sesion.caracterizacion.spec.ts` | Welcome: "Cerrar sesión" llama a `AuthService.logout` y navega a `/login-selection` | Unitaria | — |
| U25 | ídem | Welcome: con el `AuthService` real, el localStorage queda vacío (también claves ajenas) | Unitaria | — |
| U26 | ídem | Admin-dashboard: llama a `AuthService.logout` y navega a `/login-selection` | Unitaria | — |
| U27 | ídem | Admin-dashboard: con el `AuthService` real, el localStorage queda vacío | Unitaria | — |
| U28 | `FE/features/medico/services/medico.service.caracterizacion.spec.ts` | `getCitasByStatus`: `GET http://localhost:8080/api/citas/medico/{userId}` con `params: { estado }` | Unitaria | — |
| U29 | ídem | `updateCitaStatus`: `PUT …/medico/{userId}/{idCita}/estado` con `{ estado }` | Unitaria | — |
| U30 | ídem | `getPacientes`: `GET …/medico/{userId}/pacientes` | Unitaria | — |
| U31 | ídem | Lee el `userId` de la sesión en cada llamada (no lo guarda al crearse) | Unitaria | — |
| U32 | ídem | Sin sesión: los 3 métodos fallan con "No hay sesión de médico." y no llaman a `HttpClient` | Unitaria | (la pantalla lo muestra como error de conexión: H-029) |
| U33 | `BE/…/controller/AuthControllerCaracterizacionTest.java` | Login de paciente correcto: 200, `tipo: paciente`, id, nombres, apellidos, dni, sin `clave`; no consulta médico ni admin | Unitaria | — |
| U34 | ídem | Login de médico correcto: 200, `tipo: medico`, `cmp`, sin `clave` | Unitaria | — |
| U35 | ídem | Login de administrador correcto: 200, `tipo: administrador`, `rol`, sin `clave` | Unitaria | — |
| U36 | ídem | Clave incorrecta: 401 `{"error":"Credenciales inválidas"}` | Unitaria | — |
| U37 | ídem | DNI inexistente: 401 | Unitaria | — |
| U38 | ídem | DNI faltante: 400 `{"error":"DNI y contraseña son requeridos"}`, no consulta repositorios | Unitaria | — |
| U39 | ídem | Clave faltante: 400, no consulta repositorios | Unitaria | — |
| U40 | ídem | Orden paciente → médico → admin: si la clave no es la del paciente con ese DNI, sigue y entra como médico | Unitaria | (estructura de H-019) |
| U41 | ídem | Excepción del repositorio: 500 `{"error":"Error interno: …"}` (comportamiento actual) | Unitaria | H-029 (origen del 500) |
| U42 | `BE/…/controller/CitaConsultaControllerCaracterizacionTest.java` | Cambio de estado de una cita de otro médico: 404, no guarda, no consulta estados | Unitaria | — |
| U43 | ídem | Cita inexistente: 404, no guarda | Unitaria | — |
| U44 | ídem | Estado inexistente ("Aprobada"): 400 `Estado de cita inexistente: Aprobada`, no guarda | Unitaria | — |
| U45 | ídem | Cambio válido Pendiente → Confirmada: guarda `estado_cita = 2`, 200 con el DTO de `findCitaMedicoPorId` | Unitaria | — |
| U46 | ídem (parametrizada, 4 casos) | Acepta cualquier cambio: Cancelada→Confirmada, Pendiente→Atendida, Atendida→Pendiente, Cancelada→Reprogramada (comportamiento actual) | Unitaria | **H-031** |
| U47 | `BE/…/services/PacienteServiceCaracterizacionTest.java` | `listarPacientes` devuelve lo de `findAll` | Unitaria | — |
| U48 | ídem | `listarPorId` devuelve el `Optional` del repositorio | Unitaria | — |
| U49 | ídem | Hasta LB-9: `crearPaciente` guarda la clave tal como llega, sin cifrar (caracterizaba H-007). **Desde el hotfix RFC-010** (cambio aprobado por el usuario): guarda un hash BCrypt que verifica con la clave original | Unitaria | H-007 (corregido) |
| U50 | ídem | `eliminarPaciente` llama a `deleteById` y devuelve `true` siempre | Unitaria | — |
| U51 | ídem | `existePaciente` consulta `existsById` | Unitaria | — |
| U52 | ídem | `actualizarPaciente` copia nombres, apellidos, DNI, fecha, sexo, estado y ubigeo; **no** copia teléfono ni clave (comportamiento actual) | Unitaria | **H-032** |
| U53 | ídem | `actualizarPaciente` con ID inexistente lanza `NoSuchElementException` y no guarda | Unitaria | — |
| U54 | `BE/…/services/MedicoServiceCaracterizacionTest.java` | `listarMedicos` y `listarPorId` devuelven lo del repositorio | Unitaria | — |
| U55 | ídem | `crearMedico` guarda; `eliminarMedico` llama a `deleteById` y devuelve `true` | Unitaria | — |
| U56 | ídem | `actualizarMedico` copia nombres, apellidos, CMP y especialidad; no copia DNI ni clave | Unitaria | — |
| U57 | ídem | `actualizarMedico` con ID inexistente lanza `NoSuchElementException` | Unitaria | — |
| U58 | ídem | `buscaPorApellido`, `buscaporNombre`, `listarPorEspecialidad` delegan en el repositorio | Unitaria | — |
| U59 | ídem | `getMedicosConEspecialidad` convierte cada fila `Object[]` en `MedicoEspecialidadDTO` | Unitaria | — |
| U60 | `BE/…/services/CitaServiceCaracterizacionTest.java` | `obtenerCitasPorEstado` y `obtenerCitasPorEspecialidad` devuelven lo del repositorio | Unitaria | — |
| U61 | ídem | `obtenerIngresosMensuales` convierte filas `[mesAno, total]` en DTO (total `BigDecimal` o `Integer`) | Unitaria | — |
| U62 | ídem | `obtenerIngresosMensuales` sin filas devuelve lista vacía | Unitaria | — |
| U63 | `FE/features/auth/login-comun.unitaria.spec.ts` (LB-5, RFC-005) | `validarDniPeruano`: solo 8 dígitos (7, 9, con letra, vacío, con espacio → falso) | Unitaria | — |
| U64 | ídem | `validarFormularioLogin`: primero el DNI, después la contraseña; `''` si se puede enviar | Unitaria | — |
| U65 | ídem | `MENSAJES_LOGIN` y `mensajeRolEquivocado` tienen exactamente los textos que mostraban las 3 copias | Unitaria | — |
| U66 | ídem | `resolverRespuestaLogin`: rol correcto → `/welcome`, `/medico-dashboard`, `/admin` | Unitaria | — |
| U67 | ídem | `resolverRespuestaLogin`: las 6 combinaciones de rol equivocado → mensaje de rol | Unitaria | — |
| U68 | ídem | `resolverRespuestaLogin`: sin cuerpo o sin `success` → "Respuesta inesperada del servidor" en los 3 roles | Unitaria | H-030 (unificado) |
| U69 | ídem | `guardarSesion`: guarda `userId`, `userName` ("nombres apellidos") y `userType`, exactamente 3 claves | Unitaria | — |
| U70 | ídem | `guardarSesion` con `nombres` vacío: paciente y médico no guardan `userName`; admin guarda `" apellidos"` (comportamiento conservado) | Unitaria | H-036 |
| U71 | ídem | `mensajeErrorLogin`: 401 → "Credenciales inválidas"; 0, 400, 403, 404, 500, 503 → mensaje de conexión (comportamiento actual) | Unitaria | H-029 |
| U72 | `FE/features/paciente/registrar-cita/horarios-cita.unitaria.spec.ts` (LB-6, RFC-006) | `diaDeLaSemana`: nombre del día en hora local (domingo, lunes, miércoles, sábado) | Unitaria | — |
| U73 | ídem | `horaAMinutos` / `minutosAHora` (incluye `''` → 0); bloque de 20 minutos | Unitaria | — |
| U74 | ídem | Con horario 14:00–15:10: solo bloques completos (`14:00`, `14:20`, `14:40`), `porDefecto: false` | Unitaria | — |
| U75 | ídem | Con horario: descarta las horas ocupadas | Unitaria | — |
| U76 | ídem | Sin horario ese día: horario por defecto 08:00–20:00 menos las ocupadas (comportamiento actual) | Unitaria | H-022 |
| U77 | ídem | Con horario todo ocupado: cae al horario por defecto (comportamiento actual) | Unitaria | H-022 |
| U78 | ídem | Cita con `hora_cita` nula: con horario lanza `TypeError`; en el horario por defecto se ignora (comportamiento actual) | Unitaria | H-037 |
| U79 | ídem | En 2000 entradas generadas (fecha, disponibilidad y citas), `calcularHorariosDisponibles` da la misma lista que una copia literal del algoritmo de LB-5 | Unitaria | — |
| U80 | `BE/…/autenticacion/AutenticadorRolOrdenTest.java` (LB-7, RFC-007) | Spring (contexto mínimo, repositorios simulados) inyecta `List<AutenticadorRol>` en orden paciente → médico → administrador por `@Order`, aunque se registren al revés | Integración (contexto de Spring) | (orden de U40) |
| U81 | `BE/…/controller/AuthControllerExtensionTest.java` (LB-7, RFC-007) | Un cuarto rol inventado se agrega a la lista y `AuthController`, sin modificarse, lo usa después de buscar en los 3 roles en orden | Unitaria | H-019 (OCP) |
| U82 | `BE/…/services/CitaServiceCambioEstadoTest.java` (LB-8, RFC-008; 4 casos) | `cambiarEstadoDeCitaDeMedico`: cita ajena o inexistente → `CITA_NO_ENCONTRADA` sin consultar estados ni guardar; estado inexistente → `ESTADO_INEXISTENTE` sin guardar; cambio válido → `CAMBIADO` con el DTO, consultas en el mismo orden que el controlador de LB-7 | Unitaria | H-015; H-031 sigue (sin máquina de estados) |
| U83 | `BE/…/services/CitaServiceCrudTest.java` (LB-8, RFC-008; 4 casos) | `listarCitas`, `crearCita`, `obtenerCitaPorId`, `eliminarCita` delegan; `actualizarCita` copia los 6 campos o devuelve vacío sin guardar; las 3 consultas del médico delegan | Unitaria | H-015 |
| U84 | `BE/…/InyeccionPorConstructorTest.java` (LB-8, RFC-008; 3 casos) | Por reflexión: sin `@Autowired` en atributos y todos `final` en 8 controladores, 4 servicios y `UserDetailServiceImpl`; controladores sin servicios concretos; `CitaController` y `CitaConsultaController` sin repositorios | Unitaria | H-015, H-020 |
| U85 | `BE/…/autenticacion/AutenticadoresBCryptTest.java` (hotfix RFC-010; 4 casos) | Los 3 autenticadores: el hash correcto entra, la clave incorrecta no, una clave guardada en texto plano no entra; una clave guardada nula no entra | Unitaria | H-007 |
| U86 | `BE/…/model/ClaveNoSeSerializaTest.java` (hotfix RFC-010; 3 casos) | `Paciente`, `Medico` y `UsuarioModel` no serializan `clave` (`WRITE_ONLY`) y la siguen aceptando al leer JSON | Unitaria | H-007 |
| U87 | `BE/…/config/MigracionClavesTest.java` (hotfix RFC-010; 2 casos) | `esBCrypt` reconoce solo el formato completo; la migración convierte solo las filas en texto plano; en la segunda ejecución no guarda nada (idempotente) | Unitaria | H-007 |
| U88 | `BE/…/services/ClaveConHashEnServiciosTest.java` (hotfix RFC-010; 3 casos) | Crear paciente, médico y administrador guarda un hash que verifica; crear sin clave no llama al encoder; `actualizarPaciente` sin clave conserva el hash | Unitaria | H-007, H-032 |
| U89 | `BE/…/ClavesIntegracionTest.java` (hotfix RFC-010; 4 casos) | Contexto completo y BD real: el encoder inyectado es BCrypt; las 3 tablas están en formato BCrypt; `/login` con las credenciales de prueba da 200 y una clave mala da 401 en los 3 roles; `/api/paciente`, `/api/medico`, `/usuarios` y `/codigo/1` sin `clave` | Integración (contexto de Spring + MySQL) | H-007 |
| U90 | `BE/…/exception/GlobalExceptionHandlerDobleReservaTest.java` (RFC-012; 4 casos) | Violación de `uq_cita_medico_fecha_hora` → 409 `{"message":"Ese horario ya fue reservado. Elija otra hora.","status":"error"}` sin texto SQL (con y sin `constraintName` de Hibernate); otra violación de integridad → la misma respuesta 500 que `handleRuntimeException`; `esHorarioOcupado` solo reconoce esa restricción | Unitaria | H-012 |
| U91 | `BE/…/CitaDobleReservaIntegracionTest.java` (RFC-012; 2 casos) | Servidor real (puerto aleatorio) y BD real, fecha 2099-12-28: 10 `POST /api/cita` simultáneos → 1 con 200, 9 con 409 sin texto SQL, 1 fila; cancelar la cita libera el horario (nuevo POST 200) y reactivar la cancelada choca (409). Borra sus citas antes y después | Integración (servidor + MySQL) | H-012 |
| U92 | `FE/features/paciente/registrar-cita/doble-reserva.unitaria.spec.ts` (RFC-012; 7 casos) | `calcularHorariosDisponibles`: la cancelada (estado 3) no ocupa, los estados 1, 2, 4 y 5 sí, cancelada + activa en la misma hora sigue ocupada, y en el horario por defecto también; `registrarCita`: 409 → alerta con el `message` del servidor (o el texto por defecto si no hay cuerpo), borra la hora y recarga las horas; 500 → "Error al registrar cita" como antes | Unitaria | H-012 |
| U93 | `BE/…/seguridad/TokenUtilsTest.java` (RFC-011; 7 casos) | El token lleva id y rol y dura 2 h (`exp - iat` = 7 200 000 ms); vencido, firmado con otra clave, manipulado (rol cambiado con la firma original), basura o sin rol → no válido; secreto corto o nulo → `IllegalStateException`; la autenticación lleva `ROLE_<ROL>` | Unitaria | H-016, H-025 |
| U94 | `BE/…/SeguridadApiIntegracionTest.java` (RFC-011; 15 casos) | Contexto de Spring + MySQL: login de los 3 roles devuelve token con su id y rol, login fallido sin token; 21 endpoints → 401 sin token, con token inválido y con token vencido (cuerpo `{"error":"Debe iniciar sesión"}`); `/api/especialidad` público; 403 por rol (paciente, médico y admin, cuerpo `{"error":"No tiene permiso para este recurso"}`); IDOR del paciente (cita, historia, evolución, paciente ajenos; borrar una cita ajena no la borra; reservar a nombre de otro no guarda) y del médico (citas, pacientes, `/fecha`, cambio de estado y cita de otro médico); listados filtrados (paciente: citas, historias y evoluciones propias, contadas contra la BD; médico: sus citas; admin: todas); `/fecha` para el paciente solo con `hora_cita` y `estado_cita`, para el médico dueño completa; alta pública con `idPaciente` existente crea otro paciente y no cambia el existente (borra el suyo al terminar); H-048: el `AuthenticationManager` acepta la clave correcta y rechaza la incorrecta contra el hash BCrypt, y el único `PasswordEncoder` del contexto es BCrypt | Integración (Spring + MySQL) | H-013, H-016, H-048, AUD-SEG-04 |
| U95 | `FE/core/interceptors/auth.interceptor.unitaria.spec.ts` (RFC-011; 6 casos) | Agrega `Authorization: Bearer` a la API; sin token, nada; no lo envía a otros sitios; 401 de la API → `localStorage` vacío y `navigate(['/login-selection'], {queryParams:{sesion:'expirada'}})`, y el error sigue llegando; el 401 de `POST /login` no cierra nada; un 403 no cierra la sesión | Unitaria | H-016 |
| U96 | `FE/core/guards/rol.guard.unitaria.spec.ts` (RFC-011; 3 casos) | Con sesión del rol entra; sin sesión o con sesión de otro rol va al login del rol de la pantalla (`/login-paciente`, `/login-medico`, `/login-admin`) | Unitaria | H-013 (AUD-DIS-14, AUD-PRI-05) |
| U97 | `FE/features/auth/sesion-token.unitaria.spec.ts` (RFC-011; 3 casos) | `guardarSesion` guarda el token en los 3 roles; `AuthService.logout()` lo borra; la selección de login muestra el aviso solo con `?sesion=expirada` | Unitaria | H-016 |
| U98 | `FE/shared/panel-layout/panel-layout.unitaria.spec.ts` (hasta RFC-019 Parte 3 estaba en `features/paciente/paciente-layout/`) (RFC-019, Parte 2; 1 caso) | `PacienteLayoutComponent`: el menú del celular empieza cerrado; `alternarMenu` lo abre y `cerrarMenu` lo cierra | Unitaria | AUD-DIS-11 |
| U99 | ídem | `PacienteLayoutComponent.logout` llama a `AuthService.logout` y navega a `/login-selection` | Unitaria | AUD-DIS-11 |
| U100 | ídem | `RegistrarCitaComponent.nombreEspecialidad` y `nombreMedico` (resumen): con los ids como texto, que es como los entrega el `select`, devuelven "Pediatría" y "Dr(a). Ana Lira" | Unitaria | — |
| U101 | ídem | Los mismos métodos devuelven vacío sin elección o con un id que no está en la lista | Unitaria | — |
| U102 | ídem | `MisCitasComponent`: `getEstadoNombre` y `getBadgeClass` para los estados 1 a 4 y uno desconocido (clases `ui-badge--*`) | Unitaria | — |
| U110 | `FE/features/medico/medico-panel.unitaria.spec.ts` (RFC-019, Parte 3; 4 casos, U110 a U113) | `ENLACES_MEDICO` conserva los 5 textos y rutas de siempre en orden, con solo "Inicio" exacto y sin "Citas Aprobadas" (U110) | Unitaria | AUD-DIS-10 |
| U111 | ídem | `PanelLayoutComponent` sin configurar sigue mostrando el menú del paciente (4 enlaces, sin título, etiqueta "Menú del paciente") | Unitaria | AUD-DIS-11 |
| U112 | ídem | `alPulsarEscape` cierra el modal de Citas Pendientes y el de Pacientes, como sus botones | Unitaria | AUD-DIS-05 (parcial) |
| U113 | ídem | Con una acción en curso (`procesando`), Escape no cierra el modal de Citas Pendientes (misma guarda de RFC-015) | Unitaria | AUD-DIS-05 (parcial) |
| U108 | `BE/…/ResumenMedicoIntegracionTest.java` (RFC-020; 2 casos, U108 y U109) | Contexto de Spring + MySQL: `GET /api/medico/resumenMedico` con el token del administrador responde 200 y cada fila trae la cantidad de médicos por especialidad igual a la de la BD (U108) | Integración | H-005 (P04) |
| U109 | ídem | Con un médico sin especialidad (`id_especialidad` NULL, insertado dentro de una transacción de la prueba que se deshace al terminar) responde 200 y esa fila trae `id_especialidad` null con `cantidad_medicos` 1; las filas con especialidad siguen apareciendo. Sin el arreglo ambos casos dan 500; con el constructor de `int` (sin tolerar NULL) U109 da 500 | Integración | H-005 (P04) |
| U114 | `FE/features/admin/admin-panel.unitaria.spec.ts` (RFC-019, Parte 4; 2 casos, U114 y U115) | `ENLACES_ADMIN` conserva las 5 rutas de siempre en orden y los textos "Inicio", "Pacientes", "Médicos", "Informes" y "Gráficos", cada uno con ícono | Unitaria | AUD-DIS-10 |
| U115 | ídem | `AdminPacientesComponent.alPulsarEscape` cierra el modal de edición (`modoEdicion` falso y `pacienteSeleccionado` nulo), no hace nada con el modal cerrado y no llama a `actualizarPaciente` ni a `eliminarPaciente` | Unitaria | AUD-DIS-05 |
| U116 | `FE/features/admin/pacientes/admin-pacientes-foco.unitaria.spec.ts` (RFC-019, Parte 4, correcciones de la revisión; 3 casos, U116 a U118; DOM real de Karma, `ServicePaciente` simulado) | Al cerrar el modal con `cancelarEdicion`, el foco vuelve al botón que lo abrió | Unitaria | AUD-DIS-05 |
| U117 | ídem | `atraparTab`: Tab en el último control del modal va al primero y Mayús+Tab en el primero va al último (ambos con `preventDefault`) | Unitaria | AUD-DIS-05 |
| U118 | ídem | `atraparTab` no intercepta Tab en un control del medio | Unitaria | AUD-DIS-05 |
| U119 | `FE/features/medico/medico-modales-foco.unitaria.spec.ts` (RFC-019, Parte 5; 6 casos, U119 a U124; DOM real de Karma, `MedicoService` simulado) | Citas Pendientes: al cerrar el modal con `closeModal`, el foco vuelve al botón que lo abrió | Unitaria | AUD-DIS-05 |
| U120 | ídem | Citas Pendientes, `atraparTab`: Tab en el último control del modal va al primero y Mayús+Tab en el primero va al último (ambos con `preventDefault`) | Unitaria | AUD-DIS-05 |
| U121 | ídem | Citas Pendientes, `atraparTab` no intercepta Tab en un control del medio | Unitaria | AUD-DIS-05 |
| U125 | ídem (correcciones de la revisión; 3 casos más, U125 a U127; 9 en total con U119 a U124) | Citas Pendientes, `atraparTab` con todos los botones del modal deshabilitados (guardando): Tab y Mayús+Tab se cancelan y el foco queda en el modal | Unitaria | AUD-DIS-05 |
| U126 | ídem | Citas Pendientes: al empezar a guardar (`executeAction`) el foco pasa al modal (el botón pulsado queda deshabilitado) | Unitaria | AUD-DIS-05 |
| U127 | ídem | Citas Pendientes: tras confirmar, el foco va a `#aviso-cita` (el botón de origen ya no existe tras recargar la tabla) | Unitaria | AUD-DIS-05 |
| U122 | ídem | Pacientes del médico: al cerrar el modal con `closeModal`, el foco vuelve al botón que lo abrió | Unitaria | AUD-DIS-05 |
| U123 | ídem | Pacientes del médico, `atraparTab`: Tab en el último control va al primero y Mayús+Tab en el primero va al último | Unitaria | AUD-DIS-05 |
| U124 | ídem | Pacientes del médico, `atraparTab` no intercepta Tab en un control del medio | Unitaria | AUD-DIS-05 |
| U104 | `FE/shared/panel-layout/panel-layout-cajon.unitaria.spec.ts` (RFC-019, Parte 2, cajón del menú; 4 casos U104 a U107) | `PacienteLayoutComponent`: abrir el cajón pone `ui-sin-scroll` en `body` y cerrarlo la quita (U104); destruir el componente con el cajón abierto la quita (U105); cerrar con el menú ya cerrado no cambia nada (U106); ensanchar la ventana a más de 900 px con el cajón abierto lo cierra y suelta el scroll (U107) | Unitaria | — |
| U103 | `FE/shared/panel-layout/panel-layout-escape.unitaria.spec.ts` (RFC-019, Parte 2, corrección de la revisión; 1 caso) | `PacienteLayoutComponent.alPulsarEscape` cierra el menú abierto y no hace nada con el menú cerrado (la conexión con la tecla se prueba en E06) | Unitaria | — |
| U128 | `BE/…/CitaAltaSeguraIntegracionTest.java` (RFC-021; 42 casos, U128 a U137; contexto de Spring y BD real) | Con el `idCita` de una cita ajena se crea otra; la ajena no cambia, su dueño la ve (200) y el atacante no la ve ni la borra (403) | Integración | H-049 |
| U129 | ídem | Con el `idCita` de una propia cancelada se crea otra; la cancelada no se reactiva | Integración | H-049, H-050 |
| U130 | ídem | Sin `id_paciente` en el cuerpo, el dueño es el del token | Integración | H-049 |
| U131 | ídem | A nombre de otro paciente, con o sin `idCita`: 403 y no se guarda nada | Integración | H-049 |
| U132 | ídem (7 casos) | Con estado nulo, 1 a 5 o 99, la cita nace Pendiente | Integración | H-050 |
| U133 | ídem | Crear una cita como Atendida no cambia los ingresos ni el total de atendidas | Integración | H-050 |
| U134 | ídem (18 casos) | Hora nula, vacía, 25:00, 24:00:00, negativa, con fracción o mal escrita: 400 con el mensaje y no se guarda | Integración | H-051 |
| U135 | ídem | Sin el campo `hora_cita`: 400 y no se guarda | Integración | H-051 |
| U136 | ídem (5 casos) | Las horas del día se aceptan (00:00:00 a 23:59:59, con o sin segundos) | Integración | H-051 |
| U137 | ídem (6 casos) | Con una cita de hora nula, fuera del día o fecha nula en la BD, el resumen y los demás reportes responden 200; en la especialidad propia de la prueba salen exactamente la sana y la mala, en ese orden, con el campo malo vacío | Integración | H-051 |
| U138 | `BE/…/services/CitaServiceAltaTest.java` (RFC-021; 16 casos, U138 a U141) | `crearCita` guarda sin id y en Pendiente, y conserva lo demás | Unitaria | H-049, H-050 |
| U139 | ídem (7 casos) | `crearCita` con hora inválida lanza `DatosCitaInvalidosException` con el mensaje de la hora y no guarda | Unitaria | H-051 |
| U140 | ídem (7 casos; `/code-review` del PR #86) | `crearCita` con fecha nula, vacía, inexistente (29 de febrero de 2099, mes 13), 0000-00-00, sin ceros o mal escrita: `DatosCitaInvalidosException` con el mensaje de la fecha y no guarda | Unitaria | H-051 |
| U141 | ídem | `crearCita` sin médico: `DatosCitaInvalidosException` con el mensaje del médico y no guarda | Unitaria | H-051 |
| U142 | `BE/…/CitaAltaSeguraIntegracionTest.java` (`/code-review` del PR #86; 4 casos) | Dos pacientes piden el mismo hueco con la fecha o el médico nulos, o sin el campo: no se guarda ninguna (con el código anterior se guardaban las 2) | Integración | H-051 |
| U143 | ídem (19 casos) | Fecha nula, vacía, inexistente, año 0000, sin ceros, sin guiones, con hora, con espacios, de 5 cifras o mal escrita: 400 con el mensaje y no se guarda | Integración | H-051 |
| U144 | ídem | Médico nulo: 400 con el mensaje y no se guarda | Integración | H-051 |
| U145 | ídem (los 6 casos de U137) | Informes deja en el log un aviso con el id de la cita mala, y ninguno de la sana | Integración | H-051 |
| U146 | ídem (5 casos) | Las fechas del calendario se siguen aceptando: pasada, domingo, 29 de febrero, 1000-01-01 y 9999-12-31 | Integración | H-052 (sin cambios) |
| U147 | `FE/paciente/registrar-cita/datos-invalidos.unitaria.spec.ts` (`/code-review` del PR #86; 2 casos, U147 y U148) | Registrar cita, 400 con mensaje: muestra el mensaje del servidor, conserva lo escrito y no recarga las horas | Unitaria | H-051 |
| U148 | ídem | Registrar cita, 400 sin cuerpo: "Error al registrar cita" | Unitaria | H-051 |
| U149 | `BE/DatosEjemploCoherentesIntegracionTest.java` (RFC-023; 2 casos, U149 y U150; BD recién cargada) | Ninguna cita pasada está Pendiente o Confirmada y ninguna futura está Atendida o Cancelada (estados por nombre) | Integración | H-064 |
| U150 | ídem | Hay al menos una Pendiente y una Confirmada futuras, y toda cita abierta cae en un día y hora de atención de su médico (`Disponibilidad_Medico`) | Integración | H-064 |
| U151 | `BE/controller/PacienteValidacionTest.java` (RFC-025) | El controlador rechaza con `DatosPacienteInvalidosException` cada campo obligatorio nulo, vacío o en blanco, sin llamar al servicio | Unitaria | H-065 |
| U152 | ídem | El mensaje nombra los campos que faltan; el teléfono no se exige | Unitaria | H-065 |
| U153 | ídem | Con todos los campos completos delega al servicio | Unitaria | H-065 |
| U154 | ídem | El manejador responde 400 con el mensaje | Unitaria | H-065 |
| U155 | `BE/exception/GlobalExceptionHandlerDniRepetidoTest.java` (RFC-025) | `paciente.dni` repetido → 409 con el mensaje y sin texto SQL (también `Paciente.dni` y sin nombre de restricción de Hibernate) | Unitaria | H-072 |
| U156 | ídem | El DNI de médico y la clave foránea siguen en 500; la doble reserva sigue en 409 con su mensaje | Unitaria | H-072 |
| U157 | `BE/PacienteValidacionesIntegracionTest.java` (RFC-025; BD real) | `PUT /api/paciente/actualizar/{id}` con nombres vacío (o apellidos en blanco y sin sexo) → 400 y la fila no cambia; con todo completo edita | Integración | H-065 |
| U158 | ídem | `POST /api/paciente/crear` con un DNI existente → 409 con el mensaje y sin texto SQL; el paciente original no cambia | Integración | H-072 |
| U159 | `FE/admin-pacientes-validacion.unitaria.spec.ts` (RFC-025) | Con un campo obligatorio vacío, en blanco o ausente no se llama al servidor y se dice cuál falta | Unitaria | H-065 |
| U160 | ídem | Con todo completo (y sin teléfono) se llama al servidor y no hay aviso de error | Unitaria | H-065 |
| U161 | ídem | Un 400 muestra el mensaje del servidor; otro error, el genérico de antes | Unitaria | H-065 |
| U162 | `FE/registro-dni-repetido.unitaria.spec.ts` (RFC-025) | Con 409 el registro muestra "El DNI ya está registrado…"; con otro error (incluido un 500 con "Duplicate entry") el genérico | Unitaria | H-072 |

**Cambios en pruebas nuevas de RFC-021 (2026-12-01, `/code-review` del PR #86, decisión del usuario; entonces sin merge).** *Corrección del 2026-12-02:* U137 y U139 salieron en v1.2.1 con su versión anterior, porque estos cambios no se subieron antes del merge del PR #86. Se publican en **v1.2.2**, que por eso modifica pruebas ya presentes en `master` (decisión del usuario). U140 a U148, E14-5 y E14-6 también se publican en v1.2.2:
- **U139.** *Antes:* `assertThrows(RuntimeException.class, …)`. *Después:* `DatosCitaInvalidosException` y su mensaje exacto. *Por qué:* cualquier error (por ejemplo, un `NullPointerException`) la hacía pasar.
- **U137.** *Antes:* para la fecha nula buscaba entre los datos existentes una especialidad con menos de 5 citas, y buscaba la cita en todo el resumen. *Después:* crea y borra su propia especialidad y médico (`RFC-021 integracion`, cmp `RFC021-PRUEBA`) y comprueba que esa especialidad muestre exactamente sus 2 citas. *Por qué:* dependía de los datos de ejemplo. Su comentario decía "el alta ya no las deja entrar", falso para la fecha nula; ahora dice que pueden venir de antes o del `PUT` del administrador. Los 6 casos son los mismos.

**E2E nueva (RFC-012):** `e2e/tests/registrar-cita-doble-reserva.spec.ts` (E01). Dos pestañas del paciente cargan "Registrar Cita" para el médico 1 el 2099-12-29; la A reserva 08:40 (200); la B, con la lista vieja, intenta 08:40 → 409, alerta "Ese horario ya fue reservado. Elija otra hora.", sigue en el formulario y la lista ya no ofrece 08:40; 1 cita en la BD; el médico cancela la de A (PUT) → una pestaña nueva ofrece 08:40 y la reserva da 200. Borra sus citas al empezar y al terminar. Se corre con las demás: `npx playwright test tests/ --workers=1` (7 pruebas desde RFC-012).

**E2E nueva (RFC-011, tarea 26):** `e2e/tests/sesion-token.spec.ts` (E02, 4 casos): el login del paciente guarda un token (3 partes) y "Cerrar Sesión" lo borra; con la sesión del paciente 1 y `userId` cambiado a `4` en localStorage, `/api/historia_clinica` devuelve solo historias del paciente 1 y la pantalla no muestra "VIH" (AUD-PRI-02); con un token manipulado, `GET /api/cita` → 401, la app va a `/login-selection?sesion=expirada` con el aviso y localStorage queda vacío; sin sesión, `/admin/pacientes` lleva a `/login-admin` sin pedir `/api/paciente`. Desde la tarea 26 hay 11 pruebas de Playwright (7 + 4).

**E2E nueva (RFC-019, Parte 1, tarea 31):** `e2e/tests/rediseno-acceso.spec.ts` (**E03**; la cabecera del archivo la llama `E-RFC019-1`: es la misma prueba, E-RFC019-1 = E03; 5 casos; solo necesita el frontend). Criterios de aceptación de las pantallas de acceso: (1) el selector de rol (`nav[aria-label="Tipo de usuario"]`) navega a `/login-medico`, `/login-admin` y `/login-paciente` y marca el activo con `aria-current="page"`; (2) `a[href="/registro"]` solo existe en `/login-paciente`; (3) todo `input/select/textarea` de los 3 logins y del registro tiene `label` asociada; (4) el envío vacío de cada login muestra `.error-message` con `role="alert"`, y `/login-selection?sesion=expirada` muestra `.aviso-sesion` con el texto "Su sesión expiró o no es válida" y `role="alert"`; (5) `scrollWidth` ≤ ancho de ventana a 360 y 1280 px en las 5 pantallas. Resultado sobre `14d2289` (tarea 31, 18:37:45): Playwright **16 pasan** (11 de antes + 5). Es una prueba nueva: no cambia el resultado de ninguna prueba existente.

**E2E nueva (RFC-019, Parte 1, corrección visual):** `e2e/tests/rediseno-acceso-estable.spec.ts` (**E04**, 4 + 2 + 3 = 9 casos tras el ajuste de proporción; solo necesita el frontend). Al pasar de `/login-paciente` a `/login-medico` y `/login-admin`, el selector de rol (`.auth-roles`), el primer `input` y `button[type="submit"]` quedan a la misma altura (`getBoundingClientRect().top`) a 360, 768, 1280 y 1920 px (4 casos), y el panel `.auth-brand` mide como máximo 640 px a 1920 px (1 caso).
  - **Cambio de la prueba (2026-11-23, decisión del usuario; antes / después / por qué):** *antes*, 1 caso "panel ≤ 640 px a 1920 px"; *después*, 2 casos (1280 y 1920 px): el panel mide entre 40 % y 55 % del ancho y su contenido (`.auth-brand__top` y `.auth-brand__body`) queda centrado en horizontal y en vertical (tolerancia de 2 px); más 3 casos nuevos (901, 1280 y 1920 px): el registro no se mueve (`.auth-panel`, `h1`, `#nombres`, `#dni`) con los 4 mensajes de error de validación que se pueden provocar sin backend (nombres vacíos, DNI inválido, contraseña débil, fecha inválida) y su borde superior coincide con el del login. *Por qué:* la prueba medía una decisión de diseño (panel angosto) que el usuario cambió a una proporción equilibrada como la guía PASO. El texto anterior de este párrafo ("como máximo 640 px") describe el estado hasta ese cambio.

**E2E nueva (RFC-019, Parte 2):** `e2e/tests/rediseno-paciente.spec.ts` (**E05**, 6 casos; necesita backend, frontend y el paciente de `e2e/tests/sesion-token.spec.ts`). Criterios de aceptación: (1) en `/welcome`, `/paciente/registrar-cita`, `/paciente/mis-citas` y `/paciente/historial-medico`, `nav.sidebar-nav` tiene los enlaces "Inicio", "Registrar cita", "Mis citas" y "Historial médico", el de la pantalla actual lleva `aria-current="page"` y existe `button.logout-btn` con "Cerrar Sesión" (AUD-DIS-11); (2) a 360 px el menú está oculto, el botón "Menú" (`aria-expanded`) lo despliega y "Cerrar Sesión" lleva a `/login-selection`; (3) en Registrar cita todo `input/select/textarea` tiene `label` asociada (AUD-DIS-04), hay un solo `button[type="submit"]` con el texto "Confirmar Cita" y no hay desborde a 360 ni 1280 px; (4) las horas siguen siendo `button.rounded-pill`, la elegida lleva `aria-pressed="true"` y aparece en la tarjeta `aside.rc-summary`; (5) en Mis citas cada `h5` cumple `yyyy-MM-dd - HH:mm`, hay una tarjeta `article.ui-card` por `h5` y no hay desborde; (6) bienvenida e historial sin desborde y la bienvenida con "Hola, <nombre>" y el enlace "Reservar cita". Es una prueba nueva: no cambia ninguna prueba existente.

**E2E nueva (RFC-019, Parte 2, correcciones de la revisión de `revisor-rediseno`):** `e2e/tests/rediseno-paciente-ajustes.spec.ts` (**E06**, 6 casos; backend y frontend). (1) La barra superior (`.pl-topbar`) mide lo mismo con el menú cerrado y abierto a 320, 360 y 390 px; (2) la tecla Escape cierra el menú del celular (`aria-expanded="false"` y `button.logout-btn` oculto); (3) Mis citas usa 2 columnas como máximo a 1920 px; (4) las horas de Registrar cita quedan alineadas en columnas del mismo ancho a 360, 1280 y 1920 px; (5) el texto del estado vacío del Historial (respuesta de `/api/historia_clinica` interceptada con `[]`) queda centrado en vertical (diferencia ≤ 2 px); (6) a 1024×360 el menú tiene `overflow-y: auto`, no excede la ventana y "Cerrar Sesión" queda alcanzable.

**E2E nueva (RFC-019, ajuste de las pantallas de acceso, 2026-11-26):** `e2e/tests/rediseno-acceso-centrado.spec.ts` (**E07**, 4 casos; solo necesita el frontend). A 1280×800, 1920×1080 y 2560×1440, en `/login-paciente`, `/login-medico`, `/login-admin` y `/registro`: el centro del formulario (del selector de rol, o del `h1` en el registro, al botón) coincide con el centro del bloque azul y con el de la ventana (± 2 px); el enlace "¿Aún no tiene cuenta?" / "¿Ya tiene cuenta?" queda a 32 px o menos del botón; y al enviar vacío el formulario y el botón no se mueven. A 360×740 el aviso queda justo bajo el botón, antes del enlace, y dentro de la pantalla. **E03 y E04 no se tocaron y pasan.**

**E2E nueva (RFC-019, Parte 2, cajón del menú en celular):** `e2e/tests/rediseno-paciente-cajon.spec.ts` (**E08**, 6 casos; backend y frontend). A 360×420 y 768×300 (ventanas bajas, para que Mis citas sea una página larga), con la página arriba y abajo: la barra superior queda pegada al borde (y = 0); al abrir, el cajón (`#pl-cajon`) es de posición fija, arranca en x = 0, y = 0, mide toda la altura de la ventana, hay fondo oscuro y la página no se mueve (`scrollY` igual); el foco va al cajón; `body` queda con `overflow: hidden`, la rueda no desplaza la página y `main.pl-main` queda con `inert`; se cierra con la X (`button.pl-close`, `aria-label="Cerrar menú"`), tocando el fondo oscuro y con Escape, y en los tres casos el foco vuelve al botón "Menú" y el scroll queda igual. Además: al elegir una opción se navega y el scroll queda libre, y a 1280 px el menú lateral sigue igual (260 px, `sticky`, sin barra superior, sin X ni fondo). **Cambio de comportamiento conocido (decisión del usuario):** el menú ya no se despliega en el flujo bajo la barra, sino como cajón; por eso los cambios de E06 de abajo.
**E2E nueva (RFC-019, Parte 4, panel del administrador):** `e2e/tests/rediseno-admin.spec.ts` (**E11**, 13 casos; backend y frontend; entra con el administrador de los datos de ejemplo y no guarda ni elimina ningún paciente). Criterios de aceptación: (1) escritorio: `nav.sidebar-nav` con "Inicio", "Pacientes", "Médicos", "Informes" y "Gráficos", `aria-current` en el activo, `h2` "Panel Admin", `button.logout-btn` "Cerrar Sesión", sin `.pl-topbar`; (2 y 3) cajón a 360 y 768 px: abre, foco en `#pl-cajon`, `aria-label="Menú del administrador"`, Escape y elegir una opción; (4) cerrar sesión desde el cajón vuelve a `/login-selection` y borra la sesión; (5 a 7) Pacientes a 360, 768 y 1280 px: sin desborde, filas como tarjetas hasta 1200 px, `button.btn-edit` y `button.btn-delete` dentro de la pantalla, 9 celdas con `data-label` (ID, Nombres, Apellidos, DNI, Fecha Nacimiento, Sexo, Estado, Ubigeo, Acciones: las mismas columnas de la tabla) y modal "Editar Paciente" con `role="dialog"`, `aria-modal`, todo `input/select` con `label` asociada, último botón del pie "Guardar" y cierre con ×, Cancelar y Escape; (8 y 9) Médicos a 360 y 1280 px: sin desborde y 6 celdas con etiqueta; (10 y 11) Informes a 360 y 1280 px: `.stat-card.total|atendidas|canceladas .stat-value` numéricos, `.stat-card.ingreso .stat-value` con formato `S/ 1,234.56` y sin desborde; (12) Gráficos: 3 `canvas` dentro de `.ui-chart`, sin desborde a 360 px; (13) Inicio: saludo "Hola, <nombre>", 4 accesos y navegación a Informes. Es una prueba nueva; `admin-reportes.spec.ts` y las demás pruebas de LB-11 no se tocaron y siguen pasando.

**E2E nueva (RFC-019, Parte 4, correcciones de la revisión de `revisor-rediseno`):** `e2e/tests/rediseno-admin-ajustes.spec.ts` (**E12**, 19 casos; backend y frontend; prueba nueva, E11 no se modificó). (1) Pacientes a 1201, 1280, 1300 y 1366 px: `button.btn-edit` y `button.btn-delete` a la misma altura y dentro de la pantalla, fila de menos de 90 px y ninguna `.ui-table-card` recortada. (2) Informes: las 4 tarjetas `.ui-stat` en 4 columnas a 1201 y 1280 px, en 2 + 2 a 1200, 1000, 901 y 768 px y en 1 columna a 360 px (nunca 3 + 1), cada valor en una línea y dentro de su tarjeta, y la fecha de la tabla de resumen en una sola línea. (3) Pacientes, Médicos e Informes a 768 y 1000 px: `.ui-table-card` de 768 px o menos. (4) Gráficos a 360 y 768 px: la franja inferior del lienzo del pie tiene píxeles (leyenda abajo) y la zona izquierda a media altura está vacía; las etiquetas del eje de barras (`interval: 0`, rotadas) **no** las comprueba una prueba: se revisaron a ojo en las capturas. (5) Modal Editar paciente: `#modal-editar-paciente` recibe el foco al abrirse, 12 Tab y 12 Mayús+Tab nunca salen del modal y Escape devuelve el foco al botón que lo abrió. Nota: el caso de Informes a 1201 px espera 4 columnas (corte en 1200 px, decisión de esta parte, "4 columnas en escritorio"); una primera versión lo esperaba en 2 por error mío y se corrigió antes de la regresión.

**E2E nueva (RFC-019, Parte 5):** `e2e/tests/rediseno-parte5.spec.ts` (**E13**, 6 casos tras las correcciones de la revisión: los 3 de abajo más (4) Citas Pendientes con el PUT interceptado y retenido en el navegador (no llega al backend ni toca la BD): mientras se guarda, 4 Tab y 4 Mayús+Tab nunca salen del modal, y al terminar el foco va a `#aviso-cita` (texto `Cita N confirmada.`, dentro de una región `role="status"`); (5) a 768 px la fecha de Citas Pendientes ocupa 1 línea, ninguna `.ui-table-card` recortada, sin desborde y "Cancelar" dentro de la pantalla; (6) paciente: `h2.pl-panel-title` dice "Panel Paciente" en las 4 pantallas con el menú de siempre; los 3 primeros casos: backend y frontend; prueba nueva, ninguna existente se modificó). (1) En `/login-paciente`: ninguna petición va a `fonts.googleapis.com` ni a `fonts.gstatic.com`, hay al menos un archivo de `/fonts/` y todos responden 200, `document.fonts` tiene caras de Inter en estado `loaded` y la `font-family` del `body` contiene Inter. (2) Pacientes del médico (10000001): el foco va a `#modal-resumen-paciente` al abrirlo con Enter, 8 Tab y 8 Mayús+Tab nunca salen del modal y Escape lo cierra y devuelve el foco a `button.btn-resumen`. (3) Citas Pendientes (10000006): lo mismo con `#modal-confirmar-cita` y `button.btn-accept`; solo abre y cierra el modal, no confirma ninguna cita.

**Resultados de la Parte 5 (RFC-019, tarea 36; corrida final sobre HEAD `b12b0af`, 2026-11-30 19:02:38 a 19:07:18; `docs/evidencias/t36-rfc019-parte5.txt`):** `ng build` 0; frontend 32/32 y 101/101 (92 + U119 a U127); `mvn test` 99/99; Playwright 99/99 con `--workers=1` (93 + 6 de E13); batería P01–P28 28 de 28, igual que la línea base (145 y 5 líneas; diff vacío contra la corrida de las 18:37). La primera corrida (HEAD `b6c2aab`, 98/98 y 96/96) quedó reemplazada por las correcciones de la revisión, y una corrida intermedia (HEAD `27a3b8b`) falló en la prueba existente E06 por el rótulo "Panel Paciente" (0,39 px), corregido en el CSS sin tocar la prueba.

**Resultados de la release v1.2.0 (LB-12; tarea 37; `release/1.2`, HEAD `1fa82f5`, 2026-11-30 19:23:45 a 19:28:19, servidores propios; `docs/evidencias/t37-release-v1.2.0.txt`):** `ng build` 0; frontend 32/32 y 101/101; `mvn test` 99/99 (0 fallos); Playwright 99/99 con `--workers=1`; batería P01–P28 con la BD recargada: **28 PASA · 0 FALLA** (en LB-11: 27 PASA · 1 FALLA, P04; P04 pasa desde RFC-020). `bateria.txt` y `bateria-apagado.txt` (145 y 5 líneas sin las "# hora") idénticos, con diff vacío, a los de la corrida final de la Parte 5 (HEAD `b12b0af`). `mvnw package` genera `backend-1.2.0.jar`. **No se agregó la columna "LB-12" a la tabla de resultados por línea base**: se agrega cuando el tag `LB-12` exista y se pueda correr sobre él, como se hizo con LB-11 en la tarea 29 (sin registro todavía).

**E2E nueva (RFC-021):** `e2e/tests/alta-cita-segura.spec.ts` (**E14**, 6 casos; backend, frontend y BD). (1) Enviar el `idCita` de otra persona no toca su cita; (2) la cita nace Pendiente y los ingresos no cambian; (3) hora nula y 25:00:00 → 400 con el mensaje; (4) Informes muestra el resumen aunque exista una cita con hora nula o 25:00:00 (se deja con el `PUT` del administrador, que no valida la hora). Borra sus citas al empezar y al terminar. Con el código de LB-12 fallan las 6. *(`/code-review` del PR #86, 10 casos:)* (5) fecha nula, fecha inexistente y médico nulo, enviados 2 veces → 400 con el mensaje y ninguna cita guardada; (6) en Registrar cita, con el envío alterado (fecha nula), el paciente ve el mensaje del 400 y conserva lo escrito. Con el código de `acb4176` fallan las 4 nuevas.

**E2E nueva (RFC-022):** `e2e/tests/sin-red-medico-pacientes.spec.ts` (**E15**, 4 casos; backend y frontend; prueba nueva, ninguna existente se modificó). (1–3) Sin red: toda petición que no vaya a `localhost` se aborta; paciente, médico y administrador entran y recorren sus pantallas principales, cada una con su `h1` visible, Bootstrap cargado (`--bs-blue`) y 0 peticiones externas. (4) Pacientes del médico (10000001) a 761, 800, 900, 901, 1000, 1100, 1200, 1201, 1220 y 1250 px: ningún `button.btn-resumen` fuera de la tarjeta, sin desborde horizontal, y el último "Resumen" abre el modal. Con el código de `develop` `634b13f` fallan las 4.

**E2E nuevas (RFC-025):** `e2e/tests/admin-editar-paciente-vacio.spec.ts` (**E16**, 1 caso: en el modal Editar paciente, borrar Nombres y Guardar muestra el aviso, no sale ningún `PUT`, el modal sigue abierto y el paciente no cambia) y `e2e/tests/registro-dni-repetido.spec.ts` (**E17**, 2 casos: la API responde 409 con su mensaje sin texto SQL; la pantalla de registro muestra el mismo mensaje de siempre). Pruebas nuevas; ninguna existente se modificó. Con el código de `develop` `e46f532` fallan los 3 casos (E17: recibe 500; E16: no hay aviso); evidencia en `docs/evidencias/t42-rfc025-validaciones.txt`.

**Resultados de la tarea 42 (RFC-025, rama `fix/rfc-025-validaciones`, HEAD `14a12ef`, 0 cambios sin commit, 2026-12-03 16:24:02 a 16:28:28):** `ng build` 0; frontend 32/32 y 107/107 (103 + U159 a U162); `mvn test` 196/196 (188 + U151 a U158); Playwright 116/116 con `--workers=1` (113 + E16 + E17 ×2); batería P01–P28 con la BD recargada: **28 de 28**. Línea base: la misma corrida sobre `develop` `e46f532` (17:07:43 a 17:12:23): 103/103, 188/188, 113/113 y 28 de 28. Diff de `bateria.txt` y `bateria-apagado.txt` (sin `# hora`): vacío. Pruebas existentes modificadas: ninguna.

**Datos de ejemplo con fechas relativas (RFC-023, 2026-12-02):** las citas 2, 6 y 8 se fechan la semana siguiente a la carga de la BD. Ninguna prueba cambió lo que verifica (análisis en `docs/rfc/RFC-023.md`). En la salida de la batería cambian solo 2 líneas, y solo por la fecha (medido el 2026-12-02 con un diff contra `develop` `634b13f`, ver `docs/BITACORA.md`, tarea 38): P05 "mis-citas" (`2023-07-06` → la fecha del lunes siguiente, cita 6) y P28 "/fecha para paciente" (`medico/fecha 2/2023-07-02` → la del martes siguiente, cita 2), que se calcula desde la BD. Lo que verifican P05 (login) y P28 (`OK`) no cambia. *Corrección:* antes de medir, esta nota decía que solo cambiaba P28.

**Citas abiertas en el próximo martes o miércoles (RFC-024, 2026-12-03):** las citas 2 y 6 se fechan el próximo martes y la 8 el miércoles siguiente a la carga. Ninguna prueba cambió. Contra `develop` `c59a45c` cambia 1 línea de la batería, solo por la fecha (medido el 2026-12-03, `docs/evidencias/t40-rfc024-fechas.txt`): P05 "mis-citas" (cita 6, del lunes al martes). P28 no cambia (la cita 2 ya caía en martes). Regresión completa sobre `58f0526`: `ng build` 0; frontend 32/32 y 103/103; `mvn test` 188/188; Playwright 113/113 (`--workers=1`); batería 28 de 28.

**Resultados del hotfix v1.2.1 (LB-13, RFC-021; HEAD `98ba61e`, 2026-12-01 17:40:47 a 17:45:18; `docs/evidencias/rfc021-hotfix.txt`):** `ng build` 0; frontend 32/32 y 101/101; `mvn test` 149/149 (99 + 50); Playwright 105/105 con `--workers=1` (99 + 6); batería P01–P28 con la BD recargada: **28 PASA · 0 FALLA**, con diff vacío contra el código de LB-12 corrido el mismo día. Ninguna prueba existente se modificó. Corrida anterior del mismo HEAD (17:32:56 a 17:38:06): todo igual salvo 1 fallo en Playwright (E09 a 360 px: la página de acceso no cargó); 50 repeticiones de esa spec pasan. Causa no confirmada, compatible con H-053. La columna LB-13 se agrega cuando exista el tag.

**Resultados tras el `/code-review` del PR #86 (HEAD `53cf271`, 0 cambios sin commit, 2026-12-01 18:45:35 a 18:50:24; `docs/evidencias/rfc021-hotfix.txt`, sección 7):** `ng build` 0; frontend 32/32 y 103/103 (101 + U147 y U148); `mvn test` 186/186 (149 + 37); Playwright 109/109 con `--workers=1` (105 + 4); batería P01–P28 con la BD recargada: **28 de 28**, con diff vacío contra la regresión 2 de las 17:40 (sin las líneas `# hora`). *(Estos cambios no entraron en v1.2.1; se publican en v1.2.2.)*

**Resultados del hotfix v1.2.2 (LB-14, ajustes del `/code-review` de RFC-021; rama `hotfix/rfc-021-ajustes-code-review`, HEAD `f3f7885`, 0 cambios sin commit, 2026-12-02 17:26:25 a 17:31:36; `docs/evidencias/rfc021-hotfix.txt`, sección 8):** `ng build` 0; frontend 32/32 y 103/103; `mvn test` 186/186 (`Building centro_valdiviezo 1.2.2`); Playwright 109/109 con `--workers=1`; batería P01–P28 con la BD recargada: **28 de 28**, `bateria.txt` y `bateria-apagado.txt` (145 y 5 líneas sin `# hora`) con diff vacío contra la corrida de `53cf271` del 2026-12-01. Pruebas existentes modificadas: U137 y U139 (ya en `master` desde v1.2.1; decisión del usuario, ver arriba). Las columnas LB-13 y LB-14 se agregan cuando se pueda correr sobre los tags.

**Resultados de la tarea 38 (RFC-022 + RFC-023 + `docs/pre-expo`, propuesta v1.2.3 / LB-15; unión local temporal `tmp/union-pre-expo`, HEAD `c9ad691`, 0 cambios sin commit, 2026-12-02 19:48:02 a 19:52:46; `docs/evidencias/t38-regresion.txt`):** `ng build` 0; frontend 32/32 y 103/103; `mvn test` 188/188 (186 + U149 y U150); Playwright 113/113 con `--workers=1` (109 + E15 ×4); batería P01–P28 con la BD recargada: **28 de 28**. Línea base: la misma corrida sobre `develop` `634b13f` (código de LB-14, 19:53:16 a 19:58:03): 103/103, 186/186, 109/109 y 28 de 28. Diff de `bateria.txt` (sin `# hora`): 2 líneas, solo por la fecha de las citas 6 y 2 (P05 "mis-citas" y P28 "/fecha para paciente", resultados iguales); `bateria-apagado.txt`: sin diferencias. Prueba sin red en el navegador (solo resuelve `localhost`): 14 pantallas de los 3 roles, 0 peticiones externas, 0 fallidas y 0 errores JS. Pruebas existentes modificadas: ninguna.

**E2E nueva (RFC-019, Parte 3, panel del médico):** `e2e/tests/rediseno-medico.spec.ts` (**E10**, 12 casos; backend y frontend). Médicos de los datos de ejemplo: 10000001 (pacientes), 10000006 (una cita pendiente), 10000002 (una confirmada) y 10000004 (una cancelada). (1) Escritorio: `nav.sidebar-nav` con los 5 enlaces de siempre y el activo con `aria-current`, `h2` "Panel Médico", `button.logout-btn` "Cerrar Sesión", sin `.pl-topbar` ni X. (2 y 3) Cajón a 360 y 768 px: barra fija (y = 0), abre con `aria-expanded`, foco en `#pl-cajon`, `aria-label="Menú del médico"`, altura de la ventana, `body` con `overflow: hidden`, se cierra con la X, el fondo, Escape y al elegir una opción, y el foco vuelve al botón. (4) Cerrar sesión desde el cajón vuelve a `/login-selection` y borra la sesión. (5 y 6) Citas Pendientes a 360 y 768 px: sin desborde, filas como tarjetas hasta 760 px, `button.btn-accept` y `button.btn-cancel` dentro de la pantalla y `data-label="ID"` en el primer `td`. (7) Modal de aceptar/cancelar: `role="dialog"`, `aria-modal`, `h3` y último botón del pie con los textos de siempre, sin desborde, y se cierra con ×, Volver y Escape. (8 a 10) Pacientes a 360, 768 y 1280 px: sin desborde, fecha `dd/MM/yyyy`, modal "Resumen del Paciente" con `role="dialog"` y Escape. (11) Confirmadas y Canceladas: `span.badge-success` "Confirmada" y `span.badge-danger` "Cancelada", sin desborde a 360 px. (12) Inicio: saludo "Hola, <nombre>", 4 accesos y navegación. Es una prueba nueva; las pruebas de médico existentes (`medico-*.spec.ts`) no se tocaron y siguen pasando.

**E2E nueva (RFC-019, Parte 2, círculos de los pasos):** `e2e/tests/rediseno-paciente-pasos.spec.ts` (**E09**, 2 casos, 360 y 768 px; backend y frontend). En Registrar cita, en cada uno de los 5 pasos el círculo (`.rc-step__num`) queda a la izquierda del label, a 10 px, con el centro a 1 px o menos del centro del texto y de 32×32 px; con un label de dos líneas el círculo sigue en 32×32 y centrado.

- **Resuelto (2026-11-26, aprobado por el usuario):** el conflicto con E06 de abajo se resolvió agregando `exact: true` a los localizadores del botón "Menú" (3 líneas, ningún `expect` cambiado); Playwright 47 de 47. Texto original del conflicto:
- **Conflicto con E06 (no modificado; decide el usuario):** el pedido exige `aria-label="Cerrar menú"` en la X. Dos casos de `e2e/tests/rediseno-paciente-ajustes.spec.ts` (E06: "la barra superior no cambia de alto…" y "la tecla Escape cierra el menú…") buscan el botón con `getByRole('button', { name: 'Menú' })`, que por ser una coincidencia parcial también encuentra "Cerrar menú" cuando el cajón está abierto y falla por "strict mode violation". No es un defecto de la aplicación: el localizador es ambiguo. Con el cajón cerrado la X está oculta (`visibility: hidden`) y no estorba. Solución propuesta: agregar `exact: true` a esos dos localizadores (E08 ya lo usa). Resultado actual: Playwright 45 pasan y 2 fallan (esos dos); ver `docs/BITACORA.md`.

> **Hotfix RFC-010:** U33–U41, `AuthControllerTest`, U80 y U81 cambiaron solo la construcción de los autenticadores (reciben un `PasswordEncoder`) y guardan el hash en las entidades simuladas; sus aserciones son las mismas. U55 solo agrega un `@Spy PasswordEncoder`. U49 cambió de sentido (ver su fila). Detalle antes/después en `docs/rfc/RFC-010.md`.

(`BE/…` = `backend/src/test/java/com/centro_valdiviezo/backend/`; `FE/` = `frontend/src/app/`. Rutas actualizadas en LB-4; hasta LB-3 eran `backend/backend/…` y `proyecto_valdiviezo/src/app/` con las carpetas de la tabla de RFC-004.) `getResumenMedicoPorEspecialidad` (H-005) no se caracteriza aquí: con el repositorio simulado no se reproduce el error 500, que nace en la consulta; lo cubre P04.

### Resultados de la tarea 9 (2026-10-21, sobre LB-3, sin cambios en el código de la aplicación)

- Frontend (10:28:36–10:28:59): `Chrome Headless 147.0.0.0 (Windows 10): Executed 32 of 32 SUCCESS` · `TOTAL: 32 SUCCESS`. U01–U32 **pasan**.
- Backend (10:31:08–10:31:28), `./mvnw test`: `Tests run: 37, Failures: 0, Errors: 0, Skipped: 0` · `BUILD SUCCESS`. Por clase: `AuthControllerCaracterizacionTest` 9, `CitaConsultaControllerCaracterizacionTest` 8 (U42–U45 + 4 casos de U46), `PacienteServiceCaracterizacionTest` 7, `MedicoServiceCaracterizacionTest` 6, `CitaServiceCaracterizacionTest` 3 → **33 nuevas, todas pasan**. Pruebas viejas: `CentroValdiviezoApplicationTests` 1, `AuthControllerTest` 1, `EspecialidadTest` 2 → **4 pasan**. La salida muestra una traza `java.lang.RuntimeException: BD caida` en `AuthController.login`: es el `e.printStackTrace()` de `AuthController.java:100` que provoca U41 a propósito, no un fallo.

### Estado de los specs viejos del frontend (generados por Angular; no se modificaron)

> **Nota LB-4 (RFC-004):** las rutas de esta sección son las de LB-3. `login/login.spec.ts` y `features/usuario/components/components.spec.ts` se eliminaron con su componente; `services/auth.spec.ts` y `services/usuario.spec.ts` están ahora en `core/services/`; el resto se movió con su componente según la tabla de RFC-004. La lista vigente está en el hallazgo H-033.

Con la configuración del proyecto (`ng test`, `tsconfig.spec.json`) **no se ejecuta ninguna prueba**: la compilación falla por 4 specs que importan nombres que no existen:

| Spec | Error |
|---|---|
| `FE/features/usuario/components/components.spec.ts` | `TS2305: Module './components' has no exported member 'Components'` (la clase es `UsuariosComponent`) |
| `FE/login/login.spec.ts` | `TS2305: … no exported member 'Login'` |
| `FE/services/auth.spec.ts` | `TS2305: … no exported member 'Auth'` (la clase es `AuthService`) |
| `FE/services/usuario.spec.ts` | `TS2305: … no exported member 'Usuario'` |

Los otros 11 archivos (12 pruebas) se ejecutaron aparte (10:32:38–10:32:47) con un tsconfig temporal fuera del repositorio que excluye esos 4: `TOTAL: 9 FAILED, 3 SUCCESS`.
- Fallan por `NG0201: No provider found for '_HttpClient'` (el TestBed no provee `HttpClient`): `CantEstadoCita should create`, `ServiceCita`, `ServiceMedico`, `ServicePaciente should be created`, `MainMedico should create`, `MainPaciente should create`.
- Fallan por `NG0201: No provider found for 'NgbActiveModal'`: `DetalleMedico should create`, `DetallePaciente should create`.
- Falla `App should render title`: `Expected undefined to contain 'Hello, proyecto_valdiviezo'` (la plantilla de `App` ya no tiene ese título).
- Pasan: las otras 3 (`App should create` y las de `features/cita/cita.spec.ts` y `main-cita.spec.ts`, deducidas por descarte de la lista de fallos).

Los specs viejos quedan fuera de la batería hasta que el usuario decida qué hacer con ellos (ver `docs/BITACORA.md`).

---

## Tabla de resultados

| ID | Prueba | LB-0 | LB-1 RFC-001 | LB-2 RFC-002 | LB-3 RFC-003 | LB-4 Reorg | LB-5 DRY | LB-6 SRP | LB-7 OCP | LB-8 IoC | LB-9 RFC-009 | LB-10 RFC-010 (v1.0.1) | LB-11 RFC-011 a 017 (v1.1.0) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P01 | Endpoints GET de catálogos y listados | PASA (14/14 en 200) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual; 4 listados sin `clave`, menos bytes) | PASA (igual, con token; sin token 401 en 13 de 14; historia y evolución solo del paciente) |
| P02 | Endpoints de reportes y consultas agregadas | PASA (6/6 en 200) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual, con token) |
| P03 | Endpoints por ID | PASA (11/11 en 200; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | PASA (igual; expone `clave`, H-007) | **PASA** (cambió: ya no expone `clave`, H-007) | PASA (igual, sin `clave`) |
| P04 | `/api/medico/resumenMedico` | FALLA (500, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) | FALLA (igual, H-005) |
| P05 | Login por formulario: paciente | PASA (`/welcome`; `userId`, `userName`, `userType`) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual + `token` en localStorage) |
| P06 | Login por formulario: médico | PASA (`/medico-dashboard`; `userId`, `userName`, `userType`) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual + `token` en localStorage) |
| P07 | Login por formulario: admin | FALLA (`/admin/inicio`; claves `userTipo`, `userNombre`… distintas, H-002) | **PASA** (cambió: claves iguales a los otros roles) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual + `token` en localStorage) |
| P08 | Login con contraseña incorrecta (3 roles) | PASA en seguridad (401, no entra); FALLA en mensaje distinto en admin (H-003) | **PASA** (cambió: mismo mensaje en los 3 roles) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P09 | Login directo a la API | PASA (200 ×3, 401 inválido) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual + `token` de 2 h) |
| P10 | Login paciente con DNI inexistente + `123456` | FALLA (entra como paciente 1, H-001) | **PASA** (cambió: no entra, localStorage vacío) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P11 | Módulo médico con backend apagado | FALLA (datos simulados, sin error, H-004) | FALLA (igual, H-004) | FALLA (igual, H-004) | **PASA** (cambió: datos de la base; sin backend, error y sin datos) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P12 | Registrar cita desde el formulario | PASA (cita 22 guardada, `estado_cita = 1`) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P13 | Doble reserva | FALLA (citas 22 y 23 a la misma hora, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | FALLA (igual, H-012) | **PASA** (cambió: duplicado → 409 y 1 reserva; RFC-012) |
| P14 | Alcance de `/api/cita` | FALLA (23 devueltas / 4 del paciente 1, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | **PASA** (cambió: 3 / 3, solo las del paciente; RFC-011) |
| P15 | Alcance de `/api/historia_clinica` | FALLA (5 devueltas / 1 del paciente 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | FALLA (igual, 5 / 1, H-013) | **PASA** (cambió: 1 / 1; RFC-011) |
| P16 | Registros en "Mis Citas" (red) | FALLA (23 recibidas / 4 mostradas, H-013) | FALLA (igual, 23 recibidas / 4 mostradas, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | FALLA (igual, 23 / 4, H-013) | **PASA** (cambió: 3 recibidas / 3 mostradas; RFC-011) |
| P17 | Cerrar sesión como paciente | FALLA (localStorage queda intacto, H-002) | **PASA** (cambió: localStorage vacío en los 3 roles) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P18 | Login paciente con backend apagado + `123456` | No ejecutada (creada en LB-1) | **PASA** (nueva) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P19 | Matriz de roles cruzados (6 combinaciones) | No ejecutada (creada en LB-2) | No ejecutada (creada en LB-2) | **PASA** (nueva: 6/6 no entran, mensaje unificado) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P20 | El médico 1 ve exactamente sus citas pendientes | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | **PASA** (nueva: pantalla = SELECT) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P21 | Confirmar una cita (persiste) | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | **PASA** (nueva: Confirmada en BD y tras recargar) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P22 | Cancelar una cita (persiste) | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | **PASA** (nueva: Cancelada en BD y tras recargar) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (definición nueva de la tarea 25: crea y cancela su propia cita) |
| P23 | Endpoint del médico: solo sus citas | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | **PASA** (nueva: 20/20 = SELECT) | PASA (igual, 20/20) | PASA (igual, 20/20) | PASA (igual, 20/20) | PASA (igual, 20/20) | PASA (igual, 20/20) | PASA (igual, 20/20) | PASA (igual, 20/20) | PASA (igual, 20/20) |
| P24 | Endpoint del médico sin contraseña | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | No ejecutada (creada en LB-3) | **PASA** (nueva) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) | PASA (igual) |
| P25 | CORS: preflight de `localhost:4200` aceptado, de origen ajeno rechazado | No ejecutada (creada en LB-5) | No ejecutada (creada en LB-5) | No ejecutada (creada en LB-5) | No ejecutada (creada en LB-5) | **PASA** (medida sobre LB-4 antes de RFC-005: 200 / 403) | PASA (igual, salida idéntica byte a byte) | PASA (igual, salida idéntica byte a byte) | PASA (igual, salida idéntica) | PASA (igual, salida idéntica) | PASA (igual, salida idéntica) | PASA (igual) | PASA (igual) |
| P26 | 10 reservas simultáneas al mismo horario | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | **PASA** (nueva: `{"200":1,"409":9}`, 1 fila) |
| P27 | Cancelar una cita libera el horario | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | No ejecutada (creada con RFC-012) | **PASA** (nueva) |
| P28 | Matriz de autorización de la API | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | No ejecutada (creada con RFC-011) | **PASA** (nueva: 17/17) |

**Resumen LB-0:** 7 PASA · 9 FALLA · 1 mixta (P08).

**Resumen LB-1:** 12 PASA · 6 FALLA. Cambiaron solo P07, P08, P10 y P17 (objetivo de RFC-001) y se agregó P18. Las otras 13 pruebas dieron lo mismo que en LB-0.

**Resumen LB-2:** 13 PASA · 6 FALLA. Se agregó P19 (objetivo de RFC-002), que pasa. Las 18 pruebas anteriores dieron lo mismo que en LB-1. Sin efectos no deseados.

**Resumen LB-3:** 19 PASA · 5 FALLA. Cambió solo P11 (FALLA → PASA, objetivo de RFC-003) y se agregaron P20–P24, que pasan. Las otras 18 pruebas dieron lo mismo que en LB-2. Sin efectos no deseados.

**Resumen LB-4:** 19 PASA · 5 FALLA (P04, P13, P14, P15, P16). **Las 24 pruebas dieron lo mismo que en LB-3**, incluidas las que fallan por hallazgos correctivos sin RFC. Unitarias 32/32 y 37/37, Playwright 6/6, igual que antes. Sin efectos no deseados.

**Resumen LB-5:** 20 PASA · 5 FALLA (P04, P13, P14, P15, P16). **Las 24 pruebas anteriores dieron lo mismo que en LB-4** y P25 (nueva, medida en LB-4 antes del cambio) dio una salida idéntica. Unitarias 32/32 (más 9 nuevas: 41/41) y 37/37, Playwright 6/6, capturas de login idénticas. Sin efectos no deseados.

**Resumen LB-6:** 20 PASA · 5 FALLA (P04, P13, P14, P15, P16). **Las 25 pruebas dieron lo mismo que en LB-5** (salidas de los scripts idénticas con `diff`). Unitarias 32/32 (49/49 con las 17 nuevas de LB-5 y LB-6) y 37/37, capturas de "Registrar Cita" idénticas píxel a píxel. Playwright: 6/6 con el código final; una primera corrida dio 5/6 por el aviso de error de `ng serve` que quedó de una edición intermedia (causa reproducida; ver "Resultados de LB-6" y H-038). Sin efectos no deseados.

**Resumen LB-7:** 20 PASA · 5 FALLA (P04, P13, P14, P15, P16). **Las 25 pruebas dieron lo mismo que en LB-6** (salidas idénticas con `diff`). Backend 39/39 (37 + U80, U81); frontend 32/32 y 49/49; Playwright 6/6. Sin efectos no deseados.

**Resumen LB-8:** 20 PASA · 5 FALLA (P04, P13, P14, P15, P16). **Las 25 pruebas dieron lo mismo que en LB-7** (salidas idénticas con `diff`). Backend 50/50 (39 + U82–U84); frontend 32/32 y 49/49; Playwright 6/6. Sin efectos no deseados.

**Resumen LB-9:** 20 PASA · 5 FALLA (P04, P13, P14, P15, P16). RFC-009 solo cambia de dónde sale la contraseña de MySQL (variable `DB_PASSWORD`), así que **las 25 pruebas dieron lo mismo que en LB-8** (salidas idénticas con `diff`). Backend 50/50; frontend 32/32 y 49/49; Playwright 6/6. Sin efectos no deseados. Detalle en "Resultados de LB-9".

**Resumen LB-10 (hotfix RFC-010, v1.0.1; tag sobre `0af31db`, merge del PR #48; columna agregada en la tarea 29):** 20 PASA · 5 FALLA (P04, P13, P14, P15, P16). P03 deja de exponer `clave` (cambio aprobado). En P01, 4 listados sin `clave` y con menos bytes (mismo resultado). Las otras 23 pruebas dieron lo mismo que en `master` (LB-9). Backend 66/66; frontend 32/32 y 49/49; Playwright 6/6. Detalle en "Resultados del hotfix RFC-010".

**Resumen LB-11 (release v1.1.0: RFC-011 a RFC-017; tag sobre `df2f792`, merge del PR #59; columna agregada en la tarea 29):** **27 PASA · 1 FALLA (P04, H-005)** sobre P01–P28. Contra LB-10: P13 (RFC-012), P14, P15 y P16 (RFC-011) pasan de FALLA a PASA, y se agregan P26 y P27 (RFC-012) y P28 (RFC-011), que pasan. P22 pasa con la definición nueva de la tarea 25. Las demás dan el mismo resultado; P01, P05–P07 y P09 cambian solo por el token. Backend 97/97; frontend 32/32 y 73/73; Playwright 11/11; `ng build` sin errores (las 2 advertencias de siempre). **Corrida sobre el tag** (tarea 29): `node e2e/bateria/correr.cjs` con HEAD `df2f792` (= `LB-11`) y 0 cambios sin commit, 2026-11-12 17:10:43–17:14:06. Su salida es igual a la de la tarea 27 en `release/1.1` (`docs/evidencias/t27-release-v1.1.0.txt`, sección 1), incluidos los ids de P27 (35 y 37). Tokens completos en la salida: 0. Detalle en `docs/BITACORA.md` (tarea 29).

**Pruebas que pasan por línea base (P01–P28; base de la Figura 19 del informe T3):**

| LB-0 | LB-1 | LB-2 | LB-3 | LB-4 | LB-5 | LB-6 | LB-7 | LB-8 | LB-9 | LB-10 | LB-11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 7 de 17 (+1 mixta) | 12 de 18 | 13 de 19 | 19 de 24 | 19 de 24 | 20 de 25 | 20 de 25 | 20 de 25 | 20 de 25 | 20 de 25 | 20 de 25 | 27 de 28 |

> **Atención al repetir P12 y P13:** cada ejecución agrega citas a la BD. Antes de correr la batería en cada línea base nueva, recargar la base (`DROP DATABASE posta_medica_valdiviezo;` y volver a ejecutar `database/BDPostaMedica.sql`, porque el script usa `CREATE TABLE` sin `DROP`) o borrar las citas de prueba con `DELETE FROM Cita WHERE motivo LIKE 'Prueba LB-0%';` para partir del mismo estado.
