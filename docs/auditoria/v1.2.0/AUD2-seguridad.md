# AUD2-SEG — Seguridad (v1.2.0)
Ejecución: 2026-11-30 20:35:57 – 20:42:06 (`date`, -05:00). Entorno y herramientas: backend 1.2.0 en :8080, `ng serve` en :4200, MySQL local; Node `fetch`, `curl`, Playwright (CDN bloqueada; solo localhost), `git log`. Scripts en `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/seg/` (`matriz.mjs`, `idor.mjs`, `jwt.mjs`, `brute.mjs`, `ui.cjs`, `resto.mjs`). `BE` = `backend/src/main/java/com/centro_valdiviezo/backend`.

## Resumen
| ID | Título | Gravedad | Relación | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-SEG-01 | Un paciente se apropia de la cita de otro (y la borra) enviando `idCita` en `POST /api/cita` | Crítica | Nuevo (variante de AUD-SEG-02/04; hueco de RFC-011) | `BE/controller/CitaController.java:40-43`, `BE/services/CitaService.java:46-47` | S | Sí: un registro público alcanza cualquier cita y el arreglo es mínimo |
| AUD2-SEG-02 | El paciente fija `estado_cita`: crea citas "Atendida" (suma ingresos) y reactiva una cancelada por el médico | Alta | Nuevo (AUD-SEG-04) | mismas líneas | S | Sí: mismo método que SEG-01 |
| AUD2-SEG-03 | `/login` sin límite de intentos, claves triviales aceptadas y 31 de 31 cuentas semilla con la clave de prueba, publicada | Alta (solo en despliegue) | AUD-SEG-06, observación "sin límite" | `BE/controller/AuthController.java:32-63`, `BE/services/PacienteService.java:31-39`, `database/BDPostaMedica.sql:222-257` | M | No: es demo local; basta no usar una red compartida (8080 escucha en 0.0.0.0) |
| AUD2-SEG-04 | Enumeración de DNI por tiempo en `/login` (regresión de RFC-010) y por el error del registro | Media | Nuevo (AUD-SEG-06 lo daba por no vulnerable) | `BE/autenticacion/Autenticador*.java:32`, `BE/exception/GlobalExceptionHandler.java:30` | S–M | No: requiere un atacante activo |
| AUD2-SEG-05 | Errores 500 devuelven SQL, columnas y restricciones, también sin sesión | Media | AUD-SEG-07, observación "texto de Hibernate" | `BE/exception/GlobalExceptionHandler.java:30`, `BE/controller/AuthController.java:60` | S | Sí, si hay tiempo: se ve en la pestaña Red; si no, queda documentado |
| AUD2-SEG-06 | El token sigue valiendo tras cerrar sesión o tras borrar al usuario (hasta 2 h) | Media | Nuevo (observación "token en localStorage") | `BE/seguridad/TokenUtils.java:54`, `JWTAuthorizationFilter.java:35` | M | No: requiere tener el token |
| AUD2-SEG-07 | Configuración residual: secretos viejos en Git, sin CSP ni HSTS, script de CDN sin SRI, `show-sql`, rutas legacy sin guarda, HEAD fuera de la matriz | Baja (solo en despliegue, en parte) | AUD-SEG-08/09, H-006, H-025 | ver detalle | S cada uno | No: sin efecto en la demo |
| AUD2-SEG-08 | *Mass assignment* residual del admin en `/usuarios/nuevo` y `/api/medico/crear` | Baja | AUD-SEG-04 residual | `BE/services/UsuarioService.java:21-27`, `MedicoService.java:34-39` | S | No: solo admin |

## Hallazgos

### AUD2-SEG-01 — Apropiación de citas ajenas por `idCita` en el cuerpo
- Evidencia (`node idor.mjs`, 20:38; dos pacientes creados por el registro público: A=35, B=36):
```
1 B reserva                  -> 200 {"idCita":55,"id_paciente":36,...,"motivo":"AUD2-SEG cita de B"}
2 A GET /api/cita/55         -> 403
3 A DELETE /api/cita/55      -> 403
4 A POST con id_paciente de B-> 403
5 A PUT /api/cita/55         -> 403
6 A POST /api/cita {idCita:55,id_paciente:35,...} -> 200 {"idCita":55,"id_paciente":35,"motivo":"AUD2-SEG sobrescrita por A"}
7 B GET /api/cita/55         -> 403
8 B GET /api/cita            -> []
10 A DELETE /api/cita/55     -> 200
11 admin GET /api/cita/55    -> 200 (vacío: ya no existe)
```
- Causa: `CitaController.crear` solo compara `id_paciente` con el token (`CitaController.java:40-43`) y `CitaService.crearCita` hace `save(cita)` sin anular `idCita` (`CitaService.java:46-47`). `save()` con un id existente es un UPDATE. Es el mismo defecto que RFC-011 (D3) corrigió solo en `PacienteService.crearPaciente`. Ni `SeguridadApiIntegracionTest` ni P28 prueban un `idCita` ajeno en el cuerpo.
- Impacto: cualquiera que se registre (registro público) puede quitar, reescribir o borrar **toda** cita, incluidas las ya atendidas. Los ids son correlativos. La víctima solo ve que su cita desapareció y no queda rastro. No filtra los datos de la víctima, pero sí altera datos de salud.
- Recomendación: `cita.setIdCita(null)` en `crearCita` (o un DTO de alta sin id), más una prueba nueva en la línea de U94. Riesgo de pruebas bajo: ninguna pantalla envía `idCita` (`registrar-cita.component.ts`). Comprobar `CitaServiceCrudTest`.

### AUD2-SEG-02 — El paciente decide el estado de su cita
- Evidencia (`idor.mjs`):
```
12 A POST /api/cita {...,"fecha_cita":"2027-03-02","estado_cita":4} -> 200 (Atendida, futura)
13 admin GET /api/reportes/ingresosMensuales -> ...{"mesAno":"2027-03","total":80.0}
14 médico 11 cancela la cita 57 -> 200 "Cancelada"
15 A POST {idCita:57,"id_medico":12,"hora_cita":"10:00:00","estado_cita":2} -> 200 (Confirmada, con otro médico)
```
  Los 80.00 son el precio de Cardiología del médico 11. Era la única cita Atendida de ese mes: después del paso 15 la cuenta en la BD es 0.
- Causa: la entidad `Cita` se enlaza entera y `estado_cita` no se fuerza a Pendiente. `registrar-cita` lo fija en 1 solo en el cliente.
- Impacto: ingresos y gráficos falsificables por cualquier paciente; se anula la decisión del médico.
- Recomendación: fijar el estado Pendiente en el servidor al crear. **Riesgo:** las E2E, P13, P22 o U que creen citas con otro `estado_cita` cambiarían (no revisadas una por una); lo decide el usuario.

### AUD2-SEG-03 — Fuerza bruta y claves débiles
- Evidencia (`brute.mjs`): `30 fallos {"401":30} 70 ms c/u; luego correcta 200` (sin bloqueo ni retardo creciente). Registro con clave de 1 carácter → 200. Clave `""` → 200, y el login con `""` → 200. Clave de 80 caracteres → `500 "password cannot be more than 72 bytes"`. `cuentas semilla que entran con la clave de prueba 31 de 31` (incluye al admin). La clave está en `README.md` y `docs/PRUEBAS.md`. `netstat`: 8080 en `0.0.0.0` (firewall no verificado).
- Causa: `AuthController` no cuenta intentos y `PacienteService.crearPaciente` no valida la clave. Los hashes semilla del SQL son BCrypt, pero de la misma clave de 6 dígitos.
- Impacto: en un despliegue con la semilla, el admin entra al primer intento. En la exposición, solo si alguien llega al puerto por la misma Wi-Fi.
- Recomendación: bloqueo temporal por DNI/IP y mínimo de clave en el servidor; en despliegue, no cargar la semilla o cambiar las claves. Riesgo: P05–P10 y las E2E usan la clave de prueba; un mínimo de 6 no las afecta.

### AUD2-SEG-04 — Enumeración de DNI
- Evidencia (12 intentos intercalados por DNI, todos `401`, 34 caracteres):
```
paciente 12345678   mediana 132.3 ms (min 130.4)   <- ese DNI existía además como médico AUD2-LOG: 2 BCrypt
medico 10000012     mediana  69.3 ms (min 68.3)
admin 87654321      mediana  69.1 ms (min 67.8)
inexistentes (3)    mediana 7.2–7.5 ms (max 9.9)
```
  Los rangos no se solapan: basta 1 petición por DNI. Por el registro y **sin dejar cuenta** (con `id_ubigeo:999999`): DNI existente → `Duplicate entry '23456789' for key 'paciente.dni'`; inexistente → `foreign key constraint fails`. Además, cualquier paciente recibe el DNI (usuario de login) de los médicos: `GET /api/medico/codigo/11` → `"dni":"10000011"`.
- Causa: cada autenticador ejecuta `matches` solo si el DNI existe (`Autenticador*.java:32`). Antes de RFC-010 (texto plano) los tiempos eran iguales (AUD-SEG-06): **regresión** de RFC-010.
- Impacto: saber si una persona es paciente de la posta (dato de salud indirecto) y acotar la fuerza bruta de SEG-03.
- Recomendación: comparar contra un hash ficticio cuando no se encuentra el DNI; mensaje neutro en el registro (SEG-05); DTO de médico sin DNI para pacientes. Riesgo: los tests de autenticadores que verifiquen que no se llama a `matches`.

### AUD2-SEG-05 — Fuga de Hibernate/SQL
- Evidencia: `POST /api/paciente/crear` **sin token** con DNI repetido → `500 {"message":"could not execute statement [Duplicate entry '91200001' for key 'paciente.dni'] [insert into Paciente (apellidos,clave,dni,...) values (?,...)]...`. Como paciente: médico inexistente → `foreign key constraint fails (posta_medica_valdiviezo.cita, CONSTRAINT cita_ibfk_3...`; `GET /api/citas/medico/11/fecha/2027' OR '1'='1` → `JDBC exception executing SQL [select c1_0.idCita,...`. `POST /login` con `{` → `500 JSON parse error`; `GET /api/cita/abc` → `500 Failed to convert value...`.
- Causa: `handleRuntimeException` copia `ex.getMessage()` y convierte errores 4xx en 500. RFC-012 solo separó el 409.
- Impacto: revela esquema y columnas; habilita la enumeración de SEG-04.
- Recomendación: mensaje genérico y detalle solo en el log; 400/409 para formato y duplicados. Riesgo: `GlobalExceptionHandlerTest` fija el comportamiento actual (requiere autorización).

### AUD2-SEG-06 — Sin revocación
- Evidencia (`jwt.mjs`): tras "salir", el mismo token → `GET /api/cita` 200 (no hay endpoint de logout; el cierre solo hace `localStorage.clear()`). Paciente borrado por el admin: login 401, pero su token → `GET /api/medico/codigo/11` 200. Médico borrado: login 401, su token → `GET /api/citas/medico/21/pacientes` **200**.
- Causa: `validarToken` no consulta la BD y no hay lista de revocados. El token está en `localStorage` (`login-comun.ts:59`).
- Impacto: un médico dado de baja conserva hasta 2 h de acceso. La API de baja rechaza por FK al que tiene citas, así que hoy es acotado.
- Recomendación: comprobar la existencia del usuario en el filtro o acortar la validez.

### AUD2-SEG-07 — Configuración residual
- Historial de Git: secreto JWT viejo (32 caracteres, `17e2118`) presente pero **rechazado** (token de admin firmado con él → 401). También queda un **segundo literal** de `spring.datasource.password` (5 caracteres, enmascarado `a***n`, agregado en `17e2118` y quitado en `1a5df63`) que RFC-009 no purgó; es distinto de la clave actual.
- Cabeceras: 8080 da `nosniff`, `X-Frame-Options: DENY` y `no-store`, sin CSP ni HSTS (HSTS es esperable solo con HTTPS); 4200 no da ninguna y `frontend/vercel.json` no define `headers`.
- `frontend/src/index.html:12,13,18`: CSS y JS de CDN sin `integrity`; un CDN alterado leería el token.
- `show-sql` activo por defecto (`application.properties`).
- `app.routes.ts:39,45`: `/medico` y `/gestion-pacientes-legacy` sin `rolGuard`. Un paciente abre la pantalla de gestión (la API le niega los listados con 403); sin sesión → `/login-selection?sesion=expirada`.
- `HEAD /api/cita/porEstado` → 200 para paciente y médico (GET → 403): las reglas de lectura son solo para `GET`. Sin cuerpo ni `Content-Length`, no filtra.
- `MigracionClaves.java:74`: una clave en texto plano de más de 72 bytes haría fallar `encode` al arrancar (hecho de código + el 500 de SEG-03; arranque no probado).
- Recomendación: CSP/HSTS en `vercel.json`, SRI o Bootstrap local, `SHOW_SQL=false`; purga opcional del literal.

### AUD2-SEG-08 — Residual admin
- Evidencia (`resto.mjs`): `POST /usuarios/nuevo {"id":4,...}` → 200, mismo id; login clave vieja/nueva → `401 / 200`. Igual con `POST /api/medico/crear {"id_medico":22}` → `401 / 200`.
- Causa: `save()` sin anular el id. Impacto: un admin cambia la clave de otro sin traza. Recomendación: anular el id en el alta, como en paciente.

## Matriz RFC-011 comprobada
Se pidieron 85 combinaciones método+ruta (74 de la matriz y 11 de evasión) × {sin token, paciente, médico 11, admin 1}; 363 peticiones (sin el DELETE real de la cita 1 por el admin). Para las escrituras se usó id 999999 o JSON inválido (500 = pasó la autorización).

| Grupo | Sin token | Paciente | Médico | Admin |
|---|---|---|---|---|
| `GET /api/cita`; `/{id}` ajena | 401 | propias; 403 | propias; 403 | todas |
| `POST /api/cita`; `id_paciente` ajeno | 401 | 200; 403 (**`idCita` ajeno: 200**, SEG-01) | 403 | 403 |
| `PUT /api/cita/{id}`; `DELETE` ajena | 401 | 403; 403 | 403; 403 | pasa |
| `/api/citas/medico/{propio}`; `{ajeno}` | 401 | 403 | 200; 403 | 403 |
| `/fecha/{f}` | 401 | 200 (reducido por DTO) | propio 200; ajeno 403 | 403 |
| Historia/evolución GET; ajena | 401 | propia; 403 | 403 | 403 |
| Historia/evolución y 6 catálogos: POST/PUT/DELETE | 401 | 403 | 403 | pasa |
| Catálogos GET, `medico/codigo`, `medico/especialidad` | 401 (especialidad 200) | 200 | 200 | 200 |
| `medico` (resto), `paciente` (resto), `reportes`, `usuarios` | 401 | 403 | 403 | pasa |
| `paciente/codigo/{propio}`; `{ajeno}` | 401 | 200; 403 | 403 | 200 |

74 de 74 filas GET/POST/PUT/DELETE coinciden con la RFC. Evasiones: barra final, `//`, `;x=1`, mayúsculas, `%70`, `/codigo/01` → ninguna da datos. Única diferencia real: HEAD (SEG-07).

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 |
|---|---|---|---|
| AUD-SEG-01 / H-016 | Resuelto | Matriz: 401 sin token en todo lo no público | — |
| AUD-SEG-02 | Parcial | GET/PUT/DELETE ajenos 403, pero `POST` con `idCita` ajeno → 200 | 01 |
| AUD-SEG-03 | Resuelto | `POST /usuarios/nuevo` → 401/403/403; solo admin | — |
| AUD-SEG-04 y observación "residual" | Parcial | Alta de paciente corregida (código `PacienteService:31-39`; no repetida en vivo); sigue en usuarios y médico (admin) y en **cita (paciente)** | 01, 02, 08 |
| AUD-SEG-05 / H-007 | Resuelto | BD: 39/39 pacientes BCrypt; `/usuarios`, `/api/paciente` y `/api/medico` como admin no contienen `"clave"`; semilla con hash | 03 (débiles) |
| AUD-SEG-06 y "sin límite en /login" | Sigue abierto; la enumeración **empeoró** | 30×401 y luego 200; 69–132 ms frente a 7 ms | 03, 04 |
| AUD-SEG-07 y "texto de Hibernate" | Sigue abierto | 500 con INSERT y restricción, sin token | 05 |
| AUD-SEG-08 / H-025 y "secreto viejo en historial" | Resuelto en código; historial abierto (aceptado) | Firmado con el viejo → 401; `JWT_SECRET` actual: 0 en HEAD y 0 en la historia | 07 |
| AUD-SEG-09 | Parcial | NoOp eliminado, CORS correcto; siguen sin CSP/HSTS y `show-sql` | 07 |
| H-001 | Resuelto | UI: `99999999` + clave de prueba → `/login-paciente`, localStorage vacío | — |
| H-006 | Parcial | Clave actual: 0 en HEAD e historia; queda otro literal en `17e2118` | 07 |
| H-026 | Resuelto | `find backend -name prueba.java` → vacío | — |
| H-028 | Resuelto | UI: médico y admin en `/login-paciente` → no entran, localStorage vacío | — |
| H-048 | Resuelto | `grep NoOp` en main → solo comentarios (el de `PasswordConfig.java:10` quedó desactualizado) | — |
| "Token en localStorage" | Sigue abierto (aceptado) | Claves tras login: `token,userId,userName,userType` | 06, 07 |

## Revisado sin hallazgos
- JWT: `alg none`/`None`, con y sin firma, rol y `sub` manipulados, firma alterada, secreto viejo, secreto de pruebas, clave débil, basura, vencido hace 1 s → todos 401. Firma HS512, `exp-iat`=7200. DNI repetido entre tablas: no cambia de rol sin la clave.
- XSS: nombre, apellido y motivo con `<img onerror>`/`<script>` en 11 pantallas rediseñadas (paciente, médico, admin): 0 diálogos, 0 nodos inyectados; texto escapado. Sin `innerHTML`/`bypassSecurity*` fuera de specs.
- CORS: ajeno, `null`, `localhost:4200.evil.com`, `https://localhost:4200` → 403; solo `http://localhost:4200`.
- SQLi: parámetros enlazados; payload en login → 401, en fecha → error de tipo, sin evasión.
- `MigracionClaves`: log de arranque `0/0/0 convertidos` (idempotente); sin claves, hashes ni tokens en `backend.log`.
- `userType` falsificado sin token → `/login-selection?sesion=expirada`. `/actuator` no expuesto. Sin JWT, `.env` ni llaves en el historial.

## Datos creados en la BD
- Paciente 35, 36, 43 (clave vacía), 44 (XSS): DNI 91200001, 91200002, 91200005, 91200006. El 91200003 se creó y borró (creado por mí).
- Médico 22 (DNI 91200011); el 21 (91200010) se creó y borró (creado por mí).
- Administrador 4 (DNI 91200020).
- Cita 57 y 65 (médicos 12 y 11, marzo 2027); la 55 se creó y borró (era la de B). Ningún dato ajeno modificado.

## No verificado y limitaciones
- El token vencido se firmó como P28 (`e2e/bateria/bateria.cjs:348`), con `JWT_SECRET` del entorno y solo en memoria; nunca se imprimió.
- No verificado: acceso desde otro equipo de la red, arranque con clave plana >72 bytes, despliegue en Vercel, fijación de un id ya usado tras borrar un usuario.
- El médico `AUD2-LOG` con DNI 12345678 (otro auditor) infló el tiempo del paciente 1; la conclusión se apoya en los otros dos DNI.
- `git status -s` vacío al terminar. No arranqué ni detuve servidores.
