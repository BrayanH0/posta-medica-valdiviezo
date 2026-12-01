# AUD2-CAR — Carga y estrés (v1.2.0)
> Nota del orquestador: la BD se recargó a las 00:03:57 del 2026-12-01 (21 citas, 15 pacientes, 15 médicos, 0 filas `AUD2`), así que las 32 174 citas de abajo ya no existen.

Ejecución: lun 30 nov 2026 23:37:00 – mar 1 dic 2026 00:02:39 (`date`).
Entorno y herramientas: PC de desarrollo con Windows 11, i5-10400F (6 núcleos, 12 hilos) y 15,9 GB de RAM (5,4 GB libres al empezar). Temurin 21.0.12.1, backend 1.2.0 PID 30628 (heap máximo 4,0 GB, `show-sql` activo, Hikari y Tomcat por defecto), MySQL 8.0.46 (`max_connections=151`), Node v24.18.0. k6 y autocannon no están instalados, así que usé scripts de Node (`http` keep-alive, timeout de 30 s). El generador corre en el mismo PC: los números no extrapolan a producción.
Scripts y salidas: `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/car/` (`lib.cjs`, `a.cjs`, `b.cjs`, `*.txt`).

**Fallo propio:** de 23:41:31 a 23:44:00 se solaparon dos tandas. La primera pasó sola a segundo plano a los 180 s y lancé la siguiente. Los resultados afectados se apartaron a `car/solapado/` y se repitieron solos. Las cifras de abajo son todas de corridas sin solape.

## Resumen
| ID | Título | Gravedad | Relación | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-CAR-01 | Cada login retiene una conexión del pool mientras calcula BCrypt: con 50 logins a la vez, una lectura pasa de 2,5 a 318 ms | Media (solo en despliegue) | Precisa la causa de AUD2-REN-08; se combina con AUD2-SEG-03 | `backend/src/main/resources/application.properties` (sin `open-in-view` ni `hikari.*`); `AutenticadorPaciente.java:29-32` | S–M | No: con 5 logins a la vez la lectura sube de 2,5 a 3,2 ms |
| AUD2-CAR-02 | `/api/reportes/resumen` recorre toda la tabla: 14 ms con 4001 citas y 103 ms con 32 195 (52 pet/s como máximo). Informes lo repite cada 10 s | Baja | AUD2-REN-09 (allí solo hasta 2021 citas y sin carga) | `CitaRepository.java:28-39`; `frontend/src/app/features/admin/reportes/admin-reportes.component.ts:27` | M | No: AUD2-REN lo midió en 6,2 ms con 21 citas |

Ninguno es Crítico ni Alto. **Ningún escenario tuvo errores inesperados** (5xx, timeouts o conexiones rechazadas), incluidos 2000 logins concurrentes. El backend no se cayó.

## Resultados
Escalones de ~8 s. Formato: `pet/s · p50/p95/p99/máx` en ms. Error: 0 % en todos (en login inválido lo esperado es 401).

**Logins**
| Conc. | Login válido | Clave mala, DNI existente | DNI inexistente (4 s) |
|---|---|---|---|
| 1 | 15,8 · 63/64/65/65 | 15,7 · 63/64/65/66 | 737 · 1,3/1,5/2,1/3 |
| 10 | 133,7 · 76/78/80/84 | 133,1 · 76/78/81/88 | — |
| 25 | 133,9 · 185/209/286/314 | 133,3 · 187/220/298/309 | — |
| 50 | 128,9 · 382/423/679/772 | 130,7 · 378/407/688/725 | 4848 · 10/12/19/32 |
| 100 | 129,4 · 771/801/812/1505 | 128,6 · 776/804/907/1504 | — |
| 200 | 122,8 · 1581/1773/3335/4983 | 127,7 · 1555/1583/1644/3073 | 4966 · 39/44/47/111 |
| 500 | 127,6 · 3837/4086/5337/5592 | 126,5 · 3888/3945/5397/6888 | — |
| 1000 | 131,9 · 7429/7606/8656/9090 | — | — |
| 2000 | 129,8 · 11687/15117/15482/16994 | — | — |

**Lecturas con 21 citas**
| Conc. | `/api/cita` paciente 1 | `/api/cita` médico 1 | `/api/cita` admin | `/api/citas/medico/1?estado=Pendiente` (devuelve `[]`) | `/api/reportes/dashboard` |
|---|---|---|---|---|---|
| 1 | 670 · 1,4/1,7/2,1/8 | 667 · 1,4/1,6/2,2/4 | 434 · 2,3/2,5/3,4/7 | 584 · 1,6/1,9/2,6/7 | 331 · 3,0/3,3/3,8/5 |
| 10 | 4024 · 2,4/3,5/4,7/8 | 4059 · 2,4/3,2/4,5/7 | 2854 · 3,4/4,4/5,5/9 | 3747 · 2,6/3,5/4,7/7 | 2242 · 4,3/5,3/6,6/14 |
| 25 | 4095 · 6/8/10/20 | 3933 · 6/9/11/16 | 2961 · 8/13/15/25 | 3692 · 7/10/12/37 | 2232 · 11/18/22/36 |
| 50 | 4181 · 12/17/22/37 | 3782 · 13/22/26/42 | 2523 · 18/35/47/85 | 3584 · 13/22/27/47 | 2174 · 22/42/52/79 |
| 100 | 4133 · 23/28/44/117 | 3809 · 25/46/58/89 | 2614 · 38/66/84/153 | 3619 · 27/46/58/104 | 2190 · 42/91/115/203 |
| 200 | 3896 · 50/65/102/144 | 3826 · 51/63/93/151 | 2747 · 70/86/151/245 | 3622 · 54/63/109/166 | 2250 · 87/102/131/241 |
| 500 | 3879 · 127/139/250/343 | 3837 · 128/141/273/359 | 2430 · 199/263/478/559 | 3565 · 138/151/272/349 | 2197 · 220/264/426/491 |

**Con 4001 citas** (3980 del paciente 14 con el médico 7)
| Conc. | admin `/api/cita` (535 KB) | paciente 14 (532 KB) | médico 7, pendientes (803 KB) | paciente 1 (2 citas suyas) | dashboard | resumen |
|---|---|---|---|---|---|---|
| 1 | 39 · 25/26/27/29 | 42 · 24/25/26/27 | 30 · 33/34/35/44 | 664 · 1,5/1,6/2,3/6 | 263 · 3,8/4,0/4,5/7 | 68 · 14/15/18/103 |
| 10 | 224 · 44/52/56/64 | 228 · 43/51/55/62 | 161 · 60/72/123/144 | — | 1819 · 5/6/8/10 | 381 · 24/31/98/287 |
| 25 | 225 · 109/177/240/390 | — | — | — | — | — |
| 50 | 204 · 244/435/469/842 | 210 · 236/425/541/997 | 147 · 336/595/637/901 | 4037 · 12/20/25/40 | 1830 · 26/52/68/122 | 363 · 130/188/256/349 |
| 100 | 203 · 488/925/1255/1834 | 208 · 475/921/1356/2290 | 147 · 676/1243/1313/1902 | — | — | — |
| 200 | 202 · 980/1911/2006/3840 | 203 · 961/1935/2878/6036 | 144 · 1394/2551/2760/4085 | 3951 · 50/59/97/146 | 1830 · 107/128/160/309 | 347 · 532/810/988/1472 |
| 500 | 199 · 2469/3421/4349/6244 | 205 · 2423/3350/4264/5205 | 141 · 3483/4819/6119/7707 | 3776 · 131/146/265/355 | 1796 · 273/313/519/585 | 358 · 1372/1519/1855/2200 |

Médico 7 en `/api/cita` con 3980 citas: 37 pet/s con 1, 200 con 50 (p95 438 ms) y 185 con 200 (p95 2094 ms).
Con 32 195 citas, admin `/api/cita`: 4,4 MB, ~190 ms por petición, 20 pet/s; p95 581 ms con 10 y 2647 ms con 50.

**Reservar** (horarios distintos; primera columna n fijo, segunda 4 s por escalón)
| Conc. | n fijo | 4 s |
|---|---|---|
| 1 | 165 (n=50) · 6/8/13/13 | 201 · 5/6/8/16 |
| 10 | 955 (n=100) · 9/18/20/20 | 1296 · 8/10/12/19 |
| 25 | 1482 (n=250) · 16/26/34/35 | — |
| 50 | 1523 (n=500) · 31/39/50/57 | 1606 · 31/36/44/61 |
| 100 | 1445 (n=1000) · 65/76/104/133 | — |
| 200 | 1435 (n=2080) · 135/147/263/395 | 1590 · 123/136/176/258 |
| 500 | — | 1460 · 329/365/452/491 |

**Contienda por el mismo horario** (10 rondas por escalón): 10, 25, 50, 100, 200 y 500 simultáneas → en las 60 rondas, **exactamente un 200 por ronda** y el resto 409: 90, 240, 490, 990, 1990 y 4990. Ningún 500. p95 de 17, 22, 43, 58, 103 y 312 ms. Cada 409 añade ~0,6 KB al log (AUD2-ROB-07). Los bloqueos mutuos de AUD2-ROB-01 exigen liberar un turno a la vez y no aparecieron aquí.

**Mezcla** (70 % lecturas en 5 endpoints, 20 % login, 10 % reserva)
| Conc. | total pet/s | lectura (`/api/cita` paciente) p50/p95 | login p50/p95 | reserva p50/p95 |
|---|---|---|---|---|
| 1 | 72 | 1,7/2,0 | 63/64 | 5/6 |
| 10 | 593 | 1,8/2,1 | 75/78 | 5/7 |
| 25 | 597 | 23/58 | 97/135 | 26/59 |
| 50 | 551 | 77/132 | 153/216 | 77/136 |
| 100 | 558 | 162/323 | 240/396 | 171/348 |
| 200 | 550 | 336/670 | 417/711 | 341/688 |
| 500 | 544 | 871/1190 | 949/1263 | 876/1233 |

**Punto de quiebre:** no hay por errores. Por latencia:
- Login: ~130/s desde 10 concurrentes.
- Mezcla: ~600/s en total. El quiebre está entre 10 y 25 concurrentes: la p50 de lectura pasa de 1,8 a 23 ms (×13).
- Listas con miles de filas: ~200/s; la p95 supera 1 s con 100 concurrentes (médico) o 200 (admin y paciente).
- El resto crece solo por cola.

**Memoria, pool y log:**
- Java: 444 MB al empezar, ~740 MB tras las primeras lecturas, 1340–1408 MB (máximo estable) con 4001 citas y 1734 MB al final, tras las listas de 4,4 MB (heap 1427 MB reservados, 803 MB usados, de 4 GB). No se forzó un GC, así que no se afirma que haya fuga.
- Tomcat llegó a 200 hilos HTTP (tope por defecto).
- `Threads_connected` de MySQL: 11 al inicio y al final. `Max_used_connections`=30, de las 18:38, anterior a la prueba.
- Log: de 18 960 410 a 403 419 538 bytes (+384 MB en ~24 min). Ni `OutOfMemoryError` ni `Connection is not available` en todo el log.

## Hallazgos
### AUD2-CAR-01 — El login retiene una conexión de la BD durante BCrypt
- Evidencia 1 (`login.txt`): el CPU de Java se queda en ~9,9 núcleos de 12 con 10 a 2000 logins, y el caudal en ~130/s.
- Evidencia 2 (`degr.txt`): 10 lectores constantes más N logins. "Sin SQL" es una petición que acaba en 403 y no toca la BD:
```
logins    0: lectura con SQL p50 2,5  p95 3,5    | sin SQL p50 2,0
logins    5:                  3,2      4,8       |         2,6
logins   10:                 10,4     25,4       |         1,9
logins   20:                 86,5    139,9       |         1,4
logins   50:                318      397         |         1,4
logins  100:                706      794         |         1,4
logins  200:               1496     2910         |        72,4
logins  500:               3811     4087         |      2346
jcmd Thread.print (logins=50):  hilos http=200 esperando Hikari=50  en BCrypt=10 ociosos=140
                  (logins=200): hilos http=200 esperando Hikari=190 en BCrypt=10 ociosos=0
pila del que espera: HikariPool.getConnection ← findByDni ← AutenticadorPaciente.autenticar(:29)
pila del que ocupa:  BCrypt.key ← AutenticadorPaciente.autenticar(:32) ← AuthController.login(:42)
```
- Evidencia 3: con 20 a 100 logins, lo que no usa la BD responde en 1,4 ms y lo que la usa tarda hasta 500 veces más. El freno es el pool, no la CPU. Desde 200 logins también se agotan los hilos de Tomcat.
- Causa: `spring.jpa.open-in-view` está activo por defecto (aviso en `backend.log:38`). La sesión sigue abierta toda la petición y la conexión tomada en `findByDni` no se devuelve antes de `passwordEncoder.matches` (~64 ms). Con 10 conexiones por defecto hay 10 BCrypt a la vez como máximo, y todos los demás endpoints esperan detrás. La cadena exacta (OSIV → no libera) se **infiere** de las pilas y del recuento 10/190.
- Impacto: en uso normal (decenas de usuarios) no se nota. En despliegue, ~50 peticiones simultáneas a `/login` con un DNI existente, sin sesión ni límite (AUD2-SEG-03), dejan lento todo lo que consulta la BD. Precisa AUD2-REN-08: no basta con repartir CPU.
- Recomendación: poner `spring.jpa.open-in-view=false` y comprobar con `jcmd` que la conexión se libera antes de BCrypt, junto con el límite de intentos de AUD2-SEG-03. Riesgo: un acceso perezoso fuera de transacción daría `LazyInitializationException`; correr toda la batería P/U/E. Subir `maximum-pool-size` solo traslada el problema a la CPU. **No bajar el costo de BCrypt.** El efecto del cambio no está verificado: exige reiniciar el backend.

### AUD2-CAR-02 — El resumen de reportes crece con toda la tabla
- Evidencia (`resumen4000.txt` y corrida posterior):
```
4001 citas:  c=1   68 pet/s p50 14,2 ms  | c=10 381 pet/s p50 23,7 | c=500 p50 1372  javaCPU=0,8
32195 citas: c=1  9,6 pet/s p50 103 ms   | c=10  52 pet/s p50 188  javaCPU=0,1
dashboard 32195: c=1 p50 8,4 ms; c=10 781 pet/s
```
- Causa: `ROW_NUMBER()` sobre todas las citas con tres JOIN para devolver 5 por especialidad (`CitaRepository.java:28-39`; `type=ALL` ya visto en AUD2-REN-09). Java casi no usa CPU: el tiempo es de MySQL. Además ocupa una conexión, así que alarga la espera de CAR-01.
- Impacto: cada administrador en Informes lo pide cada 10 s. Con 21 citas no importa; con decenas de miles serían ~100 ms por consulta.
- Recomendación: acotar por rango de fechas dentro de la consulta (p. ej. últimos N meses) y subir el intervalo. Cambia qué filas aparecen: requiere RFC.

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 relacionado |
|---|---|---|---|
| AUD-CAR-01 (`/api/cita` sin paginar) | **Parcial** | Para un paciente normal, resuelto: con 4001 citas, paciente 1 → 3951 pet/s y p95 59 ms con 200 (LB-9: 83 pet/s y 2449 ms). Admin: mejora a 202 pet/s y p95 1911 ms, pero sigue devolviendo todo (535 KB; 4,4 MB con 32 195). Las listas de un paciente o médico con miles de citas tampoco se paginan | REN-09 |
| AUD-CAR-02 (reservas masivas) | **Parcial** | Sin token 401, a nombre de otro 403, horario ocupado 409 (las tres comprobadas). Sin límite de frecuencia ni de cantidad: 3980 de 3980 con 200 en ~3 s (tiempo de envío) desde un solo paciente, y 25 305 en 20 s. 23 229 de las reservas a los médicos 7, 9 y 13 caen en fin de semana o fuera de 08:00–20:00 | NEG-01, LOG-03 |
| AUD-CAR-03 (`show-sql`) | **Parcial** | Ya configurable: `spring.jpa.show-sql=${SHOW_SQL:true}` (`application.properties:6`), pero el valor por defecto sigue en `true`: +384 MB en ~24 min y 2 428 635 líneas `Hibernate:` en el log | DES-05, SEG-07 |
| AUD-CAR-04 (login y médico aguantan) | **Cambió (costo esperado de BCrypt)** | Login: 4959 → 123 pet/s con 200 (~40 veces menos) y 4239 → 130 con 2000; 0 % de errores, pero p95 de 0,5 → 15,1 s con 2000. Cubre la medición que RFC-010 dejó "sin registro". Consulta del médico: 3622 pet/s y p95 63 ms con 200 (LB-9: 3140 y 73), no comparable del todo porque hoy devuelve `[]` | CAR-01, REN-08 |

Otras diferencias con LB-9: reservar con 200, 1430 → 1435 pet/s (igual, pese a JWT e índice único).

## Revisado sin hallazgos
- Doble reserva bajo contienda (hasta 500 simultáneas): un solo 200 siempre.
- Filas frente a respuestas 200: 3980/3980 (n fijo), 25 305/25 305 (4 s), 2829/2829 (mezcla) y 60/60 (contienda). Total 32 174, sin pérdidas ni duplicados (`count(distinct id_medico,fecha_cita,hora_cita)` igual al total por motivo).
- 409, 401 y 403 estables bajo carga; respuesta normal después de la prueba (`GET /api/especialidad` 200 en 2,7 ms).
- Costo del JWT: no limita. Una petición que termina en 403 sin SQL responde en ~2 ms a 2000/s junto a lecturas.

## Datos creados en la BD
32 174 citas con motivo `AUD2-CAR …` (`n` 3980, `t` 25 305, `mezcla` 2829, `c10` a `c500` 10 cada uno), todas del paciente 14, médicos 7, 9, 11 y 13, fechas del 2028-01-01 al 2028-02-04, estado 1. Ningún otro registro creado. La BD tiene 32 195 citas (21 + 32 174): **hay que recargarla antes de seguir**. `AUTO_INCREMENT` queda adelantado también por los 409.

## Estado en que quedó el entorno
Backend PID 30628 arriba y respondiendo (1734 MB), MySQL PID 7484 y `ng serve` PID 26696 sin tocar. No arranqué ni detuve ningún servidor. Log del backend ~403 MB. `git status -s`: solo `docs/auditoria/v1.2.0/` sin seguimiento, como al empezar.

## No verificado y limitaciones
- El efecto de `open-in-view=false` y de otro tamaño de pool, el costo en rendimiento de `show-sql` y una ejecución con heap limitado (exigen reiniciar el backend).
- El generador y MySQL comparten CPU con Java: los topes de ~4000–5000 pet/s pueden ser del generador (usa ~0,8–1 núcleo). k6 o autocannon darían mediciones más finas, si el usuario autoriza instalarlos.
- Lazo cerrado sin corrección de omisión coordinada: con 100 o más concurrentes los p95 reales pueden ser mayores. Solo keep-alive, sin TLS ni red real.
- Reservar se midió con n fijo (menos de 1,5 s por escalón) y con 4 s, no 8 s, para acotar la BD; DNI inexistente, con 4 s.
- Con 4000 citas faltan algunos escalones (los marcados —). El resumen con 21 citas no se midió bajo carga (6,2 ms es de AUD2-REN). `/api/citas/medico/{id}/fecha` solo se midió dentro de la mezcla.
- Escalones cortos: sin prueba de fatiga, así que no se descartan ni se afirman fugas de memoria.
- Los reinicios y caídas bajo carga no se probaron.
