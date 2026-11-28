import { test, expect, Page } from '@playwright/test';

// E11 (RFC-019, Parte 4): criterios de aceptación del panel del administrador rediseñado.
//  - el menú del administrador es el marco compartido (lateral en escritorio, cajón en celular) con "Panel Admin", "Informes"
//    y "Cerrar Sesión";
//  - Médicos y Pacientes pasan a tarjetas en celular (sin scroll lateral) con los botones de acción siempre a la vista;
//  - el modal de Editar paciente es un diálogo (role="dialog"), con etiquetas asociadas, y se cierra con ×, Cancelar y Escape;
//  - Informes conserva `.stat-card.* .stat-value`; Gráficos dibuja los 3 gráficos.
// Administrador de los datos de ejemplo (docs/PRUEBAS.md) y clave de e2e/tests/medico-dashboard.spec.ts. Necesita backend (8080)
// y frontend (4200). No elimina ni guarda ningún paciente.
const FE = 'http://localhost:4200';

async function entrar(page: Page) {
  await page.goto(`${FE}/login-admin`);
  await page.fill('#usuario', '87654321');
  await page.fill('#clave', '123456');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/admin\/inicio/);
}

const desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const botonMenu = (page: Page) => page.getByRole('button', { name: 'Menú', exact: true });
const TEXTOS_MENU = ['Inicio', 'Pacientes', 'Médicos', 'Informes', 'Gráficos'];

test('escritorio: menú lateral con los textos del admin, "Panel Admin" y Cerrar Sesión; sin barra superior', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page);
  await expect(page.locator('h2:has-text("Panel Admin")')).toBeVisible();
  await expect(page.locator('nav.sidebar-nav').getByRole('link')).toHaveText(TEXTOS_MENU);
  await expect(page.locator('nav.sidebar-nav a[aria-current="page"]')).toHaveText('Inicio');
  await page.locator('nav.sidebar-nav').getByRole('link', { name: 'Informes' }).click();
  await expect(page).toHaveURL(/\/admin\/reportes/);
  await expect(page.locator('nav.sidebar-nav a[aria-current="page"]')).toHaveText('Informes');
  await expect(page.locator('button.logout-btn')).toHaveText('Cerrar Sesión');
  await expect(page.locator('.pl-topbar')).toBeHidden();
});

for (const [ancho, alto] of [[360, 740], [768, 1024]]) {
  test(`cajón del menú del admin a ${ancho} px: abre, foco, Escape y opción`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page);
    const cajon = page.locator('#pl-cajon');
    await expect(cajon).toBeHidden();
    await botonMenu(page).click();
    await expect(cajon).toBeVisible();
    await expect(cajon).toBeFocused();
    await expect(cajon).toHaveAttribute('aria-label', 'Menú del administrador');
    await expect(page.locator('nav.sidebar-nav').getByRole('link')).toHaveText(TEXTOS_MENU);
    await page.keyboard.press('Escape');
    await expect(cajon).toBeHidden();
    await botonMenu(page).click();
    await page.locator('nav.sidebar-nav').getByRole('link', { name: 'Médicos' }).click();
    await expect(page).toHaveURL(/\/admin\/medicos/);
    await expect(cajon).toBeHidden();
  });
}

test('celular: cerrar sesión desde el cajón vuelve a la selección y borra la sesión', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await botonMenu(page).click();
  await page.locator('button.logout-btn').click();
  await expect(page).toHaveURL(/\/login-selection/);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

for (const [ancho, alto] of [[360, 740], [768, 1024], [1280, 800]]) {
  test(`Pacientes a ${ancho} px: sin desborde, botones Editar y Eliminar a la vista y modal de edición`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page);
    await page.goto(`${FE}/admin/pacientes`);
    await expect(page.locator('button.btn-edit').first()).toBeVisible();
    expect(await desborde(page), `desborde horizontal a ${ancho} px`).toBeLessThanOrEqual(0);
    expect(await page.locator('tbody tr').first().evaluate((e) => getComputedStyle(e).display)).toBe(ancho <= 1200 ? 'block' : 'table-row');
    for (const clase of ['btn-edit', 'btn-delete']) {
      const caja = (await page.locator(`button.${clase}`).first().boundingBox())!;
      expect(caja.x, `${clase} dentro de la pantalla (izquierda)`).toBeGreaterThanOrEqual(0);
      expect(caja.x + caja.width, `${clase} dentro de la pantalla (derecha)`).toBeLessThanOrEqual(ancho);
    }
    // Las celdas de cada fila son las mismas columnas de la tabla (9) y cada una trae su etiqueta
    const etiquetas = await page.locator('tbody tr').first().locator('td').evaluateAll((tds) => tds.map((td) => td.getAttribute('data-label')));
    expect(etiquetas).toEqual(['ID', 'Nombres', 'Apellidos', 'DNI', 'Fecha Nacimiento', 'Sexo', 'Estado', 'Ubigeo', 'Acciones']);

    const modal = page.locator('.modal-content');
    for (const cerrar of ['x', 'cancelar', 'escape']) {
      await page.locator('button.btn-edit').first().click();
      await expect(modal).toBeVisible();
      await expect(modal).toHaveAttribute('role', 'dialog');
      await expect(modal).toHaveAttribute('aria-modal', 'true');
      await expect(modal.locator('h3')).toHaveText('Editar Paciente');
      // Todo campo del formulario tiene su etiqueta asociada
      const sinEtiqueta = await modal.locator('input, select').evaluateAll((campos) => campos.filter((c) => !(c as HTMLInputElement).labels?.length).length);
      expect(sinEtiqueta).toBe(0);
      await expect(modal.locator('.modal-footer button').last()).toHaveText('Guardar');
      expect(await desborde(page)).toBeLessThanOrEqual(0);
      if (cerrar === 'x') await page.locator('button.close-btn').click();
      if (cerrar === 'cancelar') await page.locator('button.btn-cancel').click();
      if (cerrar === 'escape') await page.keyboard.press('Escape');
      await expect(modal).toBeHidden();
    }
  });
}

for (const [ancho, alto] of [[360, 740], [1280, 800]]) {
  test(`Médicos a ${ancho} px: sin desborde y celdas con etiqueta`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page);
    await page.goto(`${FE}/admin/medicos`);
    await expect(page.locator('h1')).toHaveText('Gestión de Médicos');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    expect(await desborde(page), `desborde horizontal a ${ancho} px`).toBeLessThanOrEqual(0);
    const etiquetas = await page.locator('tbody tr').first().locator('td').evaluateAll((tds) => tds.map((td) => td.getAttribute('data-label')));
    expect(etiquetas).toEqual(['ID Médico', 'Nombres', 'Apellidos', 'CMP', 'Especialidad', 'Descripción']);
  });
}

for (const [ancho, alto] of [[360, 740], [1280, 800]]) {
  test(`Informes a ${ancho} px: las 4 tarjetas con su valor y sin desborde`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page);
    await page.locator(ancho < 900 ? 'button.pl-toggle' : 'nav.sidebar-nav a:has-text("Informes")').first().click();
    if (ancho < 900) await page.locator('nav.sidebar-nav').getByRole('link', { name: 'Informes' }).click();
    await expect(page).toHaveURL(/\/admin\/reportes/);
    for (const clase of ['total', 'atendidas', 'canceladas']) {
      await expect(page.locator(`.stat-card.${clase} .stat-value`)).toHaveText(/^\d+$/);
    }
    await expect(page.locator('.stat-card.ingreso .stat-value')).toHaveText(/^S\/ [\d,]+\.\d{2}$/);
    expect(await desborde(page), `desborde horizontal a ${ancho} px`).toBeLessThanOrEqual(0);
  });
}

test('Gráficos: los 3 gráficos se dibujan dentro de su tarjeta, sin desborde a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await page.goto(`${FE}/admin/cant-estado-cita`);
  await expect(page.locator('.ui-chart canvas')).toHaveCount(3);
  expect(await desborde(page)).toBeLessThanOrEqual(0);
});

test('Inicio: saludo, 4 accesos y navegación a Informes, sin desborde a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await expect(page.locator('h1')).toContainText(/^Hola, \S+/);
  await expect(page.locator('.ui-shortcut')).toHaveCount(4);
  expect(await desborde(page)).toBeLessThanOrEqual(0);
  await page.locator('.ui-shortcut', { hasText: 'Informes' }).click();
  await expect(page).toHaveURL(/\/admin\/reportes/);
});
