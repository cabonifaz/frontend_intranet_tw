import { Component, computed, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * #4519 — Confirmación de disponibilidad de suministros.
 *
 * Modo individual: se abre desde la ficha de Programar OS cuando la OS incluye venta de
 * equipo/instrumento/pesa. El asistente de Operaciones debe tildar el checkbox
 * y recién ahí puede continuar programando. Si cancela o cierra, no se programa.
 *
 * Modo lote (#4519 masiva): se abre desde la bandeja al dar "Programar lote" cuando
 * al menos una OS seleccionada tiene `incluyeVenta: true`. Se pasa `osConVenta` con
 * las OS afectadas; el modal lista cada OS y usa un único checkbox general.
 */
export interface OsConVenta {
  numero: string;
  numeroPropuesta?: string | null;
}

@Component({
  selector: 'app-modal-confirmacion-suministros',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-confirmacion-suministros.component.html',
  styleUrl: './modal-confirmacion-suministros.component.scss',
})
export class ModalConfirmacionSuministrosComponent {
  readonly confirmado = signal(false);

  /** Códigos mostrados en el subtítulo de la cabecera (modo individual).
   *  - `codigoOs`: número de la orden que se va a programar (ej. "OS-000025").
   *  - `codigoPropuesta`: propuesta origen (ej. "PC-0025-1-2026"). */
  readonly codigoOs        = input<string | null>(null);
  readonly codigoPropuesta = input<string | null>(null);

  /** Modo lote: lista de OS con venta del lote. Si viene con ≥1 ítem, el modal
   *  entra en modo lote (lista las OS y adapta el texto). Vacío/null = modo individual. */
  readonly osConVenta = input<OsConVenta[] | null>(null);

  readonly cerrar     = output<void>();
  readonly confirmar  = output<void>();

  readonly esLote = computed(() => (this.osConVenta()?.length ?? 0) > 0);

  readonly subtituloModal = computed(() => {
    if (this.esLote()) {
      const n = this.osConVenta()!.length;
      return `Lote de ${n} OS con venta de equipos`;
    }
    const partes: string[] = [];
    if (this.codigoOs())        partes.push(this.codigoOs()!);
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
