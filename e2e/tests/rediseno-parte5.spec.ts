import { test, expect, Page } from '@playwright/test';

// E13 (RFC-019, Parte 5; prueba nueva, ninguna existente se modificó):
//  - Inter se sirve desde el propio proyecto: ninguna petición va a fonts.googleapis.com ni a fonts.gstatic.com, los archivos
//    /fonts/*.woff2 responden 200 y el navegador carga Inter de verdad (document.fonts) en una pantalla de acceso;
//  - modales del médico (Resumen del Paciente y Aceptar/Cancelar Cita): el foco va al modal al abrirlo, Tab y Mayús+Tab no llegan a
//    la tabla de atrás y al cerrar con Escape el foco vuelve al botón que lo abrió.
// Médico 10000001 (pacientes) y 10000006 (una pendiente); clave de e2e/tests/medico-dashboard.spec.ts. Necesita backend (8080) y
// frontend (4200). La prueba de Aceptar/Cancelar solo abre y cierra el modal: no confirma ninguna cita.
const FE = 'http://localhost:4200';

async function entrar(page: Page, dni: string) {
  await page.goto(`${FE}/login-medico`);
  await page.fill('input[name="dni"]', dni);
  await page.fill('input[name="clave"]', '123456');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/medico-dashboard/);
}

test('Inter es local: sin peticiones a Google Fonts, archivos 200 y la fuente cargada', async ({ page }) => {
  const externas: string[] = [];
  const fuentes: { url: string; estado: number }[] = [];
  page.on('request', (r) => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) externas.push(r.url()); });
  page.on('response', (r) => { if (r.url().includes('/fonts/')) fuentes.push({ url: r.url(), estado: r.status() }); });
  await page.goto(`${FE}/login-paciente`, { waitUntil: 'networkidle' });
  expect(externas, 'peticiones a Google Fonts').toEqual([]);
  expect(fuentes.length, 'se pidió al menos un archivo de /fonts/').toBeGreaterThan(0);
  expect(fuentes.filter((f) => f.estado !== 200), 'archivos de fuente que no respondieron 200').toEqual([]);
  const cargada = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === 'Inter' && f.status === 'loaded').length;
  });
  expect(cargada, 'caras de Inter cargadas').toBeGreaterThan(0);
  const familia = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(familia).toContain('Inter');
});

async function probarFoco(page: Page, boton: ReturnType<Page['locator']>, idModal: string) {
  await boton.focus();
  await boton.press('Enter');
  const modal = page.locator(`#${idModal}`);
  await expect(modal).toBeVisible();
  await expect(modal).toBeFocused();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate((id) => !!document.activeElement?.closest(`#${id}`), idModal), `Tab ${i + 1} dentro del modal`).toBe(true);
  }
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate((id) => !!document.activeElement?.closest(`#${id}`), idModal), `Mayús+Tab ${i + 1} dentro del modal`).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(boton).toBeFocused();
}

test('Pacientes del médico: el foco entra al modal Resumen, no sale con Tab y vuelve al botón al cerrar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, '10000001');
  await page.goto(`${FE}/medico-dashboard/pacientes`);
  const boton = page.locator('button.btn-resumen').first();
  await expect(boton).toBeVisible();
  await probarFoco(page, boton, 'modal-resumen-paciente');
});

test('Citas Pendientes: el foco entra al modal Aceptar Cita, no sale con Tab y vuelve al botón al cerrar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, '10000006');
  await page.goto(`${FE}/medico-dashboard/citas-pendientes`);
  const boton = page.locator('button.btn-accept').first();
  await expect(boton).toBeVisible();
  await probarFoco(page, boton, 'modal-confirmar-cita');
});
