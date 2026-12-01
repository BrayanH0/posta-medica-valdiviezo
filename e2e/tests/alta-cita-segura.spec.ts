import { test, expect, APIRequestContext, Page } from '@playwright/test';
import { conToken } from './token';

// E14 (RFC-021): los 3 ataques al alta de citas, contra el sistema encendido (backend, frontend y BD reales).
// Los hace un paciente con su propio token; el dueño de la cita atacada es otro paciente de los datos de ejemplo.
// Borra sus citas al empezar y al terminar.
const API = 'http://localhost:8080';
const FECHA = '2099-12-23';
const PREFIJO = 'E14 RFC-021';
const ID_PACIENTE = 1; // el del token 'paciente'
const ID_MEDICO = 1;

// Todas las citas, vistas por el administrador
async function citas(request: APIRequestContext): Promise<any[]> {
  return (await request.get(`${API}/api/cita`, { headers: await conToken(request, 'admin') })).json();
}

async function borrarLasDeLaPrueba(request: APIRequestContext) {
  for (const c of await citas(request)) {
    if (String(c.motivo).startsWith(PREFIJO)) {
      await request.delete(`${API}/api/cita/${c.idCita}`, { headers: await conToken(request, 'admin') });
    }
  }
}

async function reservar(request: APIRequestContext, datos: object) {
  return request.post(`${API}/api/cita`, {
    headers: await conToken(request, 'paciente'),
    data: { id_paciente: ID_PACIENTE, id_medico: ID_MEDICO, fecha_cita: FECHA, hora_cita: '09:00:00', motivo: PREFIJO, estado_cita: 1, ...datos }
  });
}

async function entrarComoAdmin(page: Page) {
  await page.goto('http://localhost:4200/login-admin');
  await page.fill('#usuario', '87654321');
  await page.fill('#clave', '123456');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/admin\/inicio/);
}

test.beforeEach(async ({ request }) => borrarLasDeLaPrueba(request));
test.afterEach(async ({ request }) => borrarLasDeLaPrueba(request));

test('E14-1 enviar el idCita de otra persona no toca su cita', async ({ request }) => {
  const ajena = (await citas(request)).find(c => c.id_paciente !== ID_PACIENTE);

  const r = await reservar(request, { idCita: ajena.idCita, motivo: `${PREFIJO} ataque` });

  // Primero la cita atacada: es lo que importa, responda lo que responda el servidor
  const despues = (await citas(request)).find(c => c.idCita === ajena.idCita);
  if (JSON.stringify(despues) !== JSON.stringify(ajena)) {
    // Restaura los datos de ejemplo para no arrastrar el daño a las demás pruebas
    await request.put(`${API}/api/cita/${ajena.idCita}`, { headers: await conToken(request, 'admin'), data: ajena });
  }
  expect(despues).toEqual(ajena);
  expect(r.status()).toBe(200);
  expect((await r.json()).idCita).not.toBe(ajena.idCita);
  expect((await r.json()).id_paciente).toBe(ID_PACIENTE);
  const borrar = await request.delete(`${API}/api/cita/${ajena.idCita}`, { headers: await conToken(request, 'paciente') });
  expect(borrar.status()).toBe(403);
});

test('E14-2 el paciente no elige el estado: la cita nace Pendiente y los ingresos no cambian', async ({ request }) => {
  const panel = async () => (await request.get(`${API}/api/reportes/dashboard`, { headers: await conToken(request, 'admin') })).json();
  const antes = await panel();

  const r = await reservar(request, { estado_cita: 4 });

  expect(r.status()).toBe(200);
  expect((await r.json()).estado_cita).toBe(1);
  const despues = await panel();
  expect(despues.totalIngresos).toBe(antes.totalIngresos);
  expect(despues.citasAtendidas).toBe(antes.citasAtendidas);
});

for (const hora of [null, '25:00:00']) {
  test(`E14-3 la hora ${hora} se rechaza con 400 y un mensaje claro`, async ({ request }) => {
    const r = await reservar(request, { hora_cita: hora });

    expect(r.status()).toBe(400);
    expect((await r.json()).message).toBe('La hora de la cita es obligatoria y debe estar entre 00:00 y 23:59.');
    expect((await citas(request)).filter(c => String(c.motivo).startsWith(PREFIJO))).toEqual([]);
  });

  // La cita mala se deja en la BD con el PUT del administrador, que no valida la hora (fuera del alcance de RFC-021)
  test(`E14-4 Informes muestra el resumen aunque exista una cita con hora ${hora}`, async ({ page, request }) => {
    const motivo = `${PREFIJO} informes`;
    const creada = await (await reservar(request, { motivo })).json();
    const mala = await request.put(`${API}/api/cita/${creada.idCita}`, { headers: await conToken(request, 'admin'), data: { ...creada, hora_cita: hora } });
    expect(mala.status()).toBe(200);

    await entrarComoAdmin(page);
    const resumen = page.waitForResponse(x => x.url() === `${API}/api/reportes/resumen` && x.request().method() === 'GET');
    await page.goto('http://localhost:4200/admin/reportes');
    expect((await resumen).status()).toBe(200);

    const fila = page.locator('table.especialidad-table tbody tr').filter({ hasText: FECHA });
    await expect(fila).toHaveCount(1);
    await expect(fila.locator('td').last()).toHaveText('');
    await expect(page.locator('td.no-data')).toHaveCount(0);
  });
}

// E14-5 y E14-6: del /code-review del PR #86
const MENSAJE_FECHA = 'La fecha de la cita es obligatoria y debe ser una fecha válida (AAAA-MM-DD).';
for (const [nombre, datos, mensaje] of [
  ['fecha nula', { fecha_cita: null }, MENSAJE_FECHA],
  ['fecha inexistente', { fecha_cita: '2099-02-29' }, MENSAJE_FECHA],
  ['médico nulo', { id_medico: null }, 'El médico de la cita es obligatorio.']
] as [string, object, string][]) {
  test(`E14-5 ${nombre}: 400 con mensaje claro, sin doble reserva`, async ({ request }) => {
    const respuestas = [await reservar(request, datos), await reservar(request, datos)];

    expect((await citas(request)).filter(c => String(c.motivo).startsWith(PREFIJO))).toEqual([]);
    for (const r of respuestas) {
      expect(r.status()).toBe(400);
      expect((await r.json()).message).toBe(mensaje);
    }
  });
}

test('E14-6 Registrar cita muestra el mensaje del 400 del servidor', async ({ page }) => {
  const dialogos: string[] = [];
  page.on('dialog', d => { dialogos.push(d.message()); d.accept(); });
  await page.goto('http://localhost:4200/login-paciente');
  await page.fill('#dni', '12345678');
  await page.fill('#clave', '123456');
  await page.click('button[type=submit]');
  await expect(page).toHaveURL(/\/welcome/);

  await page.goto('http://localhost:4200/paciente/registrar-cita');
  const especialidad = page.locator('select[name=especialidad]');
  await especialidad.selectOption(await especialidad.locator('option', { hasText: 'Medicina General' }).getAttribute('value'));
  const medico = page.locator('select[name=medico]');
  await medico.locator('option', { hasText: 'Jorge Santos Ruiz' }).waitFor({ state: 'attached' });
  await medico.selectOption(await medico.locator('option', { hasText: 'Jorge Santos Ruiz' }).getAttribute('value'));
  await page.fill('input[name=fecha]', FECHA);
  await page.locator('input[name=fecha]').dispatchEvent('change');
  await page.locator('button.rounded-pill').first().click();
  await page.fill('textarea[name=motivo]', `${PREFIJO} pantalla`);

  // El formulario no deja enviar una fecha vacía: se altera el envío y responde el servidor real
  await page.route(`${API}/api/cita`, async route => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.continue({ postData: JSON.stringify({ ...route.request().postDataJSON(), fecha_cita: null }) });
  });
  const respuesta = page.waitForResponse(r => r.url() === `${API}/api/cita` && r.request().method() === 'POST');
  await page.locator('button[type=submit]').click();

  expect((await respuesta).status()).toBe(400);
  await expect.poll(() => dialogos).toEqual([MENSAJE_FECHA]);
  await expect(page).toHaveURL(/\/paciente\/registrar-cita/);
  await expect(page.locator('textarea[name=motivo]')).toHaveValue(`${PREFIJO} pantalla`);
});
