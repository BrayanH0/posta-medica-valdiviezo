// RFC-019 (Parte 4, correcciones de la revisión): el foco del modal de Editar paciente. Se prueba en un DOM real de Karma con un
// botón y un modal de mentira (mismo id que el de la plantilla); ServicePaciente es un doble de prueba y no se llama al backend.
import { of } from 'rxjs';
import { AdminPacientesComponent } from './admin-pacientes.component';
import { paciente } from '../../../shared/models/model-paciente';

describe('Foco del modal Editar paciente (RFC-019 Parte 4)', () => {
  let componente: AdminPacientesComponent;
  const limpiar: HTMLElement[] = [];

  beforeEach(() => {
    const servicio = jasmine.createSpyObj('ServicePaciente', ['listarPacientes', 'actualizarPaciente', 'eliminarPaciente']);
    servicio.listarPacientes.and.returnValue(of([]));
    componente = new AdminPacientesComponent(servicio);
  });

  afterEach(() => limpiar.splice(0).forEach((el) => el.remove()));

  function agregar(html: string): HTMLElement {
    const el = document.createElement('div');
    el.innerHTML = html;
    document.body.appendChild(el);
    limpiar.push(el);
    return el;
  }

  const tab = (shift = false) => new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, cancelable: true });

  it('U116 al cerrar el modal el foco vuelve al botón que lo abrió', () => {
    const cont = agregar('<button id="origen">Editar</button>');
    const origen = cont.querySelector('button') as HTMLElement;
    origen.focus();
    expect(document.activeElement).toBe(origen);

    componente.editarPaciente({ idPaciente: 1 } as paciente);
    (document.activeElement as HTMLElement).blur();
    componente.cancelarEdicion();

    expect(document.activeElement).toBe(origen);
  });

  it('U117 con el modal abierto, Tab en el último control va al primero y Mayús+Tab en el primero va al último', () => {
    const cont = agregar('<div id="modal-editar-paciente" tabindex="-1"><input id="a"><button id="b">Cancelar</button><button id="c">Guardar</button></div>');
    const a = cont.querySelector('#a') as HTMLElement;
    const c = cont.querySelector('#c') as HTMLElement;

    c.focus();
    const alAvanzar = tab();
    componente.atraparTab(alAvanzar);
    expect(alAvanzar.defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(a);

    const alRetroceder = tab(true);
    componente.atraparTab(alRetroceder);
    expect(alRetroceder.defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(c);
  });

  it('U118 Tab en un control del medio no se intercepta (el navegador avanza solo)', () => {
    const cont = agregar('<div id="modal-editar-paciente" tabindex="-1"><input id="a"><button id="b">Cancelar</button><button id="c">Guardar</button></div>');
    (cont.querySelector('#b') as HTMLElement).focus();
    const evento = tab();
    componente.atraparTab(evento);
    expect(evento.defaultPrevented).toBeFalse();
  });
});
