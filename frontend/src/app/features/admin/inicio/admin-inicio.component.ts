import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

// RFC-019 (Parte 4): mismo estilo que el inicio del médico (clases ui-* de styles.css). Solo presentación: sin llamadas nuevas
// a la API y sin estilos propios. El saludo usa el "userName" que el login ya guarda (no se guarda nada nuevo).
@Component({
  selector: 'app-admin-inicio',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <header class="ui-page-head ui-page-head--row">
      <div>
        <h1 class="ui-page-title">Hola, {{ nombre }}</h1>
        <p class="ui-page-sub">Bienvenido al Panel de Administración. Sistema de Gestión de Posta Médica Valdiviezo.</p>
      </div>
      <a routerLink="/admin/reportes" class="ui-btn ui-btn--primary ui-btn--auto">Ver informes</a>
    </header>

    <section class="ui-band" aria-labelledby="ai-band-title">
      <div>
        <p class="ui-band__eyebrow">Gestión</p>
        <h2 id="ai-band-title" class="ui-band__title">Administre pacientes y médicos de la posta</h2>
        <p class="ui-band__text">Acceda a los módulos de Pacientes y Médicos para administrar el personal y los usuarios.</p>
      </div>
      <a routerLink="/admin/pacientes" class="ui-band__link">Ver pacientes</a>
    </section>

    <section class="ui-shortcuts" aria-label="Accesos rápidos">
      <a routerLink="/admin/pacientes" class="ui-card ui-shortcut">
        <span class="ui-shortcut__title">Pacientes</span>
        <span class="ui-shortcut__text">Consulte, edite o elimine los pacientes registrados.</span>
      </a>
      <a routerLink="/admin/medicos" class="ui-card ui-shortcut">
        <span class="ui-shortcut__title">Médicos</span>
        <span class="ui-shortcut__text">Revise los médicos, su CMP y su especialidad.</span>
      </a>
      <a routerLink="/admin/reportes" class="ui-card ui-shortcut">
        <span class="ui-shortcut__title">Informes</span>
        <span class="ui-shortcut__text">Revise las estadísticas en tiempo real y el resumen de citas.</span>
      </a>
      <a routerLink="/admin/cant-estado-cita" class="ui-card ui-shortcut">
        <span class="ui-shortcut__title">Gráficos</span>
        <span class="ui-shortcut__text">Citas por estado, por especialidad e ingresos mensuales.</span>
      </a>
    </section>
  `
})
export class AdminInicioComponent {
  nombre: string = (localStorage.getItem('userName') || '').trim().split(/\s+/)[0] || 'administrador';
}
