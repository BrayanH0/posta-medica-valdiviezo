# Plan de remediación propuesto (auditoría v1.2.0)

**Es una propuesta: no se ejecutó nada.** Los temas T01–T29 están en [`INFORME.md`](INFORME.md), sección 3. Los números de RFC son sugeridos (la última es RFC-020).

Esfuerzo: S = horas (1 a 3 archivos), M = 1 día, L = varios días o cambia el esquema o las reglas. El cierre previsto es antes del miércoles 2026-12-02 y la exposición es el sábado 2026-12-05 (demostración local).

## Criterio

Antes del sábado entra solo lo que cumple las tres condiciones: (1) daña datos o puede romper la demostración, (2) es S y (3) **no obliga a cambiar una prueba existente**. Lo demás se documenta como trabajo futuro: una regresión la víspera cuesta más que un defecto conocido y explicado.

**Restricción encontrada:** P13 y P22 (2026-10-26), P26 y P27 (2026-11-30) reservan en fechas fijas que **ya pasaron** (`e2e/bateria/bateria.cjs:193,238,305,316`). Una validación "no reservar en el pasado" en el servidor rompería esas 4 pruebas. Por eso T04 no va antes del sábado sin que el usuario decida cómo cambiar las fechas.

## A. Antes del sábado

| Orden | Paquete | Temas | Qué cambia | Esfuerzo | Riesgo para las pruebas |
|---|---|---|---|---|---|
| 1 | **RFC-021 — Alta de cita segura** (hotfix) | T01, T02, T03 (parcial) | En el servidor, al crear: anular `idCita`, fijar el estado Pendiente y rechazar con 400 médico, fecha u hora nulos. Para T03, además, tolerar la hora nula o inválida en `ReporteController` | S (2–3 archivos de backend + pruebas nuevas) | Bajo. Las pruebas que crean citas usan Pendiente o `estado_cita: 1` en lo revisado (`medico-flow`, `medico-citas-pendientes`, `CitaServiceCrudTest`); P13, P22, P26 y P27 envían fecha y hora. **No se ejecutó: hay que correr la batería completa.** No rechazar todavía 25:00 ni fechas pasadas |
| 2 | **RFC-022 — Demostración sin red y tablas del médico** | T05, T20, T29 (solo `ui-nowrap`) | Borrar las 3 líneas de CDN de `index.html`; `ui-table--cards-amplio` en las 4 tablas del médico; `ui-nowrap` en las fechas de 3 tablas | S (6–7 archivos, solo presentación) | Bajo-medio. Bootstrap 5.3.0 (CDN) y 5.3.8 (paquete) conviven hoy: comparar capturas y correr E03–E13. Sigue el "Método de trabajo para cambios de diseño" de `CLAUDE.md` |
| 3 | **Documentación de la entrega** (sin código) | T24 | README y SETUP con pasos probados (cargar la BD, `JWT_SECRET`, `mvnw.cmd`); `GUIA_PRESENTACION.md` al día; nuevas capturas 14, 16, 17 y 18 sin personas reales; H-005, H-006, H-037 y H-042 en `HALLAZGOS.md` | S–M | Ninguno |
| 4 | **Guion de la demostración** (sin código) | T07, T19, T23 | Ver la sección C | S | Ninguno |
| 5 | *Opcional, si 1 a 4 quedan listos y con regresión verde* — **RFC-018** (ya registrada) ampliada | T18 | Bandera de envío en Registrar Cita y Registro; limpiar hora y lista al cambiar de fecha o médico; fecha mínima local; `maxlength` y `trim` | S | Medio: U19–U23, P12 y la prueba de doble reserva. Si alguna exige cambiarse, se detiene y decide el usuario |
| 6 | *Opcional* — **RFC-023 — Editar paciente** | T22 | Copiar `telefono` y deshabilitar Guardar si el formulario es inválido | S | **Medio: U52 caracteriza que el teléfono no se copia (H-032). Cambiarlo cambia esa prueba: lo decide el usuario** |
| 7 | *Opcional* — **RFC-024 — Rutas** | T21 (parcial) | Quitar o proteger `/medico` y `/gestion-pacientes-legacy` y agregar la ruta comodín | S | Bajo; revisar E02 y los spec que naveguen por ruta. Sin borrar `legacy/` (tiene `.spec.ts`) |

**Recomendación:** 1 a 4 sí. 5 solo si sobra tiempo. 6 y 7 pueden esperar.

## B. Trabajo futuro documentado

Ordenado por gravedad y, dentro de ella, por esfuerzo.

| Paquete | Temas | Gravedad | Esfuerzo | Por qué no ahora |
|---|---|---|---|---|
| RFC — Reglas de reserva en el servidor (fecha futura, bloque, disponibilidad, cruces, tope por paciente; H-022, solapamiento) | T04, T06, resto de T03 | Alta | M | Rompe P13, P22, P26 y P27 (fechas fijas) y U76/U77; reglas que decide el negocio |
| RFC — Ciclo de vida de la cita (H-031): transiciones, Atendida, no-show, vencimiento, cancelar en lugar de borrar, baja lógica | T07, T08, T25 (parcial) | Alta | L | Cambia U46, P12 y P22, y el esquema |
| RFC — Ingresos y reportes (H-024): precio en la cita, periodo, estado en el resumen | T13 | Alta | L | Cambia el esquema y la salida de las pruebas de reportes |
| RFC — Endurecer el acceso: límite de intentos, hash ficticio, mínimo de clave, `open-in-view=false` | T10 | Alta (despliegue) | M | Requisito de publicación, no de la demo; `open-in-view` sin verificar |
| RFC — Identidad y alta: DNI único entre tablas, activación presencial, restablecer clave, estado del paciente | T09 | Alta (despliegue) | M–L | Decisión de negocio |
| RFC — URL configurable del frontend (`environment`) | T11 | Alta (despliegue) | M | Toca 8 archivos sin beneficio local |
| Aviso de privacidad y consentimiento | T12 | Alta (despliegue, legal) | M | Necesita texto aprobado |
| RFC — Errores y validación (400/409, mensajes neutros, Bean Validation, límite de cuerpo, log) | T14, T25 (deadlock → 409) | Media | M | `GlobalExceptionHandlerTest` fija el comportamiento actual |
| RFC — Estados de error y espera en pantalla | T19 | Media | M | Muchas pantallas; se evita no apagando el backend |
| RFC — Sesión: existencia del usuario en el filtro, revocación, evento `storage` | T15, T19 (pestañas) | Media | M | Afecta pruebas de integración |
| RFC — Minimización: DTO público de médico | T16 | Media | M | Cambia P03 y dos pruebas de integración |
| RFC — Trazabilidad | T17 | Media | L | Esquema nuevo |
| RFC — Datos semilla coherentes y con fechas relativas | T23 | Media | M | Cambia P02, P05, P14–P16 y E05 |
| RFC — Preparación de despliegue (mayúsculas, health, CSP, CI, usuario MySQL, `SHOW_SQL`) y `npm audit` | T26 | Media (despliegue) | M | Solo al publicar |
| RFC — Rendimiento (Mis Citas con JOIN, fuga de Gráficos, ECharts modular, paginación) | T27 | Media | M | Imperceptible con los datos actuales |
| RFC — Limpieza de código muerto y jQuery | T21 (resto), T27 | Baja | M | Riesgo de regresión sin beneficio visible |
| RFC — Mantenimiento del admin y búsquedas cruzadas | T28 | Baja | M (búsquedas: S) | Sin pantalla |
| RFC — Textos, formatos y accesibilidad restante; AUD-DIS-12 | T29, T08 (`alert()`) | Baja | M | Textos protegidos y P12: decisión del usuario |

## C. Guion de la demostración (sin cambiar código)

1. **Red:** hasta que entre RFC-022, hacer la demostración con la Wi-Fi **desactivada**. Sin red, la aplicación funciona completa; con una red que no responde, queda en blanco.
2. **BD recién recargada** y backend con `SHOW_SQL=false`.
3. **Un perfil de navegador por rol** (las pestañas comparten la sesión).
4. **Pantalla de 1280 px o más con zoom del 100 %** hasta RFC-022: por debajo se recortan las tablas del médico.
5. **De día**, o elegir una fecha desde mañana: desde las 19:00 el calendario bloquea "hoy". No elegir sábado ni domingo.
6. **Recorrido:** reservar como paciente 1 con el médico 1, entrar como médico 1 y confirmar (la semilla del médico 1 tiene las 3 listas vacías).
7. **Mostrar con confianza:** dos personas al mismo horario (409 con mensaje claro), accesos ajenos (403), token vencido, menú en el celular.
8. **No usar:** "Eliminar cita", "Eliminar paciente", doble clic en Confirmar. No detenerse en las filas de Ginecología de Informes.
9. **No prometer** que los ingresos se mueven: ninguna pantalla marca Atendida. Es trabajo futuro (H-031).
10. Respuestas preparadas: la tabla "Preguntas de jurado" de [`AUD2-negocio.md`](AUD2-negocio.md).

## D. Decisiones que necesita el usuario

1. ¿Se aprueba RFC-021 como hotfix (PATCH, v1.2.1) o entra por `develop`? Recomendación: hotfix desde `master`, como RFC-010, por ser crítica y pequeña.
2. ¿RFC-021 y RFC-022 salen en una misma línea base? Recomendación: sí, LB-13, con una sola regresión completa final; son RFC y commits separados.
3. Fechas fijas de P13, P22, P26 y P27: ¿se cambian a fechas relativas? Hace falta antes de T04.
4. U52 y `GlobalExceptionHandlerTest` fijan comportamientos defectuosos: ¿se autoriza cambiarlos en su RFC?
5. ¿Se registran los hallazgos nuevos en `HALLAZGOS.md` (H-049 en adelante) y como issues, por tema (29) o solo los que se van a trabajar?
6. ¿Se autoriza `npm audit` (consulta externa) para cerrar AUD-DES-07?
