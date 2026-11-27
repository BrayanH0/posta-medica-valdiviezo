import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-medico-inicio',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './medico-inicio.component.html'
})
export class MedicoInicioComponent {
  // RFC-019 (Parte 3): solo presentación. Primer nombre de "userName", que el login ya guarda (no se guarda nada nuevo).
  nombre: string = (localStorage.getItem('userName') || '').trim().split(/\s+/)[0] || 'doctor';
}
