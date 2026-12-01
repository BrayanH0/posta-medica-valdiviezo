import { test, expect, Page } from '@playwright/test';

// E12 (RFC-019, Parte 4, correcciones de la revisión de `revisor-rediseno`; prueba nueva, E11 no se modificó):
//  - Pacientes a 1201 a 1366 px: Editar y Eliminar en la misma línea y sin recorte de la tarjeta de la tabla;
//  - Informes: 4 tarjetas en una fila en escritorio (> 1200 px), 2 + 2 hasta 1200 px y 1 columna en celular (nunca 3 + 1), y la
//    tabla de resumen sin fechas partidas entre 761 y 1200 px;
//  - las tarjetas de Pacientes, Médicos e Informes no pasan de 768 px de ancho en tabletas;
//  - Gráficos a 360 y 768 px: la leyenda del pie va debajo del gráfico (se comprueba con los píxeles del lienzo); las
//    etiquetas del eje de barras (interval 0, rotadas) se revisan a ojo en las capturas, no con esta prueba;
//  - Modal Editar paciente: el foco va al modal al abrirlo, Tab no llega a los botones de la tabla y al cerrarlo vuelve al
//    botón que lo abrió.
// Necesita backend (8080) y frontend (4200). No guarda ni elimina ningún paciente.
const FE = 'http://localhost:4200';

async function entrar(page: Page) {
  await page.goto(`${FE}/login-admin`);
  await page.fill('#usuario', '87654321');
  await page.fill('#clave', '123456');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/admin\/inicio/);
}

const desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const ancho of [1201, 1280, 1300, 1366]) {
  test(`Pacientes a ${ancho} px: Editar y Eliminar en la misma línea y la fila no se deforma`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    await entrar(page);
    await page.goto(`${FE}/admin/pacientes`);
    await expect(page.locator('button.btn-edit').first()).toBeVisible();
    const editar = (await page.locator('button.btn-edit').first().boundingBox())!;
    const eliminar = (await page.locator('button.btn-delete').first().boundingBox())!;
    expect(Math.abs(editar.y - eliminar.y), 'los dos botones a la misma altura').toBeLessThan(2);
    expect(eliminar.x + eliminar.width, 'dentro de la pantalla').toBeLessThanOrEqual(ancho);
    const alto = (await page.locator('tbody tr').first().boundingBox())!.height;
    expect(alto, 'la fila no se parte en varias líneas').toBeLessThan(90);
    const recorte = await page.evaluate(() => [...document.querySelectorAll('.ui-table-card')].map((c) => c.scrollWidth - c.clientWidth));
    expect(recorte.every((r) => r <= 0), `tarjeta recortada: ${recorte}`).toBe(true);
  });
}

for (const [ancho, alto, columnas] of [[1280, 800, 4], [1201, 800, 4], [1200, 800, 2], [1000, 800, 2], [768, 1024, 2], [901, 800, 2], [360, 740, 1]]) {
  test(`Informes a ${ancho} px: las 4 tarjetas en ${columnas} columna(s), sin huérfanas y sin fechas partidas`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page);
    await page.goto(`${FE}/admin/reportes`);
    await expect(page.locator('.stat-card.ingreso .stat-value')).toHaveText(/^S\/ [\d,]+\.\d{2}$/);
    const xs = await page.locator('.ui-stat').evaluateAll((t) => t.map((e) => Math.round(e.getBoundingClientRect().x)));
    expect(new Set(xs).size, `columnas distintas: ${xs}`).toBe(columnas);
    expect(await desborde(page)).toBeLessThanOrEqual(0);
    // Cada valor en una sola línea y dentro de su tarjeta
    const partidos = await page.locator('.ui-stat').evaluateAll((t) => t.filter((e) => {
      const v = e.querySelector('.stat-value')!.getBoundingClientRect();
      return v.height > 40 || v.right > e.getBoundingClientRect().right;
    }).length);
    expect(partidos).toBe(0);
    // En la tabla de resumen, las fechas no se parten en dos líneas
    const fecha = page.locator('tbody tr').first().locator('td[data-label="Fecha"]');
    await expect(fecha).toBeVisible();
    // Alto del texto de la celda (sin el relleno): una sola línea mide ~ 20 px; partida en dos, ~ 40 px
    const altoTexto = await fecha.evaluate((td) => {
      const r = document.createRange();
      r.selectNodeContents(td);
      return r.getBoundingClientRect().height;
    });
    expect(altoTexto, 'fecha en una línea').toBeLessThan(30);
  });
}

for (const [ancho, alto, ruta] of [[768, 1024, 'pacientes'], [1000, 800, 'pacientes'], [768, 1024, 'medicos'], [1000, 800, 'medicos'], [768, 1024, 'reportes']]) {
  test(`${ruta} a ${ancho} px: la tarjeta de datos no pasa de 768 px de ancho`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page);
    await page.goto(`${FE}/admin/${ruta}`);
    await expect(page.locator('.ui-table-card tbody tr').first()).toBeVisible();
    expect(Math.round((await page.locator('.ui-table-card').first().boundingBox())!.width)).toBeLessThanOrEqual(768);
  });
}

for (const [ancho, alto] of [[360, 740], [768, 1024]]) {
  test(`Gráficos a ${ancho} px: la leyenda del pie está abajo (píxeles del lienzo) y no hay desborde`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrar(page);
    await page.goto(`${FE}/admin/cant-estado-cita`);
    await expect(page.locator('.ui-chart canvas')).toHaveCount(3);
    await page.waitForTimeout(1000);
    expect(await desborde(page)).toBeLessThanOrEqual(0);
    // Píxeles no transparentes del lienzo del pie: franja inferior (leyenda nueva) y esquina izquierda a media altura (donde
    // estaba la leyenda vertical)
    const pixeles = await page.evaluate(() => {
      const lienzo = document.querySelector('#pieEstadoCita canvas') as HTMLCanvasElement;
      const g = lienzo.getContext('2d')!;
      const cuenta = (x: number, y: number, w: number, h: number) => {
        const d = g.getImageData(x, y, w, h).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
        return n;
      };
      const k = lienzo.width / lienzo.clientWidth;
      return {
        abajo: cuenta(0, Math.round(lienzo.height - 40 * k), lienzo.width, Math.round(40 * k)),
        izquierda: cuenta(0, Math.round(lienzo.height * 0.4), Math.round(50 * k), Math.round(lienzo.height * 0.4))
      };
    });
    expect(pixeles.abajo, 'hay leyenda en la franja inferior').toBeGreaterThan(0);
    expect(pixeles.izquierda, 'nada a la izquierda a media altura').toBe(0);
  });
}

test('Modal Editar paciente: el foco va al modal, Tab no sale de él y al cerrar vuelve al botón Editar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page);
  await page.goto(`${FE}/admin/pacientes`);
  const boton = page.locator('button.btn-edit').nth(1);
  await boton.focus();
  await boton.press('Enter');
  const modal = page.locator('#modal-editar-paciente');
  await expect(modal).toBeVisible();
  await expect(modal).toBeFocused();
  // 12 veces Tab (más que los 10 controles del modal): el foco nunca llega a la tabla de atrás
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#modal-editar-paciente')), `Tab ${i + 1} dentro del modal`).toBe(true);
  }
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#modal-editar-paciente')), `Mayús+Tab ${i + 1} dentro del modal`).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(boton).toBeFocused();
});
