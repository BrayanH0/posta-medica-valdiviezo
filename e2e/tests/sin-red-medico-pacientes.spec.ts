import { test, expect, Page } from '@playwright/test';

// E15 (RFC-022; prueba nueva, ninguna existente se modificó):
//  - sin red: toda petición que no vaya a localhost se aborta (como con la red desconectada). Las pantallas principales de los
//    3 roles se pintan igual, el navegador no intenta ninguna petición externa y Bootstrap sigue cargado (desde angular.json);
//  - Pacientes del médico entre 761 y 1250 px: el botón "Resumen" de cada fila queda dentro de la tarjeta de la tabla (antes
//    la tabla de 9 columnas se cortaba y los botones quedaban fuera) y abre el modal.
// Credenciales de prueba de e2e/tests/token.ts. Necesita backend (8080) y frontend (4200).
const FE = 'http://localhost:4200';
const LOCAL = /^(https?|wss?):\/\/(localhost|127\.0\.0\.1)(:\d+)?\//;

async function sinRed(page: Page) {
  const externas: string[] = [];
  await page.route('**/*', (ruta) => {
    const url = ruta.request().url();
    if (LOCAL.test(url) || url.startsWith('data:')) return ruta.continue();
    externas.push(url);
    return ruta.abort('internetdisconnected');
  });
  return externas;
}

async function entrar(page: Page, login: string, campo: string, dni: string) {
  await page.goto(`${FE}${login}`);
  await page.fill(`input[name="${campo}"]`, dni);
  await page.fill('input[name="clave"]', '123456');
  await page.click('button[type="submit"]');
}

const RECORRIDOS: [string, string, string, string, RegExp, string[]][] = [
  ['paciente', '/login-paciente', 'dni', '12345678', /\/welcome/, ['/welcome', '/paciente/registrar-cita', '/paciente/mis-citas', '/paciente/historial-medico']],
  ['médico', '/login-medico', 'dni', '10000001', /\/medico-dashboard/, ['/medico-dashboard/pacientes', '/medico-dashboard/citas-pendientes', '/medico-dashboard/citas-aprobadas', '/medico-dashboard/citas-canceladas']],
  ['administrador', '/login-admin', 'usuario', '87654321', /\/admin\//, ['/admin/inicio', '/admin/pacientes', '/admin/reportes']],
];

for (const [rol, login, campo, dni, destino, rutas] of RECORRIDOS) {
  test(`sin red (${rol}): se pinta todo y no hay peticiones externas`, async ({ page }) => {
    const externas = await sinRed(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await entrar(page, login, campo, dni);
    await expect(page).toHaveURL(destino);
    for (const ruta of rutas) {
      await page.goto(`${FE}${ruta}`, { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first(), `título visible en ${ruta}`).toBeVisible();
    }
    const bootstrap = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bs-blue').trim());
    expect(bootstrap, 'Bootstrap cargado desde el propio proyecto').not.toBe('');
    expect(externas, 'peticiones a servidores externos').toEqual([]);
  });
}

test('Pacientes del médico de 761 a 1250 px: cada "Resumen" dentro de la tarjeta y abre el modal', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, '/login-medico', 'dni', '10000001');
  await expect(page).toHaveURL(/\/medico-dashboard/);
  await page.goto(`${FE}/medico-dashboard/pacientes`);
  await expect(page.locator('button.btn-resumen').first()).toBeVisible();
  for (const ancho of [761, 800, 900, 901, 1000, 1100, 1200, 1201, 1220, 1250]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    const fuera = await page.evaluate(() => {
      const tarjeta = document.querySelector('.ui-table-card')!.getBoundingClientRect();
      return [...document.querySelectorAll('button.btn-resumen')].map((b) => b.getBoundingClientRect())
        .filter((r) => r.left < tarjeta.left - 0.5 || r.right > tarjeta.right + 0.5 || r.right > window.innerWidth).length;
    });
    expect(fuera, `botones "Resumen" fuera de la tarjeta a ${ancho} px`).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `desborde a ${ancho} px`).toBeLessThanOrEqual(0);
    const ultimo = page.locator('button.btn-resumen').last();
    await ultimo.scrollIntoViewIfNeeded();
    await ultimo.click();
    await expect(page.locator('h3:has-text("Resumen del Paciente")')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-content')).toBeHidden();
  }
});
