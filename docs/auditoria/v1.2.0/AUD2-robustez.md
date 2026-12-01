# AUD2-ROB — Robustez (v1.2.0)
Ejecución: 2026-11-30 23:20:56 – 23:34:28 (`date`). Entorno: backend 1.2.0 (PID 30628), `ng serve` (PID 26696), MySQL 3306 (`REPEATABLE-READ`), BD recién recargada (21 citas, 15 pacientes, 15 médicos). Corrí solo. Herramientas: Node (`fetch` + `Promise.all`), Playwright/Chromium sin red externa, `mysql`. Scripts en `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/rob/` (`02-conc.cjs` … `17-uni.cjs`; `06.log`). La caída se simuló en Playwright (`connectionrefused`, 500, petición sin respuesta); el backend real no se cayó ni se reinició.

## Resumen
| ID | Título | Gravedad | Relación (H-/AUD-/Nuevo) | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-ROB-01 | Liberar un turno (cancelar o eliminar) mientras otros lo reservan causa bloqueos mutuos de MySQL: 500 con SQL en vez de 409 | Media | Nuevo; hueco de RFC-012 | `BE/exception/GlobalExceptionHandler.java:26,47`; `BE/services/CitaService.java:46-48` | S | No: exige coincidencia de milisegundos y nunca duplica la cita |
| AUD2-ROB-02 | Escrituras concurrentes sobre la misma cita: se pierde un cambio confirmado con 200; las carreras con DELETE dan 500 | Media | AUD-ROB-04, H-031 | `CitaService.java:56-67,70,114-128` | M | No: hoy ninguna pantalla mueve la hora |
| AUD2-ROB-03 | Registrar Cita conserva las horas de la fecha anterior si falla la consulta, o dice "No hay horarios disponibles" | Media | Nuevo (variante de AUD2-DIS-04; afín a AUD2-LOG-06) | `registrar-cita.component.ts:65-75` | S | Opcional: arreglo pequeño, pero solo se ve si la API falla |
| AUD2-ROB-04 | Sin bandera de envío en Registrar Cita, Registro, Login y Guardar del admin; la respuesta tardía cierra el modal de otro paciente y pierde lo escrito | Media | AUD-ROB-02 (parcial), AUD2-LOG-06; el caso del admin es nuevo | `registrar-cita.component.ts:113-140`; `registro.component.ts:109`; `admin-pacientes.component.ts:63-80` | S | Sí: un doble clic en vivo muestra "éxito" y después un error |
| AUD2-ROB-05 | Sin tope de espera: con el servidor colgado, login mudo y modal del médico sin salida | Media | AUD-ROB-05 (antes no verificado); efecto de RFC-015 | `auth.interceptor.ts:23-38`; `medico-citas-pendientes.component.ts:54,99` | S | No: solo ocurre con el backend colgado |
| AUD2-ROB-06 | Dos pestañas o token vencido: el 403/404 se informa como "sin conexión", "no hay pacientes" o datos congelados; un token vencido borra el formulario | Baja | Nuevo; hueco de RFC-011; H-029 | `auth.interceptor.ts:32-35` | M | Sí, solo como guion: un navegador o perfil por rol en la demostración |
| AUD2-ROB-07 | Cada error del cliente escribe 17–28 KB en el log, también sin token; el 409 deja un `ERROR` engañoso | Baja (Media en despliegue) | AUD-ROB-06 (la corrección causó el ruido), observación "log ruidoso" | `GlobalExceptionHandler.java:28` | S | No: es operación |
| AUD2-ROB-08 | Sin límite de cuerpo (19 MB sin token llegan a MySQL) y el 400 de estado devuelve el valor completo | Baja | AUD-ROB-07; el eco es nuevo | `CitaConsultaController.java:65-67` | S | No: sin efecto en la demostración |
| AUD2-ROB-09 | Caída o 500: 8 de 14 pantallas lo muestran como "sin datos" o no avisan; solo Informes se recupera sola | Media | AUD-ROB-05, AUD2-DIS-04 | ver hallazgo | M | No, si no se apaga el backend en vivo |

Total: 0 críticas, 0 altas, 6 medias, 3 bajas.

## Hallazgos

### AUD2-ROB-01 — Bloqueos mutuos al liberar un turno
- Evidencia (`02-conc.cjs`, `05-deadlock-min.cjs`):
```
C cancelar (médico) + 15 reservas x15: PUT 200 x15 | POST {"200":15,"409":146,"500 ...Deadlock found when trying to get lock; try restarting transaction] [insert into Cita (estado_cita,fecha_cita,...":64} turnos duplicados 0
D eliminar (paciente) + 15 reservas x15: DELETE 200 x15 | POST {"200":15,"409":104,"500 Deadlock":106} turnos duplicados 0
Mínimo, 60 rondas, desfase 0-11 ms: 2 reservas → 4 de 120 con 500 | 3 → 9/180 | 5 → 41/300 | 10 → 166/600
Dos PUT del admin que intercambian turnos, x15: 29×409, 1×500 Deadlock
Pantalla (POST con 500 simulado): "Error al registrar cita", la hora queda elegida y la lista no se recarga
```
- Causa: los INSERT en espera toman bloqueo compartido sobre la misma entrada de `uq_cita_medico_fecha_hora` y, al liberarse, InnoDB aborta a algunos. Spring lanza `CannotAcquireLockException` (confirmado en `backend.log`), que no es `DataIntegrityViolationException` y cae en el 500 genérico. Las pruebas de RFC-012 solo cubren turnos ya ocupados o libres.
- Impacto: RFC-012 **se sostiene** (nunca 2 citas activas y siempre gana una), pero parte de los perdedores recibe un error técnico con SQL.
- Recomendación: reintentar una vez, o traducir `PessimisticLockingFailureException` a 409 con mensaje propio. Riesgo: bajo; agregar una prueba nueva, sin tocar las existentes.

### AUD2-ROB-02 — Cambios perdidos y carreras con DELETE
- Evidencia (`03-estado.cjs`):
```
Admin mueve la hora (10:xx→11:xx) + médico cancela, a la vez, x30: {"200":60} → hora perdida: 30 de 30
6 PUT de estado contradictorios x10: 60×200 (gana el último; hoy 0 respuestas con estado distinto al pedido)
Médico confirma + paciente elimina x30: PUT 500 "Row was updated or deleted by another transaction" 29 / PUT 200 1; en BD 0 filas
3 DELETE simultáneos x10: 10×200, 20×500 (mismo texto). POST con idCita inexistente: 500 (mismo texto)
```
- Causa: leer → modificar → `save()` escribe **todas** las columnas, sin `@Version` ni actualización condicional.
- Impacto: un cambio aceptado con 200 desaparece; el médico vería "No se pudo conectar" cuando el paciente eliminó la cita. Hoy el `PUT /api/cita` del admin solo se usa por API.
- Recomendación: `UPDATE ... SET estado_cita=? WHERE idCita=? AND estado_cita=?` junto con el RFC de H-031; `OptimisticLockingFailureException` → 409. U46 caracteriza las transiciones: decide el usuario.

### AUD2-ROB-03 — Horas de otra fecha
- Evidencia (`16-tz.cjs` H1b, `15-fallos.cjs` H2):
```
control con API: 2027-06-07 10:20 ofrecida 0 (ocupada)
API caída al cambiar la fecha: resumen FECHA 2027-06-07, sin aviso | 10:20 ofrecida 1
al volver la API, confirmar: "Ese horario ya fue reservado. Elija otra hora."
500 al pedir las citas del día: "No hay horarios disponibles para esta fecha." horas 0
```
- Causa: `cargarHorarios()` no vacía la lista ni la hora antes de pedir, y no tiene rama `error`.
- Impacto: ofrece horas que no son de esa fecha, o niega horas que existen. El 409 evita el duplicado, pero no una hora fuera del horario del médico.
- Recomendación: vaciar `horariosDisponibles` y `hora_cita` al empezar y mostrar el error. Va con RFC-018 (H-047).

### AUD2-ROB-04 — Doble envío y respuesta tardía
- Evidencia (`11-doble.cjs`, `12-doble.cjs`):

| Pantalla | Doble clic | Resultado |
|---|---|---|
| Registrar Cita (0 y 1500 ms) | 2 POST (200, 409); botón habilitado en la espera | "Cita registrada con éxito" y luego "Ese horario ya fue reservado…"; BD 1 |
| Registro | 2 POST (200, 500) | BD 1. Con el 200 llegando después del 500: muestra "El DNI ya está registrado…" y luego "Registro exitoso" |
| Login | 2 POST | Entra normal |
| Admin Guardar | 2 PUT | 2 avisos "Paciente actualizado correctamente" |
| Modales del médico | **1 PUT**; "Guardando...", Escape no cierra | Correcto (RFC-015) |

  Nuevo (D5b, PUT demorado 1500 ms): guardo el paciente 5, Escape, abro el 4 y escribo → al llegar la respuesta, `modal del 4 sigue abierto? 0`, con aviso "actualizado correctamente". Lo escrito se pierde.
- Causa: `enviando|procesando` solo existe en `medico-citas-pendientes`; el `next` del admin llama a `cancelarEdicion()` sin mirar qué paciente se editaba.
- Impacto: avisos contradictorios; el admin cree guardado lo que se perdió.
- Recomendación: repetir la bandera de RFC-015 en las 4 pantallas. Sin cambios en el backend.

### AUD2-ROB-05 — Sin tope de espera
- Evidencia (`14-timeout.cjs`):
```
Login, 35 s sin respuesta: alertas [], botón habilitado, sin indicador
Médico confirma, 30 s: modal 1, "Guardando...", Volver habilitado false, × habilitado false, Escape no cierra
Informes, 31 s: 8 peticiones abiertas (2 más cada 10 s, sin cancelar las anteriores)
```
- Causa: `grep "timeout("` en `frontend/src/app` → 0; RFC-015 bloquea toda salida mientras `procesando`; `interval` + `subscribe` sin `switchMap` (importado y sin usar en `admin-reportes.component.ts:4`).
- Impacto: al médico solo le queda recargar, sin saber si se guardó.
- Recomendación: `timeout(15000)` en el interceptor; al vencer, avisar y volver a cargar la lista. Riesgo: pruebas unitarias del interceptor.

### AUD2-ROB-06 — Sesión compartida y token vencido
- Evidencia (`13-sesion.cjs`):
```
S1 token inválido con formulario lleno: POST 401, alert "Error al registrar cita", /login-selection?sesion=expirada con aviso; nuevo login → /welcome (formulario perdido)
S4 paciente A con formulario; B entra en otra pestaña; A confirma: 403, "Error al registrar cita" (sin explicar)
S5 médico 1 en A, médico 2 entra en B; A confirma: PUT 404 → "No se pudo conectar con el servidor"
S6 admin en Informes, un paciente entra en otra pestaña: 403 ×2, cifras congeladas, 0 alertas; clic en Pacientes → "No hay pacientes registrados" dentro del panel admin
S7 cierre en B: A sigue mostrando las tarjetas de citas hasta la primera acción (401 → login)
```
- Causa: `localStorage` es común; el interceptor solo trata el 401, nadie escucha el evento `storage`, el guard solo corre al navegar por la ruta y no en las hijas de `/admin`.
- Impacto: no hay acceso cruzado (la API lo frena), pero los mensajes son falsos. Riesgo real en la exposición si se alternan roles en el mismo navegador.
- Recomendación: en la demostración, un perfil por rol. Después: escuchar `storage` y salir si cambia `userId`/`userType`; tratar 403/404 con su mensaje.

### AUD2-ROB-07 — Log amplificado
- Evidencia (`07-grandes.cjs`, bytes agregados a `backend.log`):
```
sin token: POST /login "{" (1 byte) → 18064 B | POST /api/paciente/crear {} → 27525 B | DNI repetido → 27591 B
con token: GET /api/cita/abc → 16994 B | reserva 409 → 638 B | login fallido → 496 B | sin token 401 → 0 B
409: ERROR SqlExceptionHelper "Duplicate entry '16-2027-06-07-10:20:00-1'..." + WARN "Reserva rechazada..."
```
- Causa: `log.error(..., ex)` con traza completa para errores que son del cliente (JSON, conversión, duplicado); `show-sql=true` por defecto.
- Impacto: cualquiera sin cuenta llena el disco (~18 000:1) y oculta errores reales.
- Recomendación: 4xx en `WARN` de una línea sin traza (sale con AUD2-SEG-05); bajar `org.hibernate.engine.jdbc.spi.SqlExceptionHelper`.

### AUD2-ROB-08 — Cuerpos grandes
- Evidencia: sin token, `/login` con clave de 19 MB → 401 en 206 ms; `/api/paciente/crear` con nombre de 19 MB → 500 "Data too long" en 421 ms (llegó a MySQL). Médico, `{"estado": 19 MB}` → 400 con **19 922 984 B** de respuesta. 8 logins de 10 MB en paralelo → 8×401 en 361 ms, servicio sano (memoria 810 MB).
- Causa: sin límite de cuerpo; `"Estado de cita inexistente: " + valor`.
- Recomendación: filtro por `Content-Length` (413) y no devolver el valor recibido.

### AUD2-ROB-09 — Caída y 500 por pantalla (matriz propia, 14 pantallas, 3 roles)
- Evidencia (`10-caido.cjs`, `10b.cjs`; `refused` y `500` dan lo mismo; 0 pantallas en blanco, 0 errores de página):

| Resultado | Pantallas |
|---|---|
| Avisa bien (`role=alert`) | 4 listas del médico, login, registro (genérico) |
| Parece "sin datos" | mis-citas, historial, admin pacientes, médicos, Informes (ceros), Gráficos |
| Sin aviso | registrar-cita (selects vacíos); Eliminar cita: `tarjetas 129 -> 129, alertas 0` |
| Solo aviso genérico | Confirmar cita: "Error al registrar cita" (conserva el motivo; al volver, 200) |
| Sin llamadas a la API | 3 inicios |

  Al volver la API sin tocar nada: **solo Informes** se recupera (0 → 21 filas, a los 11 s). Las del médico conservan el error, sin botón de reintento. Caída con Informes abierto: cifras idénticas, 0 alertas. `/medico/codigo` en 500: tarjeta con "Médico: (vacío) Especialidad: (vacío)".
- Causa: ver AUD2-DIS-04; además `mis-citas.component.ts:36,42,57`, `cant-estado-cita.ts:41-58`, `admin-reportes.component.ts:51,63` (solo consola).
- Recomendación: la de AUD2-DIS-04, más botón "Reintentar" y "última actualización" en Informes.

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 |
|---|---|---|---|
| AUD-ROB-01 | **Resuelto** | 2, 10 y 30 simultáneas de 4 pacientes → 1×200 y el resto 409, BD=1; 10 rondas ×30: 10×200, 290×409, máx. 1 por turno; 285 turnos activos, ninguno duplicado | ROB-01 (bordes) |
| AUD-ROB-02 | Parcial | Ya no duplica (BD 1); siguen 2 POST y dos avisos | ROB-04 |
| AUD-ROB-03 | **Resuelto** | Aceptar y Cancelar: 1 PUT; modal bloqueado con 1,5 s | ROB-05 (efecto) |
| AUD-ROB-04 | Sigue abierto | 60×200 contradictorios; hora perdida 30/30 | ROB-02 |
| AUD-ROB-05 | Sigue abierto | Matriz; recuperación de Informes ahora verificada | ROB-09, 05 |
| AUD-ROB-06 | Parcial | El log ya registra (18 064 B por JSON roto); siguen el 500 y **tres** formatos: `{message,status}`, `{error}`, `{timestamp,…}`, más HTML de Tomcat (cabecera >8 KB, `%00`) | ROB-07 |
| AUD-ROB-07 | Sigue abierto | 19 MB; `?page=0&size=5` → 686 citas, 93 453 B (solo admin; paciente y médico ya reciben lo suyo) | ROB-08 |
| H-004 | Cerrado, se mantiene | Con la API abortada: `role=alert`, 0 filas simuladas; con API, datos de la BD | — |
| H-012 | Resuelto | Igual que AUD-ROB-01; también contra cancelar, eliminar y PUT concurrentes: 0 duplicados | ROB-01 |
| H-029 | Sigue abierto | Login con 500 → "No se pudo conectar con el servidor"; PUT 404 del médico → igual | ROB-06 |
| H-044 | Resuelto | 1 PUT, aviso "Cita 2766 confirmada." | ROB-05 |
| Obs. log ruidoso ante 409 | Sigue abierto | `backend.log:130926-130927`: ERROR + WARN, 638 B | ROB-07 |

## Revisado sin hallazgos
- Registro simultáneo con el mismo DNI (5 y 20): 1×200, resto 500 (mensaje: SEG-05), BD=1. Eliminar paciente con 6 reservas en vuelo ×8: DELETE 200, POST 48×200, 0 huérfanas (CASCADE). Token de un paciente ya borrado: GET 200, POST 500 por FK (SEG-06).
- Unicode de punta a punta: nombre con emoji (HEX `F09FA9BA`), clave con Ñ y emoji, motivo con chino, árabe y emoji ZWJ: idéntico en Mis Citas y en la lista del médico; `<b>` no se interpreta. 255 emojis → 200. Menor: un sustituto suelto se guarda como `?` y la respuesta dice otra cosa; la clave en NFD no coincide con NFC (401).
- Content-Type incorrecto → 415, Accept XML → 406, PATCH → 405, ruta inexistente → 404 (3 roles). JSON roto, vacío, `null`, `[]` o id fuera de rango → 500 (ya en SEG-05/LOG-08). Ningún rastro de pila en las respuestas. Campos extra (`slot_activo`) ignorados.
- Coerción sin error: `id_medico` 1.9 → 1, `""` → NULL, hora `-01:00`, `24:00`, `930` → `00:09:30`; fecha 9999-12-31 (misma causa que LOG-02/03).
- IDs inexistentes: igual que LOG-10. Tokens malformados, `alg none`, vacíos o de 6000 caracteres → 401.
- Zona horaria (Lima, UTC, Tokio): la fecha y la hora se envían, guardan y muestran iguales; nacimiento 01/01/1990 en las tres. Única diferencia: `min` usa UTC (Lima 20:30 → mañana; Tokio 08:30 del día 4 → deja elegir ayer), ya en LOG-03/DIS-06.
- Recarga en rutas profundas (8 rutas), rol equivocado → login de ese rol, Atrás tras cerrar sesión → login sin datos, 401 en los 3 roles → aviso de sesión vencida.

## Datos creados en la BD
2 médicos (16, 17), unos 25 pacientes (ids 16 en adelante, no contiguos) y más de 2700 ids de cita consumidos, todos `AUD2-ROB` y con esos médicos. **Todo eliminado** a las 23:34 con `DELETE` filtrado por prefijo e id: quedan 21 citas, 15 pacientes, 15 médicos, 0 `AUD2%`. Un POST con `id_medico: 1.9` creó una cita del médico 1 que se borró al instante. `DELETE /api/especialidad/1` se intentó y la FK lo rechazó. AUTO_INCREMENT avanzado.
Estado final: `curl` 8080 → 200, 4200 → 200; mismos PID; `git status -s` → solo `?? docs/auditoria/v1.2.0/` (ya estaba). Ningún servidor propio. `backend.log` creció a 18,9 MB por estas pruebas.

## No verificado y limitaciones
- BD caída y backend detenido de verdad: no (no se detienen procesos).
- Token **vencido**: se usó uno inválido; el backend responde 401 por la misma vía (`TokenUtils.validarToken`). No se esperó 2 h.
- Bloqueo mutuo desde dos navegadores reales: no; se probó por API y se simuló el 500 en pantalla.
- Doble clic en "Eliminar" (paciente y admin): salieron 2 DELETE (200 y 500), pero Playwright acepta solo el `confirm()`; un usuario tendría que aceptarlo dos veces. No lo cuento como hallazgo.
- Carga sostenida y memoria: la mide otro agente; los 810 MB son una sola lectura.
- Más allá de 35 s de espera: Sin registro.
