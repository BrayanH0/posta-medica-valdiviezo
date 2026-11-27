import { Component, ElementRef, HostListener, Input, OnDestroy, ViewChild } from '@angular/core';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth';

// RFC-019 (Parte 3): este componente se llama ahora PanelLayoutComponent (antes PacienteLayoutComponent): es el marco
// compartido de los paneles (paciente hoy; médico y administrador después). Solo cambió el nombre y el selector; la carpeta
// y los archivos conservan su nombre original (mover carpetas exige git mv, que CLAUDE.md no permite hacer desde la terminal).
// RFC-019 (Parte 2): marco compartido de las pantallas del paciente. Menú lateral blanco con el
// ítem activo en azul claro y "Cerrar Sesión" al final (AUD-DIS-11). Es solo presentación: la
// navegación usa las mismas rutas y el cierre de sesión llama a AuthService.logout, igual que antes.
//
// En celular (≤ 900 px) el menú es un cajón que entra desde la izquierda sobre el contenido, con fondo oscuro,
// y la barra superior con el botón de menú queda fija al hacer scroll. No depende de nada del paciente: cada panel
// le pasa sus enlaces con `enlaces` (por defecto, los del paciente), un título opcional (`tituloPanel`) y la etiqueta
// del menú para los lectores de pantalla (`etiquetaMenu`).

/** Un enlace del menú. `iconos` son los trazos (atributo `d` de un `path` SVG de 24×24) del ícono. */
export interface EnlacePanel {
  ruta: string;
  texto: string;
  iconos: string[];
  /** true: el enlace solo está activo con la ruta exacta (por ejemplo, "Inicio" de un panel con subrutas). */
  exacto?: boolean;
}

const RECT_CALENDARIO = 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z';

/** Menú del paciente (el que usaba el marco antes de ser compartido). */
export const ENLACES_PACIENTE: EnlacePanel[] = [
  { ruta: '/welcome', texto: 'Inicio', iconos: ['M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z'] },
  { ruta: '/paciente/registrar-cita', texto: 'Registrar cita', iconos: [RECT_CALENDARIO, 'M8 3v4M16 3v4M4 10h16M12 13v4M10 15h4'] },
  { ruta: '/paciente/mis-citas', texto: 'Mis citas', iconos: [RECT_CALENDARIO, 'M8 3v4M16 3v4M4 10h16'] },
  { ruta: '/paciente/historial-medico', texto: 'Historial médico', iconos: ['M7 3h8l4 4v14H7z', 'M14 3v5h5M10 13h6M10 17h6'] }
];

@Component({
  selector: 'app-panel-layout',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './paciente-layout.component.html',
  styleUrls: ['./paciente-layout.component.css']
})
export class PanelLayoutComponent implements OnDestroy {
  /** Enlaces del menú; por defecto, los del paciente. */
  @Input() enlaces: EnlacePanel[] = ENLACES_PACIENTE;
  /** Título del panel que se muestra bajo la marca en el menú (por ejemplo "Panel Médico"); vacío: no se muestra. */
  @Input() tituloPanel = '';
  /** Nombre del menú para los lectores de pantalla. */
  @Input() etiquetaMenu = 'Menú del paciente';

  /** En celular el cajón del menú está abierto; en pantalla ancha el menú siempre está visible. */
  menuAbierto = false;

  @ViewChild('cajon') cajon?: ElementRef<HTMLElement>;
  @ViewChild('botonMenu') botonMenu?: ElementRef<HTMLElement>;

  private temporizadorFoco?: ReturnType<typeof setTimeout>;

  constructor(private router: Router, private authService: AuthService) {}

  alternarMenu() {
    if (this.menuAbierto) {
      this.cerrarMenu();
    } else {
      this.abrirMenu();
    }
  }

  abrirMenu() {
    this.menuAbierto = true;
    this.bloquearScroll(true);
    // El cajón pasa a ser visible al terminar este ciclo; después se le da el foco
    this.temporizadorFoco = setTimeout(() => this.cajon?.nativeElement.focus());
  }

  cerrarMenu() {
    if (!this.menuAbierto) return;
    // Si se cierra antes de que el cajón llegue a tomar el foco, ese foco pendiente ya no debe aplicarse
    clearTimeout(this.temporizadorFoco);
    this.menuAbierto = false;
    this.bloquearScroll(false);
    this.botonMenu?.nativeElement.focus();
  }

  /** La tecla Escape cierra el cajón del celular. */
  @HostListener('document:keydown.escape')
  alPulsarEscape() {
    this.cerrarMenu();
  }

  /** Si la ventana pasa a ser ancha con el cajón abierto, el menú vuelve a ser el lateral y se suelta el scroll. */
  @HostListener('window:resize')
  alCambiarTamano() {
    if (this.menuAbierto && window.innerWidth > 900) {
      this.menuAbierto = false;
      this.bloquearScroll(false);
    }
  }

  ngOnDestroy() {
    // Cada pantalla del paciente crea su propio layout: al navegar con el cajón abierto no debe quedar el scroll bloqueado
    this.bloquearScroll(false);
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login-selection']);
  }

  /** Con el cajón abierto la página de atrás no se desplaza (y conserva su posición). */
  private bloquearScroll(bloquear: boolean) {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('ui-sin-scroll', bloquear);
    }
  }
}
