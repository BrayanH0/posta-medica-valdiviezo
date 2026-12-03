# Sistema de Citas Médicas - Posta Médica Valdiviezo

Aplicación web para reservar y gestionar citas médicas, con tres roles: **paciente**, **médico** y **administrador**. Versión **1.2.x** (ver `CHANGELOG.md`).

## 📋 Qué hace

- **Paciente:** se registra, reserva una cita (especialidad, médico, fecha y hora libre), ve sus citas y su historial médico.
- **Médico:** ve sus citas pendientes, confirmadas y canceladas, acepta o cancela las pendientes y consulta el resumen de sus pacientes.
- **Administrador:** gestiona pacientes y médicos y ve informes y gráficos (citas por estado, ingresos).
- **Seguridad:** claves guardadas con BCrypt, sesión con token JWT (2 horas) y cada rol accede solo a lo suyo (RFC-010 y RFC-011). Dos personas no pueden reservar el mismo horario (RFC-012).

## 🛠️ Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Java 17, Spring Boot 3.5.6, Spring Security + JWT, Spring Data JPA, Maven Wrapper (`mvnw`) |
| Base de datos | MySQL 8 (script único `database/BDPostaMedica.sql`) |
| Frontend | Angular 20.3 (componentes standalone), TypeScript 5.9, Bootstrap 5.3 (desde `node_modules`), ECharts 6 |
| Pruebas | JUnit 5 y MockMvc (backend), Jasmine/Karma (frontend), Playwright (E2E) y la batería P01–P28 (`e2e/bateria/`) |

## 📂 Estructura

```
(raíz del repositorio)
├── backend/          Spring Boot (src/main/java, src/main/resources/application.properties, src/test)
├── frontend/         Angular (src/app/core, shared, features/{auth,paciente,medico,admin}; public/fonts)
├── database/         BDPostaMedica.sql (esquema + datos de ejemplo)
├── e2e/              Playwright (tests/) y batería de regresión (bateria/)
└── docs/             Bitácora, hallazgos, RFC, pruebas, evidencias y material de entrega
```

## 🚀 Cómo levantar el sistema

La guía paso a paso, con la solución de problemas, está en **`SETUP.md`**. Resumen (Windows, PowerShell, desde la raíz del repositorio):

**Requisitos:** JDK 17 o superior, Node.js `^20.19`, `^22.12` o `>=24` (lo exige Angular 20), MySQL 8 y su cliente `mysql` en el `PATH`.

1. **Variables de entorno** (detalle en `SETUP.md`): `DB_PASSWORD` (clave de MySQL) y `JWT_SECRET` (aleatoria, de al menos 32 bytes) son **obligatorias**: sin ellas el backend no arranca. Para la demostración conviene `SHOW_SQL=false` (sin SQL en la consola).
2. **Base de datos** (borra y vuelve a crear `posta_medica_valdiviezo` con los datos de ejemplo; el script no se puede ejecutar dos veces sobre una base existente):
   ```powershell
   mysql -uroot -p -e "DROP DATABASE IF EXISTS posta_medica_valdiviezo"
   mysql -uroot -p -e "source database/BDPostaMedica.sql"
   ```
3. **Backend** (puerto 8080):
   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```
4. **Frontend** (puerto 4200), en otra terminal:
   ```powershell
   cd frontend
   npm install      # solo la primera vez
   npm start
   ```
5. Abrir `http://localhost:4200`.

### Sin internet
Desde la v1.2.3 (RFC-022), la aplicación no pide nada a internet: Bootstrap sale de `node_modules` (por `angular.json`), la fuente Inter de `frontend/public/fonts` y no se usa ningún CDN. Solo se necesita internet **una vez**, para descargar las dependencias: `npm install` en `frontend/` y la primera ejecución de `mvnw`, que descarga Maven y las librerías a `~/.m2`. Después, backend, frontend y base de datos funcionan en la misma máquina con la red desconectada. Detalle y comprobación en `SETUP.md`.

## 🔑 Credenciales de prueba

Todas con la clave **`123456`** (datos ficticios de `database/BDPostaMedica.sql`):

| Rol | Pantalla de acceso | DNI | Para qué sirve en la demostración |
|---|---|---|---|
| Paciente | `/login-paciente` | `12345678` (Juan Perez Gomez) | Reservar, ver "Mis citas" e historial |
| Médico | `/login-medico` | `10000001` (Jorge Santos Ruiz) | Pacientes; sus listas de citas empiezan vacías: se llenan al reservar como paciente |
| Médico | `/login-medico` | `10000006` · `10000002` · `10000004` | Ya tienen una cita Pendiente · Confirmada · Cancelada |
| Administrador | `/login-admin` | `87654321` | Pacientes, médicos, informes y gráficos |

Las citas abiertas de ejemplo (2, 6 y 8) se fechan el próximo martes (2 y 6) o miércoles (8) posterior al día en que se carga la BD (RFC-023 y RFC-024), así que nunca aparecen vencidas ni en fin de semana.

## 📡 Endpoints principales

Todos piden el token (`Authorization: Bearer <token>`) salvo `POST /login`, `POST /api/paciente/crear` (registro) y `GET /api/especialidad`.

| Método | Endpoint | Descripción |
|---|---|---|
| POST | `/login` | Inicia sesión (paciente, médico o administrador) y devuelve el token |
| POST | `/api/paciente/crear` | Registro de paciente |
| GET / POST | `/api/cita` | Citas del usuario / reservar una cita |
| GET | `/api/citas/medico/{id}?estado=Pendiente` | Citas de un médico por estado |
| PUT | `/api/citas/medico/{id}/{idCita}/estado` | El médico confirma o cancela |
| GET | `/api/citas/medico/{id}/pacientes` | Pacientes de un médico |
| GET | `/api/paciente`, `/api/medico` | Listados (administrador) |
| GET | `/api/reportes/dashboard`, `/resumen`, `/ingresosMensuales` | Informes (administrador) |

## 🧪 Pruebas

La regresión completa (compilación, unitarias del frontend, `mvnw test`, Playwright y la batería P01–P28 con la BD recargada) se ejecuta con `node e2e/bateria/correr.cjs <carpeta fuera del repo>`; ver `e2e/bateria/LEEME.md` y `docs/PRUEBAS.md`.

## 📝 Notas

- La documentación del mantenimiento (RFC, bitácora, hallazgos y líneas base LB-n) está en `docs/`.
- Problemas conocidos abiertos: `docs/HALLAZGOS.md`. Por ejemplo, borrar un paciente elimina sus citas e historia en cascada (H-056) y ninguna pantalla marca una cita como Atendida (H-055).
- CORS permite solo `http://localhost:4200` por defecto (`CORS_ORIGINS`).
