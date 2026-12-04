# Registro de cambios — Posta Médica Valdiviezo

Este archivo resume, en lenguaje sencillo, qué cambia en cada versión publicada del sistema.
El detalle técnico de cada cambio está en su RFC (`docs/rfc/`), en `docs/HALLAZGOS.md` y en `docs/BITACORA.md`.

Las versiones siguen el formato MAYOR.MENOR.PARCHE:
- **PARCHE** (1.0.**1**): corrección urgente que se publica sola (hotfix).
- **MENOR** (1.**1**.0): un grupo de correcciones y mejoras que no obligan a cambiar la forma de usar el sistema.

---

## [1.2.4] — rama `release/1.2.4` (2026-12-03; se publica al unirla a `master`)

Línea base: **LB-16**. Versión en `backend/pom.xml` y `frontend/package.json`: `1.2.4`. Versión anterior: `1.2.3` (LB-15). Última versión antes de la exposición del 2026-12-05: fechas de ejemplo siempre cercanas, dos validaciones corregidas y la prueba de usuario (UAT) del 2026-12-03 como evidencia.

### Correcciones
- **Las citas abiertas de ejemplo caen siempre en el próximo martes o miércoles** (RFC-024; H-064, **parcial**). La fórmula de la v1.2.3 saltaba siempre a la semana siguiente (cargada un lunes, la cita 6 caía 7 días después). Ahora las citas 2 y 6 caen el próximo martes tras cargar la base y la 8 el miércoles; nunca el día de la carga ni un fin de semana. Ids, pacientes, médicos, horas, motivos y estados no cambian.
- **"Editar paciente" del administrador ya no guarda con campos obligatorios vacíos** (RFC-025 (a); H-065). Antes, con `Nombres` vacío la pantalla decía "Paciente actualizado correctamente" y la base quedaba con el nombre vacío. Ahora el formulario avisa y no envía, y el servidor responde 400 ("Faltan campos obligatorios: …") si le llega un nombre, apellidos, DNI, fecha de nacimiento o sexo vacíos.
- **Registrar un DNI repetido responde 409, no 500** (RFC-025 (b); H-072). El servidor ya no devuelve el texto interno de MySQL: responde 409 con "El DNI ya está registrado. Por favor use otro DNI o inicie sesión." y la pantalla de registro muestra ese mismo mensaje. Efecto aceptado: una edición del administrador que repita el DNI de otro paciente también recibe ahora 409 (antes 500).

### También entra
- **UAT previa a esta versión** (2026-12-03, solo observación): 36 pasos de los 3 roles en escritorio (1280 px) y celular (360 px); ninguno rompe la demostración; 0 peticiones fuera de `localhost`; 0 textos raros. Informe, capturas y consola en `docs/evidencias/uat-2026-12-03/`. De ahí salen los hallazgos **H-065 a H-074** en `docs/HALLAZGOS.md`.
- **Verificación manual con clics reales en Chrome** (dato del usuario; la hora y el equipo: sin registro): el paciente reservó eligiendo la hora, el médico aceptó la cita en el modal y el administrador vio rechazado el nombre vacío al editar un paciente; todo OK y sin errores en la consola. Cubre lo que la UAT automatizada no pudo (ver su "Limitación importante").

### Issues que se cierran con esta versión
Ninguno: H-065 y H-072 no tienen número de issue en GitHub (sin registro).

### Antes de actualizar
- No hay variables de entorno nuevas ni dependencias nuevas.
- **Hay que recargar la base** con `database/BDPostaMedica.sql` para que las citas 2, 6 y 8 tomen la fecha del próximo martes o miércoles (borra los datos locales). Sin recargarla todo funciona igual, pero conservan las fechas de la v1.2.3.
- Quien llame a la API con un `PUT /api/paciente/actualizar/{id}` con campos obligatorios vacíos recibe ahora 400. Ninguna pantalla lo hace.

### Lo que sigue pendiente
- **H-064** sigue abierto en dos partes: 7 de las 21 citas (Atendidas de 2023) caen en fin de semana y hay pacientes varones en Ginecología (citas 5, 13 y 19).
- De la UAT quedan abiertos H-066 a H-071, H-073 y H-074 (códigos en bruto en el admin, desplegables sin "Seleccione…", "Sexo" preseleccionado, "Eliminar cita" sobre citas Atendidas, cancelar = eliminar, el admin sin módulo de Citas, formatos de fecha y hora, clave `123456` de la semilla rechazada por el registro). Además: el 409 por DNI repetido en Médico y Administrador sigue en 500 (fuera de alcance de RFC-025) y borrar un paciente con un solo `confirm()` (problema 3 del informe, sin hallazgo registrado).
- Lo pendiente de la v1.2.3 (H-061, H-062, y lo de la v1.2.1: H-052, H-037, H-054 a H-060 y H-024) sigue igual.
- Sin probar: desconectar el adaptador de red del equipo con la aplicación abierta (`SETUP.md`, sección 7).

### Pruebas de esta versión
Ver la entrada de la tarea 43 en `docs/BITACORA.md` y `docs/evidencias/t43-release-v1.2.4.txt` (regresión aislada sobre `release/1.2.4`).

---

## [1.2.3] — rama `release/1.2.3` (2026-12-03; se publica al unirla a `master`)

Línea base: **LB-15**. Versión en `backend/pom.xml` y `frontend/package.json`: `1.2.3`. Versión anterior: `1.2.2` (LB-14). Preparación para la exposición del 2026-12-05: la aplicación funciona sin internet y los datos de ejemplo tienen fechas coherentes.

### Mejoras
- **La aplicación ya no pide nada a internet** (RFC-022; H-053). Se quitaron de `index.html` los 3 enlaces a Bootstrap y Font Awesome en CDN: Bootstrap se carga solo desde `node_modules` y Font Awesome no se usaba. Con la red caída o lenta, la pantalla se pinta igual. Prueba nueva E15: paciente, médico y administrador recorren sus pantallas sin red y no sale ninguna petición fuera de `localhost`.
- **En "Pacientes" del médico se puede pulsar "Resumen" en cualquier ancho** (RFC-022; H-063). Entre 761 y 1249 px la tabla era más ancha que su tarjeta y el botón de las 4 filas quedaba recortado. Ahora la tabla pasa a tarjetas hasta 1200 px, igual que Pacientes del administrador.

### Correcciones
- **Las citas abiertas de ejemplo ya no aparecen vencidas** (RFC-023; H-064, **parcial**). Las citas 2, 6 y 8 estaban fechadas en julio de 2023. Ahora se fechan la semana siguiente al día en que se carga la base (lunes, martes y miércoles). Ids, pacientes, médicos, horas y estados no cambian. Pruebas nuevas U149 y U150.

### También entra
- **Documentación para la exposición** (rama `docs/pre-expo`, PR #91): `README.md` y `SETUP.md` reescritos para la v1.2.x (carga de la BD, `JWT_SECRET`, `mvnw.cmd`, sección "sin internet", credenciales de los 3 roles); 18 capturas de `docs/entrega/pantallas/` regeneradas; 11 evidencias que mostraban nombres reales de personas quitadas (lista y modo de recuperarlas en `docs/evidencias/QUITADAS-2026-12-02.md`) y los apellidos ocultos en 5 documentos (H-042).
- Registro de la regresión de la unión de las 3 ramas: `docs/evidencias/t38-regresion.txt`.

### Issues que se cierran con esta versión
Ninguno: H-053, H-063 y H-064 no tienen número de issue en GitHub (sin registro).

### Antes de actualizar
- No hay variables de entorno nuevas, ni cambios en el código del backend ni en las dependencias.
- **Hay que recargar la base** con `database/BDPostaMedica.sql` para que las citas 2, 6 y 8 tomen las fechas nuevas (borra los datos locales). Sin recargarla todo funciona igual, pero esas citas siguen vencidas.

### Lo que sigue pendiente
- **H-064** sigue abierto en dos partes: 7 de las 21 citas caen en fin de semana y hay pacientes varones en Ginecología (citas 5, 13 y 19).
- Del `/code-review` del PR #86: la edición de citas del administrador acepta horas y fechas malas (H-061) y el estado Pendiente está fijo en el número 1 (H-062, como H-023).
- Lo pendiente de la v1.2.1 (H-052, H-037, H-054 a H-060 y H-024) sigue igual.
- De la revisión de RFC-022 (ver `docs/BITACORA.md`, tarea 38): la frase del orden del CSS de `RFC-022.md` se corrigió en `307981a`; el menú lateral cortado a ~900 px en la captura `rfc022-medico-pacientes-1000.png` (efecto de la captura de página completa) y el orden de carga del JS de Bootstrap y Popper (hoy sin uso, H-034) no tienen corrección registrada.
- Sin probar: desconectar el adaptador de red del equipo con la aplicación abierta (queda para el usuario antes de la exposición; `SETUP.md`, sección 7).

### Pruebas de esta versión
Ver la entrada de la tarea 39 en `docs/BITACORA.md` y `docs/evidencias/t39-release-v1.2.3.txt` (regresión aislada sobre `release/1.2.3`).

---

## [1.2.2] — rama `hotfix/rfc-021-ajustes-code-review` (2026-12-02; se publica al unirla a `master`)

Línea base: **LB-14**. Versión en `backend/pom.xml` y `frontend/package.json`: `1.2.2`. Versión anterior: `1.2.1` (LB-13). Hotfix complementario de RFC-021.

**Por qué existe esta versión:** la v1.2.1 se publicó **sin** los ajustes que pidió un `/code-review` del PR #86. Esos ajustes estaban listos en la rama, pero no se subieron a GitHub antes de unir el PR, así que no entraron. Esta versión los agrega sin otros cambios.

### Correcciones
- **No se puede reservar sin fecha válida o sin médico** (RFC-021; H-051). Sin estos datos, dos personas podían reservar el mismo horario. Ahora reciben "La fecha de la cita es obligatoria y debe ser una fecha válida (AAAA-MM-DD)." o "El médico de la cita es obligatorio.". Las fechas pasadas y en domingo se siguen aceptando (H-052).
- **"Registrar Cita" muestra el motivo del rechazo** en lugar de "Error al registrar cita", y conserva lo que el paciente escribió.
- **Informes deja un aviso en el registro del servidor** con el número de la cita cuyo dato malo muestra vacío, para que el administrador pueda encontrarla.

### Antes de actualizar
- No hay variables de entorno nuevas, ni cambios en la base de datos ni en las dependencias. Basta con reemplazar el backend y el frontend.
- Quien envíe a la API fechas en otro formato que MySQL aceptaba (por ejemplo `2099/12/24` o `20991224`) ahora recibe 400. Ninguna pantalla lo hace.

### Lo que sigue pendiente
- **RFC-022** (demostración sin red, H-053) irá en una versión posterior por `develop` (número por definir; la v1.2.2 la usa este hotfix).
- Del `/code-review` del PR #86, sin corregir: la edición de citas del administrador acepta horas y fechas malas (H-061) y el estado Pendiente está fijo en el número 1 (H-062, como H-023).
- Lo pendiente de la v1.2.1 (H-052, H-037, H-054 a H-060 y H-024) sigue igual.

### Pruebas de esta versión
Regresión aislada sobre la rama (HEAD `f3f7885`, 0 cambios sin commit, 2026-12-02 17:26:25 a 17:31:36): `ng build` sin errores; frontend **32/32 y 103/103**; backend **186/186**; Playwright **109/109** (`--workers=1`); batería P01–P28 con la BD recargada: **28 de 28**, con la misma salida que la regresión de los ajustes del 2026-12-01 (diff vacío). Los ataques nuevos (U140 a U148, E14-5 y E14-6) fallan con el código de la v1.2.1 y pasan con este (comprobado el 2026-12-01 sobre `acb4176`, el mismo código que salió en la v1.2.1). Evidencia: `docs/evidencias/rfc021-hotfix.txt`, secciones 7 y 8.

---

## [1.2.1] — rama `hotfix/rfc-021-alta-cita-segura` (2026-12-01; publicada el 2026-12-02: PR #86, merge `41c1e01`, tags `LB-13` y `v1.2.1`)

Línea base: **LB-13**. Versión en `backend/pom.xml` y `frontend/package.json`: `1.2.1`. Versión anterior: `1.2.0` (LB-12). Corrección de emergencia (RFC-021).

> *(Corregido en la v1.2.2.)* Esta versión salió **sin** los ajustes del `/code-review` del PR #86: fecha y médico obligatorios, el mensaje del 400 en "Registrar Cita" y el aviso de Informes en el registro. Están en la [1.2.2].

### Seguridad
- **Nadie puede quedarse con la cita de otra persona** (RFC-021; H-049). Al reservar, el servidor crea siempre una cita nueva y el dueño es quien inició sesión.
- **Toda cita nueva nace Pendiente** (RFC-021; H-050). Antes el paciente podía crearla como Atendida y los ingresos subían sin que hubiera atención.

### Correcciones
- **Las horas que no existen se rechazan** (RFC-021; H-051). Una hora vacía o como 25:00 recibe el mensaje "La hora de la cita es obligatoria y debe estar entre 00:00 y 23:59."
- **Informes se muestra aunque haya una cita con datos malos** (RFC-021; H-051). Esa cita aparece con la fecha o la hora vacía; antes toda la tabla quedaba sin datos.

### Issues que se cierran con esta versión
| Issue | Hallazgo | Qué era | Lo resuelve |
|---|---|---|---|
| #74 | H-049 | El alta de citas puede modificar una cita existente | RFC-021 |
| #75 | H-050 | El paciente elige el estado de su cita | RFC-021 |
| #76 | H-051 | Una hora nula o inválida deja Informes sin resumen | RFC-021 |

### Antes de actualizar
- No hay variables de entorno nuevas, ni cambios en la base de datos ni en las dependencias. Basta con reemplazar el backend y el frontend.

### Lo que sigue pendiente
- **RFC-022** (demostración sin red, H-053) irá en una versión posterior por `develop`. *(Antes decía "v1.2.2 (LB-14)"; ese número lo usa el hotfix complementario.)*
- El servidor todavía acepta fechas pasadas, domingos y horas fuera de los turnos (H-052), y "Registrar Cita" se queda sin horarios si ya existe una cita con hora vacía ese día (H-037).
- Los demás hallazgos altos de la auditoría están en `docs/HALLAZGOS.md` (H-054 a H-060, y H-024).

### Pruebas de esta versión
Regresión aislada sobre la rama (HEAD `98ba61e`, 2026-12-01 17:40:47 a 17:45:18): `ng build` sin errores; frontend **32/32 y 101/101**; backend **149/149**; Playwright **105/105** (`--workers=1`); batería P01–P28 con la BD recargada: **28 de 28**, con la misma salida que la v1.2.0. Una corrida anterior del mismo código tuvo 1 fallo no repetido en Playwright (E09, la página de acceso no cargó; causa no confirmada). Los 3 ataques fallan como pruebas con el código de la v1.2.0 y pasan con este. Evidencia: `docs/evidencias/rfc021-hotfix.txt`.

---

## [1.2.0] — rama `release/1.2` (2026-11-30; se publica al unirla a `master`)

Línea base: **LB-12**. Versión en `backend/pom.xml` y `frontend/package.json`: `1.2.0`. Versión anterior: `1.1.0` (LB-11).

### Mejoras
- **Rediseño visual: los tres roles se ven como un mismo sistema** (RFC-019, PR #65, #66, #68, #69 y #70). Colores "azul clínico", la tipografía Inter, y botones, tarjetas, tablas, etiquetas de estado y ventanas emergentes iguales para el paciente, el médico y el administrador. Antes cada pantalla traía sus propios colores y estilos. No cambian las rutas, los datos que se muestran ni las reglas del sistema.
- **Pantallas de acceso nuevas** (RFC-019, PR #65). Selección de rol, ingreso de pacientes, médicos y administradores, y registro, con el mismo aspecto: panel de marca a la izquierda y formulario a la derecha (en el celular, una franja con la marca y el formulario debajo).
- **El paciente tiene menú y "Cerrar Sesión" en todas sus pantallas** (RFC-019, PR #66). Antes las pantallas internas no tenían menú. Inicio con saludo y accesos, Registrar cita con pasos y resumen, Mis citas y Historial médico en tarjetas, y el menú se muestra como "Panel Paciente".
- **Paneles del médico y del administrador renovados** (RFC-019, PR #68 y #69). Menú lateral con "Panel Médico" y "Panel Admin", pantalla de Inicio, tablas limpias y, en el celular, las filas se muestran como tarjetas sin desplazarse de lado; los botones Aceptar, Cancelar, Editar y Eliminar se ven siempre. Informes con tarjetas de indicadores y los gráficos con la paleta nueva.
- **En el celular el menú es un cajón** (RFC-019). Se abre desde un botón "Menú", se cierra con la X, con el fondo oscuro o con Escape.
- **Mejor accesibilidad** (RFC-019, auditoría de diseño AUD-DIS). Cada campo tiene su etiqueta, el foco se ve claramente, los mensajes de error se anuncian a los lectores de pantalla, y las ventanas emergentes del médico y el modal de edición del administrador son diálogos: Escape las cierra, el foco queda dentro mientras están abiertas y vuelve al botón de origen. Tras aceptar o cancelar una cita, el foco pasa al aviso de confirmación. Los botones "×" se llaman "Cerrar".
- **La tipografía Inter se sirve desde el propio sistema** (RFC-019, PR #70). Ya no se pide a Google Fonts: no hay petición a un tercero para la fuente y se ve igual sin internet. Carpeta `frontend/public/fonts/` con su licencia (`OFL.txt`) y su origen (`ORIGEN.txt`).

### Correcciones
- **El resumen del médico ya no da error** (RFC-020, PR #67; H-005). `GET /api/medico/resumenMedico` respondía 500 desde LB-3 (P04 la detectó); ahora devuelve la cantidad de médicos por especialidad, también cuando un médico no tiene especialidad. La prueba P04, que fallaba desde LB-3, pasa.

### Issues que se cierran con esta versión
| Issue | Hallazgo | Qué era | Lo resuelve |
|---|---|---|---|
| #5 | H-005 | `resumenMedico` responde 500 | RFC-020 (PR #67) |

La auditoría de diseño (AUD-DIS-03, 04, 05, 06, 08, 09, 10 y 11) se atiende con RFC-019; esos hallazgos no tienen issue en GitHub (Sin registro de issues propios). Su estado final está en `docs/rfc/RFC-019.md`.

También entra en esta versión:
- **PR #61 y #63**: documentación del cierre de la v1.1.0 y conteos de los PR. **PR #60, #62 y #64**: devuelven a `develop` el merge de la v1.1.0 y sus documentos.
- **Reglas de trabajo para el rediseño** (`CLAUDE.md`), el agente revisor `revisor-rediseno` y el permiso acotado de `taskkill` por PID (`.claude/`).
- **Pruebas nuevas**: pruebas de aceptación del rediseño (E03 a E13) y unitarias (U98 a U127), más U108 y U109 de RFC-020. Ninguna prueba de la v1.1.0 se modificó ni se borró (`git diff --name-status v1.1.0..HEAD` sobre `e2e/`, `*.spec.ts` y `backend/src/test` solo muestra archivos nuevos).

### Antes de actualizar
- No hay variables de entorno nuevas ni cambios en la base de datos (`database/` no cambia desde v1.1.0) ni en las dependencias.
- Se mantienen las de la v1.1.0: **`JWT_SECRET`** (ver `SETUP.md`) y, si la base ya existe, la migración `RFC-012-slot-activo.sql`.

### Lo que sigue pendiente
- **AUD-DIS-12**: Registrar cita, Mis citas, Historial y Pacientes del administrador siguen usando `alert()` y `confirm()` nativos (decisión: cambiarlos altera la salida de pruebas existentes; necesita otra RFC). **AUD-DIS-13**: Mis citas conserva "Eliminar cita" en cualquier estado (regla de negocio, otra RFC).
- **"Informes" frente a "Reportes y Estadísticas"** en el panel del administrador (texto protegido por las pruebas).
- **Bootstrap y Font Awesome se siguen cargando por CDN** (`index.html`): sin internet esas pantallas pierden parte de los estilos.
- **El servidor devuelve al cliente el texto interno de Hibernate** ante errores no previstos (se vio con H-005; no se tocó).
- **Pacientes del médico** hace scroll lateral dentro de su tarjeta entre 761 y unos 1250 px.
- **Los datos de ejemplo son de 2023** y algunas citas siguen "Pendiente" aunque ya pasaron (relacionado con H-031).
- **RFC-018** (Registrar cita a prueba de doble clic; H-047, issue #47) sigue sin entrar. La clave secreta de tokens antigua todavía aparece en el historial de Git (H-025).
- El detalle de cada punto está en `docs/HALLAZGOS.md` (tareas 31 a 36).

### Pruebas de esta versión
Regresión aislada sobre `release/1.2` (HEAD `1fa82f5`, 2026-11-30 19:23:45 a 19:28:19, servidores propios): `ng build` sin errores; pruebas unitarias del frontend **32/32 y 101/101**; backend (`mvn test`) **99/99**; Playwright **99/99** (`--workers=1`); batería P01–P28 con la BD recargada: **28 PASA, 0 FALLA** (P04 ya pasa). `mvnw package` genera `backend-1.2.0.jar`. Evidencia: `docs/evidencias/t37-release-v1.2.0.txt`.

---

## [1.1.0] — rama `release/1.1` (2026-11-12; se publica al unirla a `master`)

Línea base: **LB-11**. Versión en `backend/pom.xml` y `frontend/package.json`: `1.1.0`.

### Seguridad
- **Ahora hay que iniciar sesión para usar la API** (RFC-011, PR #57). Al entrar, el sistema entrega un *token* que vence a las 2 horas. Sin ese token, la API responde "Debe iniciar sesión".
- **Cada usuario ve solo lo suyo** (RFC-011). Un paciente ya no recibe las citas ni las historias clínicas de los demás; un médico no puede ver las citas de otro médico. Si alguien pide algo ajeno, recibe "No tiene permiso para este recurso".
- **Cada rol entra solo a sus pantallas** (RFC-011). Un paciente no puede abrir el panel del administrador ni el del médico, y viceversa.
- **La clave secreta de los tokens ya no está en el código** (RFC-011). Se lee de la variable de entorno `JWT_SECRET`; sin ella, el backend no arranca (ver `SETUP.md`).
- **Nada sensible en la consola del navegador** (RFC-014, PR #50). El login y el registro ya no muestran el DNI, la respuesta del servidor ni la contraseña.

### Correcciones
- **Ya no se puede reservar dos veces el mismo horario** con el mismo médico (RFC-012, PR #56). Si dos personas lo intentan a la vez, solo una lo consigue; la otra ve "Ese horario ya fue reservado. Elija otra hora." Cancelar una cita libera el horario.
- **El médico ya no puede aceptar o cancelar una cita dos veces por error** (RFC-015, PR #51). Los botones se desactivan mientras se guarda y aparece un mensaje que confirma la acción.
- **Los datos de ejemplo usan nombres inventados** (RFC-017, PR #55). Antes, 10 pacientes y 10 médicos de ejemplo tenían nombres de personas públicas reales. También se corrigieron las tildes que se veían mal (por ejemplo "Pediatr├¡a").
- **Los errores del servidor quedan registrados** en su log (RFC-014, PR #50), para poder investigarlos.

### Mejoras
- **Se puede usar en el celular** (RFC-013, PR #53). La pantalla de elección de rol y los paneles del médico y del administrador se adaptan a pantallas angostas. La página declara el idioma español y el título "Posta Médica Valdiviezo".
- **Listo para configurar en otro servidor** (RFC-016, PR #52). La base de datos, el puerto, el registro de consultas SQL y los orígenes permitidos (CORS) se configuran con variables de entorno; se agregó `vercel.json` para publicar el frontend en Vercel.

### Issues que se cierran con esta versión
| Issue | Hallazgo | Qué era | Lo resuelve |
|---|---|---|---|
| #12 | H-012 | Doble reserva del mismo horario | RFC-012 (PR #56) |
| #13 | H-013 | El navegador recibía datos de todos los pacientes | RFC-011 (PR #57) |
| #16 | H-016 | La API no pedía iniciar sesión | RFC-011 (PR #57) |
| #42 | H-042 | Datos de ejemplo con nombres de personas reales | RFC-017 (PR #55) |
| #43 | H-043 | Clave y DNI en la consola; errores sin registro | RFC-014 (PR #50) |
| #44 | H-044 | Doble envío al aceptar o cancelar (médico) | RFC-015 (PR #51) |
| #45 | H-045 | Idioma, título y uso en el celular | RFC-013 (PR #53) |
| #46 | H-046 | Backend no configurable para desplegar | RFC-016 (PR #52) |
| #54 | H-048 | Codificador de claves sin cifrado en la configuración de seguridad | RFC-011 (PR #57) |

También entra en esta versión:
- **PR #49**: lleva a `develop` el hotfix de la versión 1.0.1.
- **PR #58**: documentación de la revisión de los PR del grupo (tareas 22 y 23).
- **Script de la batería de regresión** (`e2e/bateria/`, EC-19), que ejecuta todas las pruebas del sistema con un solo comando.

### Antes de actualizar
- Definir la variable de entorno **`JWT_SECRET`** (al menos 32 bytes; ver `SETUP.md`). Sin ella el backend no arranca.
- Si la base de datos ya existe, aplicar `database/migraciones/RFC-012-slot-activo.sql` (la reversión es `RFC-012-slot-activo-revertir.sql`). Una base creada desde cero con `database/BDPostaMedica.sql` ya trae el cambio.

### Lo que sigue pendiente
- **P04**: el resumen del médico (`/api/medico/resumenMedico`) sigue respondiendo con error 500 (H-005, issue #5).
- **RFC-018** (formulario "Registrar Cita" a prueba de doble clic; H-047, issue #47): no entra en esta versión.
- La clave secreta de tokens antigua todavía aparece en el historial de Git (H-025); falta decidir si se purga.

### Pruebas de esta versión
Batería completa sobre `release/1.1` (2026-11-12): P01–P28 con **27 PASA y 1 FALLA (P04)**; pruebas unitarias del frontend 32/32 y 73/73; backend 97/97; Playwright 11/11; `ng build` de producción y `mvnw package` sin errores. Evidencia: `docs/evidencias/t27-release-v1.1.0.txt`.

---

## [1.0.1] — 2026-11-10 (hotfix)

Línea base: **LB-10**. Tag `v1.0.1` sobre el commit `0af31db` de `master`.

### Seguridad
- **Las contraseñas se guardan cifradas** con BCrypt en la base de datos (RFC-010, PR #48). Antes estaban en texto plano. Las contraseñas viejas se convierten solas al arrancar el backend.
- **La API ya no devuelve las contraseñas** en sus respuestas (RFC-010).

### Issues que se cierran con esta versión
| Issue | Hallazgo | Qué era | Lo resuelve |
|---|---|---|---|
| #7 | H-007 | Contraseñas en texto plano en la BD y en las respuestas de la API | RFC-010 (PR #48) |

El mismo cambio se llevó a `develop` con el PR #49.
