# Informe consolidado de auditoría v1.2.0 (AUD2)

**Sistema:** posta médica Valdiviezo, rama `audit/v1.2.0` creada desde `develop` (`6d4f1ab`); mismo contenido que los tags `v1.2.0` y `LB-12` (`git diff master HEAD` vacío).
**Fecha:** 2026-11-30 20:33 a 2026-12-01 00:06 (hora del sistema). **Solo lectura:** no se corrigió nada.
**Anexos (evidencia completa: comando y salida real):** [`AUD2-seguridad.md`](AUD2-seguridad.md), [`AUD2-privacidad.md`](AUD2-privacidad.md), [`AUD2-logica.md`](AUD2-logica.md), [`AUD2-negocio.md`](AUD2-negocio.md), [`AUD2-robustez.md`](AUD2-robustez.md), [`AUD2-carga.md`](AUD2-carga.md), [`AUD2-rendimiento.md`](AUD2-rendimiento.md), [`AUD2-diseno.md`](AUD2-diseno.md), [`AUD2-despliegue.md`](AUD2-despliegue.md).
**Plan de remediación:** [`PLAN_REMEDIACION.md`](PLAN_REMEDIACION.md).

Abreviaturas: BE = `backend/src/main/java/com/centro_valdiviezo/backend`, FE = `frontend/src/app`.

## 1. Conclusión

- **Lo que estaba peor en la auditoría anterior está resuelto y resiste.** La API exige identidad (85 combinaciones de método y ruta por rol: 74 de 74 filas de la matriz de RFC-011 coinciden), no devuelve claves, y la doble reserva no ocurre ni con 500 reservas simultáneas al mismo turno.
- **Queda un hueco crítico, reproducido por tres auditores y comprobado aparte por el orquestador:** cualquier persona que se registre puede apropiarse de la cita de otra o borrarla (tema T01). El arreglo es muy pequeño.
- **Las críticas bajan de 10 a 3, y las 3 son el mismo defecto.**
- **El riesgo mayor del día de la exposición no es de seguridad:** con una red que no responde, la pantalla queda en blanco esperando un CDN que además sobra (T05).
- **El sistema no está listo para publicarse en Internet** con datos reales (T09 a T12 y T26).

## 2. Resumen por área y gravedad

| Área | Crítica | Alta | Media | Baja | Total |
|---|---|---|---|---|---|
| Seguridad (SEG) | 1 | 2 | 3 | 2 | 8 |
| Privacidad (PRI) | 1 | 2 | 6 | 1 | 10 |
| Lógica (LOG) | 1 | 3 | 7 | 1 | 12 |
| Negocio (NEG) | 0 | 3 | 5 | 0 | 8 |
| Robustez (ROB) | 0 | 0 | 6 | 3 | 9 |
| Carga (CAR) | 0 | 0 | 1 | 1 | 2 |
| Rendimiento (REN) | 0 | 0 | 2 | 7 | 9 |
| Diseño (DIS) | 0 | 1 | 7 | 2 | 10 |
| Despliegue (DES) | 0 | 1 | 6 | 4 | 11 |
| **Total** | **3** | **12** | **43** | **21** | **79** |

Auditoría anterior (LB-9): 10 críticas, 28 altas, 42 medias, 19 bajas, 2 informativas = 101. Los totales no son comparables uno a uno: esta vez se pidió agrupar las variantes de una misma causa.

Criterio de conteo: se toma la gravedad de la tabla Resumen de cada anexo. "Baja (Media en despliegue)" cuenta como Baja y "Baja / Media" (AUD2-DIS-09) como Media. De las 12 altas, 4 son **solo en despliegue**: SEG-03, PRI-07, NEG-04 y DES-03.

**Los 79 hallazgos son 29 temas (causas) distintos.** El plan trabaja por tema.

## 3. Temas (hallazgos agrupados por causa)

| Tema | Gravedad | Hallazgos AUD2 | Qué pasa |
|---|---|---|---|
| T01 | **Crítica** | SEG-01, LOG-01, PRI-01 | `POST /api/cita` con un `idCita` existente sobrescribe la cita de otra persona |
| T02 | Alta | SEG-02, LOG-04 (estado) | El paciente elige el estado de su cita: crea "Atendida" (suma ingresos) o reactiva una cancelada |
| T03 | Alta | LOG-02 | Una cita con hora nula o 25:00 tumba el resumen de Reportes y los horarios del médico ese día |
| T04 | Alta | LOG-03 | Se aceptan citas en el pasado, en domingo, a las 10:07 o en dos consultorios a la vez |
| T05 | Alta | DIS-01, DES-01, PRI-10 | CDN que bloquea el pintado y que no hace falta |
| T06 | Alta | NEG-01 | Un paciente reserva 144 turnos en 1,2 s |
| T07 | Alta | NEG-02, LOG-05 | Ninguna pantalla marca Atendida ni escribe historia; sin máquina de estados ni vencimiento |
| T08 | Alta | PRI-06, NEG-03, DIS-09, LOG-04 (borrado) | Cancelar es borrar; borrar un paciente elimina su historia en cascada |
| T09 | Alta (despliegue) | NEG-04, LOG-07, LOG-11 | Registro con DNI ajeno, sin recuperación; DNI único solo por tabla; el estado del paciente no tiene efecto |
| T10 | Alta (despliegue) | SEG-03, SEG-04, REN-08, CAR-01 | Sin límite en `/login`, claves triviales, DNI enumerable por tiempo, conexión retenida durante BCrypt |
| T11 | Alta (despliegue) | DES-03 | URL de la API en 8 archivos; cambiar una sola deja pantallas sin token |
| T12 | Alta (despliegue) | PRI-07 | Registro sin aviso de privacidad ni consentimiento |
| T13 | Alta | LOG-04 (ingresos), NEG-05, CAR-02 | Ingresos con precio y especialidad actuales; "Últimas 5 citas" engañoso y lento con volumen |
| T14 | Media | SEG-05, PRI-03, LOG-08, DES-07, ROB-07, ROB-08 | Errores del usuario devueltos como 500 con SQL; sin validación ni límite de tamaño; log amplificado |
| T15 | Media | SEG-06, PRI-05 | El token sigue valiendo tras cerrar sesión o borrar la cuenta |
| T16 | Media | PRI-04, PRI-08 | El paciente recibe el DNI de los médicos; minimización por rol |
| T17 | Media | PRI-09, NEG-08 | Sin trazabilidad de accesos ni de cambios |
| T18 | Media | LOG-06, DIS-06, ROB-03, ROB-04, DES-08 | Formularios: doble envío, hora conservada, fecha en UTC |
| T19 | Media | DIS-04, ROB-05, ROB-06, ROB-09 | Un fallo del servidor parece "sin datos"; sin tope de espera; pestañas con roles distintos |
| T20 | Media | DIS-02 | Tablas del médico recortadas: no se alcanzan "Resumen", "Aceptar" ni "Cancelar" con el mouse en ciertos anchos |
| T21 | Media | DIS-05, DES-10 | Rutas antiguas sin guarda, sin página 404, código muerto |
| T22 | Media | LOG-09, DIS-07 | "Editar paciente": pierde el teléfono con aviso de éxito y acepta campos vacíos |
| T23 | Media | DIS-03, NEG-06 | Datos de demostración de 2023 e imposibles (hombres en Ginecología) |
| T24 | Media | DES-02, DES-06, NEG-07, PRI-02 | README, SETUP, guía y capturas desactualizados (capturas con personas reales) |
| T25 | Media | ROB-01, ROB-02, LOG-10 | Bloqueos mutuos y cambios perdidos al escribir a la vez; `PUT` que borra campos |
| T26 | Media (despliegue) | DES-04, DES-05, DES-09, DES-11, SEG-07, REN-03 | Mayúsculas de tablas, health check, CI, CSP, cabeceras, preflight |
| T27 | Media | REN-01, REN-02, REN-04, REN-05, REN-06, REN-07, REN-09 | Peticiones en cascada, fuga en Gráficos, ECharts completo, listas sin paginar |
| T28 | Baja | SEG-08, LOG-12 | Altas del admin que sobrescriben, catálogos sin validar, búsquedas de médico cruzadas |
| T29 | Baja | DIS-08, DIS-10 | Formatos y términos inconsistentes; restos de accesibilidad |

**Diferencia de criterio entre auditores:** el CDN es Alta en AUD2-DIS-01 y Media en AUD2-DES-01. En el tema T05 se usa Alta, porque puede dejar sin pantalla la demostración. Los conteos de la sección 2 respetan cada anexo.

## 4. Verificación propia del orquestador

T01, reproducido aparte el 2026-11-30 20:52:03 con dos cuentas creadas en el registro público (`node verif.mjs`; BD recargada después):
```
A crea 200 115
B GET 403
B POST con idCita ajeno 200 {"idCita":115,"id_paciente":55,"id_medico":9,"fecha_cita":"2027-06-07","hora_cita":"09:20:00","motivo":"AUD2-ORQ tomada por B","estado_cita":4}
A GET 403 B DELETE 200
```
La misma salida confirma T02: B la dejó en estado 4 (Atendida) con fecha de 2027. Código leído: `BE/controller/CitaController.java:40-44` (solo compara `id_paciente`) y `BE/services/CitaService.java:46-48` (`return citaRepository.save(cita);`). También se comprobó que existen las referencias `index.html:12,13,18`, `registrar-cita.component.ts:23`, `horarios-cita.ts:46`, `styles.css:438-443` y `app.routes.ts:39,45`. **El resto de la evidencia es la de cada auditor y no se repitió.**

## 5. Hallazgos (79)

Evidencia resumida; el comando y la salida completa están en el anexo del área con el mismo ID.

### Seguridad
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-SEG-01 | Crítica | Un paciente se apropia de la cita de otro y la borra | `POST /api/cita {idCita:55,…}` de A → 200; B ve 403; `DELETE` de A → 200 | `BE/controller/CitaController.java:40-43`; `BE/services/CitaService.java:46-47` |
| AUD2-SEG-02 | Alta | El paciente fija `estado_cita` | `estado_cita:4` → 200; ingresos de 2027-03 = 80.0; cancelada por el médico → Confirmada | mismas líneas |
| AUD2-SEG-03 | Alta (solo en despliegue) | `/login` sin límite y claves triviales | 30×401 y luego 200; clave `""` → 200; 31 de 31 cuentas semilla con la clave de prueba | `BE/controller/AuthController.java:32-63`; `BE/services/PacienteService.java:31-39` |
| AUD2-SEG-04 | Media | DNI enumerable por tiempo (regresión de RFC-010) y por error del registro | Existe: 69 ms; no existe: 7 ms | `BE/autenticacion/Autenticador*.java:32`; `BE/exception/GlobalExceptionHandler.java:30` |
| AUD2-SEG-05 | Media | Errores 500 con SQL, también sin sesión | `500 … insert into Paciente (apellidos,clave,dni,…)` | `GlobalExceptionHandler.java:30`; `AuthController.java:60` |
| AUD2-SEG-06 | Media | El token vale tras cerrar sesión o borrar la cuenta | Token de un médico borrado → `/pacientes` 200 | `BE/seguridad/TokenUtils.java:54`; `JWTAuthorizationFilter.java:35` |
| AUD2-SEG-07 | Baja | Configuración residual (CSP, SRI, `show-sql`, secretos viejos en Git, HEAD fuera de la matriz) | Otro literal de clave de MySQL en `17e2118` (distinto del actual); `HEAD /api/cita/porEstado` → 200 sin cuerpo | `frontend/src/index.html:12,13,18`; `app.routes.ts:39,45`; `MigracionClaves.java:74` |
| AUD2-SEG-08 | Baja | Altas del admin sobrescriben una cuenta existente | `POST /usuarios/nuevo {"id":4}` → 200; clave vieja 401, nueva 200 | `BE/services/UsuarioService.java:21-27`; `MedicoService.java:34-39` |

### Privacidad
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-PRI-01 | Crítica | Igual que SEG-01, visto como dato de salud | B sobrescribe la cita 56 de A → 200; A: `GET /api/cita` → `[]` | `CitaController.java:40-43`; `CitaService.java:47` |
| AUD2-PRI-02 | Media | Capturas y texto de la entrega con personas públicas reales | `PANTALLAS.md:53`; `16-admin-pacientes.png` (vista) | `docs/entrega/PANTALLAS.md:53`; `docs/entrega/pantallas/` |
| AUD2-PRI-03 | Media | SQL con DNI en errores y log; DNI enumerable | `Duplicate entry '99900101'`; 73 ms frente a 8–10 ms | `GlobalExceptionHandler.java:28,30`; `registro.component.ts:115-116` |
| AUD2-PRI-04 | Media | El paciente recibe el DNI de los médicos | `GET /api/medico/especialidad/2` → incluye `dni`, `cmp` | `WebSecurityConfig.java:84`; `MedicoController.java:36,72` |
| AUD2-PRI-05 | Media | El token sobrevive al cierre y al borrado | `/api/historia_clinica` → 200 tras "Cerrar Sesión" | `TokenUtils.java:26`; `FE/core/services/auth.ts:17` |
| AUD2-PRI-06 | Alta | Borrado físico en cascada de la historia; el admin puede sobrescribir historias que no puede leer | `DELETE` paciente → historia 0, evolución 0; `POST /api/historia_clinica` → alergias `null` | `PacienteService.java:42`; `database/BDPostaMedica.sql:136,150,172` |
| AUD2-PRI-07 | Alta (solo en despliegue, riesgo legal) | Registro sin información ni consentimiento | `casillas 0 privacidad 0` | `registro.component.html:8-44` |
| AUD2-PRI-08 | Media | Minimización por rol | El médico que canceló conserva teléfono y DNI del paciente | `CitaRepository.java:89`; `WebSecurityConfig.java:98` |
| AUD2-PRI-09 | Media (solo en despliegue) | Sin trazabilidad de accesos | 12 tablas, ninguna de auditoría | `GlobalExceptionHandler.java:28` |
| AUD2-PRI-10 | Baja | Cada carga pide recursos a 2 terceros sin `integrity` | 17 de 17 cargas: jsdelivr 2, cdnjs 1 | `frontend/src/index.html:12,13,18` |

### Lógica
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-LOG-01 | Crítica | Igual que SEG-01 | Cita 50 pasa de paciente 16 a 17; `DELETE` → 0 filas | `CitaController.java:39-44`; `CitaService.java:46-48` |
| AUD2-LOG-02 | Alta | Hora nula o 25:00 tumba el resumen | `/api/reportes/resumen` → 500; pantalla "No hay datos disponibles" | `ReporteController.java:70-76`; `horarios-cita.ts:46` |
| AUD2-LOG-03 | Alta | Fechas y horas imposibles, también desde la pantalla | 2020-02-03 → 200 "Cita registrada con éxito"; domingo → 36 horas | `CitaService.java:46-48`; `horarios-cita.ts:49-52`; `registrar-cita.component.ts:23,109-111` |
| AUD2-LOG-04 | Alta | Estado inicial del cliente, borrado de Atendidas, ingresos no confiables | Ingresos 1235 → 1635 → -7865; el paciente borra una Atendida → 200 | `CitaService.java:46-48`; `CitaController.java:68-73`; `CitaRepository.java:21-26,52,58` |
| AUD2-LOG-05 | Media | Sin máquina de estados ni vencimiento | Cancelada→Confirmada→Atendida→Pendiente…, todas 200 | `CitaService.java:114-128` |
| AUD2-LOG-06 | Media | Registrar Cita: hora conservada, dos avisos, respuesta atrasada, motivo sin límite | UI3, UI4, UI8, UI9 | `registrar-cita.component.ts:55-75,109-141` |
| AUD2-LOG-07 | Media | DNI único solo por tabla | Tras el alta, el médico entra como paciente | `PacienteService.java:31-39`; `BE/autenticacion/` |
| AUD2-LOG-08 | Media | Alta y edición de paciente sin validar; clave de más de 72 bytes | DNI `""` → 200; clave de 78 → 500 | `PacienteService.java:31-61`; `GlobalExceptionHandler.java:25-33` |
| AUD2-LOG-09 | Media | El teléfono editado se pierde con aviso de éxito | "Paciente actualizado correctamente"; BD sin cambio | `PacienteService.java:50-61`; `admin-pacientes.component.ts:63-80` |
| AUD2-LOG-10 | Media | `PUT /api/cita` borra lo no enviado; inexistentes incoherentes | BD `28 NULL NULL NULL NULL …` | `CitaService.java:56-67` |
| AUD2-LOG-11 | Media | El estado del paciente no tiene efecto | Estado 5 → login y reserva 200 | `AutenticadorPaciente.java`; `CitaService.java:46-48` |
| AUD2-LOG-12 | Baja | Catálogos del admin y búsquedas de médico cruzadas | `/api/medico/apellidos/Santos` → `[]` | `MedicoController.java:41-49`; `EspecialidadController.java:25,35-44` |

### Negocio
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-NEG-01 | Alta | Acaparamiento de agenda | 144 de 144 turnos en 1193 ms | `CitaService.java:46-48` |
| AUD2-NEG-02 | Alta (en uso real) | La atención no se puede cerrar | Reservada y confirmada: ingresos 1135.0 sin cambio; evolución → 403 | `FE/features/medico/services/medico.service.ts:6`; `WebSecurityConfig.java` |
| AUD2-NEG-03 | Media | Cancelar borra; el médico cancela y la hora se vuelve a ofrecer | `citasCanceladas` 4 → 1 por acción del paciente | `CitaService.java:70-72`; `mis-citas.component.ts:55-61` |
| AUD2-NEG-04 | Alta (solo en despliegue) | DNI ajeno sin recuperación de cuenta | Intruso 200; titular 500 y 401 | `PacienteService.java:31-39,50-61` |
| AUD2-NEG-05 | Media | Reportes que inducen a error | "Últimas 5": 4 filas iguales, 3 canceladas; 1135 → 1335 / 1015 | `CitaRepository.java:21-39,58` |
| AUD2-NEG-06 | Media | Datos de demostración imposibles | 3 hombres en Ginecología, visibles en Informes | `database/BDPostaMedica.sql:260-281,316-327` |
| AUD2-NEG-07 | Media | README y guía prometen o declaran lo que no pasa | "reprogramación"; "P13 sigue fallando" | `README.md:8-13`; `docs/entrega/GUIA_PRESENTACION.md` |
| AUD2-NEG-08 | Media (solo en despliegue) | Sin rastro de quién cambió una cita | Sin tabla, trigger ni auditoría JPA | `CitaService.java:114-128` |

### Robustez
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-ROB-01 | Media | Bloqueos mutuos al liberar un turno: 500 en vez de 409 | 15×200, 146×409, 64×500 Deadlock; 0 duplicados | `GlobalExceptionHandler.java:26,47`; `CitaService.java:46-48` |
| AUD2-ROB-02 | Media | Cambios perdidos al escribir a la vez | 60×200; hora perdida 30 de 30 | `CitaService.java:56-67,70,114-128` |
| AUD2-ROB-03 | Media | Horas de otra fecha si falla la consulta | 10:20 (ocupada) ofrecida = 1 | `registrar-cita.component.ts:65-75` |
| AUD2-ROB-04 | Media | Doble envío en 4 pantallas; respuesta tardía cierra otro modal | 2 POST; "éxito" y luego error | `registrar-cita.component.ts:113-140`; `registro.component.ts:109`; `admin-pacientes.component.ts:63-80` |
| AUD2-ROB-05 | Media | Sin tope de espera | Modal del médico bloqueado a los 30 s | `auth.interceptor.ts:23-38`; `medico-citas-pendientes.component.ts:54,99` |
| AUD2-ROB-06 | Baja | Pestañas con roles distintos, 403/404 mal informados | PUT 404 → "No se pudo conectar" | `auth.interceptor.ts:32-35` |
| AUD2-ROB-07 | Baja | Log amplificado | 1 byte sin token → 18 064 B | `GlobalExceptionHandler.java:28` |
| AUD2-ROB-08 | Baja | Sin límite de cuerpo; eco del valor | 19 MB llegan a MySQL | `CitaConsultaController.java:65-67` |
| AUD2-ROB-09 | Media | Caída: 8 de 14 pantallas parecen vacías | Matriz por pantalla | `mis-citas.component.ts:36,42,57`; `cant-estado-cita.ts:41-58`; `admin-reportes.component.ts:51,63` |

### Carga y rendimiento
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-CAR-01 | Media (solo en despliegue) | El login retiene una conexión durante BCrypt | 50 logins: lectura 2,5 → 318 ms | `application.properties`; `AutenticadorPaciente.java:29-32` |
| AUD2-CAR-02 | Baja | El resumen crece con toda la tabla | 14 ms (4001) → 103 ms (32 195) | `CitaRepository.java:28-39`; `admin-reportes.component.ts:27` |
| AUD2-REN-01 | Media | Mis Citas: 1+2N peticiones | 135 citas → 271 GET | `mis-citas.component.ts:36-46` |
| AUD2-REN-02 | Baja | Historial: 2+2N | 8 GET para 3 evoluciones | `historial-medico.component.ts:36-62` |
| AUD2-REN-03 | Baja | Preflight por URL, sin compresión | Sin `access-control-max-age` | `WebSecurityConfig.java:139-152` |
| AUD2-REN-04 | Media | Fuga en Gráficos | +40 listeners por visita | `cant-estado-cita.ts:62-68,73,124,168` |
| AUD2-REN-05 | Baja | ECharts completo | 1 130 493 B; modular, −51 % | `cant-estado-cita.ts:4` |
| AUD2-REN-06 | Baja | Bundle inicial 835,52 kB (808,17 en LB-9) | `ng build` | `frontend/angular.json:21-29`; `app.ts:3,8` |
| AUD2-REN-07 | Baja | Informes consulta cada 10 s sin cancelar | Se detiene bien al salir | `admin-reportes.component.ts:27-31` |
| AUD2-REN-08 | Baja (solo en despliegue) | BCrypt: unos 66 ms por login | 60 logins: 5,1 → 232 ms | `PasswordConfig.java` |
| AUD2-REN-09 | Baja | Listas sin paginar | 601 filas = 6708 nodos | `CitaRepository.java`; `CitaController.java:26-36` |

### Diseño
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-DIS-01 | Alta | Pantalla en blanco si el CDN no responde | 12 s sin pintar; sin red, todo funciona | `frontend/src/index.html:12,13,18` |
| AUD2-DIS-02 | Media | Tablas del médico recortadas sin scroll | 1024 px: 904/680, `clicable:false` | `frontend/src/styles.css:438-443` |
| AUD2-DIS-03 | Media | Datos de demostración vacíos o vencidos | Médico 1: 3 listas vacías | `database/BDPostaMedica.sql:260-268` |
| AUD2-DIS-04 | Media | El error parece "sin datos" | "No tienes citas registradas", `alert: 0` | `mis-citas.component.ts:44`; `historial-medico.component.ts` |
| AUD2-DIS-05 | Media | Rutas antiguas y 404 en blanco | `NG04002` | `app.routes.ts:37-49` |
| AUD2-DIS-06 | Media | Reserva: hoy bloqueado de noche, domingo con horas | `min 2026-12-01` a las 20:49 del 30 | `registrar-cita.component.ts:23,57-65` |
| AUD2-DIS-07 | Media | Editar paciente acepta vacíos y pierde cambios | PUT con `nombres:""` | `admin-pacientes.component.{html,ts}` |
| AUD2-DIS-08 | Baja | Formatos y términos inconsistentes | Fecha partida a 1280 px | varios (ver anexo) |
| AUD2-DIS-09 | Media (Baja / Media) | `alert()` nativos y "Eliminar cita" en cualquier estado | Diálogos capturados | `mis-citas.component.{html,ts}` |
| AUD2-DIS-10 | Baja | Restos de accesibilidad | Tab sale del cajón | varios (ver anexo) |

### Despliegue
| ID | Gravedad | Hallazgo | Evidencia | Archivo:línea |
|---|---|---|---|---|
| AUD2-DES-01 | Media | CDN que bloquea el render | FCP 10 184 ms con CDN demorado 10 s | `frontend/src/index.html:12,13,18` |
| AUD2-DES-02 | Media | Con SETUP/README no se levanta | Ningún paso carga la BD; README sin `JWT_SECRET` | `SETUP.md:31-36,87-96`; `README.md:60-120` |
| AUD2-DES-03 | Alta (solo en despliegue) | URL de la API en 8 archivos | Cambiada: `401 auth=false` | `core/config/appsettings.ts:2` + 7 |
| AUD2-DES-04 | Media (solo en despliegue; efecto en Linux no verificado) | `medico`/`Medico` | `lower_case_table_names=1` local | `model/Medico.java:8`; `MedicoRepository.java:26` |
| AUD2-DES-05 | Media (solo en despliegue) | Faltan health check, usuario no root, perfil | `/actuator/health` → 401 | `application.properties:2,6` |
| AUD2-DES-06 | Baja | Script y migración no reejecutables | DROP comentados | `BDPostaMedica.sql:11-25`; `RFC-012-slot-activo.sql:12-21` |
| AUD2-DES-07 | Media | Errores del cliente como 500 | `POST /login` `{mal` → 500 | `GlobalExceptionHandler.java:24-32` |
| AUD2-DES-08 | Baja | `minDate` en UTC | 20:43 del 30 → `2026-12-01` | `registrar-cita.component.ts:23` |
| AUD2-DES-09 | Media | Sin CI; `npm test` no compila | 2 TS2305 | `auth.spec.ts:3`; `usuario.spec.ts:3`; `.gitignore:38` |
| AUD2-DES-10 | Baja | Código muerto y peso | 835,52 kB | `angular.json:21-29`; `features/**/legacy/` |
| AUD2-DES-11 | Baja (solo en despliegue) | Sin CSP | `vercel.json` sin `headers` | `frontend/vercel.json` |

## 6. Estado de la auditoría anterior (101 hallazgos)

| Área | Resuelto | Parcial | Sigue abierto | Empeoró | Total |
|---|---|---|---|---|---|
| SEG | 4 | 3 | 1 | 1 | 9 |
| PRI | 5 | 3 | 3 | 0 | 11 |
| LOG | 0 | 6 | 12 | 0 | 18 |
| NEG | 0 | 4 | 10 | 0 | 14 |
| ROB | 2 | 2 | 3 | 0 | 7 |
| CAR | 0 | 3 | 0 | 1 | 4 |
| REN | 1 | 2 | 5 | 1 | 9 |
| DIS | 8 | 5 | 1 | 0 | 14 |
| DES | 4 | 3 | 7 | 1 | 15 |
| **Total** | **24** | **31** | **42** | **4** | **101** |

"Parcial" significa que una parte está resuelta y otra sigue abierta. Los 42 abiertos no son una sorpresa: lógica y negocio no entraron en v1.1.0 ni v1.2.0.

Cada fila resume la evidencia nueva; el detalle está en "Seguimiento de hallazgos anteriores" del anexo del área.

| ID | Estado | Evidencia nueva |
|---|---|---|
| AUD-SEG-01 | Resuelto | 401 sin token en todo lo no público |
| AUD-SEG-02 | Parcial | GET/PUT/DELETE ajenos 403; `POST` con `idCita` ajeno 200 |
| AUD-SEG-03 | Resuelto | `/usuarios/nuevo` 401/403/403 |
| AUD-SEG-04 | Parcial | Corregido en paciente; sigue en cita, médico y admin |
| AUD-SEG-05 | Resuelto | 39/39 pacientes BCrypt; sin `clave` en las respuestas |
| AUD-SEG-06 | Empeoró | Sigue sin límite, y ahora el DNI se deduce por tiempo (69–132 ms frente a 7) |
| AUD-SEG-07 | Sigue abierto | 500 con INSERT, sin token |
| AUD-SEG-08 | Resuelto en código | El secreto viejo da 401; queda en el historial (aceptado) |
| AUD-SEG-09 | Parcial | NoOp eliminado; sin CSP/HSTS |
| AUD-PRI-01 | Resuelto | Historia y evolución sin token 401; ajena 403 |
| AUD-PRI-02 | Resuelto | `userId=4` falso → login |
| AUD-PRI-03 | Parcial | Sin claves; queda el DNI del médico |
| AUD-PRI-04 | Resuelto | `/fecha/{f}` → `{hora_cita,estado_cita}` |
| AUD-PRI-05 | Resuelto | `/admin/*` sin sesión → login (siguen 2 rutas antiguas sin guarda: DIS-05) |
| AUD-PRI-06 | Sigue abierto | 0 casillas, 0 textos |
| AUD-PRI-07 | Parcial | Exige admin; la cascada se reprodujo |
| AUD-PRI-08 | Resuelto | Consola vacía en los 3 logins |
| AUD-PRI-09 | Sigue abierto | SQL con DNI |
| AUD-PRI-10 | Parcial | Médico sobre otro médico 403; resto igual |
| AUD-PRI-11 | Sigue abierto | Sin tabla ni log |
| AUD-LOG-01 | Sigue abierto | Sin anotaciones de validación |
| AUD-LOG-02 | Parcial | Paciente ajeno 403; el resto 200 |
| AUD-LOG-03 | Parcial | Ocupada 409; fuera de horario 200 |
| AUD-LOG-04 | Parcial | Hora exacta 409; 10:07/10:00 → 200 |
| AUD-LOG-05 | Parcial | 409 sin SQL; los demás 500 |
| AUD-LOG-06 | Parcial | Paciente resuelto; cita y médico no |
| AUD-LOG-07 | Sigue abierto | El médico entra como paciente |
| AUD-LOG-08 | Sigue abierto | Transiciones libres |
| AUD-LOG-09 | Parcial | PUT de paciente 403; borra campos igual |
| AUD-LOG-10 | Sigue abierto | 1635 / -7865 |
| AUD-LOG-11 | Sigue abierto | Borra su Atendida |
| AUD-LOG-12 | Sigue abierto | Teléfono perdido en pantalla |
| AUD-LOG-13 | Sigue abierto (solo admin) | "Funday" → 200 |
| AUD-LOG-14 | Sigue abierto | UTC y 2020 aceptado |
| AUD-LOG-15 | Sigue abierto (solo admin) | Precio -75 → 200 |
| AUD-LOG-16 | Sigue abierto | Estado 5 entra y reserva |
| AUD-LOG-17 | Sigue abierto | RECEPCION entra como admin |
| AUD-LOG-18 | Sigue abierto | "m" → "M" |
| AUD-NEG-01 | Sigue abierto | 144/144 |
| AUD-NEG-02 | Parcial | Sin paciente 403; sábado 03:07 → 200 |
| AUD-NEG-03 | Sigue abierto | 2027 Atendida: 1135 → 1210 |
| AUD-NEG-04 | Sigue abierto | 1335 / 1015 (verificado el cambio de especialidad) |
| AUD-NEG-05 | Sigue abierto | Intruso 200, titular 500 |
| AUD-NEG-06 | Sigue abierto | `Duplicate entry` sin token |
| AUD-NEG-07 | Sigue abierto | 1135 sin cambio |
| AUD-NEG-08 | Parcial | Solo dueño o admin; sigue borrando |
| AUD-NEG-09 | Parcial | PUT de cita 403; estados libres |
| AUD-NEG-10 | Sigue abierto | Sin auditoría |
| AUD-NEG-11 | Sigue abierto | Estado 5: login y reserva 200 |
| AUD-NEG-12 | Sigue abierto | 24 / 23 / 23 |
| AUD-NEG-13 | Sigue abierto | `toISOString` en la línea 23 |
| AUD-NEG-14 | Parcial | BD ficticia; quedan las capturas (PRI-02) |
| AUD-ROB-01 | Resuelto | 10×200 y 290×409; 0 duplicados |
| AUD-ROB-02 | Parcial | No duplica; 2 POST y dos avisos |
| AUD-ROB-03 | Resuelto | 1 PUT |
| AUD-ROB-04 | Sigue abierto | Hora perdida 30/30 |
| AUD-ROB-05 | Sigue abierto | 8 de 14 pantallas |
| AUD-ROB-06 | Parcial | El log ya registra; sigue el 500 |
| AUD-ROB-07 | Sigue abierto | 19 MB aceptados |
| AUD-CAR-01 | Parcial | Paciente: 83 → 3951 pet/s; admin sigue trayendo todo |
| AUD-CAR-02 | Parcial | Sin token 401, ajeno 403, ocupado 409; sin límite de cantidad |
| AUD-CAR-03 | Parcial | `SHOW_SQL` configurable, por defecto `true`: +384 MB en ~24 min |
| AUD-CAR-04 | Empeoró (costo esperado de BCrypt) | 4959 → 123 logins/s con 200; 0 % de errores |
| AUD-REN-01 | Sigue abierto | 3 URL externas |
| AUD-REN-02 | Empeoró levemente | 808,17 → 835,52 kB |
| AUD-REN-03 | Sigue abierto | 1 130 493 B |
| AUD-REN-04 | Parcial | 8 GET; descarga total resuelta |
| AUD-REN-05 | Parcial | 5 GET; ya solo trae lo propio |
| AUD-REN-06 | Sigue abierto | 2 GET cada 10 s |
| AUD-REN-07 | Resuelto | Usa `uq_cita_medico_fecha_hora` |
| AUD-REN-08 | Sigue abierto | jQuery en `scripts` y en un chunk |
| AUD-REN-09 | Sigue abierto (informativo) | 1/2/3/3 SELECT |
| AUD-DIS-01 | Resuelto a 360 px | Regresión aparte a 761–1181 px (DIS-02) |
| AUD-DIS-02 | Resuelto | `sw360` |
| AUD-DIS-03 | Resuelto | Mínimo 4,82:1 en 21 pantallas |
| AUD-DIS-04 | Resuelto | Todas las etiquetas |
| AUD-DIS-05 | Resuelto en los modales | Foco atrapado y devuelto (cajón: DIS-10) |
| AUD-DIS-06 | Parcial | Paciente y admin sin aviso de fallo |
| AUD-DIS-07 | Parcial | `lang="es"`; mismo título en todas las rutas |
| AUD-DIS-08 | Resuelto | Foco visible |
| AUD-DIS-09 | Resuelto | Nombres accesibles; `aria-pressed` |
| AUD-DIS-10 | Parcial | Un marco; quedan términos |
| AUD-DIS-11 | Resuelto | Menú en las 4 pantallas |
| AUD-DIS-12 | Parcial | Paciente con `alert()` |
| AUD-DIS-13 | Sigue abierto | "Eliminar cita" en Atendida |
| AUD-DIS-14 | Parcial | Resuelto salvo `/medico` y `/gestion-pacientes-legacy` |
| AUD-DES-01 | Resuelto | `.anyRequest().authenticated()` |
| AUD-DES-02 | Sigue abierto | 9 sitios |
| AUD-DES-03 | Resuelto | `CORS_ORIGINS` 200/200/403 |
| AUD-DES-04 | Sigue abierto | `Medico.java:8` |
| AUD-DES-05 | Parcial | Variables sí; health check no |
| AUD-DES-06 | Resuelto | Sin `JWT_SECRET` → rc=1 |
| AUD-DES-07 | Sigue abierto (no verificado contra base de CVE) | Mismas versiones |
| AUD-DES-08 | Parcial (no verificado contra base de CVE) | Boot 3.5.6, jjwt 0.11.5 |
| AUD-DES-09 | Resuelto (Vercel no verificado) | `vercel.json` |
| AUD-DES-10 | Sigue abierto | 500 con texto interno |
| AUD-DES-11 | Sigue abierto (si cambia de motor) | 10 `nativeQuery` |
| AUD-DES-12 | Empeoró levemente | 808 → 835 kB |
| AUD-DES-13 | Sigue abierto | 3 CDN sin `integrity` |
| AUD-DES-14 | Sigue abierto | Línea 23 |
| AUD-DES-15 | Parcial | `JWT_SECRET` en SETUP; el resto igual |

## 7. Estado de `docs/HALLAZGOS.md` (48 hallazgos)

**Resumen:** 31 resueltos, 4 parciales, 13 abiertos, 0 empeoraron.

| ID | Estado hoy | Evidencia nueva (anexo) |
|---|---|---|
| H-001 | Resuelto | `99999999` no entra (SEG) |
| H-002 | Resuelto | localStorage vacío en los 3 roles (PRI) |
| H-003 | Resuelto | Mismos textos en los 3 logins (DIS) |
| H-004 | Resuelto | Sin API: error y 0 filas simuladas (ROB) |
| H-005 | Resuelto | `resumenMedico` 200 y coincide con `GROUP BY` (LOG) |
| **H-006** | **Parcial (figura Cerrado)** | Queda otro literal de clave de MySQL en `17e2118`, distinto de la actual (SEG) |
| H-007 | Resuelto | BCrypt y sin `clave` (SEG) |
| H-008 | Resuelto | `login-comun.ts` (DES) |
| H-009 | Resuelto | Sin restos de esos archivos (DES) |
| H-010 | Resuelto | `grep CrossOrigin` → 0 (DES) |
| H-011 | Resuelto | Sin NG8113 (DES) |
| H-012 | Resuelto (turno exacto) | Hasta 500 simultáneas: un solo 200 (CAR, ROB). Solapamiento 10:07: LOG-03 |
| H-013 | Resuelto | El paciente recibe solo lo suyo (PRI) |
| H-014 | Abierto | 271 GET con 135 citas (REN) |
| H-015 | Resuelto | Sin repositorio en los controladores de cita (DES) |
| H-016 | Resuelto | Matriz RFC-011 (SEG) |
| H-017 | Resuelto (resto: `frontend/npm`) | Estructura LB-4 (DES) |
| H-018 | Resuelto | `horarios-cita.ts` (LOG) |
| H-019 | Resuelto | 3 `AutenticadorRol` (DES) |
| H-020 | Resuelto | `@Autowired` → 0 (DES) |
| H-021 | Resuelto | Sin `com/config` (DES) |
| H-022 | Abierto | Domingo: 36 horas y reserva guardada (LOG) |
| H-023 | Parcial | Números fijos en 5 archivos (LOG) |
| H-024 | Abierto | 1135 → 1335 y 1015 (NEG) |
| H-025 | Resuelto en código | Secreto viejo → 401 (SEG) |
| H-026 | Resuelto | Sin `prueba.java` (SEG) |
| H-027 | Resuelto | Archivos eliminados (DES) |
| H-028 | Resuelto | Médico y admin no entran por paciente (SEG) |
| H-029 | Abierto | 500 y 404 → "No se pudo conectar" (ROB) |
| H-030 | Resuelto | Orquestador: un solo texto, `login-comun.ts:12`; `Credenciales incorrectas` → 0 coincidencias |
| H-031 | Abierto | Transiciones libres (LOG, NEG) |
| H-032 | Abierto | Probado en pantalla (LOG) |
| H-033 | Abierto | 2 TS2305 (DES) |
| H-034 | Abierto | 7 archivos presentes (DES) |
| H-035 | Abierto | 2 rutas sin guarda (DES, DIS) |
| H-036 | Abierto | "Hola, paciente", probado en pantalla (LOG) |
| H-037 | Abierto; impacto mayor del registrado | Además tumba Reportes (LOG-02) |
| H-038 | Abierto | Sin `playwright.config` (DES) |
| H-039 | Abierto | 9 controladores con repositorio (DES) |
| H-040 | Resuelto | Orquestador: las 48 filas tienen 10 columnas |
| H-041 | Resuelto | Descripción corregida (DES) |
| **H-042** | **Parcial (figura Cerrado)** | BD ficticia; capturas y `PANTALLAS.md:53` no (PRI-02) |
| H-043 | Resuelto | Sin `console.log` sensible (PRI) |
| H-044 | Resuelto | 1 PUT y aviso (ROB) |
| H-045 | Resuelto | `lang`, título, 360 px (DIS) |
| H-046 | Resuelto (resto en DES-05) | Variables probadas en 8099 (DES) |
| H-047 | Parcial | No duplica; hora, UTC y motivo siguen (LOG) |
| H-048 | Resuelto | Sin NoOp (SEG) |

**Correcciones que necesita `HALLAZGOS.md` (no se editó; decide el usuario):** H-005 puede pasar a Cerrado; H-006 y H-042 figuran cerrados y son parciales; H-037 describe menos impacto del real; la observación de la tarea 36 habla de "scroll lateral" y es recorte sin scroll.

### Observaciones sin número
| Tarea: observación | Estado | Evidencia |
|---|---|---|
| 29: Release "Latest" | No verificado | Externo (GitHub) |
| 29: reporte de la tarea 28 | No verificado | Documental; HALLAZGOS dice que se reconstruyó |
| 29: token en `localStorage` | Abierto (aceptado) | `token,userId,userName,userType` |
| 29: sin límite en `/login` | Abierto | SEG-03 |
| 29: URL de la API repetidas | Abierto | DES-03 |
| 29: médico sin historia clínica | Abierto (por diseño) | 403; NEG-02 |
| 29: 5 pruebas de P3 sin U | Abierto | 5 `it()` sin U |
| 26: SEG-04 residual | Abierto | SEG-08 |
| 26: secreto JWT en el historial | Abierto (aceptado) | `17e2118` |
| 24B: P22 dependía de la doble reserva | Resuelto | `PRUEBAS.md:306-313` |
| 24B: log ruidoso ante 409 | Abierto | 638 B por 409 |
| 18: codificación de la BD | Resuelto | Sin mojibake |
| 31: componentes duplicados | Abierto | DIS-05 |
| 31: Inter de Google | Resuelto | 0 peticiones |
| 31: registro con `alert()` | Abierto | DIS-09 |
| 31/34: AUD-DIS-05 y 09 parciales | Resuelto en los modales | DIS |
| 32: bienvenida sin próxima cita | Abierto | captura |
| 32: horas ocupadas no atenuadas | Abierto (decisión del usuario) | lista solo libres |
| 32/34: horas con segundos | Abierto | DIS-08 |
| 32: `WelcomeComponent.logout` sin uso | Abierto | Solo U24–U25 |
| 32: AUD-DIS-12 y 13 | Abierto | DIS-09 |
| 32: código muerto del paciente | Abierto | DES-10 |
| 32: datos de 2023 y Pendientes vencidas | Abierto | DIS-03, NEG-02 |
| 33: texto de Hibernate en errores | Abierto | SEG-05 |
| 33: AUTO_INCREMENT con U109 | Abierto, inocuo | LOG |
| 34: marco movido; CSS borrados | Resuelto | `shared/panel-layout/` |
| 34: dos marcos distintos | Resuelto | Un solo marco (DIS) |
| 35: `AdminDashboardComponent.logout` sin uso | Abierto | Solo U26–U27 |
| 35: Estado, Ubigeo y sexo como códigos | Abierto | DIS-07 |
| 35: gráficos con título repetido | Abierto | DIS-08 |
| 35: foco del modal de edición | Resuelto | DIS |
| 35: sin capturas "antes"; credenciales en E11 | No verificado | No se revisó |
| 36: Informes frente a Reportes | Abierto | DIS-08 |
| 36: CDN de Bootstrap y Font Awesome | Abierto | Dato nuevo: Font Awesome no se usa |
| 36: Pacientes del médico | Empeoró frente a lo descrito | Recorte sin scroll, y 3 listas más (DIS-02) |
| 36: pruebas de foco sin verificar contra el código viejo | No verificado | Exige compilar código anterior |
| 22: verificador de fichas con CRLF | Abierto | `bloques: 0, fallos: 0` |
| 22: base del PR #51; coautoría en P4 | No verificado | Externo |
| 23: conteos de pruebas en las fichas | No verificado | No se revisó |

No se incluyen las anotaciones de "fallo propio" ni las decisiones informativas (botón "Volver", `h2` a `h1`): no describen un defecto.

## 8. Cómo se ejecutó

| Auditor | Inicio – fin (date) | Con otros a la vez |
|---|---|---|
| Seguridad | 30-11 20:35:57 – 20:42:06 | Sí (primera ola) |
| Privacidad | 30-11 20:35:56 – 20:42:24 | Sí |
| Lógica | 30-11 20:35:57 – 20:43:00 | Sí |
| Despliegue | 30-11 20:36:12 – 20:43:05 | Sí |
| Diseño | 30-11 20:35:57 – 20:49:43 | Sí |
| Negocio | 30-11 20:52:25 – 20:56:36 | No |
| Rendimiento | 30-11 23:02:48 – 23:18:22 | No |
| Robustez | 30-11 23:20:56 – 23:34:28 | No |
| Carga | 30-11 23:37:00 – 01-12 00:02:39 | No |

- Los 9 se invocaron por su nombre (`.claude/agents/auditor-*.md`), con sus herramientas propias (sin Edit ni Write).
- **Interrupción:** rendimiento se lanzó a las 20:59 y se cortó por el límite de uso de la API (HTTP 429). Se retomó a las 23:02 desde cero: su carpeta estaba vacía y la BD intacta.
- **BD:** recargada con `DROP DATABASE` + `database/BDPostaMedica.sql` a las 20:34:32, 20:52:19, 20:59:16, 23:19:40, 23:36:50 y, al final, 00:03:57 del 01-12 (21 citas, 15 pacientes, 15 médicos, 1 administrador, 5 especialidades; 0 filas `AUD2`).
- **Servidores:** al empezar, 8080 y 4200 estaban libres. Backend (jar 1.2.0 copiado al scratchpad, PID 30628) y `ng serve` (PID 26696) detenidos con `taskkill` por PID tras comprobar su identidad; también el servidor de rendimiento (PID 31940, 4310). A las 00:06:01: 8080, 4200, 8099 y 4310 libres.
- **Anexos:** son los informes de los auditores. El único texto cambiado está en privacidad (nombres de personas reales ocultos); en 3 anexos se agregó una nota del orquestador al inicio, y en robustez dos líneas en blanco para que se vean las tablas.

## 9. Límites y no verificado

- **`npm audit` no se ejecutó.** La definición de `auditor-despliegue` lo permite, pero consulta el registro de npm y el usuario limitó la auditoría a localhost. **Las vulnerabilidades de dependencias quedan "no verificado contra base de CVE"** (en LB-9 eran 54 en el frontend, y las versiones no cambiaron).
- **Único acceso externo:** el orquestador hizo `git fetch` a GitHub antes de crear la rama, para comprobar que `develop` estaba al día. Según sus informes, los auditores no usaron la red (la de `ng build` no se monitoreó). El `./mvnw package` del orquestador terminó sin errores, pero no se registró si consultó la red.
- **No se ejecutó la regresión** (`mvn test`, pruebas de Angular, Playwright, P01–P28): no hubo cambios de código.
- No se probó: Vercel, MySQL en Linux, BD caída, lectores de pantalla reales, Firefox/Safari, acceso desde otro equipo de la red, ni SETUP en un equipo limpio.
- El alcance legal (Ley 29733) se señala como riesgo; no se verificó.
- La primera ola compartió BD: algunos totales variaron entre comandos; cada anexo lo indica.
- Los scripts y capturas están en el scratchpad de la sesión (temporal). Lo necesario para reproducir está en los anexos, aunque algunos comandos figuran por su nombre de script.
