import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

/**
 * HU-73 — Cancelar envío al cliente.
 *
 * La OS vuelve al estado que tenía antes del envío (habilitada SSOMA o con excepción).
 */
@Component({
  selector: 'app-modal-cancelar-envio',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  template: `
    <app-modal
      titulo="Cancelar envío al cliente"
      ancho="sm"
      icono="unpublished"
      iconoColor="rojo"
      [subtitulo]="numeroOs()"
      (cerrar)="cerrar()"
    >
      @if (error()) {
        <div class="modal-error">
          <span class="material-symbols-outlined">error</span>
          {{ error() }}
        </div>
      }

      <p class="modal-desc">
        La OS volverá al estado que tenía antes del envío. Esta acción queda registrada en el timeline.
      </p>

      <app-campo label="Motivo *" [hint]="'Mínimo 5 caracteres (' + motivo().length + ').'">
        <textarea
          rows="3"
          placeholder="Ej. el cliente pidió recibirlo por otro canal, error en el destinatario, etc."
          [value]="motivo()"
          (input)="motivo.set($any($event.target).value)"
          maxlength="500"
        ></textarea>
      </app-campo>

      <div modalFooter class="modal-footer">
        <div class="modal-footer__acciones" style="margin-left:auto">
          <app-button variant="ghost" (clic)="cerrar()">Volver</app-button>
          <app-button
            variant="danger"
            icono="unpublished"
            [disabled]="!puedeCancelar()"
            [cargando]="guardando()"
            (clic)="cancelar()"
          >
            {{ guardando() ? 'Cancelando…' : 'Cancelar envío' }}
          </app-button>
        </div>
      </div>
    </app-modal>
  `,
  styles: [`
    .modal-error { display: flex; align-items: center; gap: 8px;
      padding: 10px 14px; background: #FEF2F2; border: 1px solid #FECACA;
      border-radius: 8px; font-size: 12px; color: #DC2626; margin-bottom: 14px;
      .material-symbols-outlined { font-size: 16px; }
    }
    .modal-desc { font-size: 13px; color: #475569; line-height: 1.55; margin: 0 0 14px; }
    .modal-footer__acciones { display: flex; gap: 10px; }
  `],
})
export class ModalCancelarEnvioComponent {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs     = input.required<number>();
  readonly numeroOs = input.required<string>();

  readonly cancelado = output<void>();
  readonly cerrado   = output<void>();

  readonly motivo    = signal<string>('');
  readonly guardando = signal(false);
  readonly error     = signal('');

  readonly puedeCancelar = computed(() => this.motivo().trim().length >= 5);

  cerrar(): void { this.cerrado.emit(); }

  async cancelar(): Promise<void> {
    if (!this.puedeCancelar() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      await this.ssomaSvc.cancelarEnvioCliente(this.idOs(), { motivo: this.motivo().trim() });
      this.toastSvc.exito('Envío cancelado. La OS vuelve al estado anterior.');
      this.cancelado.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cancelar el envío.');
    } finally {
      this.guardando.set(false);
    }
  }
}
