import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MedicoService, Cita, MENSAJE_SIN_CONEXION } from '../services/medico.service';

@Component({
  selector: 'app-medico-citas-pendientes',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './medico-citas-pendientes.component.html'
})
export class MedicoCitasPendientesComponent implements OnInit {

  citas: Cita[] | null = null;
  error = '';
  selectedCita: Cita | null = null;
  actionType: 'aceptar' | 'cancelar' | null = null;
  // true mientras se espera la respuesta del servidor: evita el doble envío (RFC-015)
  procesando = false;
  // Mensaje que confirma al médico la acción guardada (RFC-015)
  mensaje = '';

  constructor(private medicoService: MedicoService) {}

  ngOnInit() {
    this.cargarCitas();
  }

  cargarCitas() {
    this.medicoService.getCitasByStatus('Pendiente').subscribe({
      next: (citas) => {
        this.citas = citas;
        this.error = '';
      },
      error: () => {
        this.citas = null;
        this.error = MENSAJE_SIN_CONEXION;
      }
    });
  }

  private elementoOrigen: HTMLElement | null = null;

  confirmAction(cita: Cita, action: 'aceptar' | 'cancelar') {
    if (this.procesando) return;
    this.mensaje = '';
    // RFC-019 (Parte 5), solo presentación (AUD-DIS-05): el foco entra al modal al abrirlo y vuelve al botón que lo abrió al cerrarlo
    this.elementoOrigen = document.activeElement as HTMLElement | null;
    this.selectedCita = cita;
    this.actionType = action;
    setTimeout(() => document.getElementById('modal-confirmar-cita')?.focus());
  }

  closeModal() {
    if (this.procesando) return;
    this.selectedCita = null;
    this.actionType = null;
    // Si la tabla se recargó y el botón ya no existe, el foco no se mueve
    this.elementoOrigen?.focus();
    this.elementoOrigen = null;
  }

  /** Con el modal abierto, Tab y Mayús+Tab dan la vuelta dentro del modal: no se llega a los botones de la tabla de atrás. */
  atraparTab(evento: Event) {
    const e = evento as KeyboardEvent;
    const modal = document.getElementById('modal-confirmar-cita');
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

  /** RFC-019 (Parte 3): la tecla Escape cierra el modal (solo presentación; hace lo mismo que el botón "Volver", incluida la guarda de `procesando`). */
  @HostListener('document:keydown.escape')
  alPulsarEscape() {
    this.closeModal();
  }

  executeAction() {
    if (this.procesando || !this.selectedCita || !this.actionType) return;
    const idCita = this.selectedCita.idCita;
    const nuevoEstado = this.actionType === 'aceptar' ? 'Confirmada' : 'Cancelada';
    this.procesando = true;
    this.medicoService.updateCitaStatus(idCita, nuevoEstado).subscribe({
      next: () => {
        this.procesando = false;
        this.closeModal();
        this.mensaje = `Cita ${idCita} ${nuevoEstado === 'Confirmada' ? 'confirmada' : 'cancelada'}.`;
        this.cargarCitas();
      },
      error: () => {
        this.procesando = false;
        this.closeModal();
        this.citas = null;
        this.error = MENSAJE_SIN_CONEXION;
      }
    });
  }
}
