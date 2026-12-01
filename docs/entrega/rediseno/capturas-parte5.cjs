// RFC-019, Parte 5: capturas con Inter local a 360, 768, 1280 y 1920 px (fase "despues"): login del paciente, "Inicio" del paciente
// (con "Panel Paciente"), Citas Pendientes del médico (fecha en una línea) y los dos modales del médico abiertos con el foco puesto
// en el modal (se ve el aro de foco al abrirlo).
// Uso (con el backend en 8080 y el frontend en 4200): node docs/entrega/rediseno/capturas-parte5.cjs [carpeta_salida]
// Entra con los médicos de los datos de ejemplo (docs/PRUEBAS.md). Guarda despues-parte5-<pantalla>-<ancho>.png.
// No confirma ninguna cita: los modales solo se abren y se capturan.
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '..', '..', '..', 'e2e', 'node_modules', 'playwright'));

const SALIDA = path.resolve(process.argv[2] || __dirname);
const FE = 'http://localhost:4200';
const ANCHOS = [[360, 740], [768, 1024], [1280, 800], [1920, 1080]];

async function entrarMedico(p, dni) {
  await p.goto(`${FE}/login-medico`);
  await p.fill('input[name="dni"]', dni);
  await p.fill('input[name="clave"]', '123456');
  await p.click('button[type="submit"]');
  await p.waitForURL(/medico-dashboard/);
}

async function captura(p, nombre, ancho) {
  await p.screenshot({ path: path.join(SALIDA, `despues-parte5-${nombre}-${ancho}.png`), fullPage: false, animations: 'disabled' });
  console.log(`despues-parte5-${nombre}-${ancho}.png`);
}

(async () => {
  const b = await chromium.launch();
  for (const [w, h] of ANCHOS) {
    let p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(`${FE}/login-paciente`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await captura(p, 'login-paciente', w);
    await p.close();

    p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(`${FE}/login-paciente`);
    await p.fill('input[name="dni"]', '12345678');
    await p.fill('input[name="clave"]', '123456');
    await p.click('button[type="submit"]');
    await p.waitForURL(/welcome/);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(400);
    await captura(p, 'inicio-paciente', w);
    await p.close();

    p = await b.newPage({ viewport: { width: w, height: h } });
    await entrarMedico(p, '10000006');
    await p.goto(`${FE}/medico-dashboard/citas-pendientes`);
    await p.locator('td[data-label="Fecha"]').first().waitFor();
    await p.waitForTimeout(400);
    await captura(p, 'citas-pendientes', w);
    await p.close();

    p = await b.newPage({ viewport: { width: w, height: h } });
    await entrarMedico(p, '10000001');
    await p.goto(`${FE}/medico-dashboard/pacientes`);
    const resumen = p.locator('button.btn-resumen').first();
    await resumen.waitFor();
    await resumen.focus();
    await resumen.press('Enter');
    await p.locator('#modal-resumen-paciente').waitFor();
    await p.waitForTimeout(400);
    await captura(p, 'modal-resumen-paciente', w);
    await p.close();

    p = await b.newPage({ viewport: { width: w, height: h } });
    await entrarMedico(p, '10000006');
    await p.goto(`${FE}/medico-dashboard/citas-pendientes`);
    const aceptar = p.locator('button.btn-accept').first();
    await aceptar.waitFor();
    await aceptar.focus();
    await aceptar.press('Enter');
    await p.locator('#modal-confirmar-cita').waitFor();
    await p.waitForTimeout(400);
    await captura(p, 'modal-aceptar-cita', w);
    await p.close();
  }
  await b.close();
})();
