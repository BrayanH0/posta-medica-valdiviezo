# AUD2-DES — Despliegue y configuración (v1.2.0)
Ejecución: lun 2026-11-30 20:36:12 – 20:43:05 (`date`, UTC-5). Entorno: Windows 11, Node v24.18.0, Temurin 21.0.12.1, MySQL 8.0.46. `audit/v1.2.0` en `6d4f1ab`; `git diff v1.2.0 --stat` vacío. Herramientas: copia de `backend.jar` en 8099 (procesos propios terminados; 8099 libre al final), `ng build` a `<SCRATCH>/des/dist`, `tsc --noEmit`, Playwright con todo lo no-localhost bloqueado, SQL de solo lectura. Sin `npm audit` ni red externa. `git status -s` final: vacío.

## Resumen
| ID | Título | Gravedad | Relación | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-DES-01 | CDN que bloquean el render: con red lenta la primera pantalla queda en blanco; además sin SRI y sobrantes | Media | AUD-DES-13, obs. tarea 36 | `frontend/src/index.html:12,13,18` | S | Sí: una Wi-Fi mala el día de la exposición deja la pantalla en blanco |
| AUD2-DES-02 | Siguiendo SETUP.md (o solo README.md) no se levanta el sistema | Media | AUD-DES-15 (parcial) | `SETUP.md:31-36,87-96`; `README.md:60-120` | S | Sí: es solo documentación y el jurado puede intentarlo |
| AUD2-DES-03 | URL de la API en 8 archivos; cambiar solo `appsettings` deja pantallas sin token | Alta (solo en despliegue) | AUD-DES-02, obs. tarea 29 | `core/config/appsettings.ts:2` + 7 | M | No: en la demo local coincide |
| AUD2-DES-04 | `medico`/`Medico`: en MySQL de Linux el backend probablemente no arranca | Media (solo en despliegue; efecto en Linux no verificado) | AUD-DES-04 | `model/Medico.java:8`; `MedicoRepository.java:26` | S | No: Windows no distingue mayúsculas |
| AUD2-DES-05 | Faltan piezas de producción: health check, usuario no root, perfil; `SHOW_SQL` encendido por defecto | Media (solo en despliegue) | AUD-DES-05, H-046 (resto) | `application.properties:2,6` | S | No: recomendable arrancar la demo con `SHOW_SQL=false` |
| AUD2-DES-06 | Script de BD y migración no reejecutables; README afirma lo contrario | Baja | Nuevo | `BDPostaMedica.sql:11-25`; `RFC-012-slot-activo.sql:12-21` | S | No: basta documentarlo en DES-02 |
| AUD2-DES-07 | Errores del cliente devueltos como 500 con texto interno | Media | AUD-DES-10, obs. tarea 33 | `GlobalExceptionHandler.java:24-32` | S | No: no bloquea y toca contratos probados |
| AUD2-DES-08 | `minDate` en UTC: desde las 19:00 no se puede reservar para hoy | Baja | AUD-DES-14 | `registrar-cita.component.ts:23` | S | Sí si la demo es de noche; si no, No |
| AUD2-DES-09 | Sin CI; `npm test` no compila; e2e sin lockfile ni configuración | Media | H-033, H-038 | `core/services/auth.spec.ts:3`; `usuario.spec.ts:3`; `.gitignore:38` | M | No: la batería oficial usa otro tsconfig |
| AUD2-DES-10 | Código muerto, dependencias sobrantes y presupuesto excedido | Baja | H-034, H-035, AUD-DES-12 | `angular.json:21-29`; `features/**/legacy/` | M | No: riesgo de regresión sin beneficio en la demo |
| AUD2-DES-11 | Sin CSP ni cabeceras de seguridad para el frontend | Baja (solo en despliegue) | Nuevo | `frontend/vercel.json` | S | No: solo aplica al publicar |

## Hallazgos

### AUD2-DES-01 — CDN que bloquean el render
- Evidencia: Playwright sobre `http://localhost:4200/login-paciente`, con todo lo externo abortado o retenido 10 s:
```
abort visible en 540 ms   first-contentful-paint:216
hang  visible en 10661 ms first-contentful-paint:10184
externas: jsdelivr bootstrap@5.3.0 css, cdnjs font-awesome 6.0.0, jsdelivr bootstrap.bundle.min.js
```
  Sin red (fallo inmediato) el login se ve completo (captura `<SCRATCH>/des/off-abort.png`). `grep -rnE "\bfa-|fa-solid|class=\"fa" frontend/src` → 0: **Font Awesome no se usa**. No hay `data-bs-*`. Bootstrap 5.3.8 ya está en el bundle. Ninguna etiqueta lleva `integrity`.
- Causa: `index.html:12,13` son hojas de estilo bloqueantes de terceros; `:18` es JS de terceros sin SRI.
- Impacto: con red lenta o portal cautivo, pantalla en blanco hasta que el CDN responda o venza. El tercero recibe la IP del usuario, y una alteración del CDN ejecutaría JS con acceso al token de `localStorage`.
- Recomendación: borrar las 3 líneas. Riesgo: Bootstrap 5.3.0 (CDN) convive con 5.3.8 (bundle); exige Playwright y comparar capturas, aunque no cambia textos ni selectores. Mitigación sin código: hacer la demo con la red desconectada (fallo inmediato).

### AUD2-DES-02 — SETUP/README no permiten levantar el sistema
- Evidencia:
  - `SETUP.md:31-36` crea la BD vacía y **ningún paso carga** `BDPostaMedica.sql` (solo aparece en el árbol, línea 155). Se arrancó el jar contra un esquema sin esas tablas (`DB_URL=…/sys`): `Table 'sys.paciente' doesn't exist` → `Application run failed`, rc=1.
  - `SETUP.md:89,122` usa `mvn`; `which mvn` → no existe. El repo trae `mvnw`, que la primera vez descarga Maven 3.9.11.
  - `SETUP.md:88,95,121,126`: rutas `c:\Users\ORLANDO\…`. No hay `npm install` (línea 16 lo da por hecho). Línea 28: clave `admin`.
  - `README.md` no menciona `JWT_SECRET`. Sin ella: `Could not resolve placeholder 'JWT_SECRET'`, rc=1.
  - README también falla en: "Angular 17+" (real 20.3.9); "Node v18 o superior" (Angular exige `^20.19 || ^22.12 || >=24`); `POST /api/auth/login` (real `/login`); "preparado para BCrypt" (ya aplicado); "recreación de tablas" (los DROP están comentados).
  - Ninguno documenta `DB_URL`, `PORT`, `CORS_ORIGINS`, `SHOW_SQL`, la migración RFC-012 ni el despliegue (`grep` → 0).
- Causa: RFC-011 a RFC-016 actualizaron solo fragmentos.
- Impacto: un tercero se queda detenido al menos en 3 pasos.
- Recomendación: reescribir ambos con pasos probados (cargar script con `SOURCE`, `JWT_SECRET`, `.\mvnw.cmd`, `npm ci`, tabla de variables). Sin riesgo para pruebas.

### AUD2-DES-03 — URL de la API repetida; interceptor acoplado
- Evidencia: `localhost:8080` en `appsettings.ts:2`, `auth.ts:9`, `service-cita.ts:37`, `usuario.ts:9` (muerto), `admin-reportes.component.ts:20`, `medico.service.ts:39`, `historial-medico.component.ts:18`, `mis-citas.component.ts:18`, `registrar-cita.component.ts:34`: 9 sitios, 8 vivos; 8 `.js` del build. No hay `environment*.ts` ni `fileReplacements`. Se sirvió el build con `appsettings.apiUrl` cambiado a `http://127.0.0.1:8080/`:
```
sin cambio: GET http://localhost:8080/api/cita 200 auth=true
cambiado:   GET http://localhost:8080/api/cita 401 auth=false ; url final /paciente/mis-citas
```
- Causa: `auth.interceptor.ts` decide con `req.url.startsWith(appsettings.apiUrl)`; las URL literales dejan de coincidir, así que no hay token ni redirección ante el 401.
- Impacto: bloquea publicar en Vercel. Además, `vercel.json` reescribe todo a `index.html`: un proxy `/api` tendría que ir antes.
- Recomendación: una sola constante usada por los 8 sitios y `environment` + `fileReplacements`. Riesgo: specs con la URL literal (U95, `medico.service.caracterizacion`, `doble-reserva`) pasan solo si el valor de desarrollo no cambia.

### AUD2-DES-04 — Mayúsculas de tablas
- Evidencia: `@@lower_case_table_names=1`. El script crea `Medico` (`BDPostaMedica.sql:97`); la entidad usa `medico` (`Medico.java:8`), igual que `MedicoRepository.java:26`; `MedicoRepository.java:23` y `CitaRepository.java:23` usan `Medico`. `mysqldump --no-data` local exporta las 12 tablas en minúscula, al revés que las otras 11 entidades.
- Impacto: como `MigracionClaves` consulta las tablas antes de abrir el puerto, una tabla ausente **impide arrancar** (mecanismo reproducido en DES-02). En Linux: no verificado.
- Recomendación: unificar a `Medico` en dos líneas (con `lower_case_table_names=1` no debería cambiar nada; correr P01–P28). En la nube, cargar el script y nunca un dump de Windows.

### AUD2-DES-05 — Configuración de producción incompleta
- Evidencia (jar en 8099): `PORT` y `SHOW_SQL=false` funcionan (0 líneas `Hibernate:`; en 8080 por defecto: 1170, y log de 2,2 MB en 8 min con los auditores activos). `/actuator/health` y `/health` → 401 (no hay actuator; la única sonda 200 sin token vista es `GET /api/especialidad`). `SELECT user FROM mysql.user` → solo `root` y cuentas internas. Sin perfil prod ni `server.forward-headers-strategy`. `open-in-view` activo (WARN).
- Impacto: un host con health check marcaría el servicio caído; log ruidoso con SQL en consola durante la demo.
- Recomendación: `SHOW_SQL:false` por defecto, actuator solo `health` público y usuario MySQL con DML. Con TLS no hace falta cambio si `PREFERRED` basta (conexión actual: `SSL/TLS`); con verificación, `sslMode=VERIFY_CA` en `DB_URL`.

### AUD2-DES-06 — Script y migración no reejecutables
- Evidencia: `BDPostaMedica.sql:11-22` y `:335`: DROP comentados; `CREATE TABLE` sin `IF NOT EXISTS`. La migración hace `ADD COLUMN` sin comprobar y la columna ya existe (`show columns from cita` → `slot_activo STORED GENERATED`): repetirla fallaría (no ejecutado). Su consulta previa, corrida en solo lectura, devolvió un grupo `NULL NULL NULL n=2`, aunque el UNIQUE admite NULL: el comentario "si devuelve filas, el ALTER falla" es inexacto para NULL. Esas 2 filas ya no estaban al revisarlas (otro auditor). No hay tabla de versiones (Flyway).
- Impacto: confusión al recargar; baja.
- Recomendación: documentar `DROP DATABASE` antes de recargar y excluir NULL en la consulta previa.

### AUD2-DES-07 — Errores con texto interno
- Evidencia: `GET /api/medico/codigo/abc` con token de paciente → `{"message":"Method parameter 'id': Failed to convert value of type 'java.lang.String' to required type 'java.lang.Integer'…"} 500`. `POST /login` con `{mal`, **sin token** → `{"message":"JSON parse error: Unexpected character…"} 500`.
- Causa: `handleRuntimeException` devuelve `ex.getMessage()` y convierte errores 4xx en 500. Cada uno deja traza completa en el log.
- Impacto: expone clases internas y ensucia la monitorización.
- Recomendación: mensaje genérico y 400 para conversión/parseo, en RFC propia; conservar 409/401/403.

### AUD2-DES-08 — `minDate` en UTC
- Evidencia: `date` → `20:43:02` del 30; `new Date().toISOString().split('T')[0]` → `2026-12-01`. `registrar-cita.component.ts:23` sin cambios. Cálculo reproducido; no probado en pantalla.
- Impacto: de 19:00 a 24:00 (Perú) el calendario excluye hoy.
- Recomendación: fecha con componentes locales y prueba unitaria.

### AUD2-DES-09 — Integración continua y pruebas
- Evidencia: no existe `.github`. `npx tsc -p tsconfig.spec.json --noEmit` → `auth.spec.ts(3,10): TS2305 … 'Auth'`, `usuario.spec.ts(3,10): TS2305 … 'Usuario'`; `npm test` usa ese tsconfig. `tsconfig.unitarias.json` → 0 errores. `e2e/package-lock.json` ignorado (`.gitignore:38`), rango `^1.57.0`, instalado 1.64.1; sin `playwright.config.*` (H-038). `npm ci --dry-run --offline` en frontend → sin conflictos. Falta `engines`.
- Impacto: los PR no tienen control automático; e2e no es reproducible en otra máquina.
- Recomendación: borrar los specs generados (decisión del usuario), versionar el lock de e2e y crear workflow con `ng build` + unitarias.

### AUD2-DES-10 — Código muerto y peso
- Evidencia:
  - `ng build` producción rc=0 (6,2 s): `initial 835.52 kB` (antes 808,17) contra aviso 500 kB / error 1 MB; transferencia 190 kB; advertencia CommonJS jquery; ECharts 1,13 MB diferido.
  - jQuery solo lo importa `legacy/detalle-medico.ts:7` y NgbModal solo `legacy/main-medico.ts`; `scripts` pesa 169 kB en todas las páginas.
  - Sin importador: `core/services/usuario.ts`, `registro.ts`, `medico-module.ts`, `paciente-module.ts`, `detalle-paciente.ts`, `main-cita.ts`, `model-citas-por-especialidad.ts`. Siguen `welcome.ts`, `login-selection.ts` y los routing-module.
  - Rutas `/medico` y `/gestion-pacientes-legacy` sin guard (`app.routes.ts:36-47`).
  - Repo: 716 archivos, 42,4 MB; `docs/entrega` + `docs/evidencias` = 39,9 MB (94 %); 48 hashes MD5 repetidos. Sueltos: `frontend/npm` (0 bytes); `backend/.vscode/launch.json` versionado pese al ignore.
- Impacto: mantenibilidad; si la inicial crece ~165 kB, el build falla.
- Recomendación: RFC de limpieza después de la exposición.

### AUD2-DES-11 — Sin CSP
- Evidencia: `vercel.json` solo tiene `outputDirectory` y `rewrites`; `index.html` sin meta CSP. El backend sí envía `nosniff`, `X-Frame-Options: DENY` y `no-store`.
- Impacto: sin segunda barrera ante XSS, con el token en `localStorage`.
- Recomendación: `headers` en `vercel.json` tras resolver DES-01 (los CDN complican la CSP).

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 |
|---|---|---|---|
| AUD-DES-01 | Resuelto en lo auditado aquí | `WebSecurityConfig` termina en `.anyRequest().authenticated()`; `/` sin token → 401. Detalle: AUD2-SEG | — |
| AUD-DES-02 | Sigue abierto | 9 sitios; 8 `.js` | DES-03 |
| AUD-DES-03 | Resuelto | `CORS_ORIGINS` con 2 orígenes: preflight 200/200; ajeno → 403 | — |
| AUD-DES-04 | Sigue abierto | `Medico.java:8` | DES-04 |
| AUD-DES-05 | Parcial | `DB_URL`, `PORT`, `SHOW_SQL` operativos; falta health, perfil, usuario | DES-05 |
| AUD-DES-06 | Resuelto | Sin/corto `JWT_SECRET` → rc=1, "al menos 32 bytes". Queda en el historial (`git log -S`: `17e2118`) | — |
| AUD-DES-07 | Sigue abierto (no verificado contra base de CVE) | Mismas versiones: core/common/router 20.3.9, cli/build 20.3.8, echarts 6.0.0, vite 7.1.11, piscina 5.1.3, tar 6.2.1 | — |
| AUD-DES-08 | Parcial (no verificado contra base de CVE) | El JAR viejo ya no aplica (1.2.0). Siguen Boot 3.5.6, Tomcat 10.1.46, Security 6.5.5, Connector/J 9.4.0, jjwt 0.11.5 | — |
| AUD-DES-09 | Resuelto (Vercel no verificado) | `vercel.json`, misma carpeta que declara `angular.json` por defecto | — |
| AUD-DES-10 | Sigue abierto | 500 con texto interno | DES-07 |
| AUD-DES-11 | Sigue abierto (solo si cambia de motor) | 10 `nativeQuery`; `DATE_FORMAT` `CitaRepository.java:58`; ENUM, DELIMITER, `IF()` generado | — |
| AUD-DES-12 | Empeoró levemente | 808 → 835 kB | DES-10 |
| AUD-DES-13 | Sigue abierto | 3 CDN sin `integrity` | DES-01 |
| AUD-DES-14 | Sigue abierto | línea 23 | DES-08 |
| AUD-DES-15 | Parcial | `JWT_SECRET` en SETUP; lo demás igual | DES-02 |
| H-008 | Resuelto | `login-comun.ts` + specs | — |
| H-009, H-027 | Resuelto | Sus archivos no aparecen en el barrido de no importados | DES-10 |
| H-010 | Resuelto | `grep CrossOrigin` → 0 | — |
| H-011 | Resuelto | `ng build` sin NG8113 | — |
| H-015 | Resuelto | `CitaController`/`CitaConsultaController` sin repositorio | — |
| H-017 | Resuelto (restos) | Estructura LB-4; queda `frontend/npm` | DES-10 |
| H-019 | Resuelto | 3 `AutenticadorRol` en `autenticacion/` | — |
| H-020 | Resuelto | `@Autowired` → 0; 4 interfaces `I*Service` | — |
| H-021 | Resuelto | No está `com/config` en `git ls-files` | — |
| H-030 | No verificado | Cerrado en RFC-005; no reejecutado | — |
| H-033 | Sigue abierto | 2 TS2305 | DES-09 |
| H-034 | Sigue abierto | 7 archivos presentes | DES-10 |
| H-035 | Sigue abierto | `app.routes.ts:36-47` sin `canActivate` | DES-10 |
| H-038 | Sigue abierto | sin `playwright.config` | DES-09 |
| H-039 | Sigue abierto | 9 controladores con repositorio (10 campos) | — |
| H-040 | No verificado | Corrección documental; tabla no recontada | — |
| H-041 | Resuelto | H-015 (línea 37) lleva la descripción corregida | — |
| H-046 | Resuelto (restos) | Variables y CORS probados en 8099 | DES-05 |
| Obs.: URL en 8 archivos | Sigue abierto | Confirmado y reproducido el fallo de token | DES-03 |
| Obs.: CDN sin integrity | Sigue abierto | Dato nuevo: Font Awesome sin uso | DES-01 |
| Obs.: log ante 409 | Sigue abierto (ruido leve) | Por rechazo: `ERROR SqlExceptionHelper Duplicate entry` + `WARN Reserva rechazada` (`backend.log` 20:38:02) | — |
| Obs.: codificación de BD | Resuelto | `Pediatría`, `Cardiología`, `Miércoles` (15) correctos; búsqueda HEX de mojibake en columnas varchar/text de 10 tablas → 0 | — |
| Obs.: verificador CRLF | Sigue abierto | `FICHA_P1.md` → `bloques: 0, archivos: 0, fallos: 0` | — |
| Obs.: `WelcomeComponent.logout`, `AdminDashboardComponent.logout` | Sigue abierto | Solo los llaman U24–U27; el botón vive en `panel-layout.component.html:55` | DES-10 |
| Obs.: 5 pruebas P3 sin U | Sigue abierto | 5 `it()` sin U en `medico-citas-pendientes…unitaria.spec.ts:24-66`; sin fila propia en PRUEBAS.md (solo U113 cita RFC-015) | — |
| Obs.: pruebas de foco | No verificado | Requiere compilar código anterior | — |
| Obs.: Release "Latest" | No verificado | Externo | — |

## Revisado sin hallazgos
- Versión 1.2.0 coherente en `pom.xml`, `package.json` y lockfile; tag `v1.2.0` sobre `7b2217a`. Detalle: `CHANGELOG.md:12,59` aún dicen "se publica al unirla a `master`".
- `frontend/package-lock.json` versionado y consistente (`npm ls` sin inválidos).
- Arranque sin variables: falla claro y rc=1 (JWT, BD inalcanzable, puerto ocupado); sin `DB_PASSWORD` da "Access denied", como documenta SETUP.
- `CORS_ORIGINS` tolera espacio tras la coma. `MigracionClaves` idempotente (0/0/0 convertidos).
- `ddl-auto=none`; `sql_mode` estricto + `ONLY_FULL_GROUP_BY`; 12 tablas utf8mb4; `mvnw` con `eol=lf`.
- `.env` no existe y está ignorado. Build de producción servido con fallback SPA: login y Mis citas funcionan.

## Datos creados en la BD
Ninguno (solo inicios de sesión de prueba).

## No verificado y limitaciones
- CVE: no verificado contra base de CVE. Fin de soporte de Boot 3.5/Angular 20: Sin registro.
- Vercel, host de backend, MySQL Linux o gestionado, y SETUP ejecutado en un equipo limpio (DES-02 se basa en lectura + arranques fallidos reproducidos).
- En `hang` se simuló una demora de 10 s; el tiempo real depende de la red.
- `mvnw test`, `ng test` y la batería no se ejecutaron. `ng build` actualizó la caché ignorada `frontend/.angular`.
- Para servir el build por intercepción se desactivó en Chromium la comprobación de red local, solo en esa prueba. Scripts y logs en `<SCRATCH>/des`.
