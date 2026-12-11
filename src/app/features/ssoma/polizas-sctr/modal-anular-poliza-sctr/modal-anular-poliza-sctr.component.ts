import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../shared/ui/campo/campo.component';
import { PolizaSctrListaItem } from '../../../../core/models/ssoma.model';

/**
 * #4487 — Anular póliza SCTR.
 *
 * Al anular, los técnicos vinculados pierden la cobertura del SCTR y su requisito
 * vuelve a quedar "faltante" (lo valida el back).
 */
@Component({
  selector: 'app-modal-anular-poliza-sctr',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  template: `
    <app-modal
      titulo="Anular póliza SCTR"
      ancho="sm"
      icono="block"
      iconoColor="rojo"
      [subtitulo]="subtitulo()"
      (cerrar)="cerrar()"
    >
      @if (error()) {
        <div class="modal-error">
          <span class="material-symbols-outlined">error</span>
          {{ error() }}
        </div>
      }

      <p class="modal-desc">
        Al anular la póliza, los <strong>{{ poliza().nTecnicos }} técnicos vinculados</strong>
        perderán su cobertura de SCTR y tendrán el requisito marcado como faltante hasta que se les
        vincule a otra póliza vigente. Esta acción no se puede deshacer.
      </p>

      <app-campo label="Motivo *" [hint]="'Mínimo 5 caracteres (' + motivo().length + ').'">
        <textarea
          rows="3"
          placeholder="Ej. póliza cancelada por la aseguradora, póliza duplicada, etc."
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
            icono="block"
            [disabled]="!puedeAnular()"
            [cargando]="guardando()"
            (clic)="anular()"
          >
            {{ guardando() ? 'Anulando…' : 'Anular póliza' }}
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
export class ModalAnularPolizaSctrComponent {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly poliza = input.required<PolizaSctrListaItem>();

  readonly anulada = output<void>();
  readonly cerrado = output<void>();

  readonly motivo    = signal<string>('');
  readonly guardando = signal(false);
  readonly error     = signal('');

  readonly puedeAnular = computed(() => this.motivo().trim().length >= 5);

  readonly subtitulo = computed(() => {
    const p = this.poliza();
    return p.numeroPoliza ? `${p.proveedor} · ${p.numeroPoliza}` : p.proveedor;
  });

  cerrar(): void { this.cerrado.emit(); }

  async anular(): Promise<void> {
    if (!this.puedeAnular() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      await this.ssomaSvc.anularPolizaSctr(this.poliza().idSctr, { motivo: this.motivo().trim() });
      this.toastSvc.exito('Póliza SCTR anulada.');
      this.anulada.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al anular la póliza.');
    } finally {
      this.guardando.set(false);
    }
  }
}
