// RFC-019 (Parte 4): pruebas unitarias del panel del administrador rediseñado. ServicePaciente es un doble de prueba; no se
// renderiza nada ni se llama al backend (el cajón, las tarjetas y el modal se prueban en navegador: E11).
import { of } from 'rxjs';
import { ENLACES_ADMIN } from './dashboard/admin-dashboard.component';
import { AdminPacientesComponent } from './pacientes/admin-pacientes.component';
import { paciente } from '../../shared/models/model-paciente';

describe('Panel del administrador (RFC-019 Parte 4)', () => {
  it('U114 el menú del administrador conserva las rutas de siempre y el texto "Informes"', () => {
    expect(ENLACES_ADMIN.map((e) => e.ruta)).toEqual([
      '/admin/inicio', '/admin/pacientes', '/admin/medicos', '/admin/reportes', '/admin/cant-estado-cita'
    ]);
    expect(ENLACES_ADMIN.map((e) => e.texto)).toEqual(['Inicio', 'Pacientes', 'Médicos', 'Informes', 'Gráficos']);
    expect(ENLACES_ADMIN.every((e) => e.iconos.length > 0)).toBeTrue();
  });

  it('U115 Escape cierra el modal de Editar paciente y no hace nada si el modal está cerrado', () => {
    const servicio = jasmine.createSpyObj('ServicePaciente', ['listarPacientes', 'actualizarPaciente', 'eliminarPaciente']);
    servicio.listarPacientes.and.returnValue(of([]));
    const componente = new AdminPacientesComponent(servicio);
    componente.alPulsarEscape();
    expect(componente.modoEdicion).toBeFalse();

    componente.editarPaciente({ idPaciente: 1, nombres: 'N', apellidos: 'A' } as paciente);
    expect(componente.modoEdicion).toBeTrue();
    expect(componente.pacienteSeleccionado).not.toBeNull();
    componente.alPulsarEscape();
    expect(componente.modoEdicion).toBeFalse();
    expect(componente.pacienteSeleccionado).toBeNull();
    expect(servicio.actualizarPaciente).not.toHaveBeenCalled();
    expect(servicio.eliminarPaciente).not.toHaveBeenCalled();
  });
});
