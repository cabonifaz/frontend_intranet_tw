import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { EvaluacionesService } from '../../../../core/services/evaluaciones.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  EvaluacionGuardada,
  TecnicoDisponibleOpcion,
} from '../../../../core/models/evaluaciones.model';

/**
 * Modal de reprogramación de Evaluación — cambia fecha y técnicos sin tocar equipos.
 * Solo aplica a evaluaciones en estado 'programada' (lo valida el back).
 */
@Component({
  selector: 'app-modal-reprogramar-evaluacion',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-reprogramar-evaluacion.component.html',
  styleUrl: './modal-reprogramar-evaluacion.component.scss',
})
export class ModalReprogramarEvaluacionComponent implements OnInit {
  private readonly svc   = inject(EvaluacionesService);
  private readonly toast = inject(ToastService);

  readonly idEvaluacion = input.required<number>();
  readonly numeroEvaluacion = input<string>('');
  readonly fechaActual = input<string | null>(null);
  readonly idTecnicoActual = input<number | null>(null);
  readonly idTecnicoApoyoActual = input<number | null>(null);

  readonly reprogramado = output<EvaluacionGuardada>();
  readonly cerrar = output<void>();

  readonly fechaMinima = new Date().toISOString().slice(0, 10);

  readonly cargando  = signal(true);
  readonly guardando = signal(false);
  readonly tecnicos  = signal<TecnicoDisponibleOpcion[]>([]);

  readonly fechaEvaluacion = signal<string>('');
  readonly idTecnico       = signal<number | null>(null);
  readonly idTecnicoApoyo  = signal<number | null>(null);
  readonly motivo          = signal<string>('');

  readonly tecnicosApoyo = computed(() => this.tecnicos().filter(t => t.idUsuario !== this.idTecnico()));

  readonly puedeGuardar = computed(() =>
    !!this.fechaEvaluacion()
    && this.idTecnico() != null
    && !this.guardando(),
  );

  async ngOnInit(): Promise<void> {
    this.fechaEvaluacion.set(this.fechaActual() ?? '');
    this.idTecnico.set(this.idTecnicoActual());
    this.idTecnicoApoyo.set(this.idTecnicoApoyoActual());

    try {
      this.tecnicos.set(await this.svc.obtenerTecnicosDisponibles());
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudieron cargar los técnicos.');
    } finally {
      this.cargando.set(false);
    }
  }

  cambiarPrincipal(id: number | null): void {
    this.idTecnico.set(id);
    if (this.idTecnicoApoyo() === id) this.idTecnicoApoyo.set(null);
  }

  async confirmar(): Promise<void> {
    if (!this.puedeGuardar()) return;
    this.guardando.set(true);
    try {
      const r = await this.svc.reprogramar(this.idEvaluacion(), {
        fechaEvaluacion: this.fechaEvaluacion(),
        idsTecnicos: this.idTecnicoApoyo() != null
          ? [this.idTecnico()!, this.idTecnicoApoyo()!]
          : [this.idTecnico()!],
        motivo: this.motivo().trim() || null,
      });
      this.toast.exito(`Evaluación ${r.numeroEvaluacion} reprogramada.`);
      this.reprogramado.emit(r);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo reprogramar.');
    } finally {
      this.guardando.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }
}
