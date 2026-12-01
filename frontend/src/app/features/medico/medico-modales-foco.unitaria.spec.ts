// RFC-019 (Parte 5): el foco de los modales del médico (Resumen del Paciente y Aceptar/Cancelar Cita). Se prueba en un DOM real de Karma
// con un botón y un modal de mentira (mismo id que el de la plantilla); MedicoService es un doble de prueba y no se llama al backend.
import { of, Subject } from 'rxjs';
import { MedicoCitasPendientesComponent } from './medico-citas-pendientes/medico-citas-pendientes.component';
import { MedicoPacientesComponent } from './medico-pacientes/medico-pacientes.component';
import { Cita, PacienteMedico } from './services/medico.service';

describe('Foco de los modales del médico (RFC-019 Parte 5)', () => {
  const limpiar: HTMLElement[] = [];
  const cita = { idCita: 7, estado: 'Pendiente' } as Cita;
  const paciente = { idPaciente: 3 } as PacienteMedico;
  let citas: MedicoCitasPendientesComponent;
  let pacientes: MedicoPacientesComponent;
  let servicio: jasmine.SpyObj<any>;

  beforeEach(() => {
    servicio = jasmine.createSpyObj('MedicoService', ['getCitasByStatus', 'updateCitaStatus', 'getPacientes']);
    servicio.getCitasByStatus.and.returnValue(of([]));
    servicio.getPacientes.and.returnValue(of([]));
    citas = new MedicoCitasPendientesComponent(servicio);
    pacientes = new MedicoPacientesComponent(servicio);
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
  const modalDe = (id: string) => `<div id="${id}" tabindex="-1"><button id="a">×</button><button id="b">Volver</button><button id="c">Confirmar</button></div>`;

  it('U119 Citas Pendientes: al cerrar el modal el foco vuelve al botón que lo abrió', () => {
    const origen = agregar('<button>Aceptar</button>').querySelector('button') as HTMLElement;
    origen.focus();

    citas.confirmAction(cita, 'aceptar');
    (document.activeElement as HTMLElement).blur();
    citas.closeModal();

    expect(document.activeElement).toBe(origen);
  });

  it('U120 Citas Pendientes: Tab en el último control va al primero y Mayús+Tab en el primero va al último', () => {
    const cont = agregar(modalDe('modal-confirmar-cita'));
    const a = cont.querySelector('#a') as HTMLElement;
    const c = cont.querySelector('#c') as HTMLElement;

    c.focus();
    const alAvanzar = tab();
    citas.atraparTab(alAvanzar);
    expect(alAvanzar.defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(a);

    const alRetroceder = tab(true);
    citas.atraparTab(alRetroceder);
    expect(alRetroceder.defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(c);
  });

  it('U121 Citas Pendientes: Tab en un control del medio no se intercepta', () => {
    const cont = agregar(modalDe('modal-confirmar-cita'));
    (cont.querySelector('#b') as HTMLElement).focus();
    const evento = tab();
    citas.atraparTab(evento);
    expect(evento.defaultPrevented).toBeFalse();
  });

  it('U125 Citas Pendientes: con todos los botones deshabilitados (guardando), Tab no sale del modal: se cancela y el foco queda en el modal', () => {
    const cont = agregar('<div id="modal-confirmar-cita" tabindex="-1"><button disabled>×</button><button disabled>Volver</button><button disabled>Confirmar</button></div>');
    const modal = cont.querySelector('#modal-confirmar-cita') as HTMLElement;
    modal.focus();

    for (const shift of [false, true]) {
      const evento = tab(shift);
      citas.atraparTab(evento);
      expect(evento.defaultPrevented).toBeTrue();
      expect(document.activeElement).toBe(modal);
    }
  });

  it('U126 Citas Pendientes: al empezar a guardar el foco pasa al modal (el botón pulsado queda deshabilitado)', () => {
    const cont = agregar(modalDe('modal-confirmar-cita'));
    const confirmar = cont.querySelector('#c') as HTMLElement;
    servicio.updateCitaStatus.and.returnValue(new Subject<Cita>());
    citas.confirmAction(cita, 'aceptar');
    confirmar.focus();

    citas.executeAction();

    expect(citas.procesando).toBeTrue();
    expect(document.activeElement).toBe(cont.querySelector('#modal-confirmar-cita') as HTMLElement);
  });

  it('U127 Citas Pendientes: tras confirmar, el foco va al aviso de confirmación (el botón de origen ya no existe)', (hecho) => {
    const cont = agregar('<div id="aviso-cita" tabindex="-1">Cita 7 confirmada.</div>');
    servicio.updateCitaStatus.and.returnValue(of(cita));
    citas.confirmAction(cita, 'aceptar');

    citas.executeAction();

    setTimeout(() => {
      expect(document.activeElement).toBe(cont.querySelector('#aviso-cita') as HTMLElement);
      expect(citas.mensaje).toBe('Cita 7 confirmada.');
      hecho();
    }, 30);
  });

  it('U122 Pacientes: al cerrar el modal el foco vuelve al botón que lo abrió', () => {
    const origen = agregar('<button>Resumen</button>').querySelector('button') as HTMLElement;
    origen.focus();

    pacientes.openModal(paciente);
    (document.activeElement as HTMLElement).blur();
    pacientes.closeModal();

    expect(document.activeElement).toBe(origen);
  });

  it('U123 Pacientes: Tab en el último control va al primero y Mayús+Tab en el primero va al último', () => {
    const cont = agregar(modalDe('modal-resumen-paciente'));
    const a = cont.querySelector('#a') as HTMLElement;
    const c = cont.querySelector('#c') as HTMLElement;

    c.focus();
    const alAvanzar = tab();
    pacientes.atraparTab(alAvanzar);
    expect(alAvanzar.defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(a);

    const alRetroceder = tab(true);
    pacientes.atraparTab(alRetroceder);
    expect(alRetroceder.defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(c);
  });

  it('U124 Pacientes: Tab en un control del medio no se intercepta', () => {
    const cont = agregar(modalDe('modal-resumen-paciente'));
    (cont.querySelector('#b') as HTMLElement).focus();
    const evento = tab();
    pacientes.atraparTab(evento);
    expect(evento.defaultPrevented).toBeFalse();
  });
});
