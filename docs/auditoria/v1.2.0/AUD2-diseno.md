# AUD2-DIS — Diseño, accesibilidad y usabilidad (v1.2.0)
Ejecución: lun 30 nov 2026, 20:35:57 – 20:49:43 (HPS, `date`). Entorno y herramientas: rama `audit/v1.2.0`, `ng serve` 4200 y backend 8080 en marcha, Playwright Chromium headless. Scripts y capturas en `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/dis/` (abajo, `DIS/`). Modo "on": el CDN se atendió con el Bootstrap 5.3.8 local de `node_modules` y Font Awesome vacío (sin tráfico externo). Modo "off": todo lo que no es localhost, abortado. Modo "hang": peticiones externas sin respuesta.

## Resumen
| ID | Título | Gravedad | Relación | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-DIS-01 | Con red pero sin salida a internet, la aplicación queda en blanco esperando el CDN, que además sobra | Alta | Obs. t36 (CDN), ampliada | `frontend/src/index.html:13-14` y `script` del `body` | S | Sí: puede dejar la demo en blanco; es borrar 3 líneas |
| AUD2-DIS-02 | Tablas del médico **recortadas sin scroll**: "Resumen" no se alcanza con el mouse a 761–1181 px, y "Aceptar/Cancelar" a 901–951 px | Media | Obs. t36, corregida; regresión RFC-019 | `frontend/src/styles.css:438-443`; `medico-pacientes.component.html` | S | Sí: un portátil 1366×768 con zoom de 125 % mide 1093 px |
| AUD2-DIS-03 | Datos de demostración: el médico 1 muestra 3 listas vacías; citas de 2023 siguen "Pendiente" | Media | Obs. t32 | `database/BDPostaMedica.sql:260-268` | S (guion) / M (datos) | Sí: al menos decidir médico y guion |
| AUD2-DIS-04 | Un fallo del servidor (o la espera) se muestra como "No tienes citas" u "Historia no encontrada" | Media | AUD-DIS-06 parcial / Nuevo | `mis-citas.component.ts:44`, `historial-medico.component.ts` `cargarHistorial`, `admin-*.component.ts` | S | Sí, si hay tiempo: información falsa en pantalla |
| AUD2-DIS-05 | `/medico` y `/gestion-pacientes-legacy` siguen publicadas, sin guarda y con el diseño antiguo; una URL errónea deja página en blanco | Media | Nuevo / Obs. t31-t32 | `app.routes.ts:37-49` | S | Sí: lo ve cualquiera que escriba la URL |
| AUD2-DIS-06 | Reserva: "hoy" bloqueado desde las 19:00, horas inventadas en domingo, hora conservada al cambiar de especialidad | Media | H-047, H-022 | `registrar-cita.component.ts:23,57-65`; `horarios-cita.ts` | M (RFC) | Sí, si la demo es de noche: no se puede reservar para hoy |
| AUD2-DIS-07 | "Editar paciente" acepta campos vacíos y cierra perdiendo cambios con un clic fuera; Estado y Ubigeo son números | Media | Obs. t35 / AUD-DIS-04 | `admin-pacientes.component.{html,ts}` | S–M | Sí (validar): se nota al primer clic |
| AUD2-DIS-08 | Formatos y términos inconsistentes; fechas partidas en dos líneas | Baja | AUD-DIS-10 | varios | S (`ui-nowrap`) | Sí, solo `ui-nowrap` |
| AUD2-DIS-09 | `alert()`/`confirm()` nativos y "Eliminar cita" en cualquier estado | Baja / Media | AUD-DIS-12 y 13 | `mis-citas.component.{html,ts}` | M | No: regla de negocio y P12 |
| AUD2-DIS-10 | Restos de accesibilidad: cajón, título por ruta, nombres repetidos, encabezados, colores del pie | Baja | AUD-DIS-05/07/09 | varios | S | No |

## Matriz responsive (scrollWidth del documento = ancho en todas las celdas)
| Pantalla | 360 | 768 | 1024 | 1280 | 1920 |
|---|---|---|---|---|---|
| login-selection, 3 logins, registro | OK | OK | OK | OK | OK |
| welcome, registrar-cita, mis-citas, historial | OK | OK | OK | OK | OK |
| medico-dashboard | OK | OK | OK | OK | OK |
| médico/pacientes | OK (tarjetas) | **Recorta 904/734** | **904/680** | OK | OK |
| citas-pendientes | OK | OK | OK (recorta a 901–1011) | OK | OK |
| citas-aprobadas | OK | Fecha partida | Fecha partida | OK | OK |
| citas-canceladas (motivo largo) | OK | Fecha partida | Fecha partida | Fecha partida | Fecha partida |
| admin: inicio, pacientes, médicos, gráficos | OK | OK | OK | OK | OK |
| admin/reportes | OK | OK | OK | Fecha partida | OK |
| /medico, /gestion-pacientes-legacy sin sesión | Redirige a login-selection con aviso de sesión vencida, tras 401 | igual | igual | igual | igual |
| /ruta-que-no-existe, /admin/no-existe | Blanco | Blanco | Blanco | Blanco | Blanco |

Con 360 px, el "desborde" del `thead` es el encabezado oculto de las tarjetas: correcto.

## Hallazgos
### AUD2-DIS-01 — La aplicación depende de un CDN que sobra
- Evidencia: `varios.cjs`, modo hang: `CDN colgado t=1s…t=12s {"txt":0,"fcp":0,"rs":"loading"}` (nunca pinta; ni la captura responde). Modo off (fallo inmediato): **todas las pantallas funcionan**; 40 de 48 capturas son idénticas byte a byte al modo on. Las 8 distintas son pantallas con datos cargados; revisé a ojo 2, y en una cambian datos de otros auditores y en la otra no se ve diferencia. Solo queda `net::ERR_INTERNET_DISCONNECTED` en consola.
- Causa: `index.html` carga Bootstrap 5.3.0 (CSS y JS) y Font Awesome por CDN. El CSS bloquea el pintado y el `<script>` bloquea el análisis. Pero `angular.json:29` y `:33` **ya empaquetan** Bootstrap 5.3.8 desde `node_modules` (se carga dos veces, dos versiones), y `grep "fa-"` y `grep "data-bs-"` en `frontend/src` dan 0: Font Awesome no lo usa ninguna pantalla. De Bootstrap dependen el reset global y las pantallas `legacy/`, y lo cubre el paquete.
- Impacto: sin red alguna, la demo funciona. En una wifi sin salida (portal cautivo, DNS que no responde), pantalla blanca hasta el tiempo de espera del navegador (duración real: no medida). El `index.html` de `dist/` también lo tiene.
- Recomendación: borrar las 3 líneas. Riesgo muy bajo; correr E03–E13 y comparar capturas. Plan B en la exposición: desactivar la wifi.

### AUD2-DIS-02 — Tablas recortadas, no desplazables
- Evidencia: `pac_med.cjs`: `1024 {"sw":904,"cw":680,"ox":"hidden","btn":"1097-1190","clicable":false}`; `tras rueda horizontal scrollLeft= 0`; `tras foco teclado scrollLeft= 224`. `extra.cjs`, médico 10: `Resumen clicable: 761NO … 861NO 881si 901NO … 1181NO 1201si`. Citas Pendientes: `901:676/567 Aceptar NO Cancelar NO … 951 Cancelar NO … 1021:677/677`. Capturas `pacmed_1024.png` y `m10_901_citas-pendientes.png`: desaparecen Ubigeo y Acciones. Confirmadas 622/567 y Canceladas 635/567 a 901 px (se corta Estado).
- Causa: `.ui-table-card { overflow: hidden }` (`styles.css:438-443`) y el médico usa `ui-table--cards` (tarjetas hasta 760 px). HALLAZGOS t36 dice "scroll lateral": **no hay scroll, es peor**.
- Impacto: el médico no puede abrir "Resumen" con el mouse (solo con Tab), ni confirmar o cancelar en la franja 901–951.
- Recomendación: usar `ui-table--cards-amplio` en las 4 tablas del médico, o `overflow-x: auto` como mínimo. Revisar E10 y E13 (no tocan `th`/`td`).

### AUD2-DIS-03 — Datos de demostración
- Evidencia: MySQL: el médico 1 (el de PRUEBAS.md) solo tiene 4 citas estado 4, de 2023. Captura `on_1280_medico-dashboard_citas-pendientes.png`: "No hay citas pendientes."; lo mismo en Confirmadas y Canceladas. El paciente 1 ve `2023-07-06 - 09:00:00 Pendiente`; el médico 10 ve la 8 (`2023-07-08`) con "Aceptar" activo en 2026.
- Impacto: el jurado ve pantallas vacías o citas vencidas tres años atrás.
- Recomendación: sin tocar datos, reservar en vivo con el paciente para el médico 1 y entrar luego como médico. Fechas relativas en la semilla: RFC aparte (cambia P02, P05, P14–P16, E05).

### AUD2-DIS-04 — El error parece "sin datos"
- Evidencia: `varios.cjs` con la API bloqueada: mis-citas → `No tienes citas registradas. / Reservar cita | alert: 0`; historial → `No se encontró historia clínica para este paciente. | alert: 0`; admin/pacientes → `No hay pacientes registrados`; reportes → `0 / 0 / 0 / S/ 0.00`; registrar-cita → selects vacíos sin mensaje. El médico sí avisa (`No se pudo conectar con el servidor`, `alert: 1`). Con 2,5 s de latencia, a los 0,9 s ya dice "No tienes citas registradas".
- Causa: `subscribe` sin `error` (o solo `console.error`) y vista inicial `[]`/`null`.
- Recomendación: repetir el patrón del médico (`null` mientras carga y `error-message` con `role="alert"`). Conservar los textos vacíos actuales; revisar U de Mis Citas.

### AUD2-DIS-05 — Rutas antiguas y 404
- Evidencia: `LEGACY admin medico -> /medico Lista de Medicos|Nuevo Medico` (captura `legacy_admin_medico.png`: tabla sin tildes, "Editar"/"Eliminar" fuera de la cabecera, sin menú ni cierre de sesión). Con paciente o médico: la pantalla se abre vacía con `403 /api/medico/conEspecialidad`. `/gestion-pacientes-legacy`: menú que son `li` sin acción y `403 /api/medico`. Rutas inexistentes: `txt0` y `NG04002: Cannot match any routes`.
- Causa: `app.routes.ts:37-49` sin `canActivate`; no hay ruta `**`.
- Recomendación: quitar las dos rutas y agregar `{ path: '**', redirectTo: 'login-selection' }`. Borrar la carpeta `legacy/` después, porque tiene `.spec.ts` (decisión del usuario).

### AUD2-DIS-06 — Registrar cita
- Evidencia: a las 20:49 del 30: `min fecha 2026-12-01` (UTC). Domingo 2027-05-09, sin disponibilidad para el médico 10: `horas 36`, y `hora conservada 09:00`. Al cambiar de especialidad: `Medicina General|Sin elegir|2027-05-09|09:00`, sin ninguna hora marcada. Motivo de solo espacios: Confirmar habilitado.
- Impacto: si el jurado elige un domingo, se le ofrecen 36 horas. Detalle de negocio en AUD2-logica.
- Recomendación: RFC de H-047 (limpiar `hora_cita`, fecha local, `trim`). H-022 es regla de negocio.

### AUD2-DIS-07 — Modal Editar Paciente
- Evidencia (`adm.cjs`, PUT interceptado, **no llegó al backend**): `PUT /api/paciente/actualizar/1 {"nombres":"","apellidos":"","dni":"",…,"id_estado_paciente":99}`; respuesta: `alert "Error al actualizar paciente"`. `clic fuera con cambios: modal abierto? 0`, sin confirmación.
- Causa: `required` sin efecto (Angular pone `novalidate` y `guardarCambios()` no mira `form.valid`); `(click)="cancelarEdicion()"` en el overlay. Estado y Ubigeo son `input number`. La tabla muestra "1", "M", y el médico "Activo", "Masculino".
- Recomendación: `#f="ngForm"` y `[disabled]="f.invalid"`; quitar el clic del overlay. Los nombres de Estado y Ubigeo, en RFC aparte. Revisar E11 y U116–U118.

### AUD2-DIS-08 — Consistencia
- Evidencia: (a) menú "Informes", botón "Ver informes", `h1` "Reportes y Estadísticas", ruta `/admin/reportes`. (b) Fechas `yyyy-MM-dd` (paciente, citas, admin), `dd/MM/yyyy` (Pacientes del médico y selector de fecha), y en el mensaje "entre 1900-01-01 y 2026-11-29". (c) `09:00:00` en Mis citas, médico y reportes; `09:00` al reservar. (d) Fecha partida `2023-09-/20` en reportes a 1280 px y en Confirmadas/Canceladas (`on_1280_admin_reportes.png`, `m10_1280_citas-canceladas.png`): `ui-nowrap` solo está en Pendientes. (e) Gráficos: `h3` y título del lienzo repetidos, más "Datos del sistema" solo en dos. (f) "¿Estás seguro…?", "No tienes citas" (tú) frente a "Elija", "Ingrese" (usted). (g) "Alergias: **Ninguna**" en rojo de peligro. (h) "Panel Admin" frente a "Panel de Administración".
- Recomendación: hoy, `ui-nowrap` en las 3 tablas. (a), (c) y `¿Estás seguro…?` son textos o formatos protegidos (P05, P21/P22, E): solo con decisión del usuario.

### AUD2-DIS-09 — Diálogos nativos y "Eliminar cita"
- Evidencia: `flujo.cjs`: `DIALOGO alert Registro exitoso…`, `DIALOGO alert Cita registrada con éxito` (y vuelve a `/welcome`, no a Mis citas; tras registrarse hay que volver a escribir el DNI). Mis citas ofrece "Eliminar cita" en Atendida.
- Recomendación: no tocar antes de la exposición (P12). En la demo, no usar "Eliminar" ni "Eliminar paciente".

### AUD2-DIS-10 — Accesibilidad, restos
- Evidencia: cajón 360 px: Tab sale a `BODY > Menú[FUERA]` (la barra superior no es `inert`). `title` igual en todas las rutas. Encabezados: Mis citas `h1→h5` (protegido, P16), Gráficos `h1→h3`. "Resumen" y "Eliminar" repetidos sin nombre del paciente; `th` sin `scope`; campos inválidos sin `aria-invalid`; lista de pacientes sin buscador. Pie: `#b6d3ee` contra blanco 1,6:1 (calculado a mano).
- Recomendación: `aria-label="Resumen de <paciente>"` podría romper selectores por rol/nombre: verificar antes.

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 |
|---|---|---|---|
| AUD-DIS-01 | Resuelto a 360; regresión en 761–1181 | matriz; `extra.cjs` | 02 |
| AUD-DIS-02 | Resuelto | login-selection a 360: `sw360` | — |
| AUD-DIS-03 | Resuelto | `a11y.cjs`, 21 pantallas a 1280: `bad:[]`, mínimo 4,82:1 | — |
| AUD-DIS-04 | Resuelto (etiquetas) | `lab:[]` en todas; modal admin con `label for` | 07 |
| AUD-DIS-05 | Resuelto en los modales | médico: foco entra, da la vuelta, Escape devuelve a "Aceptar"; tras guardar, `#aviso-cita` | 10 (cajón) |
| AUD-DIS-06 | Parcial | 3 logins y registro `role alert`; paciente y admin sin aviso de fallo | 04 |
| AUD-DIS-07 | Parcial | `lang="es"`, título correcto; igual en todas las rutas | 10 |
| AUD-DIS-08 | Resuelto | Tab: único `[SINFOCO]`, el botón interno del calendario nativo | — |
| AUD-DIS-09 | Resuelto | `nom:[]`; hora con `pressed=true` | 10 |
| AUD-DIS-10 | Parcial | un solo marco visual; quedan términos y formatos | 08 |
| AUD-DIS-11 | Resuelto | menú y "Cerrar Sesión" en las 4 pantallas. Con sesión, `/` sigue abriendo login-selection | — |
| AUD-DIS-12 | Parcial (médico resuelto) | "Cita 112 confirmada."; paciente con `alert()`; selects sin "Seleccione…" (`-1`) | 09 |
| AUD-DIS-13 | Sigue abierto | "Eliminar cita" en Atendida | 09 |
| AUD-DIS-14 | Resuelto salvo 2 rutas | paciente abre `/admin/inicio` → `/login-admin`; `/medico` sin guarda | 05 |
| H-003 | Resuelto | los 3: "DNI inválido. Debe contener 8 dígitos numéricos." y "Credenciales inválidas" | — |
| H-045 | Resuelto | `lang`, título, 360 px; regresión aparte | 02 |
| t36 Informes / Reportes | Abierto | capturas | 08 |
| t36 scroll lateral Pacientes | Empeoró respecto a lo descrito: es recorte; también afecta a las 3 listas de citas a 901 px | `pac_med.cjs`, `med10.cjs` | 02 |
| t36 CDN | Abierto; causa y dependencias aclaradas | 01 | 01 |
| t36 nombres de prueba de foco | No verificado | — | — |
| t35 Estado/Ubigeo/sexo | Abierto | captura `on_1280_admin_pacientes.png` | 07 |
| t35 gráficos con título repetido | Abierto | captura | 08 |
| t34/t32 horas con segundos | Abierto | capturas | 08 |
| t31 registro con `alert()` | Abierto | `flujo.cjs` | 09 |
| t31 Inter de Google | Resuelto | `/fonts/inter-latin.woff2`; sin CDN de fuentes | — |
| t32 bienvenida sin próxima cita | Abierto | captura `fl_welcome.png` | — |
| t32 horas ocupadas no atenuadas | Abierto (decisión del usuario) | lista solo libres | — |
| t31/t32 componentes duplicados | Abierto | `login-selection.html/.ts` ("Hospital María Auxiliadora"), `registro.html/.ts`, `welcome.html/.ts`, `legacy/` | 05 |
| t34 marco movido / CSS borrados | Resuelto | `shared/panel-layout/` existe; `medico/` sin CSS, salvo `medico-pacientes.component.css` (en uso, 6 líneas) | — |
| © 2024 / nombre del centro | Resuelto en uso | `grep` solo halla "María Auxiliadora" en el archivo muerto | 05 |

## Revisado sin hallazgos
Contraste de texto, marcadores (5,13:1) y bordes de campo (3,03:1 o más); ids duplicados (0); un `main` por página; textos de confirmación de aceptar/cancelar; doble envío bloqueado en el médico; registro: 4 mensajes de error claros; errores del registro visibles con scroll a 1366×657; sin errores de consola ni 4xx/5xx en las pantallas con sesión (salvo DNI repetido → `500 POST /api/paciente/crear`, con mensaje correcto, y los `console.log` de depuración en Registrar cita y Reportes).

## Datos creados en la BD
Paciente 53 (DNI 71990001, "AUD2-DIS Prueba Diseño"). Citas 112 (2027-05-04, confirmada), 113 (2027-05-05, cancelada) y 114 (2027-05-06, pendiente), médico 10, motivo `AUD2-DIS…`. Ninguna otra modificada; el PUT del paciente 1 se interceptó en el navegador.

## No verificado y limitaciones
- Sin axe-core, lector de pantalla real, zoom 200 %, Firefox/Safari. Contraste y Tab solo a 1280 px; el cálculo no cubre el lienzo de ECharts.
- Duración real del bloqueo del CDN: no medida; no se usó el CDN verdadero ni la impresión con Font Awesome real (no se usa).
- Otros auditores cambiaron datos a la vez (reportes pasó de 50 a 27 citas durante la ejecución); los números citados son del momento. A 901 px el ancho depende de los datos: los límites exactos varían.
- `git status -s` al final: solo `?? docs/auditoria/v1.2.0/` (no es de este auditor; aparecieron ahí los anexos de otros).
- No se arrancó ni detuvo ningún servidor.
