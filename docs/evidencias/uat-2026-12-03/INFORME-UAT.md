# UAT previa a v1.2.4 / LB-16 — informe

- **Fecha y hora reales:** 2026-12-03, 15:51–16:10 (hora del sistema).
- **Rama y commit:** `develop` `237037a` (incluye RFC-022, 023 y 024). Sin cambios de código.
- **BD:** recargada desde `database/BDPostaMedica.sql` a las 15:51:38 (21 citas, 15 pacientes). Se volvió a recargar a las 16:07:37 (porque la prueba de "Eliminar paciente" borró a Juan Perez Gomez) y a las 16:09:55 (estado final, 21 citas).
- **Navegador:** Chromium de Playwright. Escritorio 1280×800 a zoom 100 %; celular 360×740.
- **Quién la hizo:** Claude, solo observando. No se corrigió nada.

## Cómo se hizo (y límites de la prueba)

- **Sin internet:** el equipo SÍ tenía red; no se desconectó el adaptador. Se comprobó el resultado que importa: en toda la sesión (≈ 60 pantallas y acciones de los 3 roles) la lista de peticiones del navegador no contiene **ninguna** hacia un host distinto de `localhost` (filtro `^https?://(?!localhost|127\.0\.0\.1)` sobre todas las peticiones de la sesión: 0 resultados).
- **Limitación importante de esta prueba (no es un fallo de la app, pero hay que decirlo):** a partir del primer clic de Playwright en "Iniciar Sesión" el navegador automatizado dejó de entregar a la página los clics y teclas "reales" (ningún evento `mousedown`/`keydown` llegaba al documento, tampoco en la pantalla de login sin sesión). No se encontró nada en la app que lo explique (sin `pointer-events:none`, sin `inert`, sin overlay: `elementFromPoint` devolvía el botón correcto). Para seguir, los botones (Iniciar Sesión, horas, Confirmar Cita, Aceptar, Eliminar, Guardar, Menú, Cerrar Sesión) se activaron con `element.click()` desde el DOM, y los campos con `fill`. **Esto significa que NO se verificó con un clic real de ratón** que, por ejemplo, las píldoras de hora del formulario de reserva se seleccionen. Recomendación: antes del sábado, una pasada manual de 3 minutos con el ratón en Registrar cita (elegir hora) y en los botones de los modales.
- Los `alert()` y `confirm()` nativos se interceptaron (se registró su texto y se aceptaron), por eso no hay captura del cuadro nativo.
- Capturas: carpeta `docs/evidencias/uat-2026-12-03/` (escritorio `NN-*.png`, celular `m360-NN-*.png`). Consola: `consola-escritorio.txt`.

## Tabla paso / resultado

| # | Paso | Resultado | Evidencia |
|---|---|---|---|
| 1 | Pantalla inicial / elegir rol (1280) | OK | `01-inicio-1280.png` |
| 2 | Paciente: login con campos vacíos → "DNI inválido. Debe contener 8 dígitos numéricos." | OK | `03-…` |
| 3 | Paciente: clave mala → "Credenciales inválidas" (sigue en login) | OK | `04-…` |
| 4 | Paciente: DNI corto (123) → mensaje de DNI inválido | OK | `05-…` |
| 5 | Paciente 12345678: login correcto → `/welcome`, "Hola, Juan" | OK | `06-paciente-panel-1280.png` |
| 6 | Mis citas inicial: 2 citas (2023-07-01 Atendida; 2026-12-08 Pendiente) | OK (ver problema 7) | `07-…` |
| 7 | Registrar cita con todo vacío: botón "Confirmar Cita" deshabilitado y resumen "Sin elegir" | OK | `09-…` |
| 8 | Reservar: Medicina General, Dr. Jorge Santos Ruiz, 2026-12-10, 09:00, motivo → "Cita registrada con éxito" y vuelve al inicio | OK | `11-`, `13-` |
| 9 | Mis citas: aparece la cita nueva (2026-12-10 09:00 Pendiente) | OK | `13-…` |
| 10 | Horario ocupado: tras reservar, 09:00 desaparece de la lista de horas; con otra reserva hecha en medio, confirmar muestra "Ese horario ya fue reservado. Elija otra hora.", la hora se limpia, el motivo se conserva y la hora ocupada ya no se ofrece | OK | `14-`, `15-…` |
| 11 | Cancelar cita (en este sistema se llama "Eliminar cita"): pide confirmación y la cita desaparece de la lista | OK (ver problema 8) | `16-`, `17-…` |
| 12 | Historial médico (O+, sin alergias, 3 evoluciones) | OK (ver problema 5) | `18-…` |
| 13 | Cerrar sesión → `/login-selection`, `localStorage` vacío, `/paciente/mis-citas` redirige a login | OK | `19-…` |
| 14 | Registro de paciente: campos vacíos → "Nombres y apellidos son obligatorios."; contraseña débil → mensaje claro; DNI repetido → "El DNI ya está registrado…"; DNI corto → mensaje; alta válida → "Registro exitoso" y va al login | OK (ver problemas 6 y 10) | `38-` a `41-…` |
| 15 | Médico 10000006: campos vacíos, clave mala (mensajes correctos) y login → `/medico-dashboard`, "Hola, Ruben" | OK | `20-`, `21-`, `22-…` |
| 16 | Médico 10000006: Citas pendientes muestra la cita 6 (Juan Perez Gomez, **2026-12-08, martes**, 09:00, Dolor cabeza) | OK | `23-…` |
| 17 | Médico 10000006: Aceptar → ventana de confirmación → "Confirmar Aceptación" → "Cita 6 confirmada"; pasa a Citas confirmadas como Confirmada | OK | `24-`, `24b-`, `25-…` |
| 18 | Médico 10000006: Pacientes y botón Resumen (datos del paciente, teléfono) | OK | `26-`, `27-…` |
| 19 | Médico 10000006: Citas canceladas vacía ("No hay citas canceladas.") y cerrar sesión | OK | `28-…` |
| 20 | Médico 10000002: Citas confirmadas muestra la cita 2 (Maria Lopez Quispe, 2026-12-08 10:00, Confirmada) | OK | `29-…` |
| 21 | Médico 10000004: Citas canceladas muestra la cita 4 (Ana Torres Paz, 2023-07-04) | OK | `30-…` |
| 22 | Admin 87654321: campos vacíos, clave mala y login → `/admin/inicio` | OK | `31-`, `32-`, `33-…` |
| 23 | Admin: Pacientes (15 filas, Editar y Eliminar) | OK (ver problemas 2 y 4) | `34-…` |
| 24 | Admin: Editar paciente (modal con 8 campos) y guardar | **Falla parcial** (problema 4) | `42-`, `43-…` |
| 25 | Admin: Eliminar paciente (confirmación clara; borra al paciente y sus citas) | OK, pero ver problema 3 | `45-`, `46-…` |
| 26 | Admin: Médicos (15 médicos, solo lectura, sin Editar ni Eliminar) | OK / observación (problema 9) | `35-…` |
| 27 | Admin: Informes (Total 22, Atendidas 17, Canceladas 1, ingreso S/ 1,135.00 con una cita de prueba extra; con la semilla limpia el total es 21) y tabla de resumen | OK | `36-…` |
| 28 | Admin: Gráficos (pastel por estado, barras por especialidad, línea de ingresos) se dibujan | OK (ver problema 5) | `37-…` |
| 29 | Admin: no hay pantalla para gestionar citas | **Observación** (problema 9) | `33-…` |
| 30 | Celular 360 px — paciente: selección de rol, login (vacío y clave mala), inicio, menú, mis citas, registrar cita (reserva completa y cancelación), historial, cerrar sesión | OK, sin desborde horizontal | `m360-00` a `m360-11-…` |
| 31 | Celular 360 px — médico: inicio, pendientes, modal de aceptar y aceptar, confirmadas, pacientes y resumen | OK; las tablas pasan a tarjetas | `m360-12` a `m360-17-…` |
| 32 | Celular 360 px — admin: inicio, pacientes, médicos, informes, gráficos y modal de editar | OK; las tablas pasan a tarjetas | `m360-18` a `m360-23-…` |
| 33 | Consola del navegador | Sin errores de la app. Solo líneas rojas de errores esperados (ver problema 10) | `consola-escritorio.txt` |
| 34 | Textos raros: `undefined`, `null`, `NaN`, `[object`, `Ã`, `Â`, `�` en las 3 rutas de celular y en las lecturas de texto de escritorio | **0 coincidencias** | (en el guion) |
| 35 | Fechas de 2023 | Aparecen (problema 5) | |
| 36 | Peticiones externas / sin internet | OK: 0 peticiones fuera de `localhost` | |

Resumen: 36 pasos; 34 OK sin salvedad, 1 falla parcial (24) y 1 observación (29). Nada rompe el flujo.

## Problemas encontrados, por gravedad

### (1) Rompe la demo
**Ninguno encontrado.** Los tres roles completaron sus flujos (reservar, cancelar, confirmar, informes y gráficos) en escritorio y en celular. Salvedad de la prueba: ver "Limitación importante" arriba (clics reales de ratón no verificados).

### (2) Se ve mal o se comporta mal de forma visible
1. **Admin → Editar paciente acepta `Nombres` vacío y dice "Paciente actualizado correctamente".** La petición `PUT /api/paciente/actualizar/17` con `"nombres":""` respondió 200 y la BD quedó con `nombres = ''` (comprobado con `SELECT`). Además, con `telefono:"12"` la respuesta devuelve el teléfono viejo: el teléfono no se guarda (ya está en HALLAZGOS como H-032; lo de `nombres` vacío está relacionado con H-036). El modal no muestra ningún error de validación. En la prueba, el botón Guardar siguió habilitado con el nombre vacío.
2. **Admin → Pacientes y modal Editar muestran códigos en bruto:** Estado `1`/`3`, Ubigeo `1`/`2`, Sexo `M`/`F` y fecha `1990-05-10`; en el modal, Estado y Ubigeo son cajas de texto numéricas libres. El médico ve los mismos datos legibles ("Activo", "Lima - San Juan de Lurigancho", "Masculino", "10/05/1990"). Ya figura en HALLAZGOS (decisión del usuario: no cambiar datos ni servicios).
3. **Eliminar paciente borra al paciente de demostración sin vuelta atrás.** El mensaje es claro ("…se eliminarán de forma permanente"), pero un clic de más sobre Juan Perez Gomez en Pacientes borra al paciente, sus citas y su historia (así quedó en esta prueba; se recargó la semilla). Riesgo de demo: si pasa en vivo, hay que recargar la BD. Mitigación sin tocar código: no tocar "Eliminar" de la fila 1 durante la exposición.
4. **Formulario Registrar cita: los desplegables Especialidad y Médico se ven en blanco** hasta elegir (no hay texto del tipo "Seleccione…"). En escritorio y celular (`m360-06-…`). Un usuario puede creer que no cargaron.
5. **Fechas de 2023 visibles** (esperado por H-064, pero se ven): Mis citas del paciente (2023-07-01), Historial médico (3 evoluciones de 2023), Informes (18 fechas de 2023 en la tabla de resumen, con la semilla limpia) y Gráficos (ingresos mensuales 2023-07 a 2023-12, sin ningún mes de 2026). Los textos de las citas abiertas (2026-12-08/09/10) sí son correctos y caen en martes y miércoles.
6. **Registro: el campo "Sexo" aparece ya elegido en "Masculino"** aunque existe la opción "Seleccione…" (valor inicial `M`). Quien omite el sexo queda registrado como masculino y la validación de obligatorio no se puede activar.
7. **Mis citas permite "Eliminar cita" también sobre una cita Atendida** (la de 2023-07-01 muestra el botón). Ya figura como AUD-DIS-13.
8. **Cancelar es eliminar:** cuando el paciente cancela, la cita se borra y no pasa a "Cancelada"; el médico nunca verá en "Citas canceladas" lo que el paciente canceló (hoy solo ve la cita 4 de la semilla). Es el diseño actual (AUD-DIS-13), pero no coincide con lo que se espera de "cancelar".
9. **Admin no tiene módulo de Citas y Médicos es solo lectura** (sin Editar ni Eliminar). El pedido de esta UAT decía "gestionar médicos, pacientes y citas"; el panel, el README y el SETUP solo prometen Pacientes, Médicos (consulta), Informes y Gráficos. No es un fallo, es una diferencia con lo que se podría esperar en la exposición.

### (3) Detalle menor
10. **Consola con líneas rojas esperadas:** 401 en `/login` (clave mala), 409 en `/api/cita` (horario ocupado) y 500 en `/api/paciente/crear` (DNI repetido), más `console.error` de la app ("Error login", "Error al registrar paciente"). La pantalla muestra el mensaje correcto en los tres casos, pero el DNI repetido es un **500 "Error no controlado en la API"** en el registro del backend (`Duplicate entry '12345678' for key 'paciente.dni'`), cuando es un caso de negocio previsto (debería ser 409). Si el jurado abre la consola durante el registro de un DNI repetido, ve un 500.
11. **Formatos de fecha y hora inconsistentes:** nacimiento `10/05/1990` (médico) frente a `1990-05-10` (admin y modal); horas `09:00:00` con segundos en las tablas frente a `09:00` en el selector de horas.
12. **Éxitos y errores de reservar, cancelar y registrarse usan `alert()` y `confirm()` nativos** (ya conocido: AUD-DIS-12). En la exposición se verán los cuadros grises del navegador.
13. **Al registrar con la contraseña `123456` (la de los datos de prueba) el registro la rechaza por débil**; es correcto, pero los usuarios de la semilla sí entran con `123456`. Conviene que quien presente lo sepa.

## Estado al terminar
- Servidores que arranqué: backend `java` PID 29492 (:8080) y `ng serve` `node` PID 4172 (:4200). **Los detuve** con `taskkill /PID <n> /T /F` (16:10). Verificado: 8080 y 4200 libres; solo queda MySQL (PID 7816, :3306), que ya estaba encendido antes.
- BD local: recargada con la semilla de `develop` (21 citas) a las 16:09:55. Las citas 2, 6 y 8 caen en 2026-12-08, 2026-12-08 y 2026-12-09.
- Errores propios: (1) mi primer intento de arrancar el backend con `cmd /c cd … && mvnw.cmd` falló ("mvnw.cmd no se reconoce"); lo arranqué con `Start-Process -WorkingDirectory`. (2) Perdí un buen rato intentando que el clic real del ratón funcionara (ver "Limitación importante"); al final usé clics del DOM. (3) Mi primera comprobación de edición con `fill('')` no vació el campo del modelo de Angular y creí que el servidor ignoraba el vacío; lo repetí con el evento `input` y la petición salió con `nombres:""`. (4) Probé "Eliminar paciente" sobre Juan Perez Gomez (el paciente de la demostración) y lo borré con todas sus citas; fue intencional, pero obligó a recargar la semilla a mitad de la prueba. (5) La cita 6 quedó Confirmada en la BD durante la prueba, y la recarga final la dejó otra vez Pendiente.
- No se tocó código, pruebas, versión ni `HALLAZGOS.md` (el pedido limitó los cambios a esta evidencia y a la bitácora). Los puntos 1, 2, 6, 10 y 11 son candidatos a hallazgos nuevos si el usuario quiere registrarlos.

## Anexo (2026-12-03, agregado en la release v1.2.4): verificación manual con clics reales en Chrome
Dato del usuario (hora, equipo y capturas: sin registro; no lo presencié): con clics reales de ratón en Chrome, el paciente reservó eligiendo la hora, el médico aceptó la cita en el modal y el administrador vio rechazado el nombre vacío al editar un paciente. Todo OK y sin errores en la consola. Cubre la "Limitación importante" de este informe (selección de hora y botones de los modales sin ratón real). Detalle en `docs/evidencias/t43-release-v1.2.4.txt`, sección 4.
