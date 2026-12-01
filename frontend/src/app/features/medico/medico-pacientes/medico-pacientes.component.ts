import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MedicoService, PacienteMedico, MENSAJE_SIN_CONEXION } from '../services/medico.service';

@Component({
  selector: 'app-medico-pacientes',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './medico-pacientes.component.html',
  styleUrls: ['./medico-pacientes.component.css']
})
export class MedicoPacientesComponent implements OnInit {

  pacientes: PacienteMedico[] | null = null;
  error = '';
  selectedPaciente: PacienteMedico | null = null;

  constructor(private medicoService: MedicoService) {}

  ngOnInit() {
    // Solo los pacientes que tienen citas con el médico de la sesión
    this.medicoService.getPacientes().subscribe({
      next: (pacientes) => this.pacientes = pacientes,
      error: () => this.error = MENSAJE_SIN_CONEXION
    });
  }

  private elementoOrigen: HTMLElement | null = null;

  openModal(paciente: PacienteMedico) {
    // RFC-019 (Parte 5), solo presentación (AUD-DIS-05): el foco entra al modal al abrirlo y vuelve al botón que lo abrió al cerrarlo
    this.elementoOrigen = document.activeElement as HTMLElement | null;
    this.selectedPaciente = paciente;
    setTimeout(() => document.getElementById('modal-resumen-paciente')?.focus());
  }

  closeModal() {
    this.selectedPaciente = null;
    this.elementoOrigen?.focus();
    this.elementoOrigen = null;
  }

  /** Con el modal abierto, Tab y Mayús+Tab dan la vuelta dentro del modal: no se llega a los botones de la tabla de atrás. */
  atraparTab(evento: Event) {
    const e = evento as KeyboardEvent;
    const modal = document.getElementById('modal-resumen-paciente');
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

  /** RFC-019 (Parte 3): la tecla Escape cierra el modal (solo presentación; hace lo mismo que el botón "Cerrar"). */
  @HostListener('document:keydown.escape')
  alPulsarEscape() {
    this.closeModal();
  }
}
