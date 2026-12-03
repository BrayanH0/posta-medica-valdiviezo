# Pantallas del sistema (v1.2.x)

Capturas tomadas el **2026-12-02 entre 19:42:55 y 19:43:25** con Playwright (ventana de 1280×800, página completa, con la página arriba), sobre la **unión local de `feature/rfc-022-sin-cdn`, `feature/rfc-023-datos-ejemplo` y `docs/pre-expo`** (rama temporal `tmp/union-pre-expo`, commit `a8f2bd8`: lo que será v1.2.3). Antes se recargó la base de datos (`DROP DATABASE` + `source database/BDPostaMedica.sql`, 21 citas), así que todos los datos que se ven son los del script, **ficticios** (RFC-017). No se registró ni se confirmó ninguna cita. Durante las capturas no hubo ninguna petición fuera de `localhost` (RFC-022).

Reemplazan a las capturas del 2026-10-21 (LB-8), que mostraban la interfaz anterior a RFC-019 y nombres de personas públicas reales de los datos de entonces (H-042, AUD2-PRI-02). Esas siguen en el historial de Git.

Usuarios: paciente 1 (Juan Perez Gomez, `12345678`), médico 1 (Jorge Santos Ruiz, `10000001`) y el administrador (`87654321`), todos con la clave `123456`. Las listas de citas del médico 1 están vacías en el script (sus citas están Atendidas), así que para esas 3 pantallas se entró con los médicos que tienen citas en ese estado: pendientes → médico 6 (Ruben Salazar Ticona), confirmadas → médico 2 (Carla Paredes Luna) y canceladas → médico 4 (Lucia Flores Huaman).

En las capturas de página completa más altas que la ventana (07, 16, 17 y 18), el menú lateral se corta a los 800 px: mide lo que mide la ventana y queda fijo al desplazar la página. Es un efecto de la captura, no de la pantalla.

## Acceso

![Selección de rol](pantallas/01-seleccion-rol.png)
**01 – Selección de rol** (`/login-selection`): el usuario elige si es paciente, médico o administrador.

![Login paciente](pantallas/02-login-paciente.png)
**02 – Login de paciente** (`/login-paciente`): DNI y contraseña; desde aquí se va al registro.

![Login médico](pantallas/03-login-medico.png)
**03 – Login de médico** (`/login-medico`).

![Login administrador](pantallas/04-login-admin.png)
**04 – Login de administrador** (`/login-admin`).

![Registro](pantallas/05-registro.png)
**05 – Registro de paciente** (`/registro`): un paciente nuevo crea su cuenta (`POST /api/paciente/crear`).

## Paciente

![Bienvenida](pantallas/06-paciente-bienvenida.png)
**06 – Inicio del paciente** (`/welcome`): saludo y accesos a Registrar cita y Mis citas.

![Registrar cita](pantallas/07-paciente-registrar-cita.png)
**07 – Registrar cita** (`/paciente/registrar-cita`): Medicina General, Dr(a). Jorge Santos Ruiz, lunes 2026-12-07, 10:00, motivo "Control general"; a la derecha, el resumen. Se muestran los bloques libres de 20 minutos de 08:00 a 19:40. La cita no se confirmó.

![Mis citas](pantallas/08-paciente-mis-citas.png)
**08 – Mis citas** (`/paciente/mis-citas`): las 2 citas del paciente 1 en el script: 2023-07-01 Atendida (Jorge Santos Ruiz) y 2026-12-07 Pendiente (Ruben Salazar Ticona). Desde RFC-023, la pendiente se fecha la semana siguiente a la carga de la BD.

![Historial médico](pantallas/09-paciente-historial-medico.png)
**09 – Historial médico** (`/paciente/historial-medico`): tipo de sangre O+, alergias y 3 evoluciones con diagnóstico CIE (Hipertensión esencial), cerradas.

## Médico

![Inicio médico](pantallas/10-medico-inicio.png)
**10 – Panel médico, inicio** (`/medico-dashboard`), médico 1: saludo y accesos a Pacientes y a las 3 listas de citas.

![Citas pendientes](pantallas/11-medico-citas-pendientes.png)
**11 – Citas pendientes** (médico 6): cita 6 de Juan Perez Gomez, 2026-12-07 09:00, "Dolor cabeza", con Aceptar y Cancelar.

![Citas confirmadas](pantallas/12-medico-citas-confirmadas.png)
**12 – Citas confirmadas** (médico 2, ruta `/medico-dashboard/citas-aprobadas`): cita 2 de Maria Lopez Quispe, 2026-12-08 10:00, "Consulta pediátrica".

![Citas canceladas](pantallas/13-medico-citas-canceladas.png)
**13 – Citas canceladas** (médico 4): cita 4 de Ana Torres Paz, 2023-07-04 12:00, "Problemas de piel".

![Pacientes del médico](pantallas/14-medico-pacientes.png)
**14 – Pacientes del médico** (médico 1, `/medico-dashboard/pacientes`): los 4 pacientes que tienen citas con él (Rosa Mamani Huillca, Juan Perez Gomez, Teodoro Quispe Ancco y Justo Yupanqui Layme), con el botón Resumen.

## Administrador

![Inicio admin](pantallas/15-admin-inicio.png)
**15 – Panel admin, inicio** (`/admin/inicio`): saludo y accesos (texto fijo, no consulta el backend).

![Pacientes admin](pantallas/16-admin-pacientes.png)
**16 – Gestión de pacientes** (`/admin/pacientes`): los 15 pacientes con Editar y Eliminar. Las columnas Estado y Ubigeo muestran el número de ID, no el nombre.

![Médicos admin](pantallas/17-admin-medicos.png)
**17 – Gestión de médicos** (`/admin/medicos`): los 15 médicos con su CMP y especialidad.

![Reportes admin](pantallas/18-admin-reportes.png)
**18 – Informes** (`/admin/reportes`): 21 citas, 17 atendidas, 1 cancelada, ingreso total S/ 1,135.00 (calculado con el precio actual de la especialidad, H-024) y el resumen por especialidad. Las filas de Ginecología muestran pacientes varones: datos de ejemplo pendientes (H-064).

## Procedimiento

Script de Playwright en el scratchpad de la sesión (`pantallas.cjs`, no versionado): entra con cada usuario en un contexto nuevo, navega por ruta, quita el foco, sube la página y toma la captura. La primera tanda (19:42) se repitió porque en la 07 la página había quedado desplazada al escribir el motivo, y el menú lateral salía corrido hacia abajo.
