// RFC-025 (b): el registro reconoce el DNI repetido por el 409 del servidor (antes buscaba "Duplicate entry" en un 500).
// ServicePaciente y Router son dobles de prueba. (La prueba de sistema es E17, en e2e/tests.)
import { throwError } from 'rxjs';
import { RegistroComponent } from './registro.component';

describe('Registro con DNI repetido (RFC-025)', () => {
  const MENSAJE = 'El DNI ya está registrado. Por favor use otro DNI o inicie sesión.';
  let componente: RegistroComponent;
  let servicio: jasmine.SpyObj<any>;

  beforeEach(() => {
    servicio = jasmine.createSpyObj('ServicePaciente', ['crearPaciente']);
    componente = new RegistroComponent(jasmine.createSpyObj('Router', ['navigate']), servicio);
    componente.paciente = { ...componente.paciente, nombres: 'Ana', apellidos: 'Lopez', dni: '12345678', clave: 'Clave#017a', fecha_nacimiento: '1990-01-01', sexo: 'F' };
    spyOn(console, 'error');
  });

  it('U162 con 409 muestra el mensaje del DNI repetido; con otro error, el genérico (también un 500 con "Duplicate entry")', () => {
    servicio.crearPaciente.and.returnValue(throwError(() => ({ status: 409, error: { message: MENSAJE, status: 'error' } })));
    componente.registrar();
    expect(componente.error).toBe(MENSAJE);

    servicio.crearPaciente.and.returnValue(throwError(() => ({ status: 500, error: { message: "Duplicate entry '1' for key 'paciente.dni'" } })));
    componente.registrar();
    expect(componente.error).toBe('Error al registrar. Por favor intente nuevamente.');
  });
});
