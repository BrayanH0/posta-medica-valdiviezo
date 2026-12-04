// RFC-025 (a): al editar un paciente no se pueden dejar vacíos los campos obligatorios del alta. ServicePaciente es un doble
// de prueba: no se llama al backend. (La prueba de sistema es E16, en e2e/tests.)
import { of, throwError } from 'rxjs';
import { AdminPacientesComponent } from './admin-pacientes.component';
import { paciente } from '../../../shared/models/model-paciente';

describe('Editar paciente: campos obligatorios (RFC-025)', () => {
  let componente: AdminPacientesComponent;
  let servicio: jasmine.SpyObj<any>;

  const completo = (): paciente => ({
    idPaciente: 5, nombres: 'Ana', apellidos: 'Lopez', dni: '12345678', fecha_nacimiento: '1990-05-10',
    sexo: 'F', telefono: '', id_estado_paciente: 1, id_ubigeo: 1
  });

  beforeEach(() => {
    servicio = jasmine.createSpyObj('ServicePaciente', ['listarPacientes', 'actualizarPaciente', 'eliminarPaciente']);
    servicio.listarPacientes.and.returnValue(of([]));
    servicio.actualizarPaciente.and.returnValue(of(completo()));
    componente = new AdminPacientesComponent(servicio);
    spyOn(window, 'alert');
  });

  it('U159 con un campo obligatorio vacío, en blanco o ausente no se llama al servidor y se dice cuál falta', () => {
    const casos: [string, Partial<paciente>][] = [
      ['nombres', { nombres: '' }],
      ['apellidos', { apellidos: '   ' }],
      ['DNI', { dni: '' }],
      ['fecha de nacimiento', { fecha_nacimiento: '' }],
      ['sexo', { sexo: undefined as unknown as string }]
    ];
    for (const [nombre, cambio] of casos) {
      componente.pacienteSeleccionado = { ...completo(), ...cambio };
      componente.errorEdicion = '';

      componente.guardarCambios();

      expect(componente.errorEdicion).toBe(`Faltan campos obligatorios: ${nombre}.`);
    }
    expect(servicio.actualizarPaciente).not.toHaveBeenCalled();
    expect(window.alert).not.toHaveBeenCalled();
  });

  it('U160 con todo completo (y sin teléfono) se llama al servidor y no hay aviso de error', () => {
    componente.pacienteSeleccionado = completo();
    componente.modoEdicion = true;

    componente.guardarCambios();

    expect(servicio.actualizarPaciente).toHaveBeenCalledOnceWith(jasmine.objectContaining({ nombres: 'Ana' }), 5);
    expect(componente.errorEdicion).toBe('');
    expect(window.alert).toHaveBeenCalledWith('Paciente actualizado correctamente');
  });

  it('U161 si el servidor responde 400 se muestra su mensaje; con otro error, el genérico de antes', () => {
    componente.pacienteSeleccionado = completo();
    servicio.actualizarPaciente.and.returnValue(throwError(() => ({ status: 400, error: { message: 'Faltan campos obligatorios: nombres.' } })));
    componente.guardarCambios();
    expect(window.alert).toHaveBeenCalledWith('Faltan campos obligatorios: nombres.');

    servicio.actualizarPaciente.and.returnValue(throwError(() => ({ status: 500, error: { message: 'texto interno' } })));
    componente.guardarCambios();
    expect(window.alert).toHaveBeenCalledWith('Error al actualizar paciente');
  });
});
