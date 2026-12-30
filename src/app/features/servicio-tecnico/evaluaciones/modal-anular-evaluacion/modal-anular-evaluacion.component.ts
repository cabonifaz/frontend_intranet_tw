import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { EvaluacionesService } from '../../../../core/services/evaluaciones.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  EvaluacionGuardada,
  MotivoAnulacionEvaluacion,
} from '../../../../core/models/evaluaciones.model';

const MIN_COMENTARIO = 20;
const MAX_COMENTARIO = 500;

/**
 * Modal de anulación de Evaluación. Solo aplica a borrador o programada.
 * Exige motivo tipificado + comentario (20 a 500 chars).
 */
@Component({
  selector: 'app-modal-anular-evaluacion',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-anular-evaluacion.component.html',
  styleUrl: './modal-anular-evaluacion.component.scss',
})
export class ModalAnularEvaluacionComponent implements OnInit {
  private readonly svc   = inject(EvaluacionesService);
  private readonly toast = inject(ToastService);

  readonly idEvaluacion = input.required<number>();
  readonly numeroEvaluacion = input<string>('');

  readonly anulado = output<EvaluacionGuardada>();
  readonly cerrar = output<void>();

  readonly MIN_COMENTARIO = MIN_COMENTARIO;
  readonly MAX_COMENTARIO = MAX_COMENTARIO;

  readonly cargando  = signal(true);
  readonly guardando = signal(false);
  readonly motivos   = signal<MotivoAnulacionEvaluacion[]>([]);

  readonly idMotivo   = signal<number | null>(null);
  readonly comentario = signal<string>('');

  readonly caracteresFaltantes = computed(() => Math.max(0, MIN_COMENTARIO - this.comentario().trim().length));
  readonly puedeConfirmar = computed(() =>
    this.idMotivo() != null
    && this.comentario().trim().length >= MIN_COMENTARIO
    && this.comentario().length <= MAX_COMENTARIO
    && !this.guardando(),
  );

  async ngOnInit(): Promise<void> {
    try {
      this.motivos.set(await this.svc.obtenerMotivosAnulacion());
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudieron cargar los motivos.');
    } finally {
      this.cargando.set(false);
    }
  }

  async confirmar(): Promise<void> {
    if (!this.puedeConfirmar()) return;
    this.guardando.set(true);
    try {
      const r = await this.svc.anular(this.idEvaluacion(), {
        idMotivoAnulacion: this.idMotivo()!,
        comentario: this.comentario().trim(),
      });
      this.toast.exito(`Evaluación ${r.numeroEvaluacion} anulada.`);
      this.anulado.emit(r);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo anular la Evaluación.');
    } finally {
      this.guardando.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }
}
