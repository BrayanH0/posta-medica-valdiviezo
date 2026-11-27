// RFC-019 (Parte 3): pruebas unitarias del panel del médico rediseñado. MedicoService, Router y AuthService son dobles de prueba;
// no se renderiza nada ni se llama al backend (el cajón, las tarjetas y los modales se prueban en navegador: E10).
import { Subject, of } from 'rxjs';
import { ENLACES_MEDICO } from './medico-dashboard.component';
import { ENLACES_PACIENTE, PanelLayoutComponent } from '../paciente/paciente-layout/paciente-layout.component';
import { MedicoCitasPendientesComponent } from './medico-citas-pendientes/medico-citas-pendientes.component';
import { MedicoPacientesComponent } from './medico-pacientes/medico-pacientes.component';
import { Cita, PacienteMedico } from './services/medico.service';

describe('Panel del médico (RFC-019 Parte 3)', () => {
  it('U110 el menú del médico conserva los textos y las rutas de siempre, con "Inicio" exacto y sin "Citas Aprobadas"', () => {
    expect(ENLACES_MEDICO.map((e) => e.texto)).toEqual(['Inicio', 'Pacientes', 'Citas Pendientes', 'Citas Confirmadas', 'Citas Canceladas']);
    expect(ENLACES_MEDICO.map((e) => e.ruta)).toEqual([
      '/medico-dashboard', '/medico-dashboard/pacientes', '/medico-dashboard/citas-pendientes',
      '/medico-dashboard/citas-aprobadas', '/medico-dashboard/citas-canceladas'
    ]);
    expect(ENLACES_MEDICO.filter((e) => e.exacto).map((e) => e.texto)).toEqual(['Inicio']);
    expect(ENLACES_MEDICO.some((e) => e.texto.includes('Aprobadas'))).toBeFalse();
    expect(ENLACES_MEDICO.every((e) => e.iconos.length > 0)).toBeTrue();
  });

  it('U111 el marco compartido, sin configurar, sigue mostrando el menú del paciente', () => {
    const marco = new PanelLayoutComponent(jasmine.createSpyObj('Router', ['navigate']), jasmine.createSpyObj('AuthService', ['logout']));
    expect(marco.enlaces).toBe(ENLACES_PACIENTE);
    expect(marco.enlaces.map((e) => e.texto)).toEqual(['Inicio', 'Registrar cita', 'Mis citas', 'Historial médico']);
    expect(marco.tituloPanel).toBe('');
    expect(marco.etiquetaMenu).toBe('Menú del paciente');
  });

  it('U112 Escape cierra el modal de Citas Pendientes y el de Pacientes, como sus botones', () => {
    const cita: Cita = {
      idCita: 7, fecha: '2099-12-31', hora: '08:00:00', motivo: 'Control', estado: 'Pendiente',
      idPaciente: 3, pacienteNombres: 'N', pacienteApellidos: 'A', pacienteDni: '00000000'
    };
    const citasServicio = jasmine.createSpyObj('MedicoService', ['getCitasByStatus', 'updateCitaStatus']);
    citasServicio.getCitasByStatus.and.returnValue(of([]));
    const pendientes = new MedicoCitasPendientesComponent(citasServicio);
    pendientes.confirmAction(cita, 'aceptar');
    expect(pendientes.selectedCita).not.toBeNull();
    pendientes.alPulsarEscape();
    expect(pendientes.selectedCita).toBeNull();

    const paciente = { idPaciente: 1, nombres: 'N', apellidos: 'A', dni: '00000000', fechaNacimiento: '2000-01-01', sexo: 'M', telefono: '1', estadoPaciente: 'Activo', departamento: 'D', distrito: 'S' } as PacienteMedico;
    const pacientes = new MedicoPacientesComponent(jasmine.createSpyObj('MedicoService', ['getPacientes']));
    pacientes.openModal(paciente);
    expect(pacientes.selectedPaciente).not.toBeNull();
    pacientes.alPulsarEscape();
    expect(pacientes.selectedPaciente).toBeNull();
  });

  it('U113 con una acción en curso, Escape no cierra el modal de Citas Pendientes (misma guarda de RFC-015)', () => {
    const cita: Cita = {
      idCita: 7, fecha: '2099-12-31', hora: '08:00:00', motivo: 'Control', estado: 'Pendiente',
      idPaciente: 3, pacienteNombres: 'N', pacienteApellidos: 'A', pacienteDni: '00000000'
    };
    const servicio = jasmine.createSpyObj('MedicoService', ['getCitasByStatus', 'updateCitaStatus']);
    servicio.getCitasByStatus.and.returnValue(of([]));
    servicio.updateCitaStatus.and.returnValue(new Subject<Cita>());
    const componente = new MedicoCitasPendientesComponent(servicio);
    componente.confirmAction(cita, 'aceptar');
    componente.executeAction();
    expect(componente.procesando).toBeTrue();
    componente.alPulsarEscape();
    expect(componente.selectedCita).not.toBeNull();
  });
});
