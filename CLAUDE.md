# Reglas del proyecto

## Calidad de los cambios
- Cada cambio corrige la CAUSA del problema, no el síntoma. Antes de
  modificar código, explica en la bitácora por qué ocurre el problema.
- PROHIBIDO acomodar el código para que una prueba pase:
  - nada de valores escritos a mano para que coincida un resultado;
  - nada de condiciones especiales para los datos de prueba (DNIs,
    IDs o fechas usados en las pruebas);
  - nada de atrapar errores y dejarlos pasar en silencio.
- PROHIBIDO modificar, debilitar, omitir o desactivar una prueba para
  que pase. Si una prueba está mal planteada, detente y explícalo:
  la decisión de cambiarla la toma el usuario.
- Si la solución correcta es más grande que el alcance de la tarea,
  NO hagas una versión recortada que solo "funcione": detente y
  explica las opciones.
- Si no estás seguro de que un cambio sea correcto, dilo. Es
  preferible un "no estoy seguro" a un cambio que solo parece
  funcionar.
- Los archivos se crean, modifican y borran SOLO con las herramientas
  de edición (Edit/Write), nunca con comandos de terminal (rm, sed,
  echo >, etc.), para que los hooks puedan controlarlos.

## Documentación
- Todo cambio queda en docs/BITACORA.md con: qué se cambió, por qué,
  qué alternativas se descartaron y la evidencia.
- Las fechas y horas se registran en el momento en que ocurren, con
  la hora real del sistema (comando date o git log). NUNCA se estiman
  ni se escriben por adelantado.
- No reportes "funciona" sin pegar la evidencia real.
- Donde no haya dato real, escribe "Sin registro"; nunca lo inventes.
- Todo lo que incluyas en el reporte final del chat debe estar
  también escrito en docs/ (bitácora o hallazgos): problemas
  encontrados, decisiones, fallos propios, estado del entorno y
  cualquier cosa que el usuario deba saber. El reporte del chat es
  solo un resumen de lo que ya está en el repositorio.

## Servidores y procesos
- Al terminar cada sesión, dile al usuario qué servidores (backend, `ng serve`
  u otros) quedaron encendidos y con qué PID, y cuáles dejaste apagados.
  Si no arrancaste ninguno, dilo también.
- `.claude/settings.json` permite, sin preguntar, solo la forma exacta
  `taskkill /PID <número> /T /F` (en PowerShell y en Bash). El permiso es por
  PID: no uses `/IM`, no mates procesos por nombre, no agregues otros
  argumentos ni encadenes comandos, y antes de detener uno comprueba qué es
  (puerto y nombre del proceso). Limitación conocida: la regla usa `*` para el
  número, así que el control de que sea un solo PID depende de esta regla de
  trabajo y no solo de la configuración.

## Pruebas
- Cada cambio se valida con la batería completa de docs/PRUEBAS.md
  contra la línea base anterior (prueba de regresión).
- Cada cambio de código incluye, según corresponda: pruebas
  unitarias, de integración, de sistema (E2E) y criterios de
  aceptación.

## Proceso (curso Evolución y Configuración de Software)
- Refactorizar NO cambia el comportamiento. Las correcciones van
  separadas, cada una con su RFC en docs/rfc/.
- No toques código fuera del alcance de la tarea. Si ves otro
  problema, regístralo en docs/HALLAZGOS.md y sigue.
- Cada línea base lleva un tag anotado de Git (LB-n).

## Método de trabajo para cambios de diseño
Aplica a cada parte del rediseño RFC-019 (y a cualquier cambio de diseño parecido):
1. **Preparación:** `git checkout develop`, `git pull` y rama `feature/rfc-019-<parte>`. Antes de tocar nada, lista todas
   las rutas que vas a modificar para que el usuario las apruebe en bloque, y espera su OK. Si la lista incluye un cambio
   delicado (por ejemplo, los colores de ECharts), se aprueba aparte y se avisa cuando se toque.
2. **Modo diseño:** levanta el backend y `ng serve`, haz los cambios y avisa la URL y el usuario de prueba para que el
   usuario revise en vivo. Sin commits ni pruebas en cada retoque; el usuario pide ajustes hasta quedar conforme.
3. **Modo cierre** (solo cuando el usuario diga "cierra"): commits "RFC-019: ...", RFC-019 y bitácora, regresión completa
   (`ng build`, frontend, `mvn test`, Playwright con `--workers=1` y batería P01-P28 con la BD recargada), capturas a 360,
   768, 1280 y 1920 px y UNA llamada a `revisor-rediseno`. No corrijas lo que el revisor observe: muestra sus
   observaciones con tu recomendación y espera. Apaga los servidores que arranques.
4. **Alcance:** solo diseño (HTML, CSS y TypeScript mínimo de presentación). No se cambian servicios, llamadas a la API,
   validaciones, lógica, backend, BD ni datos de prueba; no se muestran más datos personales de los que ya se muestran;
   se respeta todo lo PROTEGIDO de `docs/rfc/RFC-019.md`; no se modifican pruebas existentes (las pruebas nuevas de la RFC
   solo si es imprescindible, avisando).
5. **Reportes cortos.** En el cierre: pruebas, observaciones del revisor y los comandos de push y PR completos, cada uno
   en su propio bloque.

## Hooks activos
Configurados a nivel de proyecto en `.claude/settings.json`; los scripts
están en `.claude/hooks/` (Node.js, funcionan en Windows). Se ejecutan
antes de cada herramienta (PreToolUse).

1. **Pruebas protegidas** (`proteger-pruebas.js`, en Edit/Write/MultiEdit):
   si el archivo YA EXISTE y es de pruebas (`*.spec.ts`, carpeta
   `tests/` —desde LB-4, `e2e/tests/`—, `backend/src/test/**`), pide confirmación al usuario
   con el motivo "Se intenta modificar una prueba existente". Crear
   archivos de prueba nuevos no pregunta.
2. **Datos de prueba en el código** (`datos-prueba.js`, en
   Edit/Write/MultiEdit): si el archivo NO es de pruebas y el texto
   nuevo contiene alguno de los DNIs o la clave usados en las pruebas
   (la lista está en `DATOS_DE_PRUEBA` dentro del script), pide
   confirmación con el motivo "El cambio incluye datos usados en las
   pruebas". Excepciones: `database/BDPostaMedica.sql`, `docs/` y `.claude/`.
3. **Git destructivo** (`git-destructivo.js`, en Bash/PowerShell):
   bloquea push, reset --hard, borrado de tags (-d / --delete),
   checkout -- . y clean, con el motivo "Comando de Git bloqueado:
   puede borrar líneas base". El bloqueo mira el texto completo del
   comando, así que también bloquea un comando que solo mencione esas
   palabras (por ejemplo, dentro de un echo o un heredoc).
