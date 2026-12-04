import { test, expect } from '@playwright/test';
import { conToken } from './token';

// E16 (RFC-025, a): en Gestión de Pacientes, dejar vacío un campo obligatorio y pulsar Guardar no guarda: se ve el
// mensaje, el modal sigue abierto, no sale ningún PUT y el paciente no cambia. Usa un paciente propio (DNI R0000026)
// que crea y borra, sin tocar los de la semilla.
const API = 'http://localhost:8080';
const FE = 'http://localhost:4200';
const DNI = 'R0000026';

test('editar un paciente con Nombres vacío no guarda y avisa', async ({ page, request }) => {
  const cabecera = await conToken(request, 'admin');
  const alta = await request.post(`${API}/api/paciente/crear`, {
    data: { nombres: 'E16 original', apellidos: 'Prueba', dni: DNI, clave: 'Clave#026a', fecha_nacimiento: '1990-01-01', sexo: 'F', id_estado_paciente: 1, id_ubigeo: 1 }
  });
  expect(alta.status()).toBe(200);
  const id = (await alta.json()).idPaciente;

  try {
    const puts: string[] = [];
    page.on('request', (r) => { if (r.method() === 'PUT' && r.url().includes('/api/paciente/actualizar/')) puts.push(r.url()); });
    page.on('dialog', (d) => d.accept());

    await page.goto(`${FE}/login-admin`);
    await page.fill('#usuario', '87654321');
    await page.fill('#clave', '123456');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin\/inicio/);
    await page.goto(`${FE}/admin/pacientes`);

    await page.locator(`tr:has(td:text-is("${DNI}")) button.btn-edit`).click();
    await expect(page.locator('#modal-editar-paciente')).toBeVisible();
    await page.locator('#ep-nombres').fill('');
    await page.locator('#modal-editar-paciente button.btn-save').click();

    await expect(page.locator('#modal-editar-paciente [role="alert"]')).toContainText('nombres');
    await expect(page.locator('#modal-editar-paciente')).toBeVisible();
    expect(puts).toHaveLength(0);

    const guardado = await (await request.get(`${API}/api/paciente/codigo/${id}`, { headers: cabecera })).json();
    expect(guardado.nombres).toBe('E16 original');
  } finally {
    await request.delete(`${API}/api/paciente/eliminar/${id}`, { headers: cabecera });
  }
});
