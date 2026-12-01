# AUD2-REN — Rendimiento (v1.2.0)
> Nota del orquestador: el servidor del auditor en 127.0.0.1:4310 (PID 31940) se detuvo después de recibir el informe (comprobado antes: `node … ren/server.cjs`), y la BD se recargó a las 23:19:40, así que el `AUTO_INCREMENT` avanzado que se menciona abajo ya no existe.

Ejecución en dos tramos. Tramo 1: cortado por el límite de la API (HTTP 429); hora de inicio: Sin registro en mi carpeta, que estaba vacía al retomar. No se usa ningún dato suyo. Tramo 2: lun 30 nov 2026, 23:02:48 – 23:18:22 (`date`). Todas las cifras son del tramo 2.
Entorno y herramientas: rama `audit/v1.2.0` (`6d4f1ab`), backend 1.2.0 PID 30628 con `show-sql`, `ng serve` PID 26696, MySQL 8.0.46, Playwright Chromium y Node. El build de producción se sirvió con gzip desde `<SCRATCH>/ren/dist` (:4310). Lo externo se bloqueó con `--host-resolver-rules` (todo host no local falla al instante), sin interceptar peticiones, así que los preflight y la caché son los reales del navegador. Corrí solo. Scripts en `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/ren/`: `api.cjs`, `web.cjs`, `poll.cjs`, `explain.sh`, `server.cjs`, `eb/m.cjs`.

## Resumen
| ID | Título | Gravedad | Relación (H-/AUD-/Nuevo) | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-REN-01 | "Mis Citas": 1+2N peticiones; con 135 citas hace 271 (17,4 s con red lenta) | Media | H-014, AUD-REN-05 | `frontend/src/app/features/paciente/mis-citas/mis-citas.component.ts:36-46` | M | No: con 2 citas son 5 peticiones y 152 ms |
| AUD2-REN-02 | "Historial Médico": 2+2N peticiones, sin deduplicar | Baja | H-014, AUD-REN-04 | `.../historial-medico/historial-medico.component.ts:36-62` | M | No: 8 peticiones y 160 ms con los datos actuales |
| AUD2-REN-03 | Desde RFC-011 casi cada URL de la API añade un preflight, sin `Access-Control-Max-Age`, y las respuestas van sin caché ni compresión | Baja (Media solo en despliegue) | Nuevo (RFC-011) | `backend/.../seguridad/WebSecurityConfig.java:139-152`; `application.properties` | S | No: en local no se nota |
| AUD2-REN-04 | "Gráficos" pierde memoria en cada visita: `resize` sin retirar y ECharts sin `dispose()` | Media | Nuevo | `.../cant-estado-cita/cant-estado-cita.ts:62-68,73,124,168` | S | No: unos 0,45 MB por visita; no se nota en una demo |
| AUD2-REN-05 | ECharts completo: 1,13 MB, el doble de FCP con red lenta | Baja | AUD-REN-03 | `cant-estado-cita.ts:4` | S | No: 244 ms en local; toca una pantalla protegida |
| AUD2-REN-06 | El bundle inicial creció a 835,52 kB (+27,35 sobre LB-9) | Baja | AUD-REN-02/08, AUD2-DES-10 | `frontend/angular.json:21-29`; `app.ts:3,8` | M | No: riesgo de regresión sin beneficio visible |
| AUD2-REN-07 | "Informes" consulta cada 10 s, sin comprobar visibilidad y sin cancelar la consulta anterior | Baja | AUD-REN-06 | `.../reportes/admin-reportes.component.ts:27-31` | S | No: se detiene bien al salir |
| AUD2-REN-08 | Login con BCrypt: unos 66 ms de CPU; una ráfaga de logins retrasa al resto | Baja (solo en despliegue) | Nuevo (RFC-010); AUD2-SEG-03/04 | `backend/.../config/PasswordConfig.java` | S–M | No: el costo es el esperado |
| AUD2-REN-09 | Listas del médico y `/api/cita` sin paginar (601 filas = 6708 nodos) | Baja | AUD-ROB-07 | `CitaRepository.java` (`findCitasDeMedicoPorEstado`); `CitaController.java:26-36` | M | No: con 2021 citas responde en 24 ms o menos |

Ningún hallazgo de rendimiento bloquea la exposición. El riesgo de carga el día de la demo es el CDN, ya registrado en AUD2-DES-01 / AUD2-DIS-01.

## Mediciones
**SQL por petición** (líneas `^Hibernate:`, 7 repeticiones): 1 en los 20 endpoints medidos, salvo `/api/reportes/dashboard` = 4. Login: paciente 1, médico 2, admin 3, fallido 3. Con 21 citas las medianas son de 4,8 a 8,4 ms.

**Con 2021 citas** (2000 insertadas; médico 6 con 1001, paciente 1 con 135), en mediana:
| Endpoint | 21 citas | 2021 citas |
|---|---|---|
| admin `/api/cita` | 2811 B, 8,4 ms | 302 108 B, 24,2 ms (máx. 51,3) |
| paciente `/api/cita` | 268 B, 5,6 ms | 20 115 B, 6,5 ms |
| médico `/api/cita` | 533 B (médico 1), 4,9 ms | 148 364 B (médico 6), 10,5 ms |
| médico, Pendiente | 2 B, 5,8 ms | 128 990 B, 10,3 ms |
| `/reportes/resumen` | 6,2 ms | 12,6 ms |
| `/reportes/dashboard` | 8,1 ms | 7,1 ms |

El SQL por petición no cambia con el volumen: no hay N+1 en el backend.

**Peticiones por pantalla** (GET + preflight; dev y prod dieron lo mismo en las 13 pantallas comparables, revisadas una a una en la salida; de `/admin/cant-estado-cita` solo leí la cifra de producción en la corrida con 2021 citas y en la de red lenta):
| Rol | Pantalla: GET + preflight |
|---|---|
| Paciente | welcome 0; mis-citas 5+4; historial 8+6; registrar-cita 1+1 |
| Médico | inicio 0; pacientes, pendientes, aprobadas y canceladas 1+1 cada una |
| Admin | inicio 0; pacientes 1+1; médicos 1+1; reportes 2+2 (más el ciclo de 10 s); gráficos 3+3 |

Cada carga intenta además 3 URL externas (AUD2-DES-01).

**Carga** (mediana de 3; LCP = FCP salvo donde se indica; "lento" = 1,6 Mbps, 150 ms de latencia y CPU ×4):
| Pantalla | Dev FCP / transferido | Prod FCP / transferido | Prod lento: FCP / última API |
|---|---|---|---|
| login-selection | 184 ms / 4288 KB | 144 ms / 267 KB | no medido |
| welcome | 180 / 4288 | 132 / 267 | 2088 ms / — |
| mis-citas | 188 / 4314 | 136 / 270 | 2240 / 2751 |
| historial | 184 / 4321 | 136 / 270 | 2232 / 2913 |
| citas-pendientes | 184 / 4342 | 136 / 271 | 2380 / 2429 |
| admin/reportes | 240 / 4333 | 160 / 271 | no medido |
| cant-estado-cita | 320 / 7088 | 244 / 636 (con 2021 citas) | 4496 / 4985 (LCP sin registro) |

Estas cifras son sin CDN (fallo inmediato): lo real con CDN será peor. No son comparables con M7 de la auditoría anterior, que interceptaba peticiones.

## Hallazgos
### AUD2-REN-01 — "Mis Citas": 1+2N peticiones
- Evidencia: `node web.cjs prod` con 135 citas → `/paciente/mis-citas ultimaAPI=611 | GET=271 preflight=11 distintas=9`, con `"/api/especialidad/1":91,"/api/medico/codigo/6":68`. Dev: 728 ms. Red lenta: `ultimaAPI=17443`. Con los datos semilla (2 citas): 5 GET.
- Causa: `forEach` con `medico/codigo` y dentro `especialidad` (líneas 40-46), sin memoria de los id ya pedidos. 271 peticiones con solo 9 URL distintas.
- Impacto: crece con el historial del paciente; 135 citas es un caso extremo, pero la pendiente (2 por cita) es real. Cada GET medido es 1 SQL.
- Recomendación: endpoint del paciente con JOIN (como `findCitasDeMedicoPorEstado`), con RFC. Paso intermedio: pedir cada id una sola vez. Riesgo: pruebas que fijen el número o el orden de peticiones de Mis Citas.

### AUD2-REN-02 — "Historial Médico"
- Evidencia: 8 GET + 6 preflight para 3 evoluciones: `{"/api/historia_clinica":1,"/api/evolucion_clinica":1,"/api/medico/codigo/6":1,"/api/cie/5":3,"/api/medico/codigo/1":2}`.
- Causa: líneas 54-62. La descarga total que tenía AUD-REN-04 ya no existe: `/api/evolucion_clinica` del paciente 1 devuelve 390 B (antes 1446 B) porque el backend filtra por `findByIdPaciente` (`Evolucion_ClinicaController.java:27`).
- Impacto y recomendación: como REN-01, a menor escala.

### AUD2-REN-03 — Preflight por URL, sin caché ni compresión
- Evidencia: `OPTIONS /api/cita` → 200 con `access-control-allow-*` y **sin** `access-control-max-age`. `GET` con `Accept-Encoding: gzip` → `content-encoding: null`, `cache-control: no-cache, no-store, max-age=0`. En el navegador, 1 preflight por URL distinta en las pantallas de una sola petición, y 4 de 4 URL en mis-citas.
- Causa: la cabecera `Authorization` (RFC-011) obliga al preflight entre :4200 y :8080; `CorsConfiguration` no llama a `setMaxAge` y `application.properties` no tiene `server.compression`.
- Impacto: una ida y vuelta extra antes de los datos en cada URL nueva; no se nota en localhost. El `no-store` es correcto para datos de salud y no debe quitarse; solo los catálogos (especialidad, CIE) podrían cachearse.
- Recomendación: `setMaxAge(3600L)` y `server.compression.enabled=true`. Beneficio no medido. Riesgo: pruebas de CORS, si comprueban cabeceras exactas.

### AUD2-REN-04 — Fuga en "Gráficos"
- Evidencia (`poll.cjs`, con recolección de basura forzada):
  ```
  base (1 visita)            heap 12.9MB nodos 211 listeners 84  resize add/rem 3/0
  control: 20 ciclos Medicos heap 13.6MB nodos 211 listeners 84  resize 3/0
  Graficos +10 ciclos        heap 18.5MB nodos 571 listeners 484 resize 13/0
  Graficos +20 ciclos        heap 22.0MB nodos 931 listeners 884 resize 23/0
  ```
  Por visita: +36 nodos y +40 listeners retenidos y 1 `resize` nunca retirado; el heap crece unos 0,35–0,5 MB. El control no acumula nodos ni listeners.
- Causa: `cant-estado-cita.ts:63` registra una función anónima en `window`; la clase no tiene `ngOnDestroy` ni llama a `dispose()`.
- Impacto: en una pestaña de administrador abierta todo el día la memoria crece; además, cada cambio de tamaño llama a `resize()` sobre gráficos ya destruidos.
- Recomendación: `ngOnDestroy` con `removeEventListener` y `dispose()` de los tres. Riesgo bajo; ECharts es un punto delicado de RFC-019, así que conviene aprobarlo aparte.

### AUD2-REN-05 — ECharts completo
- Evidencia: `chunk-ZIL3SQPD.js 1130493 B` (echarts 886K + zrender 213K). Medido con esbuild en mi carpeta: completo 1 126 738 B (gzip 374 258), modular con pie, barras y líneas 555 467 B (gzip 187 271): **la mitad**. Red lenta: FCP 4496 ms contra 2088–2380 de las otras pantallas medidas.
- Causa: `import * as echarts from 'echarts'` (línea 4).
- Recomendación: `echarts/core` con `use([...])`. Riesgo: un componente sin registrar falla solo en ejecución. El ahorro se midió fuera de Angular, no en el build real.

### AUD2-REN-06 — Bundle inicial
- Evidencia: `npx ng build` (23:03:40–23:03:50) → `Initial total 835.52 kB | 190.35 kB`; aviso `Budget 500.00 kB was not met by 335.52 kB`. LB-9: 808,17 / 183,14. Coincide con AUD2-DES-10.

| Chunk | LB-9 | v1.2.0 |
|---|---|---|
| estilos | 230,97 | 244,99 (bootstrap 226K + `styles.css` 14K) |
| core + common + rxjs | 173,57 | 197,28 (`@angular/common` 25K → 42K) |
| scripts (jQuery + Bootstrap + Popper) | 169,18 | 169,18 |
| router | 91,30 | 91,30 |
| main | 34,30 | 32,28 |
| cant-estado-cita (diferido) | 1,13 MB | 1,13 MB |
| main-medico (diferido, jQuery 86K) | 96,44 | 96,41 |

- El rediseño no es lo que pesa: `styles.css` aporta 14K. Lo evitable sigue siendo scripts globales (169 kB) y ng-bootstrap (17K en un chunk inicial; `NgbModule` está en `app.ts:8` y `main.ts`, pero `NgbModal` solo lo usa la pantalla legacy).
- Fuentes: en las pantallas donde se registraron (inicio de los 3 roles) solo se descarga `inter-latin.woff2` (48,6 KB, precargada, `font-display: swap`), terminada a los 11–19 ms. No entra en el presupuesto de Angular.
- Recomendación: la de AUD2-DES-10. Margen hasta el error de 1 MB: unos 164 kB.

### AUD2-REN-07 — Refresco de "Informes"
- Evidencia:
  ```
  en Informes (22s): 4  10.5s dashboard, resumen, 20.5s dashboard, resumen
  tras salir a Inicio (14s): 0
  tras 5 entradas/salidas (14s): 0
  tras cerrar sesion (14s): 0
  token invalido (25s): 2 → url /login-selection?sesion=expirada
  dashboard simultaneas con respuesta de 25 s: max 3
  ```
- **Se detiene bien** al salir de la pantalla, al cerrar sesión y ante un 401, y no se acumula entre visitas. Queda: 2 GET y 5 SQL por ciclo, sin comprobar la visibilidad de la pestaña, y `console.log` de las estadísticas en cada ciclo (línea 49).
- Causa: `interval(10000)` llama a `actualizarDatos()` con `subscribe` sueltos; `switchMap` se importa y no se usa, por eso una respuesta lenta se solapa con la siguiente (retraso simulado).
- Recomendación: `switchMap`/`exhaustMap`, pausa con `document.hidden` y quitar el `console.log`.

### AUD2-REN-08 — Costo de BCrypt y del filtro JWT
- Evidencia (20 repeticiones): paciente 66,5 ms; médico 66,4; admin 68,2; clave mala 67,3; **DNI inexistente 4,7 ms** (la enumeración por tiempo ya es AUD2-SEG-04). 30 logins en paralelo: 240 ms en total, todos 200. Durante 60 logins simultáneos, `GET /api/especialidad` pasó de 5,1 a 232 ms (solo 4 muestras; cliente y servidor en la misma máquina).
- Filtro JWT (3 × 300 peticiones): sin cabecera 2,0 ms, token válido que termina en 403 2,8–2,95 ms, con **0 SQL**. El filtro cuesta del orden de 1 ms y no consulta la BD.
- Causa: `new BCryptPasswordEncoder()` (costo 10; hashes `$2a$10$`). Es lo correcto: no bajar el costo.
- Recomendación: limitar intentos de login (AUD2-SEG-03), que también acota la CPU.

### AUD2-REN-09 — Listas sin paginar
- Evidencia: `citas-pendientes` con 601 citas → `filas=601 nodos=6708`, 153 ms en local y 3184 ms con red lenta (129 KB sin comprimir). `/api/cita` de admin: 302 KB.
- EXPLAIN con 2021 citas: `findCitasDeMedicoPorEstado` → `e type=ALL rows=5; Using temporary; Using filesort`, `c key=estado_cita rows=505 filt=49.53`: lee las pendientes de todos los médicos y descarta la mitad. `resumen` → `c type=ALL rows=2021` (ROW_NUMBER sobre toda la tabla). Ambas en 13 ms o menos.
- Recomendación: paginar o limitar por rango de fechas cuando haya uso real. Un índice `(id_medico, estado_cita, fecha_cita, hora_cita)` solo si se mide el problema; no se probó.

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 relacionado |
|---|---|---|---|
| AUD-REN-01 (CDN) | Sigue abierto | 3 URL externas en las 14 pantallas + login-selection; FA sin uso (AUD2-DES-01). El CSS propio en prod ya no bloquea (`media="print" onload`); el del CDN sí | AUD2-DES-01, DIS-01 |
| AUD-REN-02 (bundle) | Empeoró levemente | 808,17 → 835,52 kB; 183,14 → 190,35 transferidos | REN-06 |
| AUD-REN-03 (ECharts) | Sigue abierto | 1 130 493 B; alternativa modular medida (−51 %) | REN-05 |
| AUD-REN-04 (Historial) | Parcial | 8 GET igual; la descarga total se resolvió (1446 → 390 B) | REN-02 |
| AUD-REN-05 (Mis Citas) | Parcial | Cascada igual (5 GET; 271 con 135 citas); `/api/cita` ya solo trae lo propio (268 B contra 2811 B del admin) | REN-01 |
| AUD-REN-06 (Informes 10 s) | Sigue abierto | 2 GET cada 10 s; se detiene bien | REN-07 |
| AUD-REN-07 (índice) | Resuelto para médico + fecha | RFC-012: `key=uq_cita_medico_fecha_hora rows=20 filt=100.00` (antes `filtered 10.00`). La UNIQUE reemplaza al índice simple `id_medico`. La consulta por estado no la usa con volumen | REN-09 |
| AUD-REN-08 (jQuery doble) | Sigue abierto | `scripts` 169,18 kB + `chunk-PGKJEHQM.js` con jquery 86K | REN-06 |
| AUD-REN-09 (login en serie) | Sigue igual (informativo) | 1/2/3/3 SELECT, por índice `const`; hoy domina BCrypt (unos 66 ms) | REN-08 |
| H-014 | Abierto | 5 GET con 2 citas; 271 con 135 | REN-01, REN-02 |

## Revisado sin hallazgos
- Sin relaciones JPA en `model/` (grep vacío): no hay N+1 de Hibernate.
- `dni` UNIQUE en las 3 tablas, `type=const`; `id_paciente` e `id_historia` indexados.
- Módulo médico y pantallas de admin: sin peticiones repetidas.
- `HostListener` del marco y de los modales: el control de 20 ciclos no acumuló listeners. El resto de suscripciones son HTTP de una sola respuesta.
- Rutas diferidas: 12 kB o menos por pantalla, salvo ECharts y legacy.

## Datos creados en la BD
- 2000 citas con motivo `AUD2-REN cita de carga N` (médicos 6 a 15, fechas desde 2027-01-01), insertadas a las 23:14:43 y borradas a las 23:17:58: `borradas 2000`. Conteos finales: 21 citas (máx. id 21), 0 `AUD2-REN`, 15 pacientes, 15 médicos, 11 evoluciones, 5 historias. El volcado de `Cita` antes y después tiene el mismo md5 (`e50651c5…`).
- **Queda un efecto:** `AUTO_INCREMENT` de `Cita` pasó de 22 a 2069 (no lo revertí: sería un ALTER). Conviene recargar la BD antes de otra auditoría o de la demo si importan los id. También ejecuté `ANALYZE TABLE Cita` dos veces (solo estadísticas).

## No verificado y limitaciones
- **Servidor propio aún encendido:** PID 31940 en 127.0.0.1:4310 (`ren/server.cjs`). No lo detuve porque COMUN.md prohíbe matar procesos; se apaga solo a los 40 min (hacia las 23:46). Backend y `ng serve` quedaron como estaban.
- **Escritura dentro del repositorio:** `ng build`, aunque salió a mi carpeta, actualizó `frontend/.angular/cache/20.3.8/proyecto_valdiviezo/.tsbuildinfo` (ignorado por Git). `git status -s` muestra solo `docs/auditoria/v1.2.0/`, que ya estaba.
- No monitoreé la red de `ng build`; no pide nada externo que yo sepa. El navegador no pudo salir (resolución bloqueada).
- Pestaña oculta real: no verificada; en headless `visibilityState` siguió en `visible`. La falta de pausa sale del código.
- Preflight en cada ciclo de Informes: inferido, no contado.
- Sin Lighthouse (no hay TBT ni CLS). Dev es modo desarrollo. La red lenta está simulada y no se midió el costo real del CDN. `registrar-cita` solo se midió en su carga inicial, no el recorrido completo.
- No se midió el tiempo de respuesta del modal con 600 filas, ni el heap en sesiones de más de 21 visitas a Gráficos.
