# AUD2-LOG — Lógica y validaciones (v1.2.0)
Ejecución: 2026-11-30 20:35:57 – 20:43:00 (-0500, `date`). Entorno: rama `audit/v1.2.0`, backend 1.2.0 en 8080, `ng serve` en 4200, MySQL local. Herramientas: Node (fetch con token por rol), Playwright/Chromium sin interfaz, cliente mysql. Salidas completas en `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/log/*.out`.

## Resumen
Rutas abreviadas: BE = `backend/src/main/java/com/centro_valdiviezo/backend`, FE = `frontend/src/app/features`.

| ID | Título | Gravedad | Relación | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-LOG-01 | Un paciente se apropia de la cita de otro y la borra con `POST /api/cita` + `idCita` | Crítica | AUD-LOG-06; hueco de RFC-011 | BE/controller/CitaController.java:39-44; BE/services/CitaService.java:46-48 | S | Sí: es una línea, igual a la ya puesta en `PacienteService` |
| AUD2-LOG-02 | Una cita con hora nula o 25:00 tumba el resumen de Reportes; la de hora nula además vacía los horarios del médico ese día | Alta | H-037, AUD-LOG-02 | BE/controller/ReporteController.java:70-76; FE/paciente/registrar-cita/horarios-cita.ts:46 | S | Sí: basta una cita mala para que el administrador vea "No hay datos disponibles" |
| AUD2-LOG-03 | Se aceptan citas en fechas y horas imposibles, también desde la pantalla | Alta | AUD-LOG-01, 02, 04, 14; H-022; H-047 | CitaService.java:46-48; horarios-cita.ts:49-52; registrar-cita.component.ts:23,109-111 | M | Parcial: bloquear pasado y fin de semana es S; las reglas del servidor, después |
| AUD2-LOG-04 | El paciente fija el estado de su cita y borra Atendidas; los ingresos no son confiables | Alta | AUD-LOG-10, 11; H-024 | CitaService.java:46-48; CitaController.java:68-73; BE/repository/CitaRepository.java:21-26,52,58 | S (estado) / L (ingresos) | Sí, solo forzar el estado inicial en el servidor |
| AUD2-LOG-05 | Sin máquina de estados ni regla de vencimiento | Media | H-031, AUD-LOG-08, obs. 2023 | CitaService.java:114-128 | M | No: la pantalla solo ofrece Aceptar/Cancelar |
| AUD2-LOG-06 | Registrar Cita: hora conservada fuera de horario, dos avisos con doble clic, respuesta vieja pisa la lista, motivo sin límites | Media | H-047, AUD-LOG-03, 14 | registrar-cita.component.ts:55-75,109-141 | S | Sí: el doble clic y el cambio de médico son fáciles de repetir ante el jurado |
| AUD2-LOG-07 | El DNI es único solo por tabla | Media | AUD-LOG-07 | BE/services/PacienteService.java:31-39; BE/autenticacion/ (órdenes 1 a 3) | M | No: requiere coincidir DNI y clave |
| AUD2-LOG-08 | Alta y edición de paciente sin validar en el servidor; errores del usuario = 500; la clave de más de 72 bytes falla sin explicación | Media | AUD-LOG-01, 05; la clave larga es nueva | PacienteService.java:31-61; BE/exception/GlobalExceptionHandler.java:25-33 | M | No: el registro en pantalla filtra lo principal |
| AUD2-LOG-09 | El teléfono editado por el admin se pierde con aviso de éxito; el modal acepta nombre vacío y nacimiento futuro | Media | H-032, H-036, AUD-LOG-12 | PacienteService.java:50-61; FE/admin/pacientes/admin-pacientes.component.ts:63-80 | S | Sí: es visible si el jurado edita un paciente |
| AUD2-LOG-10 | `PUT /api/cita/{id}` borra lo no enviado; IDs inexistentes responden de forma incoherente | Media | AUD-LOG-09 | CitaService.java:56-67 | S | No: solo el admin por API |
| AUD2-LOG-11 | El estado del paciente no tiene efecto (Fallecido entra y reserva) | Media | AUD-LOG-16 | AutenticadorPaciente.java; CitaService.java:46-48 | S | No: decisión de negocio |
| AUD2-LOG-12 | Catálogos y mantenimiento del admin: sobrescritura, precio negativo, disponibilidad inválida, rol sin efecto, altas imposibles, búsquedas cruzadas | Baja | AUD-LOG-06, 13, 15, 17, 18; búsquedas y altas, nuevo | BE/controller/MedicoController.java:41-49; EspecialidadController.java:25,35-44; Disponibilidad_MedicoController.java:23; UsuarioController.java:30 | M | No: sin pantalla y solo admin |

### Matriz de validación (API directa)
| Input | Frontend | Backend | BD | Resultado |
|---|---|---|---|---|
| DNI paciente | 8 dígitos en registro; nada en edición | nada | CHAR(8) UNIQUE | `AB12CD34`, 7 dígitos, `""`, DNI de médico → 200; 9, nulo, duplicado → 500 |
| Nombres | `!nombres` | nada | VARCHAR(45) | `"   "` → 200 (también en pantalla); 46 → 500 |
| Nacimiento | 1900 a ayer | nada | DATE nulable | 2030, 1800, nulo → 200; 2026-02-30 → 500 |
| Sexo | select | nada | ENUM | "m" → 200 (responde "m", guarda "M"); "X" → 500 |
| Clave | compleja, sin tope | BCrypt ≤72 bytes | 255 | `"a"` y `""` → 200; 78 caracteres → 500 |
| Teléfono | ninguna | nada; no se copia al editar | VARCHAR(20) | texto → 200; 21 → 500 |
| Estado paciente | fijo 1 | nada | FK | 5 y nulo → 200; 999 → 500 |
| Fecha cita | `min` en UTC, no bloquea | nada | DATE | 0001, 2020, hoy ya pasado, sábado, 9999, nula → 200; 2027-02-30 → 500 |
| Hora cita | bloques de 20 min | nada | TIME | 10:07, 09:00:01, 03:00, 25:00, -01:00, nula → 200 |
| Médico cita | select | nada | FK nulable | nulo → 200; 9999 → 500 |
| `id_paciente` cita | sesión | token (RFC-011) | FK | ajeno → 403 |
| `estado_cita` al crear | 1 | nada | FK nulable | 3, 4, 5, nulo → 200; 99 → 500 |
| Motivo | `required` | nada | VARCHAR(255) | vacío, espacios, nulo → 200; 256 → 500 |
| Horario repetido | oculta ocupadas | 409 | UNIQUE con `slot_activo` | mismo horario → 409 (POST, PUT, ruta de estado) |

## Hallazgos
### AUD2-LOG-01 — Un paciente se apropia de la cita de otro
- Evidencia (2 pacientes propios; A=16, B=17):
```
V1 POST /api/cita (token de B) {"idCita":50,"id_paciente":17,...,"motivo":"AUD2-LOG tomada"} -> 200
   BD: 50 17 13 2027-04-05 15:20:00 AUD2-LOG tomada 1 1     (antes: paciente 16, 15:00)
V2 GET /api/cita/50 (token de A, dueño original) -> 403
V3 DELETE /api/cita/50 (token de B) -> 200 ; filas en BD: 0
```
- Causa: `crear` compara solo el `id_paciente` del **cuerpo** con el token y `crearCita` hace `save()` sin anular `idCita`; con un id existente `save()` actualiza. RFC-011 lo corrigió en `PacienteService.crearPaciente` y no aquí. Los ids son correlativos y el alta de paciente es pública.
- Impacto: cualquier cuenta común altera o elimina citas de terceros; la víctima deja de verla.
- Recomendación: `cita.setIdCita(null)` en `crearCita`. Riesgo bajo; agregar una prueba nueva. Los altas de médico, administrador y especialidad tienen el mismo patrón (M6, ES4), pero piden rol admin.

### AUD2-LOG-02 — Una cita con hora inválida tumba el resumen de Reportes
- Evidencia:
```
POST /api/cita {"fecha_cita":"2027-04-20","hora_cita":null} (paciente) -> 200
GET /api/reportes/resumen -> 500 "Cannot invoke \"Object.toString()\" because \"obj[4]\" is null"
Pantalla /admin/reportes: "Resumen (Últimas 5 citas por especialidad) ... No hay datos disponibles"
Registrar Cita (otro paciente, 04-20): 0 horas; "No hay horarios disponibles para esta fecha."; TypeError ... 'substring'
DELETE de esa cita -> /resumen 200 y 24 filas en la tabla
hora_cita "25:00:00" -> /resumen 500 "'25:00:00' is an invalid TIME value"
```
- Causa: el resumen convierte la hora sin comprobar nulo; `horarios-cita.ts:46` tampoco (H-037). `hora_cita` admite NULL y la UNIQUE no compara nulos (10 POST simultáneos con hora nula → diez 200).
- Impacto: un paciente deja al administrador sin resumen y a un médico sin horarios ese día. La pantalla oculta el error.
- Recomendación: rechazar hora/fecha/médico nulos al crear (400) y tolerar nulos en las dos lecturas. Revisar U72–U79 si se toca `horarios-cita.ts`.

### AUD2-LOG-03 — Fechas y horas imposibles
- Evidencia API: filas de la matriz. Solapamiento: 10:07 y 10:00 del mismo médico → 200 ambas; 09:00:00 y 09:00:01 → 200; mismo paciente a las 09:00 con médicos 13 y 14 → 200.
- Evidencia en pantalla:
```
UI1 (20:40 Lima) min=2026-12-01 rangeUnderflow=true; hoy ofrece 36: 08:00 a 19:40; confirmar 2026-11-30 08:00 -> 200 "Cita registrada con éxito"
UI2 2020-02-03 -> 36 horas -> 200 "Cita registrada con éxito"
UI6 sábado 2027-04-10 -> 36 horas;  UI6b domingo 2027-04-11 08:00 -> 200
UI5 médico con lunes 18:00–08:00 y 15:00–18:00 -> 36 horas 08:00–19:40 (horario por defecto; se ignora la 2.ª franja)
```
- Causa: no hay validación de negocio en `crearCita`; `minDate` usa `toISOString()` (UTC) y `isValid()` no lo comprueba; el horario por defecto es incondicional. La UNIQUE compara horas exactas, no intervalos.
- Impacto: citas en el pasado o sin médico disponible. Desde las 19:00 el calendario además deshabilita el día de hoy.
- Recomendación: en el servidor, fecha/hora futura, bloque de 20 min y dentro de la disponibilidad; en pantalla, fecha local y sin horario por defecto. Cambiar el horario por defecto afecta U76/U77 y exige RFC.

### AUD2-LOG-04 — Estado inicial, borrado e ingresos
- Evidencia:
```
POST /api/cita (paciente) {"fecha_cita":"2027-04-26","estado_cita":4,"id_medico":16} -> 200
dashboard: 1235.0 | tras cambiar el precio de la especialidad 100→500: 1635.0 | con precio -9000: -7865.0
DELETE por el paciente de esa Atendida -> 200 ; dashboard 1135.0
UI13c botón "Eliminar cita" en Atendida: Atendidas del paciente antes 1, después 0
Conteos: totalCitas 43; porEstado suma 41 (2 con estado NULL, JOIN interno)
ingresosMensuales incluye {"mesAno":"2027-04","total":70.0} (mes futuro)
V5 el paciente vuelve "Atendida" su propia cita con POST+idCita -> 200
```
- Causa: el estado lo manda el cliente; DELETE físico sin mirar el estado; los ingresos usan el precio **actual** de la especialidad **actual** del médico, sin filtro de fecha.
- Impacto: cifras del reporte alterables por un paciente; se pierden atenciones.
- Recomendación: forzar `estado_cita = 1` al crear (comprobar antes si P/E crean citas con otro estado) e impedir borrar Atendidas; guardar el precio en la cita queda para después (cambia el esquema).

### AUD2-LOG-05 — Sin máquina de estados
- Evidencia: sobre una cita de **2027**: Cancelada→Confirmada→Atendida→Pendiente→Reprogramada→Atendida→Cancelada→`atendida`→`PENDIENTE`, todas 200. `Aprobada`, nulo y vacío → 400; médico ajeno → 404. Datos base: citas 6 y 8 Pendientes y 2 Confirmada, todas de julio de 2023; en Mis citas del paciente 1 se ve `2023-07-06 - 09:00:00 Pendiente`. "Mis citas" muestra Reprogramada y estado nulo como "Desconocido".
- Causa: `cambiarEstadoDeCitaDeMedico` no mira el estado actual ni la fecha; la colación no distingue mayúsculas.
- Recomendación: tabla de transiciones + regla de fecha en el RFC de H-031. Cambia U46 (caracterización): decide el usuario.

### AUD2-LOG-06 — Formulario Registrar Cita
- Evidencia:
```
UI3 hora 10:00 conservada al pasar al 04-13 (ocupada): botón activo → 409 "Ese horario ya fue reservado..." y hora "Sin elegir"
UI4 19:20 elegida con médico 15 → médico 16 (ofrece 10:07–11:27): resumen 19:20, botón activo → 200 guardada 19:20
UI8 doble clic: diálogos ["Cita registrada con éxito","Ese horario ya fue reservado. Elija otra hora."]  (200 y 409)
UI9 fecha 04-16: 10:00 ofrecida=true; al llegar la respuesta atrasada de 04-13 → false
UI7 motivo "   " → botón habilitado;  UI7b 269 caracteres → 500, "Error al registrar cita"
```
- Causa: `cargarHorarios`/`cargarMedicos` no limpian `hora_cita` ni cancelan la petición anterior; sin bandera de envío; sin `maxlength`/`trim`.
- Impacto: RFC-012 ya evita el duplicado, pero se guarda fuera del horario del médico y el paciente recibe dos avisos contradictorios.
- Recomendación: RFC-018 tal como está registrado (sigue "Registrado").

### AUD2-LOG-07 — DNI único solo por tabla
- Evidencia: médico propio (DNI 78129001) → `login: medico`; alta pública de paciente con su DNI y clave → `login: paciente`. DNI de los médicos 14 (pantalla de registro) y 15 (API) → alta aceptada; con clave distinta el médico 15 sigue entrando. Médico con el DNI del paciente 1 → 200.
- Causa: UNIQUE por tabla y primer autenticador que coincide.
- Recomendación: comprobar el DNI en las tres tablas al crear, o enviar el rol en `/login`.

### AUD2-LOG-08 — Alta de paciente y errores
- Evidencia: matriz; con DNI `""` o `7812003` el login devuelve 200 paciente. `clave` de 78 caracteres → `500 "password cannot be more than 72 bytes"`; en pantalla (80 caracteres, válida para el formulario) → "Error al registrar. Por favor intente nuevamente." (RFC-010 no lo previó). Igual con nombre de 46 y teléfono de 25. `GET /api/citas/medico/13/fecha/abc` → 500 con el SELECT completo; JSON mal tipado → 500. El aviso "El DNI ya está registrado" depende del texto `Duplicate entry` (registro.component.ts:116).
- Recomendación: Bean Validation → 400 y 409 para DNI duplicado; cambiar a la vez el frontend. `maxlength` en el formulario como alivio S.

### AUD2-LOG-09 — Edición de paciente por el admin
- Evidencia: `UI12 "Paciente actualizado correctamente"`; BD: `999 2031-01-01` (se escribió teléfono 955444333 y nacimiento 2031). `UI12b` nombre vacío → mismo aviso, BD `[]`; al entrar, `userName=null`, saludo "Hola, paciente" (H-036).
- Causa: `actualizarPaciente` no copia `telefono`; `ngSubmit` no comprueba validez.
- Recomendación: copiar `telefono` (una línea) y deshabilitar Guardar si el formulario es inválido.

### AUD2-LOG-10 — PUT de cita e IDs inexistentes
- Evidencia: `PUT /api/cita/28 {"motivo":"AUD2-LOG parcial"}` → 200, BD `28 NULL NULL NULL NULL AUD2-LOG parcial NULL 1`. Inexistentes: cita GET/PUT/DELETE → 200 vacío; médico PUT 500 "No value present", DELETE 204, GET 200 `null`; paciente PUT 500, DELETE 404; especialidad e historia PUT 200 vacío.
- Recomendación: 404 uniforme y validar el cuerpo completo.

### AUD2-LOG-11 — Estado del paciente sin efecto
- Evidencia: alta pública con estado 5 → 200; login 200 con token; POST de cita → 200.
- Recomendación: forzar estado 1 en el alta; el resto lo define el negocio.

### AUD2-LOG-12 — Mantenimiento y catálogos (solo admin)
- Evidencia: médico y especialidad con id existente → sobrescritos. Especialidad sin id → 500 "must be manually assigned", igual que `POST /api/historia_clinica`, `/api/cie` y `/api/ubigeo` (sin enviar id). Precio -75 y nombre `""` → 200; PUT no cambia el precio (BD -1.00). Disponibilidad "Funday", "Miercoles", 18:00→08:00, 10:07, sin médico → 200. Admin con rol RECEPCION → entra como administrador y lista pacientes. **Nuevo:** `/api/medico/apellidos/Santos` → `[]` y `/nombres/Jorge` → `[]`, aunque existe Jorge / Santos Ruiz: MedicoController.java:41-49 llama a los servicios invertidos. Médico sin especialidad no sale en `conEspecialidad` (17 de 19).
- Recomendación: después de la exposición; las búsquedas cruzadas son S.

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 |
|---|---|---|---|
| AUD-LOG-01 | Sigue abierto | Matriz; ninguna anotación de validación en los modelos leídos (Cita, Paciente, Medico, Especialidad, Disponibilidad) | 03, 08 |
| AUD-LOG-02 | Parcial | `id_paciente` ajeno → 403 (RFC-011); el resto → 200 | 02, 03 |
| AUD-LOG-03 | Parcial | Ocupada → 409; fuera de horario (UI4) → 200 | 06 |
| AUD-LOG-04 | Parcial | Exacta → 409; 10:07/10:00 y doble consultorio → 200 | 03 |
| AUD-LOG-05 | Parcial | 409 sin SQL; los demás 500 con SQL | 08 |
| AUD-LOG-06 | Parcial | Paciente: `idPaciente:1` → crea el 34 (resuelto). Cita explotable por paciente; médico y especialidad (admin) sobrescriben | 01, 12 |
| AUD-LOG-07 | Sigue abierto | login medico → paciente | 07 |
| AUD-LOG-08 | Sigue abierto | E0–E11 | 05 |
| AUD-LOG-09 | Parcial | PUT paciente → 403 (solo admin); borra campos igual | 10 |
| AUD-LOG-10 | Sigue abierto | Dashboard 1635 / -7865 | 04 |
| AUD-LOG-11 | Sigue abierto (solo citas propias, salvo AUD2-LOG-01) | UI13c | 04 |
| AUD-LOG-12 | Sigue abierto | UI12 | 09 |
| AUD-LOG-13 | Sigue abierto (solo admin) | DI1–DI7, UI5 | 12, 03 |
| AUD-LOG-14 | Sigue abierto | UI1, UI2, UI7 | 03, 06 |
| AUD-LOG-15 | Sigue abierto (solo admin) | ES1–ES5 | 12 |
| AUD-LOG-16 | Sigue abierto | R18, C25 | 11 |
| AUD-LOG-17 | Sigue abierto; alta ya solo para admin | US1–US2 | 12 |
| AUD-LOG-18 | Sigue abierto | "m"→"M" en BD | 12 |
| H-005 | Resuelto | resumenMedico → 200 y coincide con `GROUP BY` (3 por especialidad); con médico sin especialidad incluye `null:1`; paciente 403, sin token 401 | — |
| H-018 | Resuelto | Regla en `horarios-cita.ts`; el componente delega (registrar-cita.component.ts:83) | — |
| H-022 | Sigue abierto | Sábado y domingo 36 horas; domingo guardado | 03 |
| H-023 | Parcial | Sin "Aprobada"; números en ReporteController.java:35-36, CitaRepository.java:25, mis-citas.component.ts:65-78, registrar-cita.component.ts:120, horarios-cita.ts:36 | 04, 05 |
| H-031 | Sigue abierto | E0–E11 | 05 |
| H-032 | Sigue abierto, ahora probado en pantalla | UI12 | 09 |
| H-036 | Sigue abierto, ahora probado en pantalla | `userName=null`, "Hola, paciente" | 09 |
| H-037 | Sigue abierto; impacto mayor (Reportes) | UI10, UI11 | 02 |
| H-047 | Parcial: (1) doble clic ya no duplica, da dos avisos; (2) y (3) abiertos | UI1–UI8 | 06 |
| Obs. datos de 2023 / Pendientes vencidas | Sigue abierto | 2 Pendientes + 1 Confirmada de 2023 | 05 |
| Obs. AUTO_INCREMENT de `medico` | Sigue abierto, inocuo | Médicos creados: 16, 19, 20 (17 y 18 consumidos por dos INSERT rechazados); no ejecuté U109 | — |
| Obs. P22 | Resuelto | `docs/PRUEBAS.md:306-313`: P22 crea su propia cita; el 409 se mantiene | — |

## Revisado sin hallazgos
- RFC-012: 30 POST simultáneos → 1×200 y 29×409, 1 fila; "9:00" = "09:00:00" → 409; PUT a horario ocupado → 409; reactivar una Cancelada en horario ocupado, por PUT y por ruta del médico → 409; cancelada libera. Reprogramada sigue ocupando por decisión registrada (RFC-012:129).
- RFC-020 (resumenMedico). Conteos e ingresos coinciden con SQL (1205.00).
- Propiedad: `id_paciente` ajeno 403, cita de otro médico 404, PUT de cita por paciente 403.
- `/registro`: nacimiento futuro y DNI duplicado avisan bien.

## Datos creados en la BD
21 pacientes (apellidos "Prueba", ids 16–51 no contiguos), 3 médicos (16, 19, 20), 2 administradores (2, 3), especialidades 901–903, disponibilidades 76–82, estado de cita 6 y unas 45 citas con médicos 13, 14, 15 y 16. **Todo eliminado** (20:42): 0 filas `AUD2-LOG%`; base intacta (21 citas, 15 pacientes, 15 médicos). Queda avanzado el AUTO_INCREMENT. Entre 20:38 y 20:41 `/api/reportes/resumen` respondió 500 por momentos debido a mis citas.

## No verificado y limitaciones
- No ejecuté `mvn test` ni las pruebas de Angular/E2E (servidores y BD compartidos).
- Los totales del dashboard incluyen datos de otros auditores (AUD2-SEG, AUD2-PRI); las diferencias antes/después se midieron en segundos consecutivos.
- Solo Chromium; la fecha pasada se puso con `fill`, no con teclado real ni con el selector.
- No probé borrar especialidades o médicos con registros relacionados de la base (serían datos ajenos).
- Repositorio limpio al terminar (`git status -s` vacío).
