import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { EnlacePanel, PanelLayoutComponent } from '../paciente/paciente-layout/paciente-layout.component';

const CALENDARIO = 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z';

// Menú del médico: mismas rutas y mismos textos de siempre (las pruebas buscan "Citas Confirmadas", nunca "Citas Aprobadas")
export const ENLACES_MEDICO: EnlacePanel[] = [
  { ruta: '/medico-dashboard', texto: 'Inicio', exacto: true, iconos: ['M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z'] },
  { ruta: '/medico-dashboard/pacientes', texto: 'Pacientes', iconos: ['M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20', 'M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.7a3.5 3.5 0 0 1 0 6.6'] },
  { ruta: '/medico-dashboard/citas-pendientes', texto: 'Citas Pendientes', iconos: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'] },
  { ruta: '/medico-dashboard/citas-aprobadas', texto: 'Citas Confirmadas', iconos: [CALENDARIO, 'M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4'] },
  { ruta: '/medico-dashboard/citas-canceladas', texto: 'Citas Canceladas', iconos: [CALENDARIO, 'M8 3v4M16 3v4M4 10h16M10 14l4 4M14 14l-4 4'] }
];

// RFC-019 (Parte 3): el panel del médico usa el marco compartido (PanelLayoutComponent): menú lateral en escritorio y cajón
// en celular. El botón "Cerrar Sesión" lo pinta el marco, que llama a AuthService.logout y vuelve a /login-selection.
@Component({
  selector: 'app-medico-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, PanelLayoutComponent],
  templateUrl: './medico-dashboard.component.html'
})
export class MedicoDashboardComponent {
  readonly enlaces = ENLACES_MEDICO;
}
