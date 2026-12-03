# 🚀 Guía de instalación y ejecución - Posta Médica Valdiviezo (v1.2.x)

Pasos probados en Windows con PowerShell. Todos los comandos se ejecutan **desde la raíz del repositorio** salvo que se indique otra carpeta.

---

## 1. Requisitos

| Herramienta | Versión | Comprobar |
|---|---|---|
| Java (JDK) | 17 o superior (el proyecto compila para 17) | `java -version` |
| Node.js | `^20.19`, `^22.12` o `>=24` (lo exige Angular 20) | `node --version` |
| MySQL Server y cliente `mysql` | 8.x, cliente en el `PATH` | `mysql --version` |
| Maven | **No hace falta**: el repositorio trae Maven Wrapper (`backend\mvnw.cmd`) | — |

La primera vez se necesita internet para descargar dependencias (paso 4). Después, todo funciona sin red (sección 7).

---

## 2. Variables de entorno

Las claves **no se escriben en ningún archivo del proyecto**. `backend\src\main\resources\application.properties` las toma del entorno:

| Variable | ¿Obligatoria? | Para qué |
|---|---|---|
| `DB_PASSWORD` | **Sí** (sin ella el backend no arranca) | Clave de MySQL |
| `JWT_SECRET` | **Sí** (sin ella, o con menos de 32 bytes, no arranca) | Firma de los tokens de sesión (RFC-011) |
| `DB_USER` | No (por defecto `root`) | Usuario de MySQL |
| `DB_URL` | No (por defecto `jdbc:mysql://localhost:3306/posta_medica_valdiviezo`) | Conexión |
| `SHOW_SQL` | No (por defecto `true`) | Con `false` la consola no muestra cada SQL; **recomendado para la demostración** |
| `PORT` | No (por defecto `8080`) | Puerto del backend |

### `DB_PASSWORD`
Solo para la sesión actual (se pierde al cerrar la terminal):

```powershell
$env:DB_PASSWORD = "tu_clave"
```

De forma permanente para tu usuario de Windows (abre una terminal nueva después; VS Code también debe reiniciarse para verla):

```powershell
[Environment]::SetEnvironmentVariable("DB_PASSWORD","tu_clave","User")
```

Lo mismo con `DB_USER` si no usas `root`. `.\mvnw.cmd test` también la necesita, porque varias pruebas levantan la aplicación completa contra la BD.

### `JWT_SECRET`
Usa un valor aleatorio largo, distinto en cada entorno, y no lo escribas en ningún archivo ni lo compartas: quien lo conozca puede fabricar tokens válidos. Cambiarlo cierra todas las sesiones abiertas.

Generarlo y guardarlo **de forma permanente**, sin que el valor aparezca en pantalla (luego abre una terminal nueva y reinicia VS Code):

```powershell
$b = New-Object byte[] 48; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Environment]::SetEnvironmentVariable("JWT_SECRET", [Convert]::ToBase64String($b), "User"); Remove-Variable b
```

Solo para la sesión actual:

```powershell
$b = New-Object byte[] 48; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); $env:JWT_SECRET = [Convert]::ToBase64String($b); Remove-Variable b
```

Comprobar que existe **sin mostrarla** (debe dar 64): `([Environment]::GetEnvironmentVariable("JWT_SECRET","User")).Length`.

`.\mvnw.cmd test` no la necesita: las pruebas usan un secreto solo de prueba (`backend\src\test\resources\config\application.properties`). La batería de regresión (`e2e\bateria\LEEME.md`) genera uno propio si no está definida.

### `SHOW_SQL` (opcional)
```powershell
$env:SHOW_SQL = "false"
```

---

## 3. Base de datos

El script `database\BDPostaMedica.sql` crea la base `posta_medica_valdiviezo`, sus tablas y los datos de ejemplo (ficticios). **No se puede ejecutar dos veces sobre una base existente** (sus `CREATE TABLE` no llevan `IF NOT EXISTS` y los `DROP` están comentados), por eso primero se borra la base:

```powershell
mysql -uroot -p -e "DROP DATABASE IF EXISTS posta_medica_valdiviezo"
mysql -uroot -p -e "source database/BDPostaMedica.sql"
```

Cada comando pide la clave de MySQL. **Borra todos los datos locales** de `posta_medica_valdiviezo`: úsalo también para dejar la base como nueva antes de la demostración.

- Se usa `source` del cliente `mysql` y no `Get-Content ... | mysql`: en Windows PowerShell 5.1 la tubería cambia la codificación y las tildes se guardan mal. El script declara `SET NAMES utf8mb4` (RFC-017).
- Comprobar: `mysql -uroot -p -e "SELECT COUNT(*) FROM posta_medica_valdiviezo.Cita"` debe dar **21**.
- Las citas abiertas de ejemplo (Pendientes y Confirmada) se fechan la semana siguiente al día de la carga (RFC-023). Si la base se cargó hace más de una semana, vuelve a cargarla.

---

## 4. Instalar dependencias (una vez, con internet)

```powershell
cd frontend
npm install
cd ..\backend
.\mvnw.cmd -DskipTests package
cd ..
```

`npm install` llena `frontend\node_modules`. La primera ejecución de `mvnw.cmd` descarga Maven y las librerías del backend a `%USERPROFILE%\.m2`. Para las pruebas E2E: `cd e2e`, `npm install` y `npx playwright install chromium`.

---

## 5. Ejecutar la aplicación

**Terminal 1, backend** (con `DB_PASSWORD` y `JWT_SECRET` definidas):
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
Listo cuando la consola muestra `Tomcat started on port 8080`. Comprobar en el navegador: `http://localhost:8080/api/especialidad` (público) devuelve la lista de especialidades.

**Terminal 2, frontend:**
```powershell
cd frontend
npm start
```
Abrir `http://localhost:4200`.

Para detenerlos: `Ctrl + C` en cada terminal.

### Credenciales de prueba (clave `123456` para todos)

| Rol | DNI |
|---|---|
| Paciente | `12345678` |
| Médico | `10000001` (sus listas de citas empiezan vacías); `10000006`, `10000002` y `10000004` ya tienen una cita Pendiente, Confirmada y Cancelada |
| Administrador | `87654321` |

---

## 6. Compilar

```powershell
cd backend;  .\mvnw.cmd clean package     # jar en backend\target\
cd ..\frontend; npm run build             # sitio en frontend\dist\
```

---

## 7. Funcionar sin internet

Desde la v1.2.3 (RFC-022) la aplicación no hace ninguna petición fuera de `localhost`:
- Bootstrap se empaqueta desde `node_modules` (`frontend\angular.json`); ya no hay enlaces a CDN en `frontend\src\index.html`.
- La fuente Inter se sirve desde `frontend\public\fonts` (RFC-019).
- Backend, frontend y MySQL corren en la misma máquina.

Una vez hechos los pasos 3 y 4, se puede desconectar la red y seguir los pasos 5. Para comprobarlo en el navegador: F12 → pestaña **Red** → recargar; todas las peticiones deben ir a `localhost:4200` o `localhost:8080`. La prueba E2E `e2e\tests\sin-red-medico-pacientes.spec.ts` (E15) lo verifica en las pantallas de los 3 roles.

---

## 8. Lista para la demostración

1. Base recién cargada (sección 3) y backend con `SHOW_SQL=false`.
2. Un perfil (o ventana privada) del navegador por rol: las pestañas del mismo perfil comparten la sesión.
3. Zoom del navegador al 100 %.
4. Elegir una fecha desde mañana y de lunes a viernes: los médicos no atienden sábado ni domingo, y desde las 19:00 el calendario ya no ofrece "hoy" (AUD2-DES-08).
5. No usar "Eliminar paciente" ni "Eliminar cita": borran en cascada (H-056).

---

## 9. Solución de problemas

| Síntoma | Causa y solución |
|---|---|
| `Access denied for user 'root'@'localhost' (using password: YES)` al arrancar | `DB_PASSWORD` no está definida en esa terminal (Spring envía el texto `${DB_PASSWORD}`) o es incorrecta. Comprobar con `echo $env:DB_PASSWORD` |
| `Could not resolve placeholder 'JWT_SECRET'` | Falta `JWT_SECRET` (sección 2). Si se definió de forma permanente, abrir una terminal nueva |
| `Table 'posta_medica_valdiviezo.paciente' doesn't exist` | No se cargó el script (sección 3) |
| `ERROR 1050 ... Table '...' already exists` al cargar el script | La base ya existía: ejecutar primero el `DROP DATABASE` de la sección 3 |
| Tildes raras ("Pediatr├¡a") | Se cargó el script con otra herramienta o por tubería; recargar con `source` (sección 3) |
| `mvnw.cmd` falla sin internet | Nunca se completó el paso 4 en esa máquina (faltan las librerías en `%USERPROFILE%\.m2`) |
| Angular dice que la versión de Node no es compatible | Instalar una versión de la tabla de la sección 1 |
| Puerto 8080 o 4200 ocupado | Backend: `$env:PORT = "8081"` (el frontend apunta a 8080, así que lo mejor es liberar el puerto). Frontend: `npm start -- --port 4201` (CORS solo permite `localhost:4200` salvo que se defina `CORS_ORIGINS`) |
| La aplicación vuelve a la selección de rol con "Su sesión expiró o no es válida" | El token dura 2 horas, o `JWT_SECRET` cambió (por ejemplo, otra terminal): volver a iniciar sesión |

---

## 10. Estructura

```
(raíz del repositorio)
├── backend/      Spring Boot: src/main/java, src/main/resources/application.properties, src/test, pom.xml, mvnw.cmd
├── frontend/     Angular: src/app/{core,shared,features}, src/index.html, public/fonts, angular.json, package.json
├── database/     BDPostaMedica.sql
├── e2e/          Playwright (tests/) y batería de regresión (bateria/)
└── docs/         RFC, bitácora, hallazgos, pruebas, evidencias y entrega
```
