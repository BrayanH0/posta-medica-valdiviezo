import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import { EnlacePanel, PanelLayoutComponent } from '../../../shared/panel-layout/panel-layout.component';

const PERSONAS = ['M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20', 'M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.7a3.5 3.5 0 0 1 0 6.6'];

// Menú del administrador: mismas rutas que antes. "Informes" se conserva tal cual (lo buscan las pruebas).
export const ENLACES_ADMIN: EnlacePanel[] = [
  { ruta: '/admin/inicio', texto: 'Inicio', iconos: ['M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z'] },
  { ruta: '/admin/pacientes', texto: 'Pacientes', iconos: PERSONAS },
  // Estetoscopio: dos puntas, el tubo en U y el auricular
  { ruta: '/admin/medicos', texto: 'Médicos', iconos: ['M6 3v6a4 4 0 0 0 8 0V3', 'M10 13v2a5 5 0 0 0 10 0v-2', 'M20 11a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'] },
  { ruta: '/admin/reportes', texto: 'Informes', iconos: ['M7 3h8l4 4v14H7z', 'M14 3v5h5M10 13h6M10 17h6'] },
  { ruta: '/admin/cant-estado-cita', texto: 'Gráficos', iconos: ['M5 20V10M12 20V4M19 20v-7'] }
];

// RFC-019 (Parte 4): el panel del administrador usa el marco compartido (PanelLayoutComponent), que pinta el botón
// "Cerrar Sesión" y hace lo mismo que `logout()` de abajo. Se conservan el constructor y `logout()` tal como estaban porque
// las pruebas U26 y U27 (cerrar-sesion.caracterizacion.spec.ts, de LB-11) los usan: la API pública del componente no cambia.
@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterModule, CommonModule, PanelLayoutComponent],
  templateUrl: './admin-dashboard.component.html'
})
export class AdminDashboardComponent {
  readonly enlaces = ENLACES_ADMIN;

  constructor(private router: Router, private authService: AuthService) {}

  logout() {
    this.authService.logout();
    this.router.navigate(['/login-selection']);
  }
}
