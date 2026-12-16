import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProgramacionOperativaService } from '../../../../../core/services/programacion-operativa.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

/**
 * #14-dic — Devolver una OS a Operaciones.
 *
 * SSOMA devuelve la pre-asignación cuando algún técnico tentativo no cumple.
 * La OS vuelve al tab Pendientes de Programación con sub_estado `observada_programacion`.
 */
@Component({
  selector: 'app-modal-devolver-operaciones',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  template: `
    <app-modal
      titulo="Devolver a Operaciones"
      ancho="sm"
      icono="undo"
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
        La OS volverá al tab <strong>Pendientes</strong> de Programación Operativa con el sub-estado
        <strong>“Observada por SSOMA”</strong>. El Asistente podrá ajustar los técnicos o la fecha y volver a pre-asignar.
      </p>

      <app-campo label="Motivo *" [hint]="'Entre 10 y 500 caracteres (' + motivo().length + '). Explícale al Asistente qué cambiar.'">
        <textarea
          rows="4"
          placeholder="Ej. El técnico principal tiene SCTR vencido; cambiarlo por otro con póliza vigente."
          [value]="motivo()"
          (input)="motivo.set($any($event.target).value)"
          maxlength="500"
        ></textarea>
      </app-campo>

      <div modalFooter class="modal-footer">
        <div class="modal-footer__acciones" style="margin-left:auto">
          <app-button variant="ghost" (clic)="cerrar()">Cancelar</app-button>
          <app-button
            variant="danger"
            icono="undo"
            [disabled]="!puedeDevolver()"
            [cargando]="guardando()"
            (clic)="devolver()"
          >
            {{ guardando() ? 'Devolviendo…' : 'Devolver a Operaciones' }}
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
export class ModalDevolverOperacionesComponent {
  private readonly progSvc  = inject(ProgramacionOperativaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs     = input.required<number>();
  readonly numeroOs = input.required<string>();

  readonly devuelto = output<void>();
  readonly cerrado  = output<void>();

  readonly motivo    = signal<string>('');
  readonly guardando = signal(false);
  readonly error     = signal('');

  // Contrato del back: motivo entre 10 y 500 caracteres (programacion-operativa.model.ts).
  readonly puedeDevolver = computed(() => {
    const n = this.motivo().trim().length;
    return n >= 10 && n <= 500;
  });

  cerrar(): void { this.cerrado.emit(); }

  async devolver(): Promise<void> {
    if (!this.puedeDevolver() || this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      await this.progSvc.devolverAOperaciones(this.idOs(), { motivo: this.motivo().trim() });
      this.toastSvc.exito('OS devuelta a Operaciones.');
      this.devuelto.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al devolver la OS a Operaciones.');
    } finally {
      this.guardando.set(false);
    }
  }
}
