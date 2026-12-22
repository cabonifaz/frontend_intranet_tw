import { Component, computed, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * #4519 — Confirmación de disponibilidad de suministros.
 *
 * Se abre desde la ficha de Programar OS cuando la OS incluye venta de
 * equipo/instrumento/pesa. El asistente de Operaciones debe tildar el checkbox
 * y recién ahí puede continuar programando. Si cancela o cierra, no se programa.
 */
@Component({
  selector: 'app-modal-confirmacion-suministros',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-confirmacion-suministros.component.html',
  styleUrl: './modal-confirmacion-suministros.component.scss',
})
export class ModalConfirmacionSuministrosComponent {
  readonly confirmado = signal(false);

  readonly cerrar     = output<void>();
  readonly confirmar  = output<void>();

  readonly puedeContinuar = computed(() => this.confirmado());

  onCerrar(): void { this.cerrar.emit(); }

  onConfirmar(): void {
    if (!this.puedeContinuar()) return;
    this.confirmar.emit();
  }
}
