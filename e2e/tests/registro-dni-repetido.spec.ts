import { test, expect } from '@playwright/test';

// E17 (RFC-025, b): registrar un DNI que ya existe. El servidor responde 409 con su mensaje (antes 500 con texto SQL) y
// la pantalla muestra el mismo mensaje de siempre. El DNI repetido es el del paciente 1 de la semilla (se rechaza, no se
// crea nada).
const API = 'http://localhost:8080';
const FE = 'http://localhost:4200';
const MENSAJE = 'El DNI ya está registrado. Por favor use otro DNI o inicie sesión.';
const DATOS = { nombres: 'E17', apellidos: 'Prueba', dni: '12345678', clave: 'Clave#017a', fecha_nacimiento: '1990-01-01', sexo: 'F', id_estado_paciente: 1, id_ubigeo: 1 };

test('la API responde 409 con su mensaje y sin texto SQL', async ({ request }) => {
  const r = await request.post(`${API}/api/paciente/crear`, { data: DATOS });
  expect(r.status()).toBe(409);
  const cuerpo = await r.json();
  expect(cuerpo).toEqual({ message: MENSAJE, status: 'error' });
});

test('la pantalla de registro muestra el mismo mensaje con un DNI repetido', async ({ page }) => {
  let estado = 0;
  page.on('response', (r) => { if (r.url().endsWith('/api/paciente/crear')) estado = r.status(); });

  await page.goto(`${FE}/registro`);
  await page.fill('input[name="nombres"]', DATOS.nombres);
  await page.fill('input[name="apellidos"]', DATOS.apellidos);
  await page.fill('input[name="dni"]', DATOS.dni);
  await page.fill('input[name="fecha_nacimiento"]', DATOS.fecha_nacimiento);
  await page.selectOption('select[name="sexo"]', 'F');
  await page.fill('input[name="clave"]', DATOS.clave);
  await page.click('button[type="submit"]');

  await expect(page.locator('[role="alert"]')).toHaveText(MENSAJE);
  expect(estado).toBe(409);
});
