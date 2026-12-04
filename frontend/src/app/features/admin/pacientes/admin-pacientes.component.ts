import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ServicePaciente } from '../../../core/services/service-paciente';
import { paciente } from '../../../shared/models/model-paciente';

@Component({
  selector: 'app-admin-pacientes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-pacientes.component.html'
})
export class AdminPacientesComponent implements OnInit {
  pacientes: paciente[] = [];
  pacienteSeleccionado: paciente | null = null;
  modoEdicion = false;
  errorEdicion = '';
  private elementoOrigen: HTMLElement | null = null;

  constructor(private servicePaciente: ServicePaciente) {}

  ngOnInit() {
    this.cargarPacientes();
  }

  cargarPacientes() {
    this.servicePaciente.listarPacientes().subscribe({
      next: (data) => {
        this.pacientes = data;
      },
      error: (err) => {
        console.error('Error al cargar pacientes:', err);
      }
    });
  }

  editarPaciente(paciente: paciente) {
    // RFC-019 (Parte 4), solo presentación (AUD-DIS-05): el foco va al modal al abrirlo y vuelve al botón que lo abrió al cerrarlo
    this.elementoOrigen = document.activeElement as HTMLElement | null;
    this.pacienteSeleccionado = { ...paciente };
    this.errorEdicion = '';
    this.modoEdicion = true;
    setTimeout(() => document.getElementById('modal-editar-paciente')?.focus());
  }

  /** Con el modal abierto, Tab y Mayús+Tab dan la vuelta dentro del modal: no se llega a los botones de la tabla de atrás. */
  atraparTab(evento: Event) {
    const e = evento as KeyboardEvent;
    const modal = document.getElementById('modal-editar-paciente');
    if (!modal) return;
    const foco = Array.from(modal.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')).filter((el) => !(el as HTMLButtonElement).disabled);
    if (foco.length === 0) return;
    const primero = foco[0];
    const ultimo = foco[foco.length - 1];
    const activo = document.activeElement;
    if (e.shiftKey && (activo === primero || activo === modal)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && activo === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  }

  /** RFC-025: campos que el alta exige y que la edición no puede dejar vacíos (el teléfono es opcional y la clave no se edita). */
  camposObligatoriosFaltantes(p: paciente): string[] {
    const campos: [string, unknown][] = [
      ['nombres', p.nombres],
      ['apellidos', p.apellidos],
      ['DNI', p.dni],
      ['fecha de nacimiento', p.fecha_nacimiento],
      ['sexo', p.sexo]
    ];
    return campos.filter(([, valor]) => valor === null || valor === undefined || String(valor).trim() === '').map(([nombre]) => nombre);
  }

  guardarCambios() {
    if (this.pacienteSeleccionado && this.pacienteSeleccionado.idPaciente) {
      // RFC-025: el formulario de Angular no bloquea el envío (lleva novalidate): se revisa aquí y no se llama al servidor
      const faltan = this.camposObligatoriosFaltantes(this.pacienteSeleccionado);
      if (faltan.length > 0) {
        this.errorEdicion = `Faltan campos obligatorios: ${faltan.join(', ')}.`;
        return;
      }
      this.errorEdicion = '';
      this.servicePaciente.actualizarPaciente(
        this.pacienteSeleccionado,
        this.pacienteSeleccionado.idPaciente
      ).subscribe({
        next: () => {
          this.cargarPacientes();
          this.cancelarEdicion();
          alert('Paciente actualizado correctamente');
        },
        error: (err) => {
          console.error('Error al actualizar:', err);
          // RFC-025: si el servidor rechaza un dato (400), se muestra su mensaje
          alert(err?.status === 400 && err.error?.message ? err.error.message : 'Error al actualizar paciente');
        }
      });
    }
  }

  eliminarPaciente(id: number | undefined) {
    if (!id) return;

    const confirmar = confirm('Este paciente y todas sus citas e historia clínica se eliminarán de forma permanente. ¿Desea continuar?');
    if (!confirmar) return;

    this.servicePaciente.eliminarPaciente(id).subscribe({
      next: (resp) => {
        // resp será {status, message}
        this.cargarPacientes();
        const mensaje = (resp as any)?.message || 'Paciente eliminado correctamente';
        alert(mensaje);
      },
      error: (err) => {
        console.error('Error al eliminar:', err);
        let mensaje = 'Error al eliminar paciente';
        if (err.error?.message) {
          mensaje = err.error.message;
        } else if (err.status === 409) {
          mensaje = 'No se puede eliminar: registros relacionados.';
        } else if (err.status === 404) {
          mensaje = 'Paciente no encontrado.';
        } else if (err.status === 500) {
          mensaje = 'Error interno en el servidor al eliminar.';
        } else if (err.message) {
          mensaje = err.message;
        }
        alert(mensaje);
      }
    });
  }

  // RFC-019 (Parte 4), solo presentación: la tecla Escape cierra el modal de edición (igual que el botón "Cancelar").
  @HostListener('document:keydown.escape')
  alPulsarEscape() {
    if (this.modoEdicion) this.cancelarEdicion();
  }

  cancelarEdicion() {
    this.pacienteSeleccionado = null;
    this.modoEdicion = false;
    this.errorEdicion = '';
    // Presentación: el foco vuelve al botón que abrió el modal (si la tabla se recargó y ya no existe, no pasa nada)
    this.elementoOrigen?.focus();
    this.elementoOrigen = null;
  }
}
