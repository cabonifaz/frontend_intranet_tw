import { Component, computed, input, output, signal } from '@angular/core';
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

  /** Códigos mostrados en el subtítulo de la cabecera.
   *  - `codigoOs`: número de la orden que se va a programar (ej. "OS-000025").
   *  - `codigoOc`: Orden de Compra del cliente (ej. "OC-123"), si existe. Pendiente de
   *     que Bryan lo exponga en el DTO de programación.
   *  - `codigoPropuesta`: propuesta origen (ej. "PC-0025-1-2026"). */
  readonly codigoOs        = input<string | null>(null);
  readonly codigoOc        = input<string | null>(null);
  readonly codigoPropuesta = input<string | null>(null);

  readonly cerrar     = output<void>();
  readonly confirmar  = output<void>();

  readonly subtituloModal = computed(() => {
    const partes: string[] = [];
    if (this.codigoOs())        partes.push(this.codigoOs()!);
    if (this.codigoOc())        partes.push(`OC ${this.codigoOc()}`);
    if (this.codigoPropuesta()) partes.push(this.codigoPropuesta()!);
    return partes.length ? partes.join(' · ') : null;
  });

  readonly puedeContinuar = computed(() => this.confirmado());

  onCerrar(): void { this.cerrar.emit(); }

  onConfirmar(): void {
    if (!this.puedeContinuar()) return;
    this.confirmar.emit();
  }
}
