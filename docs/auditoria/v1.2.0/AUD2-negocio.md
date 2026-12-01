# AUD2-NEG — Negocio (v1.2.0)
Ejecución: 2026-11-30 20:52:25 – 20:56:36 (`date`, -05:00). Entorno y herramientas: rama `audit/v1.2.0`, backend 1.2.0 en :8080, `ng serve` en :4200, MySQL local recién cargada (21 citas, 15 pacientes, 15 médicos), sin otros auditores. Node `fetch` con token por rol, Playwright/Chromium (1280 px, dominios externos abortados), cliente `mysql`. Scripts y salidas: `C:/Users/braya/AppData/Local/Temp/claude/85b186d9b1722304/344db812-3fb0-41ec-a1f8-17db9bc342f3/scratchpad/neg/` (`n1.mjs/.txt`, `n2.mjs/.txt`, `n3.sql`, `ui.cjs`, `ui1.txt`, `ui2.txt`).

Abreviaturas: BE = `backend/src/main/java/com/centro_valdiviezo/backend`, FE = `frontend/src/app/features`.

## Resumen
| ID | Título | Gravedad | Relación | Archivo:línea | Esfuerzo | ¿Antes de la exposición? |
|---|---|---|---|---|---|---|
| AUD2-NEG-01 | Un paciente reserva 144 turnos (4 días completos de un médico) en 1,2 s y está en 3 consultorios a la misma hora | Alta | AUD-NEG-01 | BE/services/CitaService.java:46-48 | M | No: regla nueva con RFC; preparar la respuesta |
| AUD2-NEG-02 | La atención no se puede cerrar: ninguna pantalla llega a Atendida, al ingreso, al no-show ni a la historia clínica | Alta (en uso real; en la demo se evita con guion) | AUD-NEG-07, H-031, obs. 2023, obs. "médico sin historia" | FE/medico/services/medico.service.ts:6; FE/medico/medico-citas-aprobadas/; BE/seguridad/WebSecurityConfig.java (historia/evolución) | M / L (historia) | No el código; sí el guion: la demo no mueve los ingresos |
| AUD2-NEG-03 | Cancelar no es un hecho del negocio: el paciente borra la cita (y las cancelaciones del médico); el médico cancela sin motivo y la hora se vuelve a ofrecer al instante | Media | AUD-NEG-08; consecuencia de RFC-012; AUD2-LOG-04 | BE/services/CitaService.java:70-72; FE/paciente/mis-citas/mis-citas.component.ts:55-61; horarios-cita.ts (`ESTADO_CITA_CANCELADA`) | M | No: cambia P12 y la regla; no usar "Eliminar cita" |
| AUD2-NEG-04 | Quien registra primero un DNI se queda con él y la posta no puede recuperar la cuenta | Alta (solo en despliegue) | AUD-NEG-05; la falta de recuperación es nueva | BE/services/PacienteService.java:31-39, 50-61 | M | No: decisión de negocio |
| AUD2-NEG-05 | Los reportes inducen a error: "Últimas 5 citas" mezcla futuras y canceladas sin estado; ingresos sin periodo y recalculados con la especialidad actual | Media | H-024, AUD-NEG-04, AUD-NEG-12; el resumen es nuevo | BE/repository/CitaRepository.java:21-39, 58 | S (resumen) / L (precio) | No: con la semilla las cifras cuadran |
| AUD2-NEG-06 | Los datos de demostración son clínicamente imposibles: hombres en Ginecología, adultos en Pediatría, evoluciones sin atención | Media | Nuevo; amplía obs. 2023 y AUD2-DIS-03 | `database/BDPostaMedica.sql:260-281, 316-327` | S (guion) / M (datos) | Sí, al menos el guion: se lee en Informes |
| AUD2-NEG-07 | README y guía de presentación prometen o declaran cosas que el sistema no hace o ya no pasan | Media | Nuevo | `README.md:8-13`; `docs/entrega/GUIA_PRESENTACION.md` | S | Sí: es documentación, sin riesgo para pruebas |
| AUD2-NEG-08 | No queda quién, cuándo ni por qué cambió una cita | Media (solo en despliegue) | AUD-NEG-10; AUD2-PRI-09 cubre los accesos, no los cambios | tabla `Cita`; CitaService.java:114-128 | M | No: cambia el esquema |

## Matriz de riesgos del dominio
| Riesgo | ¿Aplica? | Evidencia |
|---|---|---|
| Acaparamiento | Sí | 144 de 144 en 1193 ms; NEG-01 |
| Misma hora, varios médicos | Sí | 10:00 con los médicos 12, 13 y 14 → 200 los tres |
| Doble reserva del mismo turno | **No (resuelto)** | Otra persona al mismo turno → 409 |
| No-show / cita vencida | Sí | NEG-02 |
| Suplantación (DNI ajeno) | Sí | NEG-04 |
| Citas fantasma | Parcial | Sin paciente → 403; solo con motivo, o sábado 03:07 → 200 (causa: AUD2-LOG-02/03) |
| Ingresos: canceladas o borradas | No suman; pero el borrado resta | Borrar al paciente atendido: 1210.0 → 1135.0 |
| Ingresos: futuras | Sí | Cita de 2027 marcada Atendida: 1135.0 → 1210.0 (paciente que fija el estado: AUD2-SEG-02 / LOG-04) |
| Ingresos: precio actual | Sí | NEG-05 |
| Cancelación tardía | Sí | Sin plazo; Confirmada eliminada → 200 (NEG-03) |
| Reprogramación | No existe | `grep -ril reprogram` en `frontend/src` y `backend/src/main` → solo un `.spec`. PUT de cita: médico 403, paciente 403. La única vía sería el defecto AUD2-SEG-01 |
| Trazabilidad | Sí | NEG-08 |
| Quién ve qué | Correcto, con huecos | Nadie ve las Atendidas como lista (NEG-02); exceso de datos: AUD2-PRI-04/08 |
| Paciente dado de baja | Sí | Alta con estado 5 → 200, login y reserva 200 (AUD2-LOG-11) |

## Hallazgos

### AUD2-NEG-01 — Acaparamiento
- Evidencia:
```
20:54:13 ACAPARA 2027-06-01..04 (mar-vie) medico 13: 144 ok 0 no, ms 1193
20:54:13 misma hora 10:00 con medico 14 200 / con medico 12 200
20:54:13 pendientes que ve el medico 13: 144
Pantalla, otro paciente: medico 13 2027-06-01 horas 0 | No hay horarios disponibles para esta fecha.
                         medico 13 2027-06-05 (sábado) horas 36
altas anonimas 20 de 20 en 1377 ms
```
- Causa: `crearCita` es un `save()` sin tope por paciente, día ni cruce. RFC-012 lo agrava un poco: la primera reserva ahora bloquea de verdad.
- Impacto: un médico queda sin agenda y debe cancelar una por una (no hay acción en lote ni el admin tiene pantalla de citas). Con el médico lleno, el sistema empuja al paciente real al sábado, cuando no se atiende (H-022). Un tope por cuenta no basta solo: el alta es libre.
- Recomendación: tope de citas activas por paciente y rechazo de cruces a la misma hora, en el servidor. Riesgo: P y E que reservan varias veces con el paciente 1.

### AUD2-NEG-02 — La atención no se cierra
- Evidencia (cita reservada y confirmada: lo máximo que permiten las pantallas):
```
C reservada+confirmada           citasAtendidas 17, totalIngresos 1135.0   (no cambia)
C medico marca Atendida (API), cita de 2027 -> 200   18, 1210.0
C medico ve la Atendida en sus 3 listas (Pendiente/Confirmada/Cancelada): 0/0/0
C medico escribe evolucion -> 403   historia -> 403
C historial del paciente atendido -> []
cita del 2026-11-02 (vencida): medico la confirma -> Confirmada
Estado 5: el paciente lee "Desconocido"; el admin, "Reprogramada"; el médico no la ve en ninguna lista
Semilla: médico 6 (pantalla): "6 Juan Perez Gomez … 2023-07-06 09:00:00 … Aceptar Cancelar"
         médico 1: las 3 listas vacías, aunque tiene 4 Atendidas
```
- Causa: el tipo del frontend solo admite Pendiente, Confirmada y Cancelada; Confirmadas no tiene acciones; no hay regla de vencimiento ni estado de inasistencia; escribir historia o evolución es solo de ADMIN, que no tiene pantalla. `Evolucion_Clinica` no se relaciona con `Cita`.
- Impacto: con el sistema en uso, Atendidas e ingresos se quedan para siempre en la semilla, el no-show no se mide y el historial no crece. **Interacción:** si se fuerza el estado inicial (AUD2-LOG-04 / SEG-02, correcto), la única vía a Atendida será la API del médico o del admin.
- Recomendación: "Marcar atendida" en Confirmadas, solo con fecha cumplida, dentro de la RFC de H-031 (cambia U46: decide el usuario). Historia clínica: RFC aparte. Para la demo: no prometer que los ingresos se mueven.

### AUD2-NEG-03 — Cancelar
- Evidencia:
```
Paciente elimina una Confirmada -> 200 ; médico: Confirmadas 0, Canceladas 0, filas BD 0
  dashboard  antes total 172, canceladas 4 | después total 171, canceladas 4
Médico cancela 06-07 09:00 -> el mismo paciente la re-reserva -> 200 (3 ciclos seguidos: 170, 171, 172)
Canceladas por el médico (3) que el paciente "elimina": citasCanceladas 4 -> 1 ; lista del médico -> 0
Lo que recibe el paciente de una cancelada: {idCita,…,"motivo":"AUD2-NEG ciclo","estado_cita":3}  (sin quién, cuándo ni por qué)
```
- Causa: `DELETE` físico en cualquier estado; RFC-012 libera la hora al cancelar y la disponibilidad es semanal, así que el médico que cancela porque no puede atender no puede retirar esa hora.
- Impacto: el médico pierde turnos confirmados sin enterarse; la cifra de "Citas Canceladas" la reduce el propio paciente; y un médico ausente recibe la misma reserva otra vez.
- Recomendación: que "Eliminar cita" pase a Cancelada, solo en Pendiente o Confirmada futura; decidir si lo cancelado por el médico libera la hora. Riesgo: P12, P22 y `CitaDobleReservaIntegracionTest`.

### AUD2-NEG-04 — Suplantación sin recuperación
- Evidencia:
```
A intruso registra DNI ajeno 200 ; entra y reserva 200
A titular se registra 500 "Duplicate entry '71880003' …" ; login 401
A admin: PUT /api/paciente/actualizar con clave nueva -> 200 ; titular 401 ; intruso sigue entrando (token)
```
- Causa: el alta no verifica identidad y `actualizarPaciente` no copia la clave: no existe restablecimiento en ningún rol.
- Impacto: las alternativas del admin son eliminar la cuenta (cascada de citas e historia, AUD2-PRI-06) o cambiar a mano el DNI del intruso. El PUT con clave responde 200 sin hacerlo. Tampoco hay salida para quien olvida su clave.
- Recomendación: cuenta Inactiva hasta la primera atención presencial (el estado ya existe, hoy sin efecto) y restablecimiento por el admin.

### AUD2-NEG-05 — Reportes
- Evidencia:
```
"Últimas 5 citas": Ginecología = 4 filas idénticas "AUD2-NEG UNO 2027-06-07 09:00" (3 canceladas) + 1 ; Dermatología = 5 de 2027-06-04
Columnas: Especialidad,Paciente,Médico,Fecha,Hora   (sin estado)
Precio MG 50→100: 1135.00 → 1335.00 ; médico 3 Cardiología→Medicina General: 1135.00 → 1015.00
  y sus citas pasadas cambian de especialidad (Cardiología 5 → 1, Medicina General 5 → 9)   [transacción con ROLLBACK]
Cita sin estado: totalCitas 24, porEstado 23, porEspecialidad 23
```
- Causa: `findResumenCitasPorEspecialidad` ordena por fecha DESC sin filtrar fecha ni estado; los ingresos salen de la especialidad **actual** del médico. El cambio de especialidad, "no verificado" en AUD-NEG-04, queda **verificado**.
- Impacto: en cuanto hay reservas futuras, "últimas" significa "más lejanas" y las canceladas repetidas desplazan a las reales. Las tarjetas muestran 21 = 17 + 1 (faltan 3, Pendientes y Confirmadas) y "Total de Ingreso" no dice de qué periodo (todo es 2023).
- Recomendación: agregar el estado y limitar a fechas cumplidas (cambia la salida registrada del resumen en las pruebas). El precio cobrado, con la RFC de H-024.

### AUD2-NEG-06 — Datos de demostración imposibles
- Evidencia:
```
 5 Luis    M 41 Ginecología "Control ginecológico" Atendida
13 Hilario M 83 Ginecología "Ginecologia"          Atendida
19 Felix   M 39 Ginecología "Control Anual"        Atendida
Pediatría: 4 de 4 citas de adultos (38, 39, 43, 38 años)
evoluciones sin cita Atendida previa del mismo paciente y médico: 8 de 11 ; con la misma fecha: 0
Atendidas de pacientes sin historia clínica: 13 de 17
Paciente 1: Mis citas 2023-07-06 con el médico 6 "Pendiente"; pero hay una evolución del 2023-07-15 con ese médico
Pantalla /admin/reportes: "Ginecología Felix Condori… / Hilario Chambi… / Luis Gomez Soto"
```
- Causa: la semilla se escribió sin cruzar sexo, edad, citas e historia; las 3 filas son visibles en Informes.
- Impacto: un jurado de salud lo ve en la primera tabla; también muestra que la reserva no valida edad ni sexo.
- Recomendación: en la demo, no detenerse en esas filas; corregir la semilla con la RFC de "datos de 2023" (cambia P02, P05, P14–P16).

### AUD2-NEG-07 — Documentos que el sistema desmiente
- Evidencia: `README.md`: "reprogramación y cancelación de citas" (no hay reprogramación); "Historias Clínicas: Registro y seguimiento" (solo lectura del paciente); "Administración de personal médico" (`/admin/medicos`: solo tabla y "Actualizar"); "Roles: … Administradores y Pacientes" (falta el médico). `GUIA_PRESENTACION.md` (último cambio 2026-10-21): "P13 sigue fallando", "las 5 que fallan", "LB-0 a LB-8", y pendientes críticos H-016, H-013, H-007 y H-012, que ya están resueltos.
- Causa: no se actualizaron en v1.1.0 ni v1.2.0.
- Impacto: el expositor diría que falta lo que ya se hizo y el README promete lo que no existe. Si la guía era de una exposición anterior (no verificado), conviene decirlo en su primera línea.
- Recomendación: corregir esas líneas. Sin código.

### AUD2-NEG-08 — Trazabilidad de cambios
- Evidencia: 12 tablas, ninguna de auditoría; `SHOW TRIGGERS` vacío; `grep @CreatedDate|@LastModified|EntityListeners` → vacío; `Cita` sin fecha de creación, usuario ni motivo de cambio. Tras NEG-03, de la cita 173 (confirmada y borrada) no queda fila.
- Impacto: ante "yo no cancelé" no hay respuesta. Desde RFC-011 el token ya identifica al actor, pero no se guarda.
- Recomendación: historial de cambios de estado escrito desde `CitaService`.

## Preguntas de jurado que hoy se responden mal
| Pregunta | Qué ocurre hoy |
|---|---|
| "Atienda esta cita y muéstreme el ingreso" | No hay botón; sigue S/ 1,135.00 (NEG-02) |
| "¿Cuántos faltaron?" / "¿Qué atendió hoy el Dr. Santos?" | Sin registro / sus 3 listas vacías (NEG-02) |
| "¿Cuánto se ganó este mes?" | Total histórico sin periodo; el gráfico termina en 2023-12 (NEG-05) |
| "Suba un precio: ¿cambia 2023?" | Sí (NEG-05, H-024) |
| "Cambie una cita de hora" | No existe; eliminar y volver a reservar |
| "¿Quién canceló?" | No se sabe (NEG-03, NEG-08) |
| "¿Puedo reservar todo el día?" | Sí (NEG-01) |
| "¿Y si registro el DNI de otro?" | Lo acepta (NEG-04) |
| "¿Reservan dos personas la misma hora?" | **Bien: 409 y mensaje claro** (mostrar) |
| "¿Un paciente ve las citas de otro?" | Bien por lectura (403); no por escritura hasta corregir AUD2-SEG-01 |

## Seguimiento de hallazgos anteriores
| ID anterior | Estado hoy | Evidencia nueva | AUD2 |
|---|---|---|---|
| AUD-NEG-01 | Sigue abierto | 144/144 en 1,2 s; ya solo con la cuenta propia | NEG-01 |
| AUD-NEG-02 | Parcial | Sin paciente → 403; `{motivo}` solo y sábado 03:07 → 200 | LOG-02/03 |
| AUD-NEG-03 | Sigue abierto | Médico marca 2027 Atendida: 1135→1210 | NEG-02, LOG-04, SEG-02 |
| AUD-NEG-04 | Sigue abierto, ampliado | 1335 / 1015 con ROLLBACK; borrado en cascada 1210→1135 (ya exige ADMIN) | NEG-05, PRI-06 |
| AUD-NEG-05 | Sigue abierto | Intruso 200, titular 500; la clave ya no se devuelve (AUD2-PRI) | NEG-04, LOG-08 |
| AUD-NEG-06 | Sigue abierto | `500 Duplicate entry '71880003' for key 'paciente.dni'` sin token | SEG-04/05, PRI-03 |
| AUD-NEG-07 | Sigue abierto | 0/0/0 listas; 1135 sin cambio | NEG-02 |
| AUD-NEG-08 | Parcial | Ya solo el dueño o el admin; sigue borrando Confirmada y Cancelada; "Eliminar cita" visible en Atendida y Cancelada | NEG-03, LOG-04 |
| AUD-NEG-09 | Parcial | `PUT /api/cita/{id}`: médico 403, paciente 403; estados libres por la ruta del médico | NEG-02, LOG-05, SEG-01 |
| AUD-NEG-10 | Sigue abierto | Sin tabla, trigger ni auditoría JPA | NEG-08 |
| AUD-NEG-11 | Sigue abierto | Alta estado 5 → login y reserva 200 | LOG-11 |
| AUD-NEG-12 | Sigue abierto | 24 / 23 / 23; con la semilla sola cuadra | NEG-05 |
| AUD-NEG-13 | Sigue abierto | `registrar-cita.component.ts:23` (`toISOString`); `calcularHorariosDisponibles` no recibe la hora actual (en vivo: AUD2-LOG UI1) | LOG-03, DIS-06 |
| AUD-NEG-14 | Parcial | Los 15 pacientes de la BD tienen nombres ficticios; queda en capturas | PRI-02; NEG-06 (otro problema de la misma semilla) |
| H-012 | Resuelto (turno exacto) | 2.ª persona → 409 "Ese horario ya fue reservado. Elija otra hora."; el solapamiento sigue en AUD2-LOG-03 | NEG-01 |
| H-024 | Sigue abierto | 1135→1335 y 1135→1015 | NEG-05 |
| H-031 (negocio) | Sigue abierto | Vencida → Confirmada; futura → Atendida; Reprogramada = "Desconocido" | NEG-02 |
| Obs. datos de 2023 / Pendientes vencidas | Sigue abierto | Cita 6 con "Aceptar" activo en la pantalla del médico 6 | NEG-02, NEG-06 |

## Revisado sin hallazgos
- Dashboard (21, 17, 1, 1135.0), `porEstado`, `porEspecialidad` y la suma mensual (265+190+195+150+110+225 = 1135) cuadran con la semilla.
- Canceladas y Pendientes no suman ingresos.
- Confirmar una cita ya borrada → error claro "La cita no existe o no pertenece al médico".
- Paciente y médico ven fecha, hora, motivo y estado iguales en Pendiente, Confirmada y Cancelada.
- Precio visible al reservar (`S/ {{ esp.precio }}`), aunque no se guarda.

## Datos creados en la BD
Pacientes `AUD2-NEG …` (ids 16–39 no contiguos: 22 y uno más, DNI 71880001–03, 71881000–19 y 71880009) y citas `AUD2-NEG …` (desde la id 22, médicos 12, 13 y 14): **todos eliminados** (20:55:47 y 20:56:36, `DELETE` por prefijo). Final: 21 citas, 15 pacientes, 15 médicos. Quedan avanzados los AUTO_INCREMENT. Los `UPDATE` sobre la especialidad 1 y el médico 3 (datos semilla) se hicieron solo dentro de transacciones con ROLLBACK; comprobado después: precio 50.00, especialidad 3.

## No verificado y limitaciones
- No se probó borrado de semilla, ni el efecto de muchas cuentas a la vez sobre varios médicos.
- Que un tope de citas o el cambio de "Eliminar" rompa P12, P13 o P22: estimado por lectura, no ejecutado.
- Edad y sexo: se comprobó la semilla; no se reservó una cita incoherente en vivo (el código no lo valida).
- Obligación legal de conservar historias clínicas y de verificar identidad: no verificado.
- No se ejecutaron `mvn test`, pruebas de Angular ni E2E. `git status -s` al final: solo `?? docs/auditoria/v1.2.0/`, que ya estaba al empezar. No arranqué ni detuve servidores.
