# AUD2-PRI — Privacidad, Ley 29733 (v1.2.0)
> Nota del orquestador: único cambio sobre el informe del auditor: en PRI-02 se ocultaron los apellidos de personas reales (`[…]`), para no repetir aquí el problema que describe.

Ejecución: 2026-11-30 20:35:56 – 20:42:24 (`date`). Entorno: rama `audit/v1.2.0` (`6d4f1ab`), backend 1.2.0 en :8080, `ng serve` en :4200, MySQL local. Herramientas: Node `fetch`, Playwright/Chromium con los dominios externos interceptados y abortados (nada salió de localhost), `mysql` (solo SELECT). Scripts y salidas en `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/pri/` (`inv.cjs`, `din.cjs`, `casc.cjs`, `time.cjs`, `nav1.cjs`, `nav2.cjs` y sus `.txt`).

## Resumen
| ID | Título | Gravedad | Relación | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-PRI-01 | Un paciente se apropia de la cita de otro con `POST /api/cita` + `idCita` ajeno | Crítica | Nuevo; hueco de RFC-011 (la decisión D3 solo cubrió `idPaciente`) | `controller/CitaController.java:40-43`; `services/CitaService.java:47` | S | Sí: cualquiera que se registre puede hacerlo y el arreglo es pequeño |
| AUD2-PRI-02 | Capturas y texto de la entrega siguen mostrando como pacientes a personas públicas reales | Media | H-042 (cierre parcial) | `docs/entrega/PANTALLAS.md:53`; `docs/entrega/pantallas/16-admin-pacientes.png` | S | Sí: es material que el jurado puede abrir y contradice un hallazgo "Cerrado" |
| AUD2-PRI-03 | Los errores 500 devuelven SQL con DNI y los logs lo guardan; registro y login permiten saber si un DNI tiene cuenta | Media | AUD-PRI-09 (abierto), observación de la tarea 33; la medición por tiempo es nueva | `exception/GlobalExceptionHandler.java:30`; `registro.component.ts:115-116`; `autenticacion/AutenticadorPaciente.java` | M | No: no afecta la demostración y el arreglo toca pantalla y pruebas |
| AUD2-PRI-04 | El paciente recibe el DNI de los médicos, que es su usuario de login | Media | AUD-PRI-03 (resto) | `seguridad/WebSecurityConfig.java:84`; `controller/MedicoController.java:36,72` | M | No: sin la clave no da acceso; conviene RFC propia |
| AUD2-PRI-05 | El token sigue sirviendo después de cerrar sesión y de borrar la cuenta (hasta 2 h) | Media | Nuevo (RFC-011) | `seguridad/TokenUtils.java:26`; `core/services/auth.ts:17` | M | No: hay que haber copiado el token antes |
| AUD2-PRI-06 | Borrado físico en cascada y sin rastro de la historia clínica | Alta | AUD-PRI-07 | `services/PacienteService.java:42`; `database/BDPostaMedica.sql:136,150,172` | L | No como cambio; sí como cuidado: no pulsar "Eliminar" en la demostración |
| AUD2-PRI-07 | Registro sin información al titular ni consentimiento | Alta (solo en despliegue, riesgo legal) | AUD-PRI-06 | `registro.component.html:8-44` | S/M | No: requiere texto y decisión del negocio; preparar la respuesta para el jurado |
| AUD2-PRI-08 | Minimización por rol: el médico conserva los datos de contacto tras cancelar; el admin recibe nombre + especialidad y todos los motivos | Media | AUD-PRI-10 | `repository/CitaRepository.java:89`; `WebSecurityConfig.java:98` | M | No: es decisión de negocio |
| AUD2-PRI-09 | Sin trazabilidad de accesos a datos de salud | Media (solo en despliegue) | AUD-PRI-11 | `GlobalExceptionHandler.java:28` (único registro de errores generales) | L | No |
| AUD2-PRI-10 | Cada carga de página pide recursos a 2 dominios externos, sin `integrity` | Baja (Media en despliegue) | Observación de la tarea 36 | `frontend/src/index.html:12,13,18` | M | No por privacidad; comprobar que el equipo de la demostración tenga internet |

## Qué recibe cada rol por endpoint (token propio; `inv.cjs`)
Sin token: **401 en todos** los endpoints de datos (`/api/especialidad` es público por diseño). Ninguna respuesta trae `clave`.

| Endpoint (GET) | Paciente 1 | Médico 1 | Admin |
|---|---|---|---|
| `/api/paciente` | 403 | 403 | 15: dni, fecha nac., sexo, **telefono**, estado, ubigeo |
| `/api/paciente/codigo/{1}` · `/{4}` | 200 (propio) · 403 | 403 · 403 | 200 · 200 |
| `/api/medico`, `/conEspecialidad`, `/usuarios`, `/api/reportes/*` | 403 | 403 | 200 (resumen: paciente + especialidad + médico + fecha) |
| `/api/medico/codigo/{id}`, `/especialidad/{id}` | 200 con **dni**, cmp | 200 con **dni** | 200 |
| `/api/cita` · `/{14}` | 2, solo suyas · 403 | 4, solo suyas · 200 (es suya) | 21 con **motivo** (13 pacientes) |
| `/api/citas/medico/{1}…` · `/{2}…` (lista, `/pacientes`) | 403 · 403 | 200 · 403 | 403 · 403 |
| `/api/citas/medico/{id}/fecha/{f}` | solo `hora_cita, estado_cita` | entidad completa si es su id; ajeno 403 | 403 |
| `/api/historia_clinica` · `/{4}`; `/api/evolucion_clinica` · `/{8}` | solo lo suyo (1 / 3) · 403 | 403 | 403 |

## Recibido y mostrado por pantalla (`nav2.cjs`)
- **Paciente.** Registrar cita: recibe `dni` y `cmp` del médico, muestra solo el nombre (exceso, PRI-04). Mis citas: solo sus 2 citas, más `dni`/`cmp` del médico (exceso). Historial: 1 historia y 3 evoluciones propias (adecuado).
- **Médico.** Pacientes: 4 propios; el teléfono solo se usa en el modal. Citas pendientes/confirmadas/canceladas: adecuado.
- **Admin.** Pacientes: teléfono solo en el modal. Médicos y Gráficos: adecuado. Informes: nombre + especialidad (PRI-08).
- Inicios (`/welcome`, `/medico-dashboard`, `/admin/inicio`): no piden datos. El rediseño no agregó datos personales.

## Hallazgos
### AUD2-PRI-01 — Un paciente se apropia de la cita de otro
- Evidencia (`din.cjs`; dos pacientes creados por el auditor, médico 12; A=37, B=38):
```
A: POST /api/cita                        -> 200 {"idCita":56,"id_paciente":37,"motivo":"AUD2-PRI motivo de A",...}
B: GET /api/cita/56                      -> 403
B: POST /api/cita {"idCita":56,"id_paciente":38,...} -> 200 {"idCita":56,"id_paciente":38,"motivo":"AUD2-PRI sobrescrita por B"}
A: GET /api/cita/56 -> 403      A: GET /api/cita -> []
```
- Causa: `CitaController:42` solo compara el `id_paciente` **del cuerpo** con el token; `CitaService:47` hace `save(cita)` con el `idCita` recibido, y JPA actualiza la fila existente. Los ids son consecutivos.
- Impacto: con una cuenta creada en el registro público se sobrescriben citas y motivos de consulta ajenos, y la víctima deja de verlos. Altera datos de salud; no revela el motivo anterior (la respuesta devuelve lo enviado).
- Recomendación: `setIdCita(null)` al crear, igual que en `PacienteService:34`. Conviene revisar ahí `estado_cita`: un paciente creó su cita con `estado_cita:4` y recibió 200 (lo evalúa el auditor de lógica). Riesgo: en las pruebas no se vio ningún `POST /api/cita` con `idCita` en el cuerpo (búsqueda por texto, no exhaustiva).

### AUD2-PRI-02 — Personas reales en la documentación de entrega
- Evidencia: `grep -rlE "[4 apellidos]"` → `docs/auditoria/AUD-negocio.md`, `docs/entrega/PANTALLAS.md`. `PANTALLAS.md:53`: "los 4 pacientes que tienen citas con él ([dos nombres]…)". La imagen `16-admin-pacientes.png` (vista) muestra a 10 personas públicas con su código de estado de paciente (por ejemplo, 4 y 5).
- Causa: RFC-017 cambió los datos semilla, no las capturas del 2026-10-21. En la BD y en `BDPostaMedica.sql` los nombres ya son ficticios.
- Impacto: el material de entrega sigue asociando condición de paciente y estado a personas identificables.
- Recomendación: regenerar las capturas 14, 16, 17 y 18 de `docs/entrega/pantallas/` y las líneas afectadas. Las capturas de `docs/evidencias/lb3-medico-pacientes*.png` son de la misma fecha (no abiertas). El historial de Git las conserva. Sin riesgo para pruebas.

### AUD2-PRI-03 — SQL y DNI en errores y logs; DNI enumerable
- Evidencia: alta anónima con DNI repetido → `500 {"message":"could not execute statement [Duplicate entry '99900101' for key 'paciente.dni'] [insert into Paciente (apellidos,clave,dni,…`. En el log, 28 líneas con `Duplicate entry` + DNI (incluye las de otros auditores). `console.error` de `registro.component.ts:115` imprime el `HttpErrorResponse` con ese texto.
  Tiempo de `/login` con clave errónea (9 intentos, mediana): DNI con cuenta **73,3 ms**; sin cuenta **8–10 ms**.
- Causa: `GlobalExceptionHandler:30` devuelve `ex.getMessage()` y `:28` registra la excepción completa; BCrypt solo se ejecuta si el DNI existe. `show-sql=true` por defecto escribe las consultas sin valores (parámetros `?`).
- Impacto: cualquiera averigua si un DNI es paciente de la posta, sin sesión y sin límite de intentos.
- Recomendación: 409 con mensaje propio para DNI repetido y mensaje genérico en el resto; hash ficticio si el DNI no existe. **Ojo:** `registro.component.ts:116` depende de `500` + `'Duplicate entry'`; hay que cambiarlos juntos. La doble reserva (409) ya está limpia.

### AUD2-PRI-04 — DNI de los médicos a los pacientes
- Evidencia: paciente 1, `GET /api/medico/especialidad/2` → `n3{id_medico,nombres,apellidos,cmp,dni,id_especialidad}`.
- Causa: se devuelve la entidad `Medico`; solo `clave` está excluida (`WRITE_ONLY`).
- Impacto: el DNI es el usuario de `/login` (sin límite de intentos, AUD-SEG-06) y las pantallas no lo muestran.
- Recomendación: DTO público (id, nombres, apellidos, especialidad). Usan `/api/medico/codigo/1` `ClavesIntegracionTest:77`, `SeguridadApiIntegracionTest:123` y P03 (`bateria.cjs:133`): la salida registrada cambiaría.

### AUD2-PRI-05 — El token sobrevive al cierre de sesión y al borrado
- Evidencia: tras "Cerrar Sesión", con el token copiado antes: paciente `/api/historia_clinica` → 200 (1); médico `/pacientes` → 200 (4); admin `/api/paciente` → 200 (39). Paciente 37 borrado: su token en `/api/medico/codigo/2` → 200.
- Causa: JWT sin revocación; `validarToken` no comprueba que el usuario exista; `logout()` solo limpia `localStorage`.
- Impacto: un token robado o una cuenta dada de baja siguen activos hasta 2 h.
- Recomendación: verificar la existencia del usuario en el filtro o reducir la vigencia. Afecta las pruebas de integración de seguridad.

### AUD2-PRI-06 — Borrado en cascada
- Evidencia (con un paciente del auditor): historia y evolución 99001 → `DELETE /api/paciente/eliminar/37` → 200 → `SELECT count(*)`: paciente 0, historia 0, evolución 0. Reglas vivas: cita, historia y evolución en `CASCADE`. El paciente borró con 200 su cita en estado Atendida. Además, el admin no puede **leer** historias (403) pero sí **sobrescribirlas**: `POST /api/historia_clinica` con un id existente → 200 y `tipo_sangre`, `alergias` en `null`.
- Causa: `deleteById` + FK; las escrituras de historia hacen `save()` de la entidad recibida. Ya exige rol ADMIN (mejora respecto de AUD-PRI-07).
- Impacto: pérdida irreversible; plazo legal de conservación **no verificado**.
- Recomendación: baja lógica y quitar la cascada (RFC propia; afecta esquema y pruebas).

### AUD2-PRI-07 — Sin información ni consentimiento
- Evidencia: en `/registro`, `casillas 0 privacidad 0`; `grep consent|privacidad|29733` en `frontend/src` → vacío. No hay pantalla donde el paciente vea o corrija sus datos: `PUT /api/paciente/**` es solo ADMIN, y el del admin no guarda el teléfono (H-032). El registro sugiere como ejemplo un DNI de apariencia real (`7430****`, `registro.component.html:19`, presente desde el commit inicial; titular **no verificado**).
- Impacto: deber de informar y derechos ARCO sin soporte; el alcance legal exacto lo confirma un asesor.
- Recomendación: decide el negocio. El placeholder sí se puede cambiar por uno claramente ficticio (S).

### AUD2-PRI-08 — Minimización
- Evidencia: el médico 12 canceló la única cita de B → `/pacientes` sigue devolviendo al 38 con teléfono, DNI y ubigeo. Admin: `/api/reportes/resumen` con `pacienteNombre` + `especialidad`; `/api/cita` con `motivo` de 13 pacientes (ninguna pantalla del admin lo pide).
- Causa: `findPacientesDeMedico` no filtra por estado de la cita; `/api/cita` no reduce campos para el admin.
- Recomendación: excluir citas canceladas (confirmar la regla) y seudonimizar el informe. Riesgo: cambiaría la salida de las pruebas de informes.

### AUD2-PRI-09 — Sin trazabilidad
- Evidencia: 12 tablas, ninguna de auditoría; `general_log OFF`; en `src/main` solo hay `log` en `MigracionClaves` y `GlobalExceptionHandler`, más un `printStackTrace` en `AuthController:58`. El token ya permite saber quién pide, pero no se registra.
- Recomendación: bitácora de accesos (usuario, recurso, hora) a historia y evolución.

### AUD2-PRI-10 — Terceros
- Evidencia: las 17 cargas medidas (3 públicas + 4 paciente + 5 médico + 5 admin) dieron `{"cdn.jsdelivr.net":2,"cdnjs.cloudflare.com":1}`. Google Fonts: 0.
- Impacto: cada tercero recibe la IP; sin `integrity`, un JS de CDN alterado correría con acceso al token de `localStorage`.
- Recomendación: servirlos localmente, como se hizo con Inter.

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 |
|---|---|---|---|
| AUD-PRI-01 | Resuelto | Historia, evolución, cita y reportes sin token → 401; ajeno → 403 | — |
| AUD-PRI-02 | Resuelto | `userId=4` sin token → `/login-selection?sesion=expirada`, sin VIH; con token propio, solo su historia | — |
| AUD-PRI-03 | Parcial | Sin `clave` en ningún JSON; 15/15 pacientes y 15/15 médicos con `$2%`, administradores con `$2a$`; queda el DNI del médico | PRI-04 |
| AUD-PRI-04 | Resuelto | `/fecha/2023-09-20` como paciente → `{hora_cita,estado_cita}` | — |
| AUD-PRI-05 | Resuelto | Sin sesión, `/admin/*` → `/login-admin`; con `userType` falso entra al marco pero la API da 403 y no hay datos. `/medico` y `/gestion-pacientes-legacy` siguen sin guarda (H-035); la API da 401 | — |
| AUD-PRI-06 | Sigue abierto | 0 casillas, 0 textos | PRI-07 |
| AUD-PRI-07 | Parcial | Ahora exige ADMIN; la cascada se reprodujo | PRI-06 |
| AUD-PRI-08 | Resuelto | Login de los 3 roles: consola vacía. Quedan `console.log` sin datos personales (`registrar-cita:79`, `admin-reportes:49`) | PRI-03 (`console.error`) |
| AUD-PRI-09 | Sigue abierto | 500 con SQL y DNI; enumeración también por tiempo | PRI-03 |
| AUD-PRI-10 | Parcial | Médico 1 sobre médico 2 → 403; resto igual | PRI-08 |
| AUD-PRI-11 | Sigue abierto | Sin tabla ni log de accesos | PRI-09 |
| H-002 | Resuelto | Tras cerrar sesión en los 3 roles: localStorage `{}`, sessionStorage `{}`, 0 cookies; "Atrás" no muestra datos ni pide nada | PRI-05 |
| H-013 | Resuelto | Paciente: `/api/cita` n=2 y 1 solo paciente | — |
| H-042 | Parcial | BD y semilla ficticias; capturas y texto de entrega no | PRI-02 |
| H-043 | Resuelto | (1) sin `console.log` de login/registro; (2) el log ya tiene `ERROR … GlobalExceptionHandler` | PRI-03 |
| Obs. "médico sin historia clínica" | Sigue abierto (por diseño) | Médico → 403 en historia y evolución. No es exposición; es límite funcional | — |
| Obs. "Inter en Google Fonts" | Resuelto | 0 peticiones; `public/fonts/inter-latin*.woff2` | PRI-10 |

## Revisado sin hallazgos
- JWT: solo `sub`, `rol`, `iat`, `exp`; sin DNI ni nombre.
- Tras login: `token, userId, userName, userType`; sin DNI ni datos de salud; 0 cookies, 0 Cache Storage.
- Caché HTTP: `no-cache, no-store, max-age=0` en login, historia y especialidad.
- El interceptor envía el token solo a la API propia; `/v3/api-docs`, `/swagger-ui` y `/actuator` → 401 sin token, 404 con él.
- Log del backend: sin tokens, sin hashes, sin la clave usada en el registro.

## Datos creados en la BD
- Paciente 38 (`AUD2-PRI DOS`, DNI 99900102) y cita 56 (médico 12, 2026-12-28, Cancelada, motivo `AUD2-PRI sobrescrita por B`): **quedan**.
- Creados y ya borrados: paciente 37 (DNI 99900101), cita 58, historia 99001, evolución 99001.
- Tres altas rechazadas con 500 (avanzan el `AUTO_INCREMENT`).

## No verificado y limitaciones
- PRI-01 se probó solo con citas del auditor, no sobre citas semilla.
- Build de producción, comportamiento con los CDN disponibles (se abortaron) y alcance legal (Ley 29733, plazo de conservación): no verificados.
- Capturas abiertas: solo `16-admin-pacientes.png`; 14 se conoce por el texto, 17 y 18 por su fecha, anterior a RFC-017.
- Otros auditores crearon datos a la vez (pacientes 15 → 39, reportes 21 → 24 filas): los totales varían entre comandos.
- `git status -s` al final: sin cambios.
