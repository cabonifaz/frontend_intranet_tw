import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ToastService } from '../../../../core/services/toast.service';
import { MatrizClienteFila } from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../shared/ui/campo/campo.component';

/**
 * HU-47 — Copiar configuración de un cliente a otro.
 *
 * ⚠️ El destino queda **idéntico** al origen: las celdas del destino que el origen
 * no tiene configuradas se vacían. Por eso se pide confirmación antes de disparar.
 */
@Component({
  selector: 'app-modal-copiar-matriz',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-copiar-matriz.component.html',
  styleUrl: './modal-copiar-matriz.component.scss',
})
export class ModalCopiarMatrizComponent {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly clientes      = input.required<MatrizClienteFila[]>();
  readonly origenPredef  = input<number | null>(null);

  readonly copiado  = output<void>();
  readonly cerrado  = output<void>();

  readonly idOrigen  = signal<number | null>(null);
  readonly idDestino = signal<number | null>(null);
  readonly confirmado = signal(false);
  readonly copiando = signal(false);
  readonly error    = signal('');

  readonly listaClientes = computed(() =>
    [...this.clientes()].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es')),
  );

  readonly origen  = computed(() => this.clientes().find(c => c.idCliente === this.idOrigen()) ?? null);
  readonly destino = computed(() => this.clientes().find(c => c.idCliente === this.idDestino()) ?? null);

  readonly destinoTieneConfig = computed(() => (this.destino()?.nCeldasConfiguradas ?? 0) > 0);

  readonly sePuedeCopiar = computed(() => {
    const o = this.idOrigen(), d = this.idDestino();
    if (!o || !d || o === d) return false;
    if (this.destinoTieneConfig() && !this.confirmado()) return false;
    return (this.origen()?.nCeldasConfiguradas ?? 0) > 0;
  });

  constructor() {
    const pre = this.origenPredef();
    if (pre != null) this.idOrigen.set(pre);
  }

  cerrar(): void { this.cerrado.emit(); }

  async copiar(): Promise<void> {
    if (!this.sePuedeCopiar() || this.copiando()) return;
    this.copiando.set(true);
    this.error.set('');
    try {
      const r = await this.ssomaSvc.copiarMatriz({
        idClienteOrigen:  this.idOrigen()!,
        idClienteDestino: this.idDestino()!,
      });
      const msg = `Matriz copiada: ${r.celdasCopiadas} celda${r.celdasCopiadas === 1 ? '' : 's'} replicada${r.celdasCopiadas === 1 ? '' : 's'}`
        + (r.celdasVaciadas > 0 ? `, ${r.celdasVaciadas} vaciada${r.celdasVaciadas === 1 ? '' : 's'}.` : '.');
      this.toastSvc.exito(msg);
      this.copiado.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al copiar la matriz.');
    } finally {
      this.copiando.set(false);
    }
  }
}
