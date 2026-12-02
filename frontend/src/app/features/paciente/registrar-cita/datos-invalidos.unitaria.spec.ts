// RFC-021 (/code-review del PR #86): el 400 del alta de citas muestra al paciente el mensaje del servidor.
// HttpClient y Router son dobles de prueba; no se ejecuta ngOnInit ni se llama al backend.
import { throwError } from 'rxjs';
import { RegistrarCitaComponent } from './registrar-cita.component';

describe('RFC-021 registrar cita ante un 400 (unitarias)', () => {
  let http: jasmine.SpyObj<any>;
  let router: jasmine.SpyObj<any>;
  let component: RegistrarCitaComponent;

  beforeEach(() => {
    http = jasmine.createSpyObj('HttpClient', ['get', 'post']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    component = new RegistrarCitaComponent(http, router);
    component.cita = { id_especialidad: 1, id_medico: 1, fecha_cita: '2099-10-26', hora_cita: '10:00', motivo: 'm', id_paciente: 1 };
    spyOn(window, 'alert');
    spyOn(console, 'error');
  });

  it('400: muestra el mensaje del servidor y conserva lo escrito', () => {
    const antes = { ...component.cita };
    http.post.and.returnValue(throwError(() => ({ status: 400, error: { message: 'Mensaje del servidor', status: 'error' } })));

    component.registrarCita();

    expect(window.alert).toHaveBeenCalledOnceWith('Mensaje del servidor');
    expect(component.cita).toEqual(antes);
    expect(http.get).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('400 sin cuerpo: muestra el mensaje de siempre', () => {
    http.post.and.returnValue(throwError(() => ({ status: 400, error: null })));

    component.registrarCita();

    expect(window.alert).toHaveBeenCalledOnceWith('Error al registrar cita');
  });
});
