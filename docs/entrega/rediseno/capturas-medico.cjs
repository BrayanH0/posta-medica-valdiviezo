// RFC-019, Parte 3: capturas del panel del médico a 360, 768 y 1280 px (y 1920 px al cerrar).
// Uso (con el backend en 8080 y el frontend en 4200): node docs/entrega/rediseno/capturas-medico.cjs <antes|despues> [carpeta_salida]
// Entra con el médico de e2e/tests/medico-flow.spec.ts. Guarda <fase>-medico-<pantalla>-<ancho>.png (junto a este archivo si no se da carpeta).
// Los estados vacíos y de error se muestran interceptando la respuesta del navegador: no se toca la BD ni el backend.
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '..', '..', '..', 'e2e', 'node_modules', 'playwright'));

const FASE = process.argv[2];
if (!['antes', 'despues'].includes(FASE)) { console.error('Uso: node capturas-medico.cjs <antes|despues> [carpeta]'); process.exit(2); }
const SALIDA = path.resolve(process.argv[3] || __dirname);
const FE = 'http://localhost:4200';
const ANCHOS = (FASE === 'antes' ? [[360, 740], [768, 1024], [1280, 800]] : [[360, 740], [768, 1024], [1280, 800], [1920, 1080]]);
// Con los datos de ejemplo cada médico tiene citas en un solo estado: se entra con el que tiene datos para cada pantalla
// (10000001: pacientes y solo citas atendidas; 10000006: una pendiente; 10000002: una confirmada; 10000004: una cancelada).
const PANTALLAS = [
  ['inicio', '/medico-dashboard', '10000001'],
  ['pacientes', '/medico-dashboard/pacientes', '10000001'],
  ['citas-pendientes', '/medico-dashboard/citas-pendientes', '10000006'],
  ['citas-confirmadas', '/medico-dashboard/citas-aprobadas', '10000002'],
  ['citas-canceladas', '/medico-dashboard/citas-canceladas', '10000004']
];

async function entrar(p, dni) {
  await p.goto(`${FE}/login-medico`);
  await p.fill('input[name="dni"]', dni);
  await p.fill('input[name="clave"]', '123456');
  await p.click('button[type="submit"]');
  await p.waitForURL(/medico-dashboard/);
}

async function captura(p, nombre, ancho, completa = true) {
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: path.join(SALIDA, `${FASE}-medico-${nombre}-${ancho}.png`), fullPage: completa, animations: 'disabled' });
}

(async () => {
  const b = await chromium.launch();
  for (const [w, h] of ANCHOS) {
    let p = await b.newPage({ viewport: { width: w, height: h } });
    for (const [nombre, ruta, dni] of PANTALLAS) {
      await p.close();
      p = await b.newPage({ viewport: { width: w, height: h } });
      await entrar(p, dni);
      await p.goto(FE + ruta);
      await p.waitForTimeout(1000);
      await captura(p, nombre, w);
    }

    // Modal de aceptar/cancelar cita (Citas Pendientes) y modal "Resumen del Paciente" (Pacientes)
    await p.close();
    p = await b.newPage({ viewport: { width: w, height: h } });
    await entrar(p, '10000006');
    await p.goto(`${FE}/medico-dashboard/citas-pendientes`);
    await p.waitForTimeout(800);
    if (await p.locator('button.btn-accept').count()) {
      await p.locator('button.btn-accept').first().click();
      await p.waitForTimeout(300);
      await captura(p, 'modal-aceptar-cita', w, false);
    }
    await p.close();
    p = await b.newPage({ viewport: { width: w, height: h } });
    await entrar(p, '10000001');
    await p.goto(`${FE}/medico-dashboard/pacientes`);
    await p.waitForTimeout(800);
    if (await p.locator('button.btn-resumen').count()) {
      await p.locator('button.btn-resumen').first().click();
      await p.waitForTimeout(300);
      await captura(p, 'modal-resumen-paciente', w, false);
    }

    // Estados vacío y de error: se intercepta la respuesta del navegador
    await p.route((u) => u.pathname.startsWith('/api/citas/medico/'), (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await p.goto(`${FE}/medico-dashboard/citas-pendientes`);
    await p.waitForSelector('.empty-message, .empty, .ui-empty');
    await captura(p, 'citas-pendientes-vacio', w);
    await p.unroute((u) => u.pathname.startsWith('/api/citas/medico/'));
    await p.route((u) => u.pathname.startsWith('/api/citas/medico/'), (r) => r.abort());
    await p.goto(`${FE}/medico-dashboard/citas-pendientes`);
    await p.waitForSelector('.error-message');
    await captura(p, 'citas-pendientes-error', w);
    await p.unroute((u) => u.pathname.startsWith('/api/citas/medico/'));

    // Menú en celular (hoy: sidebar apilado o abierto; después: cajón)
    if (w <= 768) {
      await p.goto(`${FE}/medico-dashboard/citas-pendientes`);
      await p.waitForTimeout(600);
      await p.screenshot({ path: path.join(SALIDA, `${FASE}-medico-menu-${w}.png`), animations: 'disabled' });
    }
    await p.close();
  }
  await b.close();
})();
