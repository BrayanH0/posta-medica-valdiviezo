import { test, expect, Page } from '@playwright/test';

// E10 (RFC-019, Parte 3): criterios de aceptación del panel del médico rediseñado.
//  - el menú del médico es el marco compartido: lateral en escritorio y cajón en celular (barra fija, fondo oscuro, X "Cerrar menú",
//    Escape, foco y scroll bloqueado), con los textos de siempre y "Panel Médico";
//  - las tablas pasan a tarjetas en celular (sin scroll lateral) y en Citas Pendientes los botones Aceptar y Cancelar se ven siempre
//    (a 768 px "Cancelar" quedaba fuera de la tabla);
//  - los modales son diálogos (role="dialog") y se cierran con "×", con el botón y con Escape;
//  - las etiquetas de estado siguen siendo span.badge-success y span.badge-danger con el texto de siempre.
// Datos de ejemplo: médico 10000001 (pacientes), 10000006 (una pendiente), 10000002 (una confirmada) y 10000004 (una cancelada),
// todos con la clave de e2e/tests/medico-dashboard.spec.ts. Necesita backend (8080) y frontend (4200).
const FE = 'http://localhost:4200';

async function entrar(page: Page, dni: string) {
  await page.goto(`${FE}/login-medico`);
  await page.fill('input[name="dni"]', dni);
  await page.fill('input[name="clave"]', '123456');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/medico-dashboard/);
}

const desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const botonMenu = (page: Page) => page.getByRole('button', { name: 'Menú', exact: true });

test('escritorio: el menú lateral trae los textos de siempre, "Panel Médico" y Cerrar Sesión; sin barra superior', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, '10000001');
  await expect(page.locator('h2:has-text("Panel Médico")')).toBeVisible();
  await expect(page.locator('nav.sidebar-nav').getByRole('link')).toHaveText(['Inicio', 'Pacientes', 'Citas Pendientes', 'Citas Confirmadas', 'Citas Canceladas']);
  await expect(page.locator('nav.sidebar-nav a[aria-current="page"]')).toHaveText('Inicio');
  await page.locator('nav.sidebar-nav').getByRole('link', { name: 'Citas Pendientes' }).click();
  await expect(page.locator('nav.sidebar-nav a[aria-current="page"]')).toHaveText('Citas Pendientes');
  await expect(page.locator('button.logout-btn')).toHaveText('Cerrar Sesión');
  await expect(page.locator('.pl-topbar')).toBeHidden();
  await expect(page.locator('button.pl-close')).toBeHidden();
});

for (const [ancho, alto] of [[360, 740], [768, 1024]]) {
  test(`cajón del menú del médico a ${ancho} px: barra fija, abre, foco, X, fondo, Escape y opción`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page, '10000001');
    await page.goto(`${FE}/medico-dashboard/pacientes`);
    await expect(page.locator('tbody tr').first()).toBeVisible();
    expect(Math.round((await page.locator('.pl-topbar').boundingBox())!.y)).toBe(0);
    await expect(page.locator('#pl-cajon')).toBeHidden();
    const cajon = page.locator('#pl-cajon');

    await botonMenu(page).click();
    await expect(botonMenu(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(cajon).toBeVisible();
    await expect(cajon).toBeFocused();
    await expect(cajon).toHaveAttribute('aria-label', 'Menú del médico');
    await expect.poll(async () => Math.round((await cajon.boundingBox())!.x)).toBe(0);
    expect(Math.round((await cajon.boundingBox())!.height)).toBe(alto);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
    await expect(page.locator('nav.sidebar-nav').getByRole('link')).toHaveText(['Inicio', 'Pacientes', 'Citas Pendientes', 'Citas Confirmadas', 'Citas Canceladas']);
    await expect(page.locator('button.logout-btn')).toBeVisible();

    await page.locator('button.pl-close').click();
    await expect(cajon).toBeHidden();
    await expect(botonMenu(page)).toBeFocused();

    await botonMenu(page).click();
    await expect(cajon).toBeVisible();
    await page.mouse.click(ancho - 5, alto / 2);
    await expect(cajon).toBeHidden();

    await botonMenu(page).click();
    await expect(cajon).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cajon).toBeHidden();

    await botonMenu(page).click();
    await page.locator('nav.sidebar-nav').getByRole('link', { name: 'Citas Pendientes' }).click();
    await expect(page).toHaveURL(/\/medico-dashboard\/citas-pendientes/);
    await expect(cajon).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden');
  });
}

test('celular: cerrar sesión desde el cajón vuelve a la selección y borra la sesión', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page, '10000001');
  await botonMenu(page).click();
  await page.locator('button.logout-btn').click();
  await expect(page).toHaveURL(/\/login-selection/);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

for (const [ancho, alto] of [[360, 740], [768, 1024]]) {
  test(`Citas Pendientes a ${ancho} px: sin desborde, filas como tarjetas y los dos botones a la vista`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page, '10000006');
    await page.goto(`${FE}/medico-dashboard/citas-pendientes`);
    await expect(page.locator('button.btn-accept').first()).toBeVisible();
    expect(await desborde(page), `desborde horizontal a ${ancho} px`).toBeLessThanOrEqual(0);
    // Hasta 760 px cada fila es una tarjeta; a partir de ahí es una tabla normal (a 768 px los dos botones también caben)
    expect(await page.locator('tbody tr').first().evaluate((e) => getComputedStyle(e).display)).toBe(ancho <= 760 ? 'block' : 'table-row');
    for (const clase of ['btn-accept', 'btn-cancel']) {
      const caja = (await page.locator(`button.${clase}`).first().boundingBox())!;
      expect(caja.x, `${clase} dentro de la pantalla (izquierda)`).toBeGreaterThanOrEqual(0);
      expect(caja.x + caja.width, `${clase} dentro de la pantalla (derecha)`).toBeLessThanOrEqual(ancho);
    }
    // El primer td sigue siendo el id de la cita y cada celda trae su etiqueta
    expect(await page.locator('tbody tr').first().locator('td').first().getAttribute('data-label')).toBe('ID');
  });
}

test('modal de Citas Pendientes: role=dialog, textos de siempre y se cierra con ×, Volver y Escape', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page, '10000006');
  await page.goto(`${FE}/medico-dashboard/citas-pendientes`);
  const modal = page.locator('.modal-content');
  for (const cerrar of ['x', 'volver', 'escape']) {
    await page.locator('button.btn-accept').first().click();
    await expect(modal).toBeVisible();
    await expect(modal).toHaveAttribute('role', 'dialog');
    await expect(modal).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('.modal-header.header-accept h3')).toHaveText('Aceptar Cita');
    await expect(modal.locator('.modal-footer button').last()).toHaveText('Confirmar Aceptación');
    expect(await desborde(page)).toBeLessThanOrEqual(0);
    if (cerrar === 'x') await page.locator('button.close-btn').click();
    if (cerrar === 'volver') await page.locator('.modal-footer .btn-secondary').click();
    if (cerrar === 'escape') await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  }
  await page.locator('button.btn-cancel').first().click();
  await expect(page.locator('.modal-header.header-cancel h3')).toHaveText('Cancelar Cita');
  await expect(modal.locator('.modal-footer button').last()).toHaveText('Confirmar Cancelación');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
});

for (const [ancho, alto] of [[360, 740], [768, 1024], [1280, 800]]) {
  test(`Pacientes a ${ancho} px: sin desborde, modal Resumen del Paciente y formato de siempre`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page, '10000001');
    await page.goto(`${FE}/medico-dashboard/pacientes`);
    await expect(page.locator('button.btn-resumen').first()).toBeVisible();
    expect(await desborde(page), `desborde horizontal a ${ancho} px`).toBeLessThanOrEqual(0);
    await expect(page.locator('tbody tr').first().locator('td').nth(4)).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
    await page.locator('button.btn-resumen').first().click();
    await expect(page.locator('.modal-content')).toHaveAttribute('role', 'dialog');
    await expect(page.locator('h3:has-text("Resumen del Paciente")')).toBeVisible();
    await expect(page.locator('.modal-body h2')).toBeVisible();
    expect(await desborde(page)).toBeLessThanOrEqual(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-content')).toBeHidden();
  });
}

test('Citas Confirmadas y Citas Canceladas: etiqueta de estado con su clase y su texto, sin desborde a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page, '10000002');
  await page.goto(`${FE}/medico-dashboard/citas-aprobadas`);
  await expect(page.locator('span.badge-success').first()).toHaveText('Confirmada');
  expect(await desborde(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Menú', exact: true }).click();
  await page.locator('button.logout-btn').click();
  await expect(page).toHaveURL(/\/login-selection/);

  await entrar(page, '10000004');
  await page.goto(`${FE}/medico-dashboard/citas-canceladas`);
  await expect(page.locator('span.badge-danger').first()).toHaveText('Cancelada');
  expect(await desborde(page)).toBeLessThanOrEqual(0);
});

test('Inicio: saludo, enlaces de acceso rápido a las pantallas del menú y sin desborde a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page, '10000001');
  await expect(page.locator('h1')).toContainText(/^Hola, \S+/);
  await expect(page.locator('.ui-shortcut')).toHaveCount(4);
  expect(await desborde(page)).toBeLessThanOrEqual(0);
  await page.locator('.ui-shortcut', { hasText: 'Citas Confirmadas' }).click();
  await expect(page).toHaveURL(/\/medico-dashboard\/citas-aprobadas/);
});
