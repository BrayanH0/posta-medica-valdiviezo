// RFC-019, Parte 4: capturas del panel del administrador a 360, 768, 1280 y 1920 px (fase "despues").
// Uso (con el backend en 8080 y el frontend en 4200): node docs/entrega/rediseno/capturas-admin.cjs [carpeta_salida]
// Entra con el administrador de los datos de ejemplo (docs/PRUEBAS.md). Guarda despues-admin-<pantalla>-<ancho>.png.
// No guarda ni elimina ningún paciente: el modal de edición solo se abre y se captura.
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '..', '..', '..', 'e2e', 'node_modules', 'playwright'));

const SALIDA = path.resolve(process.argv[2] || __dirname);
const FE = 'http://localhost:4200';
const ANCHOS = [[360, 740], [768, 1024], [1280, 800], [1920, 1080]];
const PANTALLAS = [
  ['inicio', '/admin/inicio'],
  ['pacientes', '/admin/pacientes'],
  ['medicos', '/admin/medicos'],
  ['informes', '/admin/reportes'],
  ['graficos', '/admin/cant-estado-cita']
];

async function entrar(p) {
  await p.goto(`${FE}/login-admin`);
  await p.fill('#usuario', '87654321');
  await p.fill('#clave', '123456');
  await p.click('button[type="submit"]');
  await p.waitForURL(/admin\/inicio/);
}

async function captura(p, nombre, ancho, completa = true) {
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: path.join(SALIDA, `despues-admin-${nombre}-${ancho}.png`), fullPage: completa, animations: 'disabled' });
}

(async () => {
  const b = await chromium.launch();
  for (const [w, h] of ANCHOS) {
    for (const [nombre, ruta] of PANTALLAS) {
      const p = await b.newPage({ viewport: { width: w, height: h } });
      await entrar(p);
      await p.goto(FE + ruta);
      await p.waitForTimeout(1500);
      await captura(p, nombre, w);
      await p.close();
    }
    // Modal de edición de un paciente (solo se abre)
    let p = await b.newPage({ viewport: { width: w, height: h } });
    await entrar(p);
    await p.goto(`${FE}/admin/pacientes`);
    await p.waitForSelector('button.btn-edit');
    await p.locator('button.btn-edit').first().click();
    await p.waitForTimeout(300);
    await captura(p, 'modal-editar-paciente', w, false);
    await p.close();
    // Menú en celular y tableta (cajón abierto)
    if (w <= 768) {
      p = await b.newPage({ viewport: { width: w, height: h } });
      await entrar(p);
      await p.getByRole('button', { name: 'Menú', exact: true }).click();
      await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(SALIDA, `despues-admin-menu-${w}.png`), animations: 'disabled' });
      await p.close();
    }
  }
  await b.close();
})();
